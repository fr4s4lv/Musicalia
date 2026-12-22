import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import 'audiveris.dart';
import 'biblioteca.dart';
import 'memoria.dart';

/// Avanzamento del riconoscimento: pagine fatte su pagine totali (0 se non ancora note).
class Avanzamento {
  const Avanzamento(this.fatte, this.totali, this.messaggio);
  final int fatte;
  final int totali;
  final String messaggio;
}

/// Motore con cui leggere un PDF sul computer.
enum Motore {
  homr('homr'),
  audiveris('Audiveris'),
  entrambi('Confronto');

  const Motore(this.etichetta);
  final String etichetta;
  static Motore daNome(String? n) => Motore.values.firstWhere((m) => m.name == n, orElse: () => Motore.homr);
}

/// Lettura degli spartiti PDF con il programma di riconoscimento incluso nell'app
/// (homr con la correzione del ritmo). Disponibile su Mac e Windows.
class Riconoscimento {
  Riconoscimento._();
  static final Riconoscimento istanza = Riconoscimento._();

  Process? _processo;

  /// Vero mentre un riconoscimento è in corso (sul computer se ne fa uno alla volta).
  bool get occupato => _inCorso;
  bool _inCorso = false;
  bool _annullato = false;

  String? get percorsoProgramma {
    final eseguibile = File(Platform.resolvedExecutable);
    if (Platform.isWindows) {
      return p.join(eseguibile.parent.path, 'omr', 'musicalia-omr.exe');
    }
    if (Platform.isMacOS) {
      // Musicalia.app/Contents/MacOS/Musicalia -> Contents/Resources/omr/musicalia-omr
      return p.join(eseguibile.parent.parent.path, 'Resources', 'omr', 'musicalia-omr');
    }
    return null;
  }

  bool get disponibile {
    final pr = percorsoProgramma;
    return pr != null && File(pr).existsSync();
  }

  void annulla() {
    _annullato = true;
    _processo?.kill();
    _processo = null;
    Audiveris.istanza.annulla();
  }

