import 'dart:convert';
import 'dart:io';

import 'package:xml/xml.dart';

/// Memoria delle correzioni: le battute lette male e poi corrette a mano.
///
/// Quando si salva la correzione di uno spartito riconosciuto da PDF, si confronta la lettura
/// originale con la versione corretta: per ogni battuta cambiata si ricorda «letta così →
/// giusta così». Alle letture successive (sul computer e su iPhone/iPad) una battuta letta
/// esattamente in uno di quei modi riceve la correzione (omr/memoria.py) e viene segnalata
/// da controllare. Tutto resta sul dispositivo.
///
/// La chiave è il contenuto musicale della battuta (rigo, istante, altezza, durata di ogni nota):
/// stesso calcolo di `contenuto()` in omr/memoria.py.
class MemoriaCorrezioni {
  MemoriaCorrezioni._();
  static final MemoriaCorrezioni istanza = MemoriaCorrezioni._();

  static const massimo = 3000;
  static const minimoNote = 4;

  late File _file;
  bool _pronta = false;

  void imposta(File f) {
    _file = f;
    _pronta = true;
  }

  File? get file => _pronta ? _file : null;

  Future<List<Map<String, dynamic>>> _voci() async {
    if (!_pronta || !await _file.exists()) return [];
    try {
      final d = jsonDecode(await _file.readAsString()) as Map<String, dynamic>;
      return (d['voci'] as List? ?? []).cast<Map<String, dynamic>>();
    } catch (_) {
      return [];
    }
  }

  Future<int> quante() async => (await _voci()).length;

  /// Contenuto del file da passare alla lettura su iPhone e iPad.
  Future<String> testo() async => _pronta && await _file.exists() ? await _file.readAsString() : '';

  Future<void> dimentica() async {
    if (_pronta && await _file.exists()) await _file.delete();
  }

  // ------------------------------------------------------------------ contenuto di una battuta
  static int _int(XmlElement el, String tag, [int pred = 0]) {
    final x = el.getElement(tag)?.innerText.trim();
    if (x == null || x.isEmpty) return pred;
    return double.tryParse(x)?.toInt() ?? pred;
  }

  static int _mcd(int a, int b) {
    a = a.abs();
    b = b.abs();
    while (b != 0) {
      final t = a % b;
      a = b;
      b = t;
    }
    return a == 0 ? 1 : a;
  }

  /// Come str(Fraction(n, d)) in Python.
  static String _frazione(int n, int d) {
    if (d < 0) {
      n = -n;
      d = -d;
    }
    final g = _mcd(n, d);
    n ~/= g;
    d ~/= g;
    return d == 1 ? '$n' : '$n/$d';
  }

  static String _altezza(XmlElement nota) {
    final p = nota.getElement('pitch');
    if (p != null) return '${p.getElement('step')?.innerText.trim() ?? 'C'}${_int(p, 'alter')}${_int(p, 'octave', 4)}';
    final u = nota.getElement('unpitched');
    if (u != null) return 'u${u.getElement('display-step')?.innerText.trim() ?? 'C'}${_int(u, 'display-octave', 4)}';
    return 'r';
  }

  static String contenuto(XmlElement mis, int div) {
    final voci = <String>[];
    var pos = 0, inizio = 0;
    for (final el in mis.childElements) {
      switch (el.name.local) {
        case 'backup':
          pos -= _int(el, 'duration');
        case 'forward':
          pos += _int(el, 'duration');
        case 'note':
          if (el.getElement('grace') != null) continue;
          final d = _int(el, 'duration');
          if (el.getElement('chord') == null) {
            inizio = pos;
            pos += d;
          }
          final staff = el.getElement('staff')?.innerText.trim();
          voci.add('${staff == null || staff.isEmpty ? '1' : staff}|${_frazione(inizio, div)}|${_altezza(el)}|${_frazione(d, div)}');
      }
    }
    voci.sort();
    return voci.join(' ');
  }

