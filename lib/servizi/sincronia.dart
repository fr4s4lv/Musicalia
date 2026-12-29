import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:cartella_condivisa/cartella_condivisa.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import 'biblioteca.dart';
import 'composizioni.dart';
import 'ripara_musicxml.dart';

/// Una voce della cartella condivisa.
class VoceRemota {
  VoceRemota(this.nome, this.dimensione, this.modificato);
  final String nome;
  final int dimensione;
  final int modificato; // millisecondi
  String get firma => '$dimensione:$modificato';
}

/// Accesso alla cartella condivisa: su iPhone, iPad e Android con il selettore del sistema (accesso permanente),
/// su Mac e Windows con un normale percorso (iCloud Drive, OneDrive, Google Drive per desktop…).
abstract class Cartella {
  Future<List<VoceRemota>> elenca(String dir);
  Future<bool> scarica(String rel, String dest);
  Future<void> carica(String src, String rel);
  Future<void> rimuovi(String rel);
}

class _CartellaNativa implements Cartella {
  @override
  Future<List<VoceRemota>> elenca(String dir) async => [
        for (final v in await CartellaCondivisaNativa.elenca(dir))
          if (v['cartella'] != true) VoceRemota(v['nome'] as String, (v['dimensione'] as num).toInt(), (v['modificato'] as num).toInt()),
      ];
  @override
  Future<bool> scarica(String rel, String dest) => CartellaCondivisaNativa.scarica(rel, dest);
  @override
  Future<void> carica(String src, String rel) => CartellaCondivisaNativa.carica(src, rel);
  @override
  Future<void> rimuovi(String rel) => CartellaCondivisaNativa.rimuovi(rel);
}

class _CartellaLocale implements Cartella {
  _CartellaLocale(this.radice);
  final String radice;
  String _p(String rel) => p.joinAll([radice, ...rel.split('/').where((x) => x.isNotEmpty && x != '..' && x != '.')]);

  @override
  Future<List<VoceRemota>> elenca(String dir) async {
    final d = Directory(_p(dir));
    if (!await d.exists()) return [];
    final out = <VoceRemota>[];
    await for (final f in d.list()) {
      if (f is! File) continue;
      var nome = p.basename(f.path);
      if (nome.startsWith('.') && nome.endsWith('.icloud')) {
        nome = nome.substring(1, nome.length - 7);
      } else if (nome.startsWith('.') || nome.endsWith('.tmp')) {
        continue;
      }
      final st = await f.stat();
      out.add(VoceRemota(nome, st.size, st.modified.millisecondsSinceEpoch));
    }
    return out;
  }

  @override
  Future<bool> scarica(String rel, String dest) async {
    final f = File(_p(rel));
    if (!await f.exists()) return false;
    await Directory(p.dirname(dest)).create(recursive: true);
    await f.copy(dest);
    return true;
  }

  @override
  Future<void> carica(String src, String rel) async {
    final dest = File(_p(rel));
    await dest.parent.create(recursive: true);
    final tmp = File('${dest.path}.tmp');
    await File(src).copy(tmp.path);
    await tmp.rename(dest.path);
  }

  @override
  Future<void> rimuovi(String rel) async {
    final f = File(_p(rel));
    if (await f.exists()) await f.delete();
  }
}

/// Sincronizzazione di spartiti importati (con i PDF originali) e composizioni
/// attraverso una cartella condivisa. Ogni dispositivo ricorda com'erano le cose
/// all'ultima sincronizzazione: così sa chi ha cambiato, aggiunto o eliminato cosa.
///
/// Nella cartella: spartiti/<file>, spartiti/<file>.info.json (titolo, autore…),
/// spartiti/<originale>.pdf, composizioni/<id>.json.
class Sincronia {
  Sincronia._();
  static final Sincronia istanza = Sincronia._();

  final nomeCartella = ValueNotifier<String?>(null);
  final inCorso = ValueNotifier<bool>(false);
  final ultima = ValueNotifier<DateTime?>(null);
  final errore = ValueNotifier<String?>(null);

  String? _percorso; // Mac e Windows
  Map<String, dynamic> _stato = {};
  Timer? _attesa;
  bool _ancora = false;
  bool _applicando = false;

  /// Cartella scelta e letta attraverso il sistema, invece che con un percorso.
  bool get nativa => Platform.isIOS || Platform.isAndroid;
  bool get collegata => nomeCartella.value != null;

  Future<File> get _fileStato async {
    final d = Directory(p.join((await getApplicationSupportDirectory()).path, 'Musicalia'));
    if (!await d.exists()) await d.create(recursive: true);
    return File(p.join(d.path, 'sincronia.json'));
  }

