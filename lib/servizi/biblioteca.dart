import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:archive/archive.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart' show rootBundle;
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import 'composizioni.dart';
import 'memoria.dart';
import 'ripara_musicxml.dart';

class Brano {
  Brano({
    required this.file,
    required this.titolo,
    this.autore = '',
    this.dettaglio = '',
    this.strumento = 'pianoforte',
    this.importato = false,
    this.originale,
    this.correzione,
    this.correzioneImpronta,
    DateTime? aggiunto,
    DateTime? modificato,
  })  : aggiunto = aggiunto ?? DateTime.now(),
        modificato = modificato ?? aggiunto ?? DateTime.now();

  final String file;
  String titolo;
  String autore;
  String dettaglio;
  String strumento;
  final bool importato;

  /// PDF da cui il brano è stato riconosciuto (nella stessa cartella), se c'è.
  String? originale;

  /// Composizione di Scrittura con cui lo spartito è stato corretto (si riapre quella).
  String? correzione;

  /// Impronta (CRC32) dello spartito scritto dall'ultima correzione: se il file non
  /// corrisponde più, è stato sostituito (sincronizzazione, nuova lettura) e la correzione
  /// si può rimettere.
  int? correzioneImpronta;
  final DateTime aggiunto;

  /// Ultima modifica di titolo, autore o strumento (per la sincronizzazione).
  DateTime modificato;

  /// Indirizzo del file sul server locale.
  /// Indirizzo del PDF originale sul server locale.
  String? get originaleServer => originale == null ? null : '/brani/importati/${Uri.encodeComponent(originale!)}';

  /// Si può aprire nell'editor per correggerlo (MusicXML, compresso o no).
  bool get correggibile => ['.musicxml', '.xml', '.mxl'].contains(p.extension(file).toLowerCase());

  String get percorsoServer => importato ? '/brani/importati/${Uri.encodeComponent(file)}' : '/brani/${Uri.encodeComponent(file)}';

  factory Brano.daJson(Map<String, dynamic> j, {bool importato = false}) => Brano(
        file: j['file'] as String,
        titolo: j['titolo'] as String? ?? '',
        autore: j['autore'] as String? ?? '',
        dettaglio: j['dettaglio'] as String? ?? '',
        strumento: j['strumento'] as String? ?? 'pianoforte',
        importato: importato,
        originale: j['originale'] as String?,
        correzione: j['correzione'] as String?,
        correzioneImpronta: (j['correzioneImpronta'] as num?)?.toInt(),
        aggiunto: DateTime.tryParse(j['aggiunto'] as String? ?? ''),
        modificato: DateTime.tryParse(j['modificato'] as String? ?? ''),
      );

  Map<String, dynamic> aJson() => {
        'file': file,
        'titolo': titolo,
        'autore': autore,
        'dettaglio': dettaglio,
        'strumento': strumento,
        if (originale != null) 'originale': originale,
        if (correzione != null) 'correzione': correzione,
        if (correzioneImpronta != null) 'correzioneImpronta': correzioneImpronta,
        'modificato': modificato.toUtc().toIso8601String(),
        'aggiunto': aggiunto.toIso8601String(),
      };
}

/// Elenco dei brani: quelli inclusi nell'app e quelli importati.
/// Punto raggiunto nel leggio.
class Progresso {
  const Progresso({required this.ms, required this.battuta, required this.battute, required this.tempo, required this.quando});

  /// Posizione nel brano, in millisecondi al tempo scritto.
  final int ms;
  final int battuta;
  final int battute;

  /// Tempo scelto, in percentuale.
  final int tempo;
  final DateTime quando;

  /// Né all'inizio né alla fine.
  bool get aMeta => battuta > 1 && battuta < battute;

  Map<String, dynamic> aJson() => {'ms': ms, 'battuta': battuta, 'battute': battute, 'tempo': tempo, 'quando': quando.toIso8601String()};

