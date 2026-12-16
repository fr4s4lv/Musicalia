import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';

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

  /// iOS ha chiuso il motore web (di solito per mancanza di memoria).
  final void Function()? onTerminata;

  @override
  State<PaginaWeb> createState() => _PaginaWebState();
}

class _PaginaWebState extends State<PaginaWeb> {
  bool _pronto = false;
  String? _errore;
  int _tentativo = 0;

  @override
  void initState() {
    super.initState();
    _prepara();
  }

  Future<void> _prepara() async {
    await ServerLocale.istanza.verifica();
    if (mounted) setState(() => _pronto = true);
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
      initialUrlRequest: URLRequest(url: WebUri(url.toString())),
      initialSettings: InAppWebViewSettings(
        mediaPlaybackRequiresUserGesture: false,
        allowsInlineMediaPlayback: true,
        transparentBackground: widget.trasparente,
        supportZoom: false,
        disableContextMenu: true,
        isInspectable: true,
      ),
      onWebViewCreated: widget.onCreata,
      // pagine dell'app servite in locale: microfono e MIDI per gli esercizi di lettura
      onPermissionRequest: (c, richiesta) async => PermissionResponse(resources: richiesta.resources, action: PermissionResponseAction.GRANT),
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