  Future<void> _salvaStato() async {
    try {
      await (await _fileStato).writeAsString(jsonEncode({
        'percorso': _percorso,
        'stato': _stato,
        'ultima': ultima.value?.toIso8601String(),
      }));
    } catch (_) {}
  }

  Cartella? get _cartella {
    if (!collegata) return null;
    if (nativa) return _CartellaNativa();
    return _percorso == null ? null : _CartellaLocale(_percorso!);
  }

  /// All'avvio: ricorda la cartella e sincronizza; poi a ogni modifica.
  Future<void> avvio() async {
    try {
      final f = await _fileStato;
      if (await f.exists()) {
        final j = jsonDecode(await f.readAsString()) as Map<String, dynamic>;
        _percorso = j['percorso'] as String?;
        _stato = Map<String, dynamic>.from(j['stato'] as Map? ?? {});
        ultima.value = DateTime.tryParse(j['ultima'] as String? ?? '');
      }
      if (nativa) {
        nomeCartella.value = await CartellaCondivisaNativa.nome();
      } else if (_percorso != null && await Directory(_percorso!).exists()) {
        nomeCartella.value = p.basename(_percorso!);
      }
    } catch (_) {}
    Biblioteca.istanza.addListener(_cambiato);
    Composizioni.istanza.addListener(_cambiato);
    if (collegata) unawaited(sincronizza());
  }

  void _cambiato() {
    if (_applicando || !collegata) return;
    _attesa?.cancel();
    _attesa = Timer(const Duration(seconds: 4), sincronizza);
  }

  /// Scelta della cartella; restituisce false se annullata.
  Future<bool> scegli() async {
    String? nome;
    if (nativa) {
      nome = await CartellaCondivisaNativa.scegli();
    } else {
      final d = await FilePicker.platform.getDirectoryPath(dialogTitle: 'Cartella condivisa di Musicalia');
      if (d != null) {
        _percorso = d;
        nome = p.basename(d);
      }
    }
    if (nome == null) return false;
    _stato = {}; // nuova cartella: si confronta tutto da capo
    nomeCartella.value = nome;
    await _salvaStato();
    unawaited(sincronizza());
    return true;
  }

  Future<void> scollega() async {
    if (nativa) await CartellaCondivisaNativa.scollega();
    _percorso = null;
    _stato = {};
    nomeCartella.value = null;
    ultima.value = null;
    errore.value = null;
    await _salvaStato();
  }

  // ---- firme

  /// Impronta FNV-1a (64 bit) di un testo: confronta i metadati senza dipendere dall'ora del file.
  static String _impronta(String s) {
    var h = 0xcbf29ce484222325;
    for (final c in utf8.encode(s)) {
      h ^= c;
      h = (h * 0x100000001b3) & 0xFFFFFFFFFFFFFFFF;
    }
    return h.toRadixString(16);
  }

  static String _infoJson(Brano b) => const JsonEncoder.withIndent(' ').convert(Biblioteca.istanza.metadati(b));

  // ---- sincronizzazione

  Future<void> sincronizza() async {
    final c = _cartella;
    if (c == null) return;
    if (inCorso.value) {
      _ancora = true;
      return;
    }
    inCorso.value = true;
    errore.value = null;
    try {
      do {
        _ancora = false;
        await _passata(c);
      } while (_ancora);
      ultima.value = DateTime.now();
    } catch (e) {
      errore.value = '$e'.replaceFirst('PlatformException', '').replaceAll(RegExp(r'^\(|\)$'), '');
    } finally {
      inCorso.value = false;
      await _salvaStato();
    }
  }

  Future<Directory> _tmp() async {
    final d = Directory(p.join((await getTemporaryDirectory()).path, 'musicalia-sincronia'));
    if (!await d.exists()) await d.create(recursive: true);
    return d;
  }