  static Progresso? daJson(dynamic j) {
    if (j is! Map) return null;
    final quando = DateTime.tryParse('${j['quando']}');
    if (quando == null) return null;
    int n(String k) => (j[k] as num?)?.round() ?? 0;
    return Progresso(ms: n('ms'), battuta: n('battuta'), battute: n('battute'), tempo: n('tempo'), quando: quando);
  }
}

class Biblioteca extends ChangeNotifier {
  Biblioteca._();
  static final Biblioteca istanza = Biblioteca._();

  final List<Brano> inclusi = [];
  final List<Brano> importati = [];
  final Map<String, String> _strumentiScelti = {};

  /// Aspetto del leggio scelto per ogni brano (dimensione, lettura a pagine, spaziature).
  final Map<String, String> _viste = {};
  String? vista(Brano b) => _viste[b.file];
  Future<void> impostaVista(Brano b, String vista) async {
    _viste[b.file] = vista;
    await _salva();
  }
  /// Dove si è arrivati col leggio in ogni brano: per «Riprendi» e per lo stato nella biblioteca.
  final Map<String, Progresso> _progressi = {};
  Progresso? progresso(Brano b) => _progressi[b.file];
  Future<void> impostaProgresso(Brano b, Progresso x) async {
    _progressi[b.file] = x;
    notifyListeners();
    await _salva();
  }

  /// Il brano lasciato a metà più di recente (negli ultimi 30 giorni), se c'è.
  ({Brano brano, Progresso progresso})? get daRiprendere {
    ({Brano brano, Progresso progresso})? r;
    final limite = DateTime.now().subtract(const Duration(days: 30));
    for (final b in [...importati, ...inclusi]) {
      final x = _progressi[b.file];
      if (x == null || !x.aMeta || x.quando.isBefore(limite)) continue;
      if (r == null || x.quando.isAfter(r.progresso.quando)) r = (brano: b, progresso: x);
    }
    return r;
  }

  bool caricata = false;

  static const estensioni = ['.musicxml', '.xml', '.mxl', '.mei', '.krn'];

  Future<Directory> _cartellaDati() async {
    final doc = await getApplicationSupportDirectory();
    final d = Directory(p.join(doc.path, 'Musicalia'));
    if (!await d.exists()) await d.create(recursive: true);
    return d;
  }

  Directory? _importati;

  /// Spartiti riconosciuti o importati, con i PDF originali. Su iPhone e iPad stanno
  /// nella cartella dell'app visibile in File («Sul mio iPad › Musicalia › Spartiti»).
  Future<Directory> cartellaImportati() async {
    if (_importati != null) return _importati!;
    final interna = Directory(p.join((await _cartellaDati()).path, 'brani'));
    Directory d = interna;
    if (Platform.isIOS) {
      d = Directory(p.join((await getApplicationDocumentsDirectory()).path, 'Spartiti'));
      if (!await d.exists()) await d.create(recursive: true);
      // spostamento, una volta, dalla cartella interna usata dalle versioni precedenti
      if (await interna.exists()) {
        await for (final f in interna.list()) {
          if (f is File) {
            final dest = p.join(d.path, p.basename(f.path));
            if (!await File(dest).exists()) {
              try {
                await f.rename(dest);
              } catch (_) {
                await f.copy(dest);
                await f.delete();
              }
            }
          }
        }
        try {
          await interna.delete(recursive: true);
        } catch (_) {}
      }
    }
    if (!await d.exists()) await d.create(recursive: true);
    return _importati = d;
  }

  Future<File> get _fileIndice async => File(p.join((await _cartellaDati()).path, 'biblioteca.json'));

