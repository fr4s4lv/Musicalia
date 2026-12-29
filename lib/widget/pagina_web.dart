import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:midi_ingresso/midi_ingresso.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import '../servizi/server_locale.dart';

/// Pagina interna (tastiera, leggio…) servita dal server locale.
/// Prima di aprirla verifica che il server risponda; se la pagina non si carica
/// mostra un messaggio con «Riprova» invece di uno spazio vuoto.
class PaginaWeb extends StatefulWidget {
  const PaginaWeb({super.key, required this.percorso, this.parametri = const {}, this.trasparente = true, this.onCreata, this.onTerminata});
  final String percorso;
  final Map<String, String> parametri;
  final bool trasparente;
  final void Function(InAppWebViewController)? onCreata;

  /// Il sistema (iOS o Android) ha chiuso il motore web (di solito per mancanza di memoria).
  final void Function()? onTerminata;

  @override
  State<PaginaWeb> createState() => _PaginaWebState();
}

class _PaginaWebState extends State<PaginaWeb> {
  bool _pronto = false;
  String? _errore;
  int _tentativo = 0;
  bool _caricata = false;
  Timer? _attesa;

  /// Su Windows il motore delle pagine (WebView2) tiene i suoi dati in una cartella propria:
  /// senza indicarla userebbe la cartella del programma, che in «Programmi» non è scrivibile,
  /// e le pagine resterebbero nere. Un solo ambiente per tutta l'app.
  static Future<WebViewEnvironment?>? _ambiente;
  static Future<WebViewEnvironment?> _ambienteWindows() async {
    final versione = await WebViewEnvironment.getAvailableVersion();
    if (versione == null) {
      throw StateError('Su questo computer manca Microsoft Edge WebView2, che serve a mostrare gli spartiti. '
          'Si installa gratuitamente dal sito Microsoft («WebView2 Runtime»).');
    }
    final dati = Directory(p.join((await getApplicationSupportDirectory()).path, 'WebView2'));
    await dati.create(recursive: true);
    return WebViewEnvironment.create(settings: WebViewEnvironmentSettings(userDataFolder: dati.path));
  }

  WebViewEnvironment? _ambientePronto;

  @override
  void dispose() {
    _attesa?.cancel();
    super.dispose();
  }

  @override
  void initState() {
    super.initState();
    _prepara();
  }

  Future<void> _prepara() async {
    await ServerLocale.istanza.verifica();
    if (Platform.isWindows) {
      try {
        _ambientePronto = await (_ambiente ??= _ambienteWindows());
      } catch (e) {
        _ambiente = null;
        if (mounted) setState(() => _errore = e is StateError ? e.message : 'Il motore delle pagine (WebView2) non si è avviato: $e');
        return;
      }
    }
    if (!mounted) return;
    setState(() => _pronto = true);
    // se la pagina non arriva mai, un messaggio invece di uno spazio nero
    _caricata = false;
    _attesa?.cancel();
    _attesa = Timer(const Duration(seconds: 25), () {
      if (mounted && !_caricata && _errore == null) {
        setState(() => _errore = 'La pagina non si è avviata entro 25 secondi.');
      }
    });
  }

  Future<void> _riprova() async {
    setState(() { _errore = null; _pronto = false; _tentativo++; });
    await _prepara();
  }

  @override
  Widget build(BuildContext context) {
    final schema = Theme.of(context).colorScheme;
    if (_errore != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(mainAxisSize: MainAxisSize.min, children: [
            Icon(Icons.music_off_outlined, color: schema.primary, size: 36),
            const SizedBox(height: 10),
            Text('La pagina non si è caricata.', style: Theme.of(context).textTheme.titleMedium),
            const SizedBox(height: 4),
            Text(_errore!, textAlign: TextAlign.center, style: Theme.of(context).textTheme.bodySmall),
            const SizedBox(height: 12),
            FilledButton.tonal(onPressed: _riprova, child: const Text('Riprova')),
          ]),
        ),
      );
    }
    if (!_pronto) return const Center(child: CircularProgressIndicator());
    final url = Uri.parse('${ServerLocale.istanza.base}${widget.percorso}').replace(queryParameters: widget.parametri.isEmpty ? null : widget.parametri);
    return InAppWebView(
      key: ValueKey('${url.toString()}#$_tentativo'),
      webViewEnvironment: _ambientePronto,
      initialUrlRequest: URLRequest(url: WebUri(url.toString())),
      initialSettings: InAppWebViewSettings(
        mediaPlaybackRequiresUserGesture: false,
        allowsInlineMediaPlayback: true,
        transparentBackground: widget.trasparente,
        supportZoom: false,
        disableContextMenu: true,
        isInspectable: true,
        // Android ingrandirebbe i testi delle pagine secondo le impostazioni del telefono, scomponendole
        textZoom: 100,
      ),
      onWebViewCreated: widget.onCreata,
      onLoadStop: (c, u) {
        _caricata = true;
        _attesa?.cancel();
      },
      // pagine dell'app servite in locale: microfono e MIDI per gli esercizi di lettura
      onPermissionRequest: (c, richiesta) async {
        final microfono = richiesta.resources.contains(PermissionResourceType.MICROPHONE);
        final ok = !microfono || await MidiIngresso.chiediMicrofono();
        return PermissionResponse(resources: richiesta.resources, action: ok ? PermissionResponseAction.GRANT : PermissionResponseAction.DENY);
      },
      // Android: il motore web è stato chiuso e questa vista non è più utilizzabile, se ne crea una nuova
      onRenderProcessGone: (c, dettaglio) {
        if (widget.onTerminata != null) {
          widget.onTerminata!();
        } else if (mounted) {
          _riprova();
        }
      },
      onWebContentProcessDidTerminate: (c) {
        if (widget.onTerminata != null) {
          widget.onTerminata!();
        } else {
          c.reload();
        }
      },
      onReceivedError: (c, richiesta, errore) {
        if (richiesta.isForMainFrame ?? true) setState(() => _errore = errore.description);
      },
      onReceivedHttpError: (c, richiesta, risposta) {
        if (richiesta.isForMainFrame ?? true) setState(() => _errore = 'Errore ${risposta.statusCode}');
      },
    );
  }
}
