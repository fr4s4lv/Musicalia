import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:apri_file/apri_file.dart';

import 'package:flutter/services.dart' show rootBundle;
import 'package:path_provider/path_provider.dart';

import 'package:testo_pagina/testo_pagina.dart';

import 'motore_onnx.dart';
import 'package:path/path.dart' as p;

import 'biblioteca.dart';
import 'composizioni.dart';

/// Piccolo server HTTP su 127.0.0.1 che serve al leggio (WebView)
/// le pagine, i suoni e gli spartiti. Usare http invece di file://
/// permette al motore audio e a Verovio di funzionare uguale su
/// iOS, macOS, Windows e Android.
class ServerLocale {
  ServerLocale._();
  static final ServerLocale istanza = ServerLocale._();

  HttpServer? _server;
  int get porta => _server?.port ?? 0;
  String get base => 'http://127.0.0.1:$porta';

  static const _tipi = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.krn': 'text/plain; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.mp3': 'audio/mpeg',
    '.ttf': 'font/ttf',
    '.svg': 'image/svg+xml',
    '.xml': 'application/xml',
    '.musicxml': 'application/xml',
    '.mxl': 'application/octet-stream',
    '.mei': 'application/xml',
    '.pdf': 'application/pdf',
    '.wasm': 'application/wasm',
    '.zip': 'application/zip',
    '.whl': 'application/zip',
    '.onnx': 'application/octet-stream',
  };

  /// Cartella dei file temporanei serviti alle pagine (es. il PDF da leggere).
  static Future<Directory> cartellaLavoro() async {
    final d = Directory(p.join((await getTemporaryDirectory()).path, 'musicalia-lettura'));
    if (!await d.exists()) await d.create(recursive: true);
    return d;
  }

  /// Controlla che il server risponda; se il sistema lo ha chiuso (succede su iPhone
  /// e iPad quando l'app va in secondo piano) lo riavvia.
  Future<void> verifica() async {
    final s = _server;
    if (s == null) return avvia();
    try {
      final client = HttpClient()..connectionTimeout = const Duration(seconds: 2);
      final req = await client.getUrl(Uri.parse('$base/dati/strumenti.json'));
      final res = await req.close().timeout(const Duration(seconds: 3));
      await res.drain<void>();
      client.close(force: true);
      if (res.statusCode == 200) return;
    } catch (_) {/* non risponde */}
    try {
      await s.close(force: true);
    } catch (_) {}
    _server = null;
    await avvia();
  }

  Future<void> avvia() async {
    if (_server != null) return;
    // porta fissa, così i dati salvati dalle pagine (es. punteggi) restano tra un avvio e l'altro
    HttpServer s;
    try {
      s = await HttpServer.bind(InternetAddress.loopbackIPv4, 47317);
    } catch (_) {
      s = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    }
    _server = s;
    s.listen(_gestisci);
  }

  Future<void> _gestisci(HttpRequest req) async {
    final percorso = Uri.decodeComponent(req.uri.path);
    final r = req.response;
    try {
      if (percorso.contains('..')) throw const FileSystemException('percorso non valido');
      // testi di una pagina (titolo, tempo, diciture) con il riconoscimento del sistema
      // un secondo avvio dell'app (Windows, «Apri con») consegna i file a questa
      if (req.method == 'POST' && percorso == '/apri' && req.headers.value('X-Musicalia') == '1') {
        final testo = await utf8.decoder.bind(req).join();
        final lista = (jsonDecode(testo) as List).cast<String>();
        ApriFile.istanza.consegna(lista);
        r.statusCode = 200;
        await r.close();
        return;
      }
      if (req.method == 'POST' && percorso == '/ocr') {
        final corpo = BytesBuilder(copy: false);
        await for (final pezzo in req) {
          corpo.add(pezzo);
        }
        var righe = <Map<String, dynamic>>[];
        if (Platform.isIOS || Platform.isAndroid) {
          try {
            final f = File(p.join((await cartellaLavoro()).path, 'ocr-${DateTime.now().microsecondsSinceEpoch}.png'));
            await f.writeAsBytes(corpo.takeBytes());
            righe = await TestoPagina.leggi(f.path);
            await f.delete();
          } catch (_) {}
        }
        r.statusCode = 200;
        r.headers.set(HttpHeaders.contentTypeHeader, 'application/json; charset=utf-8');
        r.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
        r.write(jsonEncode({'righe': righe}));
        await r.close();
        return;
      }
      // calcoli dei modelli per la lettura dei PDF (iPhone, iPad e Android)
      if (req.method == 'POST' && percorso.startsWith('/onnx/')) {
        final corpo = BytesBuilder(copy: false);
        await for (final pezzo in req) {
          corpo.add(pezzo);
        }
        Uint8List risposta;
        try {
          if (percorso == '/onnx/libera') {
            await MotoreOnnx.istanza.libera();
            risposta = Uint8List(0);
          } else {
            risposta = await MotoreOnnx.istanza.esegui(corpo.takeBytes());
          }
        } catch (e) {
          r.statusCode = 500;
          r.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
          r.write('$e');
          await r.close();
          return;
        }
        r.statusCode = 200;
        r.headers.set(HttpHeaders.contentTypeHeader, 'application/octet-stream');
        r.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
        r.add(risposta);
        await r.close();
        return;
      }
      List<int>? dati;
      if (percorso.startsWith('/composizioni/')) {
        final nome = percorso.substring('/composizioni/'.length);
        final f = File(p.join((await Composizioni.istanza.cartella()).path, nome));
        if (await f.exists()) dati = await f.readAsBytes();
      } else if (percorso.startsWith('/lavoro/')) {
        final f = File(p.join((await cartellaLavoro()).path, percorso.substring('/lavoro/'.length)));
        if (await f.exists()) dati = await f.readAsBytes();
      } else if (percorso.startsWith('/brani/importati/')) {
        final nome = percorso.substring('/brani/importati/'.length);
        final cartella = await Biblioteca.istanza.cartellaImportati();
        final f = File(p.join(cartella.path, nome));
        if (await f.exists()) dati = await f.readAsBytes();
      } else {
        final asset = _asset(percorso);
        if (asset != null) {
          final bd = await rootBundle.load(asset);
          dati = bd.buffer.asUint8List(bd.offsetInBytes, bd.lengthInBytes);
        }
      }
      if (dati == null) {
        r.statusCode = HttpStatus.notFound;
      } else {
        r.headers.set(HttpHeaders.contentTypeHeader, _tipi[p.extension(percorso).toLowerCase()] ?? 'application/octet-stream');
        r.headers.set(HttpHeaders.cacheControlHeader, 'no-cache');
        // la lettura dei PDF usa più processori (WebAssembly a thread): pagina isolata
        if (percorso.startsWith('/app/lettura-pdf') || percorso.startsWith('/app/omr/') || percorso.startsWith('/app/pdfjs/') ||
            percorso.startsWith('/lavoro/') || (percorso.startsWith('/app/') && req.headers.value('sec-fetch-dest') == 'worker')) {
          r.headers.set('Cross-Origin-Opener-Policy', 'same-origin');
          r.headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
          r.headers.set('Cross-Origin-Resource-Policy', 'same-origin');
        }
        r.add(dati);
      }
    } catch (_) {
      r.statusCode = HttpStatus.notFound;
    }
    await r.close();
  }

  String? _asset(String percorso) {
    if (percorso.startsWith('/app/fonts/')) return 'assets/fonts/${percorso.substring(11)}';
    if (percorso.startsWith('/app/')) return 'assets/web/${percorso.substring(5)}';
    if (percorso.startsWith('/suoni/')) return 'assets/suoni/${percorso.substring(7)}';
    if (percorso.startsWith('/dati/')) return 'assets/dati/${percorso.substring(6)}';
    if (percorso.startsWith('/brani/')) return 'assets/brani/${percorso.substring(7)}';
    return null;
  }
}