  Future<void> carica() async {
    if (caricata) return;
    MemoriaCorrezioni.istanza.imposta(File(p.join((await _cartellaDati()).path, 'memoria-correzioni.json')));
    final testo = await rootBundle.loadString('assets/brani/indice.json');
    inclusi
      ..clear()
      ..addAll((jsonDecode(testo) as List).map((e) => Brano.daJson(e as Map<String, dynamic>)));
    try {
      final f = await _fileIndice;
      if (await f.exists()) {
        final j = jsonDecode(await f.readAsString()) as Map<String, dynamic>;
        importati
          ..clear()
          ..addAll((j['importati'] as List? ?? []).map((e) => Brano.daJson(e as Map<String, dynamic>, importato: true)));
        _strumentiScelti
          ..clear()
          ..addAll((j['strumenti'] as Map? ?? {}).map((k, v) => MapEntry(k as String, v as String)));
        _viste
          ..clear()
          ..addAll((j['viste'] as Map? ?? {}).map((k, v) => MapEntry(k as String, '$v')));
        _progressi.clear();
        (j['progressi'] as Map? ?? {}).forEach((k, v) {
          final x = Progresso.daJson(v);
          if (x != null) _progressi[k as String] = x;
        });
      }
    } catch (_) {/* indice danneggiato: si riparte vuoti */}
    for (final b in inclusi) {
      b.strumento = _strumentiScelti[b.file] ?? b.strumento;
    }
    caricata = true;
    notifyListeners();
    _riparaTutti();
    _pulisciCestino();
  }

  /// Una volta sola: ripara gli spartiti salvati con le versioni che scrivevano male le travi negli accordi.
  Future<void> _riparaTutti() async {
    try {
      final cartella = await cartellaImportati();
      final segno = File(p.join(cartella.path, '.riparazione-travi-1'));
      if (await segno.exists()) return;
      for (final b in List.of(importati)) {
        await riparaFile(p.join(cartella.path, b.file));
      }
      final letture = Directory(p.join((await _cartellaDati()).path, 'letture originali'));
      if (await letture.exists()) {
        await for (final f in letture.list()) {
          if (f is File) await riparaFile(f.path);
        }
      }
      await segno.writeAsString(DateTime.now().toIso8601String());
    } catch (_) {/* si riprova al prossimo avvio */}
  }

  Future<void> _salva() async {
    final f = await _fileIndice;
    await f.writeAsString(jsonEncode({
      'importati': importati.map((b) => b.aJson()).toList(),
      'strumenti': _strumentiScelti,
      'viste': _viste,
      'progressi': _progressi.map((k, v) => MapEntry(k, v.aJson())),
    }));
  }

  Future<void> impostaStrumento(Brano b, String strumento) async {
    b.strumento = strumento;
    b.modificato = DateTime.now();
    _strumentiScelti[b.file] = strumento;
    await _salva();
    notifyListeners();
  }

  /// Scrive nello spartito la versione corretta in Scrittura. La prima volta
  /// conserva la lettura originale, che si può ripristinare.
  Future<void> salvaCorrezione(Brano b, String xml, String idComposizione) async {
    final est = p.extension(b.file).toLowerCase();
    b.correzione = idComposizione;
    if (est == '.musicxml' || est == '.xml') {
      final f = File(p.join((await cartellaImportati()).path, b.file));
      final copia = await _copiaLettura(b);
      if (!await copia.exists() && await f.exists()) await f.copy(copia.path);
      await copiaDiSicurezza(b.file, motivo: 'prima della correzione', seNonDa: const Duration(minutes: 30));
      await f.writeAsString(xml);
      // memoria delle correzioni: le battute cambiate rispetto alla lettura originale
      try {
        if (await copia.exists()) await MemoriaCorrezioni.istanza.impara(await copia.readAsString(), xml);
      } catch (_) {/* la memoria non deve mai impedire il salvataggio */}
      b.correzioneImpronta = getCrc32(utf8.encode(xml));
    }
    b.modificato = DateTime.now();
    await _salva();
    notifyListeners();
  }

  /// Sostituisce lo spartito con una nuova lettura del PDF (la prima resta per il ripristino).
  Future<void> sostituisciLettura(Brano b, String xml, String dettaglio) async {
    final f = File(p.join((await cartellaImportati()).path, b.file));
    final copia = await _copiaLettura(b);
    if (!await copia.exists() && await f.exists()) await f.copy(copia.path);
    await copiaDiSicurezza(b.file, motivo: 'prima della nuova lettura');
    await f.writeAsString(xml);
    if (b.correzione != null) await Composizioni.istanza.elimina(b.correzione!);
    b.correzione = null;
    b.dettaglio = dettaglio;
    b.modificato = DateTime.now();
    await _salva();
    notifyListeners();
  }

