import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import 'riconoscimento.dart';

/// Secondo motore di riconoscimento (Audiveris), facoltativo, solo su Mac e Windows.
///
/// Audiveris è un programma libero (licenza AGPL, https://github.com/Audiveris/audiveris)
/// che legge gli spartiti con un metodo diverso da homr: i due motori sbagliano in punti
/// diversi, e confrontandoli battuta per battuta si recuperano errori e battute perse.
/// Non è incluso nell'app (pesa circa 190 MB): si scarica dalle Impostazioni, già
/// impacchettato per Mac e Windows nella pagina delle versioni di Musicalia.
class Audiveris {
  Audiveris._();
  static final Audiveris istanza = Audiveris._();

  static const versione = '5.11.0';
  static const _indirizzo = 'https://github.com/fr4s4lv/Musicalia/releases/download/audiveris-$versione';

  /// Stato visibile nelle Impostazioni: installato / in scaricamento (0..1) / errore.
  final installato = ValueNotifier<bool>(false);
  final scaricamento = ValueNotifier<double?>(null);

  bool get supportato => Platform.isMacOS || Platform.isWindows;

  Future<Directory> get _cartella async {
    final d = await getApplicationSupportDirectory();
    return Directory(p.join(d.path, 'Musicalia', 'audiveris'));
  }

  Future<String?> get eseguibile async {
    final c = await _cartella;
    final f = Platform.isMacOS
        ? File(p.join(c.path, 'Audiveris.app', 'Contents', 'MacOS', 'Audiveris'))
        : File(p.join(c.path, 'Audiveris', 'Audiveris.exe'));
    return await f.exists() ? f.path : null;
  }

  Future<void> controlla() async {
    if (!supportato) return;
    installato.value = await eseguibile != null;
  }

  Future<String> _nomePacchetto() async {
    if (Platform.isWindows) return 'audiveris-windows-x86_64.zip';
    // processore Apple anche se l'app girasse tradotta (Rosetta)
    final r = await Process.run('sysctl', ['-n', 'hw.optional.arm64']);
    final arm = '${r.stdout}'.trim() == '1';
    return arm ? 'audiveris-macos-arm64.zip' : 'audiveris-macos-x86_64.zip';
  }

  HttpClient? _client;
  bool _annullaScarico = false;

  void annullaScaricamento() {
    _annullaScarico = true;
    _client?.close(force: true);
  }

  /// Scarica e installa Audiveris. Lancia un errore leggibile se non riesce.
  Future<void> installa() async {
    if (!supportato || scaricamento.value != null) return;
    _annullaScarico = false;
    scaricamento.value = 0;
    final tmp = await getTemporaryDirectory();
    final zip = File(p.join(tmp.path, 'musicalia-audiveris-${DateTime.now().millisecondsSinceEpoch}.zip'));
    final dest = await _cartella;
    try {
      final nome = await _nomePacchetto();
      final client = HttpClient()..userAgent = 'Musicalia';
      _client = client;
      final req = await client.getUrl(Uri.parse('$_indirizzo/$nome'));
      final res = await req.close();
      if (res.statusCode != 200) throw StateError('il pacchetto non è disponibile (errore ${res.statusCode})');
      final totale = res.contentLength;
      var ricevuti = 0;
      final out = zip.openWrite();
      await for (final pezzo in res) {
        out.add(pezzo);
        ricevuti += pezzo.length;
        if (totale > 0) scaricamento.value = ricevuti / totale * 0.92;
      }
      await out.close();
      client.close();
      if (_annullaScarico) throw StateError('scaricamento annullato');
      // estrazione in una cartella nuova, poi sostituzione della vecchia
      final nuova = Directory('${dest.path}.nuova');
      if (await nuova.exists()) await nuova.delete(recursive: true);
      await nuova.create(recursive: true);
      final ProcessResult r;
      if (Platform.isMacOS) {
        r = await Process.run('ditto', ['-x', '-k', zip.path, nuova.path]);
      } else {
        r = await Process.run('tar', ['-xf', zip.path, '-C', nuova.path]);
      }
      if (r.exitCode != 0) throw StateError('estrazione non riuscita: ${r.stderr}');
      if (await dest.exists()) await dest.delete(recursive: true);
      await nuova.rename(dest.path);
      if (Platform.isMacOS) {
        final app = p.join(dest.path, 'Audiveris.app');
        await Process.run('xattr', ['-dr', 'com.apple.quarantine', app]);
        await Process.run('chmod', ['-R', 'u+x', p.join(app, 'Contents', 'MacOS')]);
      }
      if (await eseguibile == null) throw StateError('il pacchetto scaricato è incompleto');
      installato.value = true;
    } catch (e) {
      if (e is SocketException || e is HttpException) {
        throw StateError(_annullaScarico ? 'scaricamento annullato' : 'connessione non riuscita: controllare la rete e riprovare');
      }
      rethrow;
    } finally {
      _client = null;
      scaricamento.value = null;
      try {
        if (await zip.exists()) await zip.delete();
      } catch (_) {}
    }
  }

