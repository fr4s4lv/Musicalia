import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';

import '../main.dart' show PulsanteTema;
import '../servizi/composizioni.dart';
import '../servizi/server_locale.dart';

class LetturaSchermata extends StatelessWidget {
  const LetturaSchermata({super.key});

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final largo = MediaQuery.sizeOf(context).width >= 820;
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final url = Uri.parse('${ServerLocale.istanza.base}/app/lettura.html').replace(queryParameters: {'tema': scuro ? 'scuro' : 'chiaro'});
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: SafeArea(
        bottom: false,
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(28, 24, 20, 0),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Expanded(
                child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text('ESERCITARSI', style: t.labelSmall?.copyWith(color: schema.primary, letterSpacing: 4)),
                  const SizedBox(height: 6),
                  Text('Lettura', style: t.displayLarge?.copyWith(fontSize: largo ? 64 : 48)),
                ]),
              ),
              if (!largo) const PulsanteTema(),
            ]),
          ),
          Expanded(
            child: InAppWebView(
              key: ValueKey(scuro),
              initialUrlRequest: URLRequest(url: WebUri(url.toString())),
              initialSettings: InAppWebViewSettings(
                mediaPlaybackRequiresUserGesture: false,
                allowsInlineMediaPlayback: true,
                transparentBackground: true,
                supportZoom: false,
                disableContextMenu: true,
              ),
              onWebViewCreated: (c) {
                c.addJavaScriptHandler(handlerName: 'leggiRecord', callback: (_) => RecordLettura.leggi());
                c.addJavaScriptHandler(
                  handlerName: 'record',
                  callback: (a) async {
                    if (a.isNotEmpty) await RecordLettura.scrivi(a.first as String);
                    return true;
                  },
                );
              },
            ),
          ),
        ]),
      ),
    );
  }
}