  Future<File> _copiaLettura(Brano b) async {
    final d = Directory(p.join((await _cartellaDati()).path, 'letture originali'));
    if (!await d.exists()) await d.create(recursive: true);
    return File(p.join(d.path, b.file));
  }

  Future<bool> haLetturaOriginale(Brano b) async => (await _copiaLettura(b)).exists();

  /// Il PDF da cui lo spartito è stato riconosciuto, se c'è ancora.
  Future<File?> pdfOriginale(Brano b) async {
    if (b.originale == null) return null;
    final f = File(p.join((await cartellaImportati()).path, b.originale!));
    return await f.exists() ? f : null;
  }

  /// Collega a un brano il PDF da cui è stato letto (copiato accanto allo spartito).
  Future<String?> collegaOriginale(Brano b, String percorso) async {
    final cartella = await cartellaImportati();
    final nomePdf = '${p.basenameWithoutExtension(b.file)}.pdf';
    final destinazione = p.join(cartella.path, nomePdf);
    if (p.normalize(percorso) != p.normalize(destinazione)) await File(percorso).copy(destinazione);
    b.originale = nomePdf;
    b.modificato = DateTime.now();
    await _salva();
    notifyListeners();
    return b.originaleServer;
  }

  /// Torna allo spartito come era uscito dal riconoscimento.
  Future<void> ripristinaLettura(Brano b) async {
    final copia = await _copiaLettura(b);
    if (!await copia.exists()) return;
    await copiaDiSicurezza(b.file, motivo: 'prima del ripristino');
    await copia.copy(p.join((await cartellaImportati()).path, b.file));
    await copia.delete();
    if (b.correzione != null) await Composizioni.istanza.elimina(b.correzione!);
    b.correzione = null;
    b.modificato = DateTime.now();
    await _salva();
    notifyListeners();
  }

  /// Cambia titolo e autore di uno spartito importato.
  Future<void> rinomina(Brano b, String titolo, String autore) async {
    if (titolo.trim().isNotEmpty) b.titolo = titolo.trim();
    b.autore = autore.trim();
    b.modificato = DateTime.now();
    await _salva();
    notifyListeners();
  }

  /// Copia il file nella biblioteca e ne legge titolo e autore.
  Future<Brano> importa(String percorso, {String dettaglio = 'Importato', String? pdfOriginale}) async {
    final orig = File(percorso);
    final est = p.extension(percorso).toLowerCase();
    if (!estensioni.contains(est)) {
      throw const FormatException('formato');
    }
    final bytes = await orig.readAsBytes();
    final cartella = await cartellaImportati();
    final base = p.basenameWithoutExtension(percorso).replaceAll(RegExp(r'[\\/:*?"<>|]'), '').trim();
    var nome = '${base.isEmpty ? 'Spartito' : base} ${_sigla()}$est';
    while (await File(p.join(cartella.path, nome)).exists()) {
      nome = '${base.isEmpty ? 'Spartito' : base} ${_sigla()}$est';
    }
    await File(p.join(cartella.path, nome)).writeAsBytes(bytes);
    await riparaFile(p.join(cartella.path, nome));
    final meta = _leggiMetadati(bytes, est);
    final b = Brano(
      file: nome,
      titolo: meta.titolo ?? p.basenameWithoutExtension(percorso),
      autore: meta.autore ?? '',
      dettaglio: dettaglio,
      importato: true,
    );
    if (pdfOriginale != null) {
      try {
        final nomePdf = '${p.basenameWithoutExtension(nome)}.pdf';
        await File(pdfOriginale).copy(p.join(cartella.path, nomePdf));
        b.originale = nomePdf;
      } catch (_) {/* senza originale si può comunque correggere */}
    }
    importati.insert(0, b);
    await _salva();
    notifyListeners();
    return b;
  }

