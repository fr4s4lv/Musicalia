import 'package:flutter/material.dart';

import '../servizi/biblioteca.dart';
import '../widget/pagina_web.dart';

class LeggioSchermata extends StatelessWidget {
  const LeggioSchermata({super.key, required this.brano});
  final Brano brano;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final scuro = Theme.of(context).brightness == Brightness.dark;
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
      body: PaginaWeb(
        key: ValueKey(scuro),
        percorso: '/app/leggio.html',
        parametri: {'brano': brano.percorsoServer, 'strumento': brano.strumento, 'tema': scuro ? 'scuro' : 'chiaro'},
        onCreata: (c) {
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