  Future<void> rimuovi() async {
    final c = await _cartella;
    if (await c.exists()) await c.delete(recursive: true);
    installato.value = false;
  }

  Process? _processo;
  bool _annullato = false;

  void annulla() {
    _annullato = true;
    _processo?.kill();
    _processo = null;
  }

  /// Legge il PDF con Audiveris. Restituisce i file .mxl prodotti (uno per movimento),
  /// nella cartella «lavoro».
  Future<List<String>> leggi(String pdf, Directory lavoro, void Function(Avanzamento) avanzamento) async {
    final exe = await eseguibile;
    if (exe == null) throw StateError('Audiveris non è installato: si scarica dalle Impostazioni.');
    final uscita = Directory(p.join(lavoro.path, 'audiveris'));
    await uscita.create(recursive: true);
    _annullato = false;
    avanzamento(const Avanzamento(0, 0, 'Audiveris: avvio…'));
    final proc = await Process.start(exe, ['-batch', '-export', '-output', uscita.path, '--', pdf], workingDirectory: lavoro.path);
    _processo = proc;
    var totali = 0, pagina = 0;
    final registro = StringBuffer();
    void riga(String r) {
      registro.writeln(r);
      final t = RegExp(r'(\d+) sheets? in ').firstMatch(r);
      if (t != null) totali = int.parse(t.group(1)!);
      final m = RegExp(r'#(\d+)\]\s+StepMonitoring\s+\d+\s+\|\s+LOAD').firstMatch(r);
      if (m != null) {
        pagina = int.parse(m.group(1)!);
        avanzamento(Avanzamento(pagina - 1, totali, 'Audiveris: pagina $pagina${totali > 0 ? ' di $totali' : ''}'));
      }
      if (r.contains('| EXPORT') || r.contains('Exporting')) avanzamento(Avanzamento(totali, totali, 'Audiveris: scrittura del risultato…'));
    }

    final s1 = proc.stdout.transform(const Utf8Decoder(allowMalformed: true)).transform(const LineSplitter()).listen(riga);
    final s2 = proc.stderr.transform(const Utf8Decoder(allowMalformed: true)).transform(const LineSplitter()).listen(riga);
    final codice = await proc.exitCode;
    await s1.cancel();
    await s2.cancel();
    _processo = null;
    if (_annullato) throw StateError('Lettura annullata.');
    final mxl = <String>[];
    await for (final f in uscita.list(recursive: true)) {
      if (f is File && f.path.toLowerCase().endsWith('.mxl')) mxl.add(f.path);
    }
    mxl.sort(_ordineMovimenti);
    if (mxl.isEmpty) {
      final errori = registro.toString().split('\n').where((r) => r.contains('ERROR') || r.contains('SEVERE')).toList();
      throw StateError('Audiveris non ha prodotto uno spartito (codice $codice).${errori.isNotEmpty ? '\n${errori.last.trim()}' : ''}');
    }
    return mxl;
  }

  // «brano.mxl» prima, poi «brano.mvt1.mxl», «brano.mvt2.mxl»…
  static int _ordineMovimenti(String a, String b) {
    int n(String x) => int.tryParse(RegExp(r'\.mvt(\d+)\.mxl$').firstMatch(x)?.group(1) ?? '') ?? 0;
    return n(a).compareTo(n(b));
  }
}
