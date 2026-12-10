import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';

import '../servizi/biblioteca.dart';
import '../servizi/server_locale.dart';

class LeggioSchermata extends StatelessWidget {
  const LeggioSchermata({super.key, required this.brano});
  final Brano brano;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final url = Uri.parse('${ServerLocale.istanza.base}/app/leggio.html').replace(queryParameters: {
      'brano': brano.percorsoServer,
      'strumento': brano.strumento,
      'tema': scuro ? 'scuro' : 'chiaro',
    });
    return Scaffold(
      appBar: AppBar(
        toolbarHeight: 66,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(brano.titolo, overflow: TextOverflow.ellipsis),
            if (brano.autore.isNotEmpty)
              Text(brano.autore, style: t.bodySmall?.copyWith(color: schema.onSurfaceVariant, fontStyle: FontStyle.italic)),
          ],
        ),
      ),
      body: InAppWebView(
        // la chiave cambia col tema, così il leggio si ridisegna nei colori giusti
        key: ValueKey(scuro),
        initialUrlRequest: URLRequest(url: WebUri(url.toString())),
        initialSettings: InAppWebViewSettings(
          mediaPlaybackRequiresUserGesture: false,
          allowsInlineMediaPlayback: true,
          transparentBackground: true,
          supportZoom: false,
          disableContextMenu: true,
          isInspectable: true,
        ),
        onWebViewCreated: (c) {
          c.addJavaScriptHandler(
            handlerName: 'strumento',
            callback: (argomenti) {
              if (argomenti.isNotEmpty && argomenti.first is String) {
                Biblioteca.istanza.impostaStrumento(brano, argomenti.first as String);
              }
              return null;
            },
          );
        },
      ),
    );
  }
}
