import 'package:flutter/services.dart';

/// Accesso nativo (iOS e Android) alla cartella condivisa scelta con il selettore del sistema.
class CartellaCondivisaNativa {
  static const _c = MethodChannel('musicalia/cartella_condivisa');

  /// Mostra la scelta della cartella; restituisce il nome o null se annullato.
  static Future<String?> scegli() => _c.invokeMethod<String>('scegli');
  static Future<String?> nome() => _c.invokeMethod<String>('nome');
  static Future<void> scollega() => _c.invokeMethod('scollega');

  /// Voci della sottocartella: {nome, dimensione, modificato (ms), cartella, locale}.
  static Future<List<Map<String, dynamic>>> elenca(String dir) async {
    final r = await _c.invokeListMethod<Map>('elenca', {'dir': dir});
    return (r ?? []).map((e) => Map<String, dynamic>.from(e)).toList();
  }

  /// Copia un file della cartella in un percorso locale; false se non c'è.
  static Future<bool> scarica(String rel, String dest) async => (await _c.invokeMethod<bool>('scarica', {'rel': rel, 'dest': dest})) ?? false;
  static Future<void> carica(String src, String rel) => _c.invokeMethod('carica', {'src': src, 'rel': rel});
  static Future<void> rimuovi(String rel) => _c.invokeMethod('rimuovi', {'rel': rel});
}