  /// Comando per la lettura delle scritte (titolo, tempo, diciture) con il sistema.
  String? get _comandoTesti {
    final dir = p.dirname(percorsoProgramma ?? '');
    if (Platform.isMacOS) {
      final f = p.join(dir, 'musicalia-testi');
      return File(f).existsSync() ? jsonEncode([f]) : null;
    }
    if (Platform.isWindows) {
      final f = p.join(dir, 'testi-windows.ps1');
      return File(f).existsSync() ? jsonEncode(['powershell', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', f]) : null;
    }
    return null;
  }

  /// Memoria delle correzioni per il programma di lettura.
  Map<String, String> _ambiente() {
    final m = MemoriaCorrezioni.istanza.file;
    return {if (m != null && m.existsSync()) 'MUSICALIA_MEMORIA': m.path};
  }

  /// Rilegge da vicino un solo sistema della pagina (riquadro in frazioni della pagina).
  /// Restituisce il MusicXML del sistema.
  Future<String> rileggi(String pdf, int pagina, double x0, double y0, double x1, double y1) async {
    final programma = percorsoProgramma;
    if (programma == null || !File(programma).existsSync()) {
      throw StateError('Il riconoscimento dei PDF è disponibile su Mac e Windows.');
    }
    if (_inCorso) throw StateError('È già in corso la lettura di un altro spartito: riprovare tra poco.');
    _inCorso = true;
    final lavoro = await Directory(p.join((await getTemporaryDirectory()).path, 'musicalia-rigo-${DateTime.now().millisecondsSinceEpoch}')).create(recursive: true);
    try {
      final entrata = p.join(lavoro.path, 'spartito${p.extension(pdf).toLowerCase()}');
      await File(pdf).copy(entrata);
      final uscita = p.join(lavoro.path, 'rigo.musicxml');
      final r = await Process.run(programma, ['--rileggi', entrata, '$pagina', '$x0', '$y0', '$x1', '$y1', uscita],
          workingDirectory: lavoro.path, stdoutEncoding: utf8, stderrEncoding: utf8, environment: _ambiente());
      final esito = '${r.stdout}'.split('\n').map((x) => x.trim()).lastWhere((x) => x.startsWith('FATTO') || x.startsWith('ERRORE'), orElse: () => '');
      if (!esito.startsWith('FATTO') || !File(uscita).existsSync()) {
        throw StateError('Rilettura non riuscita (${esito.isEmpty ? 'codice ${r.exitCode}' : esito.substring(7)}).');
      }
      return await File(uscita).readAsString();
    } finally {
      _inCorso = false;
      try {
        await lavoro.delete(recursive: true);
      } catch (_) {}
    }
  }

  /// Riconosce il PDF e aggiunge il risultato alla biblioteca.
  Future<Brano> riconosci(String pdf, void Function(Avanzamento) avanzamento, {int letture = 2, int dpi = 300, Motore motore = Motore.homr}) async {
    final r = await leggi(pdf, avanzamento, letture: letture, dpi: dpi, motore: motore);
    try {
      avanzamento(const Avanzamento(1, 1, 'Aggiunta alla biblioteca…'));
      return await Biblioteca.istanza.importa(r.path, dettaglio: switch (motore) {
        Motore.homr => 'Riconosciuto da PDF',
        Motore.audiveris => 'Riconosciuto da PDF (Audiveris)',
        Motore.entrambi => 'Riconosciuto da PDF (homr e Audiveris)',
      }, pdfOriginale: pdf);
    } finally {
      try {
        await r.parent.delete(recursive: true);
      } catch (_) {}
    }
  }

  /// Riconosce il PDF e restituisce il file MusicXML prodotto, in una cartella
  /// temporanea che il chiamante deve cancellare.
  Future<File> leggi(String pdf, void Function(Avanzamento) avanzamento, {int letture = 2, int dpi = 300, Motore motore = Motore.homr}) async {
    if (_inCorso) throw StateError('È già in corso la lettura di un altro spartito: riprovare tra poco.');
    _inCorso = true;
    try {
      if (motore == Motore.homr) return await _leggi(pdf, avanzamento, letture, dpi);
      return await _conAudiveris(pdf, avanzamento, letture, dpi, motore == Motore.entrambi);
    } finally {
      _inCorso = false;
    }
  }

  /// Lettura con Audiveris, da sola o confrontata battuta per battuta con quella di homr.
  Future<File> _conAudiveris(String pdf, void Function(Avanzamento) avanzamento, int letture, int dpi, bool confronto) async {
    final programma = percorsoProgramma;
    if (programma == null || !File(programma).existsSync()) {
      throw StateError('Il riconoscimento dei PDF è disponibile su Mac e Windows.');
    }
    File? homr;
    if (confronto) {
      homr = await _leggi(pdf, (a) => avanzamento(Avanzamento(a.fatte, a.totali, 'homr: ${a.messaggio}')), letture, dpi);
    }
    final lavoro = homr?.parent ??
        await Directory(p.join((await getTemporaryDirectory()).path, 'musicalia-pdf-${DateTime.now().millisecondsSinceEpoch}')).create(recursive: true);
    try {
      final entrata = p.join(lavoro.path, 'audiveris-entrata${p.extension(pdf).toLowerCase()}');
      await File(pdf).copy(entrata);
      final movimenti = await Audiveris.istanza.leggi(entrata, lavoro, avanzamento);
      _annullato = false;
      avanzamento(Avanzamento(1, 1, confronto ? 'Confronto delle due letture, battuta per battuta…' : 'Preparazione dello spartito…'));
      final nome = p.basenameWithoutExtension(pdf).replaceAll(RegExp(r'[\\/:*?"<>|]'), '');
      final uscita = p.join(lavoro.path, '$nome.unito.musicxml');
      final args = confronto ? ['--confronta', homr!.path, ...movimenti, uscita] : ['--audiveris', ...movimenti, uscita];
      final r = await Process.run(programma, args, workingDirectory: lavoro.path, stdoutEncoding: utf8, stderrEncoding: utf8, environment: _ambiente());
      final esito = '${r.stdout}'.split('\n').map((x) => x.trim()).lastWhere((x) => x.startsWith('FATTO') || x.startsWith('ERRORE'), orElse: () => '');
      if (_annullato) throw StateError('Lettura annullata.');
      if (!esito.startsWith('FATTO') || !File(uscita).existsSync()) {
        if (homr != null && homr.existsSync()) return homr; // il confronto non è riuscito: resta la lettura di homr
        throw StateError('Lettura di Audiveris non utilizzabile (${esito.isEmpty ? 'codice ${r.exitCode}' : esito.substring(7)}).');
      }
      // stesso nome del PDF: è quello che finisce in biblioteca
      final finale = File(p.join(lavoro.path, '$nome.musicxml'));
      if (homr != null && p.equals(homr.path, finale.path)) await homr.delete();
      return await File(uscita).rename(finale.path);
    } catch (_) {
      if (homr == null) {
        try {
          await lavoro.delete(recursive: true);
        } catch (_) {}
      }
      rethrow;
    }
  }

  Future<File> _leggi(String pdf, void Function(Avanzamento) avanzamento, int letture, int dpi) async {
    final programma = percorsoProgramma;
    if (programma == null || !File(programma).existsSync()) {
      throw StateError('Il riconoscimento dei PDF è disponibile su Mac e Windows.');
    }
    final tmp = await getTemporaryDirectory();
    final lavoro = await Directory(p.join(tmp.path, 'musicalia-pdf-${DateTime.now().millisecondsSinceEpoch}')).create(recursive: true);
    try {
      // copia locale: il programma lavora sempre su file accessibili all'app
      final nome = p.basenameWithoutExtension(pdf).replaceAll(RegExp(r'[\\/:*?"<>|]'), '');
      final entrata = p.join(lavoro.path, 'spartito${p.extension(pdf).toLowerCase()}');
      await File(pdf).copy(entrata);
      final uscita = p.join(lavoro.path, '$nome.musicxml');

      _annullato = false;
      avanzamento(const Avanzamento(0, 0, 'Preparazione…'));
      final testi = _comandoTesti;
      final proc = await Process.start(programma, [entrata, uscita, '$letture', '$dpi'],
          workingDirectory: lavoro.path, environment: {..._ambiente(), if (testi != null) 'MUSICALIA_OCR': testi});
      _processo = proc;
      var totali = 0, fatte = 0;
      String? esito;
      final errori = StringBuffer();
      final sub1 = proc.stderr.transform(utf8.decoder).transform(const LineSplitter()).listen((riga) {
        errori.writeln(riga);
        final m = RegExp(r'Merging (\d+) files').firstMatch(riga);
        if (m != null) totali = int.parse(m.group(1)!);
        if (riga.startsWith('Downloading')) avanzamento(Avanzamento(fatte, totali, 'Preparazione dei modelli…'));
        if (riga.startsWith('Rilettura della pagina')) {
          avanzamento(Avanzamento(fatte, totali, 'Pagina ${fatte + 1} di $totali: battute dubbie, nuova lettura'));
        } else if ((riga.startsWith('Finished') && !RegExp(r'_(spesso|sottile)\.').hasMatch(riga)) || riga.startsWith('Skipping empty page')) {
          fatte = totali > 0 && fatte >= totali ? totali : fatte + 1;
          avanzamento(Avanzamento(fatte, totali, 'Pagina $fatte di $totali'));
        } else if (totali > 0 && fatte == 0) {
          avanzamento(Avanzamento(0, totali, 'Lettura della pagina 1 di $totali'));
        }
      });
      final sub2 = proc.stdout.transform(utf8.decoder).transform(const LineSplitter()).listen((riga) {
        if (riga.startsWith('FATTO') || riga.startsWith('ERRORE')) esito = riga;
      });
      final codice = await proc.exitCode;
      await sub1.cancel();
      await sub2.cancel();
      _processo = null;
      if (_annullato) throw StateError('Lettura annullata.');
      if (codice != 0 || esito == null || !esito!.startsWith('FATTO') || !File(uscita).existsSync()) {
        final motivo = esito != null && esito!.startsWith('ERRORE') ? esito!.substring(7) : 'codice $codice';
        final coda = errori.toString().split('\n').where((r) => r.trim().isNotEmpty).toList();
        throw StateError('Riconoscimento non riuscito ($motivo).${coda.isNotEmpty ? '\n${coda.last}' : ''}');
      }
      return File(uscita);
    } catch (_) {
      try {
        await lavoro.delete(recursive: true);
      } catch (_) {}
      rethrow;
    }
  }
}
