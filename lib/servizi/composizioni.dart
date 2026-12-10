import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

class Composizione {
  Composizione({required this.id, required this.titolo, this.autore = '', required this.modificata});
  final String id;
  final String titolo;
  final String autore;
  final DateTime modificata;
}

/// Archivio delle composizioni scritte nella sezione Scrittura (file JSON).
class Composizioni extends ChangeNotifier {
  Composizioni._();
  static final Composizioni istanza = Composizioni._();

  final List<Composizione> elenco = [];

  Future<Directory> cartella() async {
    final d = Directory(p.join((await getApplicationSupportDirectory()).path, 'Musicalia', 'composizioni'));
    if (!await d.exists()) await d.create(recursive: true);
    return d;
  }

  Future<File> file(String id) async => File(p.join((await cartella()).path, '$id.json'));

  Future<void> carica() async {
    final d = await cartella();
    final nuove = <Composizione>[];
    await for (final f in d.list()) {
      if (f is! File || !f.path.endsWith('.json')) continue;
      try {
        final j = jsonDecode(await f.readAsString()) as Map<String, dynamic>;
        nuove.add(Composizione(
          id: p.basenameWithoutExtension(f.path),
          titolo: (j['titolo'] as String?) ?? 'Senza titolo',
          autore: (j['autore'] as String?) ?? '',
          modificata: await f.lastModified(),
        ));
      } catch (_) {/* file illeggibile: lo si ignora */}
    }
    nuove.sort((a, b) => b.modificata.compareTo(a.modificata));
    elenco
      ..clear()
      ..addAll(nuove);
    notifyListeners();
  }

  String nuovoId() {
    final r = Random();
    return 'c${DateTime.now().millisecondsSinceEpoch.toRadixString(36)}${r.nextInt(1 << 20).toRadixString(36)}';
  }

  Future<void> salva(String id, String json) async {
    if (!RegExp(r'^[A-Za-z0-9_-]+$').hasMatch(id)) return;
    await (await file(id)).writeAsString(json);
    await carica();
  }

  Future<void> elimina(String id) async {
    final f = await file(id);
    if (await f.exists()) await f.delete();
    await carica();
  }

  Future<String> duplica(String id) async {
    final f = await file(id);
    final j = jsonDecode(await f.readAsString()) as Map<String, dynamic>;
    j['titolo'] = '${j['titolo'] ?? 'Senza titolo'} (copia)';
    final nuovo = nuovoId();
    await salva(nuovo, jsonEncode(j));
    return nuovo;
  }

  /// Importa un file .musicalia esportato in precedenza.
  Future<String> importa(String percorso) async {
    final testo = await File(percorso).readAsString();
    final j = jsonDecode(testo) as Map<String, dynamic>;
    if (j['battute'] == null || j['righi'] == null) throw const FormatException('formato');
    final nuovo = nuovoId();
    await salva(nuovo, testo);
    return nuovo;
  }
}

/// Punteggi dell'esercitazione di lettura.
class RecordLettura {
  static Future<File> _file() async {
    final d = Directory(p.join((await getApplicationSupportDirectory()).path, 'Musicalia'));
    if (!await d.exists()) await d.create(recursive: true);
    return File(p.join(d.path, 'lettura.json'));
  }

  static Future<String?> leggi() async {
    final f = await _file();
    return await f.exists() ? f.readAsString() : null;
  }

  static Future<void> scrivi(String json) async => (await _file()).writeAsString(json);
}
