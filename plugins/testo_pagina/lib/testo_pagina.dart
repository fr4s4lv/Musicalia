import 'package:flutter/services.dart';

/// Righe di testo di un'immagine: {testo, x, y, w, h} in pixel, origine in alto a sinistra.
class TestoPagina {
  static const _c = MethodChannel('musicalia/testo_pagina');

  static Future<List<Map<String, dynamic>>> leggi(String percorso) async {
    final r = await _c.invokeListMethod<Map>('leggi', {'percorso': percorso});
    return (r ?? []).map((e) => Map<String, dynamic>.from(e)).toList();
  }
}