  /// Aggiunge un brano scritto nella sezione Scrittura (MEI).
  Future<Brano> aggiungiTesto(String nome, String testo,
      {required String titolo, String autore = '', String strumento = 'pianoforte', String dettaglio = 'Dalla Scrittura'}) async {
    final cartella = await cartellaImportati();
    final est = p.extension(nome).isEmpty ? '.mei' : p.extension(nome).toLowerCase();
    final base = p.basenameWithoutExtension(nome).replaceAll(RegExp(r'[\\/:*?"<>|]'), '');
    var file = '$base ${_sigla()}$est';
    while (await File(p.join(cartella.path, file)).exists()) {
      file = '$base ${_sigla()}$est';
    }
    await File(p.join(cartella.path, file)).writeAsString(testo);
    final b = Brano(file: file, titolo: titolo, autore: autore, dettaglio: dettaglio, strumento: strumento, importato: true);
    importati.insert(0, b);
    await _salva();
    notifyListeners();
    return b;
  }

  /// Sigla breve e casuale che rende unici i nomi dei file fra i dispositivi.
  String _sigla() {
    const c = 'abcdefghijkmnpqrstuvwxyz23456789';
    final r = Random();
    return List.generate(5, (_) => c[r.nextInt(c.length)]).join();
  }

  // ---- sincronizzazione

  /// Metadati di uno spartito importato, come vengono scritti nella cartella condivisa.
  Map<String, dynamic> metadati(Brano b) => b.aJson();

  /// Aggiunge o aggiorna uno spartito arrivato dalla cartella condivisa (i file sono già al loro posto).
  Future<void> daSincronia(Map<String, dynamic> j) async {
    final nuovo = Brano.daJson(j, importato: true);
    final i = importati.indexWhere((b) => b.file == nuovo.file);
    if (i >= 0) {
      importati[i] = nuovo;
    } else {
      importati.insert(0, nuovo);
      importati.sort((a, b) => b.aggiunto.compareTo(a.aggiunto));
    }
    await _salva();
    notifyListeners();
  }

  /// Toglie uno spartito eliminato su un altro dispositivo.
  /// Tolto su un altro dispositivo: qui finisce nel cestino (si può sempre ripristinare).
  Future<void> eliminatoAltrove(String file) async {
    final i = importati.indexWhere((b) => b.file == file);
    if (i >= 0) await togli(importati[i]);
  }

  // ---------------------------------------------------------------- cestino
  Future<Directory> _cartellaCestino() async {
    final d = Directory(p.join((await _cartellaDati()).path, 'cestino'));
    if (!await d.exists()) await d.create(recursive: true);
    return d;
  }

  /// Spartiti tolti dalla biblioteca, i più recenti prima.
  Future<List<({Brano brano, DateTime tolto})>> cestino() async {
    final out = <({Brano brano, DateTime tolto})>[];
    try {
      await for (final d in (await _cartellaCestino()).list()) {
        if (d is! Directory) continue;
        final scheda = File(p.join(d.path, 'scheda.json'));
        if (!await scheda.exists()) continue;
        final j = jsonDecode(await scheda.readAsString()) as Map<String, dynamic>;
        out.add((brano: Brano.daJson(j['brano'] as Map<String, dynamic>, importato: true), tolto: DateTime.tryParse(j['tolto'] as String? ?? '') ?? DateTime.now()));
      }
    } catch (_) {}
    out.sort((a, b) => b.tolto.compareTo(a.tolto));
    return out;
  }

