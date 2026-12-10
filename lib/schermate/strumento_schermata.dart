import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';

import '../servizi/server_locale.dart';
import '../servizi/strumenti.dart';
import '../tema.dart';
import '../widget/ornamenti.dart';

class StrumentoSchermata extends StatelessWidget {
  const StrumentoSchermata({super.key, required this.strumento});
  final Strumento strumento;

  @override
  Widget build(BuildContext context) {
    final s = strumento;
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final classe = Catalogo.istanza.classe(s.classe);
    final url = Uri.parse('${ServerLocale.istanza.base}/app/strumento.html').replace(queryParameters: {
      'suono': s.suono,
      'min': '${s.min}',
      'max': '${s.max}',
      'tema': scuro ? 'scuro' : 'chiaro',
    });

    return Scaffold(
      backgroundColor: Colors.transparent,
      extendBodyBehindAppBar: true,
      appBar: AppBar(),
      body: SfondoMusicalia(
        child: ListView(
          padding: EdgeInsets.fromLTRB(28, MediaQuery.paddingOf(context).top + 64, 28, 40),
          children: [
            Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 980),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Hero(tag: 'med-${s.id}', child: Medaglione(testo: s.iniziale, dimensione: 92)),
                        const SizedBox(width: 24),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('${classe?.nome.toUpperCase() ?? ''}  ·  ${s.famiglia.toUpperCase()}',
                                  style: t.labelSmall?.copyWith(color: schema.primary, letterSpacing: 2.5)),
                              const SizedBox(height: 4),
                              Text(s.nome, style: t.displayLarge?.copyWith(fontSize: 54)),
                              Text('Estensione: ${nomeNota(s.min)} – ${nomeNota(s.max)}',
                                  style: t.titleLarge?.copyWith(fontStyle: FontStyle.italic, fontWeight: FontWeight.w400, color: schema.onSurfaceVariant, fontSize: 19)),
                            ],
                          ),
                        ),
                      ],
                    ),
                    if (s.provvisorio) ...[
                      const SizedBox(height: 14),
                      Row(children: [
                        Icon(Icons.info_outline, size: 16, color: schema.onSurfaceVariant),
                        const SizedBox(width: 6),
                        Expanded(child: Text('Suono provvisorio, in attesa di campioni dedicati a questo strumento.', style: t.bodySmall)),
                      ]),
                    ],
                    const SizedBox(height: 22),
                    SizedBox(
                      height: 330,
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
                      ),
                    ),
                    const SizedBox(height: 18),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(24),
                      decoration: BoxDecoration(
                        color: scuro ? Colori.noceCarta : Colori.carta,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: schema.outline),
                        boxShadow: ombraCarta(context),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('Descrizione e storia', style: t.headlineMedium?.copyWith(fontSize: 28)),
                          const SizedBox(height: 8),
                          Text('Questa voce dell\'atlante è in preparazione: presto qui troveranno posto la descrizione dello strumento, '
                              'la sua storia, il modo di suonarlo e alcuni ascolti consigliati.',
                              style: t.bodyMedium?.copyWith(color: schema.onSurfaceVariant)),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
