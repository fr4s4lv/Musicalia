import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart';

/// File che il sistema chiede di aprire con Musicalia («Apri con», Condividi, doppio clic,
/// argomenti della riga di comando su Windows). I file arrivano già copiati in una cartella
/// temporanea dell'app, quindi si possono leggere senza permessi particolari.
class ApriFile {
  ApriFile._();
  static final ApriFile istanza = ApriFile._();

  static const _c = MethodChannel('musicalia/apri_file');
  final _flusso = StreamController<List<String>>.broadcast();
  bool _avviato = false;

  /// Percorsi da aprire, a gruppi.
  Stream<List<String>> get file => _flusso.stream;

  /// File arrivati per altre vie (per esempio da un secondo avvio dell'app su Windows).
  void consegna(List<String> percorsi) {
    if (percorsi.isNotEmpty) _flusso.add(percorsi);
  }

  /// Su Windows, se Musicalia è già aperta, le passa i file e restituisce true
  /// (questo secondo avvio può allora chiudersi).
  static Future<bool> passaAllaPrima(List<String> argomenti) async {
    final file = argomenti.where((a) => !a.startsWith('-') && File(a).existsSync()).map((a) => File(a).absolute.path).toList();
    if (file.isEmpty) return false;
    try {
      final c = HttpClient()..connectionTimeout = const Duration(milliseconds: 800);
      final req = await c.post('127.0.0.1', 47317, '/apri');
      req.headers.set('X-Musicalia', '1');
      req.headers.contentType = ContentType.json;
      req.write(jsonEncode(file));
      final r = await req.close().timeout(const Duration(seconds: 2));
      c.close();
      return r.statusCode == 200;
    } catch (_) {
      return false;
    }
  }

  /// Da chiamare una volta, quando l'interfaccia è pronta: consegna anche i file
  /// con cui l'app è stata avviata.
  Future<List<String>> avvia({List<String> argomenti = const []}) async {
    if (_avviato) return const [];
    _avviato = true;
    if (Platform.isIOS || Platform.isMacOS || Platform.isAndroid) {
      _c.setMethodCallHandler((call) async {
        if (call.method == 'file') {
          final l = (call.arguments as List).cast<String>();
          if (l.isNotEmpty) _flusso.add(l);
        }
      });
      try {
        final r = await _c.invokeListMethod<String>('iniziali');
        return r ?? const [];
      } on MissingPluginException {
        return const [];
      }
    }
    return argomenti.where((a) => !a.startsWith('-') && File(a).existsSync()).toList();
  }
}