  /// Toglie lo spartito dalla biblioteca e lo mette nel cestino per 30 giorni (file, PDF e correzione restano).
  Future<void> togli(Brano b) async {
    if (!b.importato) return;
    final dir = await cartellaImportati();
    final dest = Directory(p.join((await _cartellaCestino()).path, b.file));
    if (await dest.exists()) await dest.delete(recursive: true);
    await dest.create(recursive: true);
    for (final nome in [b.file, if (b.originale != null) b.originale!]) {
      final f = File(p.join(dir.path, nome));
      if (await f.exists()) {
        await f.copy(p.join(dest.path, nome));
        await f.delete();
      }
    }
    await File(p.join(dest.path, 'scheda.json')).writeAsString(jsonEncode({'brano': b.aJson(), 'tolto': DateTime.now().toIso8601String()}));
    importati.remove(b);
    await _salva();
    notifyListeners();
  }

  /// Rimette nella biblioteca uno spartito del cestino (e, con la cartella condivisa, sugli altri dispositivi).
  Future<void> ripristina(Brano b) async {
    final dir = await cartellaImportati();
    final da = Directory(p.join((await _cartellaCestino()).path, b.file));
    if (!await da.exists()) return;
    await for (final f in da.list()) {
      if (f is File && p.basename(f.path) != 'scheda.json') await f.copy(p.join(dir.path, p.basename(f.path)));
    }
    await da.delete(recursive: true);
    importati.removeWhere((x) => x.file == b.file);
    b.modificato = DateTime.now();
    importati.add(b);
    await _salva();
    notifyListeners();
  }

  /// Elimina per sempre: spartito, PDF, lettura originale, copie di sicurezza e correzione.
  Future<void> eliminaDefinitivamente(Brano b) async {
    final dir = await cartellaImportati();
    final daCestino = Directory(p.join((await _cartellaCestino()).path, b.file));
    if (await daCestino.exists()) await daCestino.delete(recursive: true);
    for (final nome in [b.file, if (b.originale != null) b.originale!]) {
      final f = File(p.join(dir.path, nome));
      if (await f.exists()) await f.delete();
    }
    final lettura = await _copiaLettura(b);
    if (await lettura.exists()) await lettura.delete();
    final copie = Directory(p.join((await _cartellaDati()).path, 'copie di sicurezza', b.file));
    if (await copie.exists()) await copie.delete(recursive: true);
    if (b.correzione != null) {
      try {
        await Composizioni.istanza.elimina(b.correzione!);
      } catch (_) {}
    }
    final c = importati.remove(b);
    if (c) await _salva();
    notifyListeners();
  }

  /// Il cestino si svuota da solo dopo 30 giorni.
  Future<void> _pulisciCestino() async {
    for (final x in await cestino()) {
      if (DateTime.now().difference(x.tolto).inDays >= 30) await eliminaDefinitivamente(x.brano);
    }
  }

  // ---------------------------------------------------------------- copie di sicurezza
  /// Copia dello spartito prima di ogni sostituzione (sincronizzazione, correzione, nuova lettura,
  /// ripristino): se ne tengono le ultime cinque, recuperabili dal menu dello spartito.
  Future<void> copiaDiSicurezza(String file, {String motivo = '', Duration? seNonDa}) async {
    try {
      final f = File(p.join((await cartellaImportati()).path, file));
      if (!await f.exists()) return;
      final d = Directory(p.join((await _cartellaDati()).path, 'copie di sicurezza', file));
      if (!await d.exists()) await d.create(recursive: true);
      final esistenti = await copieDiSicurezza(file);
      if (esistenti.isNotEmpty) {
        final ultima = esistenti.first;
        if (seNonDa != null && DateTime.now().difference(ultima.data) < seNonDa) return;
        // identica all'ultima copia: non serve
        if (await ultima.file.length() == await f.length() && getCrc32(await ultima.file.readAsBytes()) == getCrc32(await f.readAsBytes())) return;
      }
      final m = motivo.replaceAll(RegExp(r'[\\/:*?"<>|~]'), '');
      await f.copy(p.join(d.path, '${DateTime.now().millisecondsSinceEpoch}~$m${p.extension(file)}'));
      for (final c in (await copieDiSicurezza(file)).skip(5)) {
        await c.file.delete();
      }
    } catch (_) {}
  }

