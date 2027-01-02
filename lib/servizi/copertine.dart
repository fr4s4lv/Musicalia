import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter/foundation.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import 'biblioteca.dart';

/// Copertine dei brani: il primo rigo vero, disegnato dal motore di notazione (leggio o editor)
/// e conservato come immagine accanto ai dati dell'app.
class Copertine extends ChangeNotifier {
  Copertine._();
  static final Copertine istanza = Copertine._();

  Directory? _cartella;
  final Map<String, Uint8List?> _memoria = {};

  Future<Directory> _dir() async {
    if (_cartella != null) return _cartella!;
    final d = Directory(p.join((await getApplicationSupportDirectory()).path, 'Musicalia', 'copertine'));
    if (!await d.exists()) await d.create(recursive: true);
    return _cartella = d;
  }

  String _nome(Brano b) => '${b.importato ? 'i' : 'a'}-${base64Url.encode(utf8.encode(b.file)).replaceAll('=', '')}.png';

  Future<void> salva(Brano b, String pngBase64) async {
    try {
      final f = File(p.join((await _dir()).path, _nome(b)));
      final byte = base64Decode(pngBase64);
      await f.writeAsBytes(byte, flush: true);
      _memoria[b.file] = byte;
      notifyListeners();
    } catch (_) {/* resta il pentagramma decorativo */}
  }

  /// L'immagine della copertina, se c'è ed è aggiornata rispetto allo spartito.
  Future<Uint8List?> di(Brano b) async {
    if (_memoria.containsKey(b.file)) {
      final m = _memoria[b.file];
      if (m == null || !b.importato) return m;
    }
    try {
      final f = File(p.join((await _dir()).path, _nome(b)));
      if (!await f.exists()) return _memoria[b.file] = null;
      if (b.importato) {
        final spartito = File(p.join((await Biblioteca.istanza.cartellaImportati()).path, b.file));
        // spartito corretto dopo la copertina: va rifatta (alla prossima apertura o correzione)
        if (await spartito.exists() && (await spartito.lastModified()).isAfter((await f.lastModified()).add(const Duration(seconds: 2)))) {
          return _memoria[b.file] = null;
        }
      }
      return _memoria[b.file] = await f.readAsBytes();
    } catch (_) {
      return null;
    }
  }

  /// Dopo una correzione la copertina salvata non vale più finché non se ne riceve una nuova.
  void invalida(Brano b) {
    _memoria.remove(b.file);
    notifyListeners();
  }
}