  /// Battute di ogni parte, con le divisioni in vigore.
  static List<List<({XmlElement mis, int div, String chiave})>> _battute(XmlDocument doc) {
    final out = <List<({XmlElement mis, int div, String chiave})>>[];
    for (final parte in doc.findAllElements('part')) {
      var div = 1;
      final lista = <({XmlElement mis, int div, String chiave})>[];
      for (final mis in parte.findElements('measure')) {
        for (final a in mis.findElements('attributes')) {
          final d = _int(a, 'divisions', div);
          if (d > 0) div = d;
        }
        lista.add((mis: mis, div: div, chiave: contenuto(mis, div)));
      }
      out.add(lista);
    }
    return out;
  }

  /// Coppie (battuta letta, battuta corretta) che differiscono, allineando le due versioni
  /// sulle battute rimaste uguali.
  static List<(int, int)> _coppieCambiate(List<String> a, List<String> b) {
    final n = a.length, m = b.length;
    final l = List.generate(n + 1, (_) => List.filled(m + 1, 0));
    for (var i = n - 1; i >= 0; i--) {
      for (var j = m - 1; j >= 0; j--) {
        l[i][j] = a[i] == b[j] ? l[i + 1][j + 1] + 1 : (l[i + 1][j] > l[i][j + 1] ? l[i + 1][j] : l[i][j + 1]);
      }
    }
    final ancore = <(int, int)>[];
    var i = 0, j = 0;
    while (i < n && j < m) {
      if (a[i] == b[j]) {
        ancore.add((i, j));
        i++;
        j++;
      } else if (l[i + 1][j] >= l[i][j + 1]) {
        i++;
      } else {
        j++;
      }
    }
    ancore.add((n, m));
    final coppie = <(int, int)>[];
    var pi = -1, pj = -1;
    for (final (ai, aj) in ancore) {
      // fra due battute uguali: tante battute da una parte quante dall'altra -> cambiate una per una
      if (ai - pi == aj - pj) {
        for (var k = 1; k < ai - pi; k++) {
          coppie.add((pi + k, pj + k));
        }
      }
      pi = ai;
      pj = aj;
    }
    return coppie;
  }

  /// Impara dalle differenze fra la lettura originale e la versione corretta. Ritorna quante battute.
  Future<int> impara(String letta, String corretta) async {
    if (!_pronta) return 0;
    final XmlDocument da, a;
    try {
      da = XmlDocument.parse(letta);
      a = XmlDocument.parse(corretta);
    } catch (_) {
      return 0;
    }
    final bl = _battute(da), bc = _battute(a);
    if (bl.length != bc.length) return 0;
    final voci = await _voci();
    final indice = {for (var k = 0; k < voci.length; k++) voci[k]['k'] as String: k};
    var nuove = 0;
    for (var ip = 0; ip < bl.length; ip++) {
      final coppie = _coppieCambiate([for (final x in bl[ip]) x.chiave], [for (final x in bc[ip]) x.chiave]);
      for (final (i, j) in coppie) {
        final l = bl[ip][i], c = bc[ip][j];
        final note = l.chiave.split(' ').where((t) => t.isNotEmpty && !t.contains('|r|')).length;
        if (note < minimoNote || c.chiave.isEmpty) continue;
        final xml = c.mis.childElements
            .where((e) => e.name.local != 'attributes' && e.name.local != 'print')
            .map((e) => e.toXmlString())
            .join();
        final voce = {'k': l.chiave, 'xml': xml, 'div': c.div, 'quando': DateTime.now().toIso8601String()};
        final k = indice[l.chiave];
        if (k != null) {
          voci[k] = voce;
        } else {
          indice[l.chiave] = voci.length;
          voci.add(voce);
        }
        nuove++;
      }
    }
    if (nuove == 0) return 0;
    final tenute = voci.length > massimo ? voci.sublist(voci.length - massimo) : voci;
    await _file.parent.create(recursive: true);
    await _file.writeAsString(jsonEncode({'versione': 1, 'voci': tenute}));
    return nuove;
  }
}