  Future<List<({File file, DateTime data, String motivo})>> copieDiSicurezza(String file) async {
    final d = Directory(p.join((await _cartellaDati()).path, 'copie di sicurezza', file));
    if (!await d.exists()) return [];
    final out = <({File file, DateTime data, String motivo})>[];
    await for (final f in d.list()) {
      if (f is! File) continue;
      final nome = p.basenameWithoutExtension(f.path);
      final parti = nome.split('~');
      final ms = int.tryParse(parti.first);
      if (ms == null) continue;
      out.add((file: f, data: DateTime.fromMillisecondsSinceEpoch(ms), motivo: parti.length > 1 ? parti.sublist(1).join('~') : ''));
    }
    out.sort((a, b) => b.data.compareTo(a.data));
    return out;
  }

  /// Rimette una copia di sicurezza al posto dello spartito (quello attuale diventa a sua volta una copia).
  Future<void> recuperaCopia(Brano b, File copia) async {
    final f = File(p.join((await cartellaImportati()).path, b.file));
    await copiaDiSicurezza(b.file, motivo: 'prima del recupero');
    await copia.copy(f.path);
    b.modificato = DateTime.now();
    await _salva();
    notifyListeners();
  }

  // ---------------------------------------------------------------- correzione da rimettere
  /// True se lo spartito ha una correzione salvata ma il file non è quello che la correzione aveva scritto.
  Future<bool> correzioneDaRimettere(Brano b) async {
    if (b.correzione == null || !b.correggibile) return false;
    if (!await (await Composizioni.istanza.file(b.correzione!)).exists()) return false;
    final f = File(p.join((await cartellaImportati()).path, b.file));
    if (!await f.exists()) return false;
    return b.correzioneImpronta == null || getCrc32(await f.readAsBytes()) != b.correzioneImpronta;
  }

  /// Lo spartito attuale va bene così: non lo si chiede più.
  Future<void> tieniSpartito(Brano b) async {
    final f = File(p.join((await cartellaImportati()).path, b.file));
    if (!await f.exists()) return;
    b.correzioneImpronta = getCrc32(await f.readAsBytes());
    await _salva();
  }

  ({String? titolo, String? autore}) _leggiMetadati(List<int> bytes, String est) {
    try {
      String xml;
      if (est == '.mxl') {
        final arch = ZipDecoder().decodeBytes(bytes);
        String? radice;
        final container = arch.findFile('META-INF/container.xml');
        if (container != null) {
          final c = utf8.decode(container.content as List<int>, allowMalformed: true);
          radice = RegExp(r'full-path="([^"]+)"').firstMatch(c)?.group(1);
        }
        final f = radice != null
            ? arch.findFile(radice)
            : arch.files.firstWhere((f) => f.name.endsWith('.xml') && !f.name.startsWith('META-INF'));
        xml = utf8.decode(f!.content as List<int>, allowMalformed: true);
      } else {
        xml = utf8.decode(bytes, allowMalformed: true);
      }
      String? cerca(String re) {
        final m = RegExp(re, dotAll: !re.startsWith('^'), multiLine: true).firstMatch(xml);
        final v = m?.group(1)?.trim();
        return (v == null || v.isEmpty) ? null : _sistema(v);
      }

      return (
        titolo: cerca(r'^!!!OTL[^:\n]*:[ \t]*(.+)$') ?? cerca(r'<work-title>(.*?)</work-title>') ?? cerca(r'<movement-title>(.*?)</movement-title>') ?? cerca(r'<title[^>]*>([^<]+)</title>'),
        autore: cerca(r'<creator type="composer">(.*?)</creator>') ?? cerca(r'<persName role="composer">(.*?)</persName>') ?? cerca(r'^!!!COM[^:\n]*:[ \t]*(.+)$'),
      );
    } catch (_) {
      return (titolo: null, autore: null);
    }
  }

  String _sistema(String s) => s
      .replaceAll('&amp;', '&')
      .replaceAll('&apos;', "'")
      .replaceAll('&quot;', '"')
      .replaceAll(RegExp(r'\s+'), ' ');
}