  Future<void> _passata(Cartella c) async {
    final bib = Biblioteca.istanza;
    final comp = Composizioni.istanza;
    final dirBrani = (await bib.cartellaImportati()).path;
    final dirComp = (await comp.cartella()).path;
    final tmp = await _tmp();

    // ---------------- spartiti ----------------
    final remoti = {for (final v in await c.elenca('spartiti')) v.nome: v};
    // cartella vuota ma prima piena: quasi certamente non raggiungibile (rete, servizio cloud non pronto).
    // Meglio fermarsi che scambiarlo per «eliminato tutto altrove».
    final c1 = await c.elenca('composizioni');
    if (remoti.isEmpty && c1.isEmpty && _stato.values.any((v) => v is Map && v['r'] != null)) {
      throw 'cartella condivisa vuota o non raggiungibile: nessuna modifica fatta';
    }
    final locali = {for (final b in bib.importati) b.file: b};
    final chiavi = <String>{
      ...locali.keys,
      for (final n in remoti.keys)
        if (n.endsWith('.info.json')) n.substring(0, n.length - '.info.json'.length),
      for (final k in _stato.keys)
        if (k.startsWith('s:')) k.substring(2),
    };
    for (final file in chiavi) {
      final k = 's:$file';
      final b = locali[file];
      final infoRemota = remoti['$file.info.json'];
      final l = b == null ? null : _impronta(_infoJson(b));
      final r = infoRemota?.firma;
      final st = _stato[k] as Map?;
      final cambioL = l != null && (st == null || st['l'] != l);
      final cambioR = r != null && (st == null || st['r'] != r);

      // scarica lo spartito (riparato) solo se è arrivato per intero: la cartella del servizio
      // cloud può annunciare il file prima di averlo copiato tutto
      Future<bool> scaricaSpartito() async {
        final remoto = remoti[file];
        if (remoto == null || remoto.dimensione <= 0) return false;
        final arrivo = File(p.join(tmp.path, 'spartito-ricevuto${p.extension(file)}'));
        if (!await c.scarica('spartiti/$file', arrivo.path)) return false;
        final dim = await arrivo.length();
        if (dim < remoto.dimensione) {
          await arrivo.delete();
          return false;
        }
        await riparaFile(arrivo.path);
        // la versione di questo dispositivo resta fra le copie di sicurezza
        await bib.copiaDiSicurezza(file, motivo: 'prima della sincronizzazione');
        await arrivo.copy(p.join(dirBrani, file));
        await arrivo.delete();
        return true;
      }

      Future<void> invia() async {
        // prima il file (che cambia con le correzioni e le nuove letture), poi la scheda che lo annuncia;
        // il PDF originale invece non cambia
        await c.carica(p.join(dirBrani, file), 'spartiti/$file');
        final o = b!.originale;
        if (o != null && !remoti.containsKey(o) && await File(p.join(dirBrani, o)).exists()) {
          await c.carica(p.join(dirBrani, o), 'spartiti/$o');
        }
        final info = File(p.join(tmp.path, 'info.json'));
        await info.writeAsString(_infoJson(b));
        await c.carica(info.path, 'spartiti/$file.info.json');
      }

      Future<void> ricevi() async {
        final info = File(p.join(tmp.path, 'info-ricevuta.json'));
        if (!await c.scarica('spartiti/$file.info.json', info.path)) return;
        final j = jsonDecode(await info.readAsString()) as Map<String, dynamic>;
        if (b != null && cambioL) {
          // cambiato da entrambe le parti: vince la modifica più recente
          final suo = DateTime.tryParse(j['modificato'] as String? ?? '') ?? DateTime(2000);
          if (!suo.isAfter(b.modificato)) {
            await invia();
            return;
          }
        }
        // lo spartito si riscarica sempre: può essere stato corretto o riletto sull'altro dispositivo
        if (!await scaricaSpartito() && !await File(p.join(dirBrani, file)).exists()) {
          return; // file non ancora arrivato
        }
        final o = j['originale'] as String?;
        if (o != null && !await File(p.join(dirBrani, o)).exists()) {
          await c.scarica('spartiti/$o', p.join(dirBrani, o));
        }
        _applicando = true;
        try {
          await bib.daSincronia(j);
        } finally {
          _applicando = false;
        }
      }

      if (b != null && infoRemota == null) {
        if (st == null || cambioL) {
          await invia();
        } else {
          // eliminato su un altro dispositivo
          _applicando = true;
          try {
            await bib.eliminatoAltrove(file);
          } finally {
            _applicando = false;
          }
          _stato.remove(k);
          continue;
        }
      } else if (b == null && infoRemota != null) {
        if (st == null || cambioR) {
          await ricevi();
        } else {
          // eliminato qui: lo si toglie anche dalla cartella
          await c.rimuovi('spartiti/$file.info.json');
          await c.rimuovi('spartiti/$file');
          final o = file.contains('.') ? '${file.substring(0, file.lastIndexOf('.'))}.pdf' : null;
          if (o != null && remoti.containsKey(o)) await c.rimuovi('spartiti/$o');
          _stato.remove(k);
          continue;
        }
      } else if (b != null && infoRemota != null) {
        if (cambioR) {
          await ricevi();
        } else if (cambioL) {
          await invia();
        } else if (st != null && st['f'] != null && st['fl'] != null) {
          // la scheda non è cambiata, ma uno dei due file sì: se è cambiato solo quello nella cartella
          // lo si scarica, se solo quello di qui lo si invia; se sono cambiati entrambi vince il più
          // recente (l'altro resta fra le copie di sicurezza). La prima volta non si tocca nulla.
          final remoto = remoti[file];
          final locale = File(p.join(dirBrani, file));
          if (remoto != null && await locale.exists()) {
            final mtimeL = (await locale.lastModified()).millisecondsSinceEpoch;
            final firmaL = '${await locale.length()}:$mtimeL';
            final remCambiato = st['f'] != remoto.firma;
            final locCambiato = st['fl'] != firmaL;
            if (remCambiato && (!locCambiato || remoto.modificato > mtimeL)) {
              await scaricaSpartito();
            } else if (locCambiato) {
              await c.carica(locale.path, 'spartiti/$file');
            }
          }
        }
      } else {
        _stato.remove(k);
        continue;
      }
      _stato[k] = {'l': null, 'r': null}; // completato sotto, con le firme aggiornate
    }

    // ---------------- composizioni ----------------
    final remComp = {for (final v in c1) if (v.nome.endsWith('.json')) v.nome: v};
    final locComp = <String, File>{};
    await for (final f in Directory(dirComp).list()) {
      if (f is File && f.path.endsWith('.json')) locComp[p.basename(f.path)] = f;
    }
    final firmaLocale = <String, String>{};
    for (final e in locComp.entries) {
      final st = await e.value.stat();
      firmaLocale[e.key] = '${st.size}:${st.modified.millisecondsSinceEpoch}';
    }
    var compCambiate = false;
    final chiaviComp = <String>{...locComp.keys, ...remComp.keys, for (final k in _stato.keys) if (k.startsWith('c:')) k.substring(2)};
    for (final nome in chiaviComp) {
      final k = 'c:$nome';
      final l = firmaLocale[nome];
      final r = remComp[nome];
      final st = _stato[k] as Map?;
      final cambioL = l != null && (st == null || st['l'] != l);
      final cambioR = r != null && (st == null || st['r'] != r.firma);
      final locale = p.join(dirComp, nome);
      if (l != null && r == null) {
        if (st == null || cambioL) {
          await c.carica(locale, 'composizioni/$nome');
        } else {
          await File(locale).delete();
          compCambiate = true;
          _stato.remove(k);
          continue;
        }
      } else if (l == null && r != null) {
        if (st == null || cambioR) {
          await c.scarica('composizioni/$nome', locale);
          compCambiate = true;
        } else {
          await c.rimuovi('composizioni/$nome');
          _stato.remove(k);
          continue;
        }
      } else if (l != null && r != null) {
        if (cambioR && (!cambioL || r.modificato > (await File(locale).lastModified()).millisecondsSinceEpoch)) {
          await c.scarica('composizioni/$nome', locale);
          compCambiate = true;
        } else if (cambioL) {
          await c.carica(locale, 'composizioni/$nome');
        }
      } else {
        _stato.remove(k);
        continue;
      }
      _stato[k] = {'l': null, 'r': null};
    }
    if (compCambiate) {
      _applicando = true;
      try {
        await comp.carica();
      } finally {
        _applicando = false;
      }
    }

    // ---------------- firme aggiornate ----------------
    final rem2 = {for (final v in await c.elenca('spartiti')) v.nome: v};
    for (final b in bib.importati) {
      if (_stato.containsKey('s:${b.file}')) {
        final locale = File(p.join(dirBrani, b.file));
        final firmaL = await locale.exists() ? '${await locale.length()}:${(await locale.lastModified()).millisecondsSinceEpoch}' : null;
        _stato['s:${b.file}'] = {
          'l': _impronta(_infoJson(b)),
          'r': rem2['${b.file}.info.json']?.firma,
          'f': rem2[b.file]?.firma,
          'fl': firmaL,
        };
      }
    }
    final remc2 = {for (final v in await c.elenca('composizioni')) v.nome: v};
    await for (final f in Directory(dirComp).list()) {
      if (f is! File || !f.path.endsWith('.json')) continue;
      final nome = p.basename(f.path);
      if (!_stato.containsKey('c:$nome')) continue;
      final st = await f.stat();
      _stato['c:$nome'] = {'l': '${st.size}:${st.modified.millisecondsSinceEpoch}', 'r': remc2[nome]?.firma};
    }
    _stato.removeWhere((k, v) => v is Map && v['l'] == null && v['r'] == null);
  }
}
