import 'dart:convert';
import 'dart:io';
import 'dart:isolate';
import 'dart:typed_data';

import 'package:archive/archive.dart';
import 'package:flutter/services.dart' show rootBundle;
import 'package:path/path.dart' as p;
import 'package:xml/xml.dart';

import 'biblioteca.dart';

/// Una nota (o pausa) dell'inizio del brano, per la copertina.
class NotaCopertina {
  const NotaCopertina({required this.grado, required this.tipo, this.pausa = false, this.accordo = false, this.alterazione = 0});

  /// Posizione diatonica (ottava × 7 + gradino: Do = 0 … Si = 6).
  final int grado;

  /// whole, half, quarter, eighth, 16th…
  final String tipo;
  final bool pausa;

  /// Suona insieme alla nota precedente.
  final bool accordo;

  /// −1 bemolle, +1 diesis, 0 nessuna alterazione scritta.
  final int alterazione;
}

/// Ciò che la biblioteca mostra di uno spartito senza aprirlo: l'inizio del primo rigo
/// e quante battute il riconoscimento ha segnalato da controllare.
class Anteprima {
  const Anteprima({required this.elementi, required this.chiave, required this.dubbie, required this.battute});

  /// Note e stanghette (null = stanghetta) del primo rigo, dall'inizio.
  final List<NotaCopertina?> elementi;

  /// 'G' (violino), 'F' (basso) o 'C' (contralto).
  final String chiave;
  final int dubbie;
  final int battute;

  static const vuota = Anteprima(elementi: [], chiave: 'G', dubbie: 0, battute: 0);
}

class Anteprime {
  Anteprime._();
  static final Anteprime istanza = Anteprime._();

  final Map<String, ({DateTime data, Future<Anteprima> anteprima})> _cache = {};

  Future<Anteprima> di(Brano b) async {
    if (!b.correggibile) return Anteprima.vuota;
    if (!b.importato) {
      final chiave = 'incluso:${b.file}';
      final c = _cache[chiave];
      if (c != null) return c.anteprima;
      final f = rootBundle.load('assets/brani/${b.file}').then((d) => _leggi(d.buffer.asUint8List(), b.file));
      _cache[chiave] = (data: DateTime(2000), anteprima: f);
      return f;
    }
    final percorso = p.join((await Biblioteca.istanza.cartellaImportati()).path, b.file);
    final file = File(percorso);
    if (!await file.exists()) return Anteprima.vuota;
    final data = await file.lastModified();
    final c = _cache[percorso];
    if (c != null && c.data == data) return c.anteprima;
    final f = file.readAsBytes().then((d) => _leggi(d, b.file));
    _cache[percorso] = (data: data, anteprima: f);
    return f;
  }

  static Future<Anteprima> _leggi(Uint8List dati, String nome) =>
      Isolate.run(() {
        try {
          return analizza(dati, nome);
        } catch (_) {
          return Anteprima.vuota;
        }
      });

  /// Legge MusicXML (anche compresso, .mxl) e ne ricava l'inizio del primo rigo.
  static Anteprima analizza(Uint8List dati, String nome) {
    String testo;
    if (p.extension(nome).toLowerCase() == '.mxl') {
      final zip = ZipDecoder().decodeBytes(dati);
      ArchiveFile? principale;
      final contenitore = zip.findFile('META-INF/container.xml');
      if (contenitore != null) {
        final c = XmlDocument.parse(_testo(contenitore.content as List<int>));
        final percorso = c.findAllElements('rootfile').firstOrNull?.getAttribute('full-path');
        if (percorso != null) principale = zip.findFile(percorso);
      }
      principale ??= zip.files.firstWhere((f) => f.isFile && !f.name.startsWith('META-INF') && f.name.toLowerCase().endsWith('xml'));
      testo = _testo(principale.content as List<int>);
    } else {
      testo = _testo(dati);
    }
    final doc = XmlDocument.parse(testo);
    final parte = doc.findAllElements('part').firstOrNull;
    if (parte == null) return Anteprima.vuota;
    final misure = parte.findElements('measure').toList();
    var dubbie = 0;
    for (final m in misure) {
      if ((m.getAttribute('musicalia-dubbio') ?? '').isNotEmpty || m.getAttribute('musicalia-memoria') == '1') dubbie++;
    }
    var chiave = 'G';
    var chiaveTrovata = false;
    final elementi = <NotaCopertina?>[];
    var note = 0;
    for (final m in misure) {
      if (!chiaveTrovata) {
        for (final c in m.findAllElements('clef')) {
          final numero = c.getAttribute('number');
          if (numero != null && numero != '1') continue;
          chiave = c.getElement('sign')?.innerText.trim() ?? 'G';
          chiaveTrovata = true;
          break;
        }
      }
      var voce1 = '';
      for (final n in m.findElements('note')) {
        final rigo = n.getElement('staff')?.innerText.trim();
        if (rigo != null && rigo != '1') continue;
        // una voce sola: la prima che compare nella battuta
        final voce = n.getElement('voice')?.innerText.trim() ?? '1';
        if (voce1.isEmpty) voce1 = voce;
        if (voce != voce1) continue;
        if (n.getElement('grace') != null) continue;
        final tipo = n.getElement('type')?.innerText.trim() ?? 'quarter';
        final accordo = n.getElement('chord') != null;
        final altezza = n.getElement('pitch');
        if (n.getElement('rest') != null || altezza == null) {
          if (!accordo) elementi.add(NotaCopertina(grado: 0, tipo: tipo, pausa: true));
        } else {
          const gradi = {'C': 0, 'D': 1, 'E': 2, 'F': 3, 'G': 4, 'A': 5, 'B': 6};
          final passo = gradi[altezza.getElement('step')?.innerText.trim()] ?? 0;
          final ottava = int.tryParse(altezza.getElement('octave')?.innerText.trim() ?? '') ?? 4;
          final acc = n.getElement('accidental')?.innerText.trim() ?? '';
          final alterazione = acc.contains('sharp') ? 1 : (acc.contains('flat') ? -1 : 0);
          elementi.add(NotaCopertina(grado: ottava * 7 + passo, tipo: tipo, accordo: accordo, alterazione: alterazione));
        }
        if (!accordo) note++;
      }
      elementi.add(null);
      if (note >= 9) break;
    }
    while (elementi.isNotEmpty && elementi.last == null) {
      elementi.removeLast();
    }
    return Anteprima(elementi: elementi, chiave: chiave, dubbie: dubbie, battute: misure.length);
  }

  static String _testo(List<int> byte) {
    var b = byte;
    if (b.length >= 3 && b[0] == 0xEF && b[1] == 0xBB && b[2] == 0xBF) b = b.sublist(3);
    return utf8.decode(b, allowMalformed: true);
  }
}
