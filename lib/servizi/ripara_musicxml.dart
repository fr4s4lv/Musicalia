import 'dart:convert';
import 'dart:io';

/// Riparazione degli spartiti MusicXML che il programma di disegno (Verovio) legge male.
///
/// Le versioni del correttore precedenti al 14 dicembre 2026, e alcuni programmi esterni,
/// ripetono la trave (`<beam>`) su ogni nota di un accordo: Verovio apre allora una trave
/// dentro l'accordo e scarta buona parte delle note della battuta. La trave va solo sulla
/// prima nota dell'accordo: dalle note «chord» (in qualunque forma sia scritto il segno) si
/// tolgono le travi. Restituisce null se il testo non va cambiato.
String? riparaTravi(String xml) {
  if (!_accordo.hasMatch(xml)) return null;
  var cambiato = false;
  final out = xml.replaceAllMapped(_nota, (m) {
    final n = m.group(0)!;
    if (!_accordo.hasMatch(n) || !n.contains('<beam')) return n;
    cambiato = true;
    return n.replaceAll(_trave, '');
  });
  return cambiato ? out : null;
}

final _nota = RegExp(r'<note\b[^>]*>[\s\S]*?</note>');
final _accordo = RegExp(r'<chord\s*/>|<chord\s*>\s*</chord>');
final _trave = RegExp(r'<beam\b[^>]*>[^<]*</beam>\s*');

bool _musicxml(String percorso) {
  final e = percorso.toLowerCase();
  return e.endsWith('.musicxml') || e.endsWith('.xml');
}

/// Ripara il file sul posto; true se è stato cambiato.
Future<bool> riparaFile(String percorso) async {
  if (!_musicxml(percorso)) return false;
  final f = File(percorso);
  if (!await f.exists()) return false;
  try {
    final testo = utf8.decode(await f.readAsBytes(), allowMalformed: true);
    final nuovo = riparaTravi(testo);
    if (nuovo == null) return false;
    final tmp = File('$percorso.riparazione');
    await tmp.writeAsString(nuovo);
    await tmp.rename(percorso);
    return true;
  } catch (_) {
    return false;
  }
}
