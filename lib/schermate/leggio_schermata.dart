import 'dart:async';

import 'package:flutter/material.dart';
import 'package:midi_ingresso/midi_ingresso.dart';

import '../servizi/biblioteca.dart';
import 'scrittura_schermata.dart';
import '../widget/pagina_web.dart';

class LeggioSchermata extends StatefulWidget {
  const LeggioSchermata({super.key, required this.brano});
  final Brano brano;

  @override
  State<LeggioSchermata> createState() => _LeggioSchermataState();
}

class _LeggioSchermataState extends State<LeggioSchermata> {
  StreamSubscription<NotaMidi>? _midi;

  Brano get brano => widget.brano;

  @override
  void dispose() {
    _midi?.cancel();
    super.dispose();
  }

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
        actions: [
          if (brano.correggibile)
            Padding(
              padding: const EdgeInsets.only(right: 10),
              child: MediaQuery.sizeOf(context).width < 600
                  ? IconButton(
                      tooltip: 'Correggi in Scrittura',
                      icon: const Icon(Icons.edit_note_rounded),
                      onPressed: () => _correggi(context),
                    )
                  : TextButton.icon(
                      icon: const Icon(Icons.edit_note_rounded),
                      label: const Text('Correggi in Scrittura'),
                      onPressed: () => _correggi(context),
                    ),
            ),
        ],
      ),
      body: PaginaWeb(
        key: ValueKey(scuro),
        percorso: '/app/leggio.html',
        parametri: {
          'brano': brano.percorsoServer,
          'strumento': brano.strumento,
          'tema': scuro ? 'scuro' : 'chiaro',
          if (Biblioteca.istanza.vista(brano) != null) 'vista': Biblioteca.istanza.vista(brano)!,
        },
        onCreata: (c) {
          c.addJavaScriptHandler(
            handlerName: 'vista',
            callback: (a) {
              if (a.isNotEmpty && a.first is String) Biblioteca.istanza.impostaVista(brano, a.first as String);
              return null;
            },
          );
          c.addJavaScriptHandler(
            handlerName: 'strumento',
            callback: (argomenti) {
              if (argomenti.isNotEmpty && argomenti.first is String) {
                Biblioteca.istanza.impostaStrumento(brano, argomenti.first as String);
              }
              return null;
            },
          );
          // «l'app aspetta la nota giusta» con una tastiera MIDI (iPhone, iPad, Mac)
          c.addJavaScriptHandler(
            handlerName: 'midiAvvia',
            callback: (_) async {
              final m = MidiIngresso.istanza;
              if (!m.supportato) return {'supportato': false};
              final nomi = await m.avvia();
              _midi ??= m.note.listen((n) {
                c.evaluateJavascript(source: 'window.midiIngresso && window.midiIngresso(${n.acceso}, ${n.numero}, ${n.velocita})');
              });
              return {'supportato': true, 'dispositivi': nomi};
            },
          );
        },
      ),
    );
  }

  Future<void> _correggi(BuildContext context) async {
    await EditorSchermata.correggi(context, brano);
    // si riapre il leggio con lo spartito corretto
    if (context.mounted) {
      Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => LeggioSchermata(brano: brano)));
    }
  }
}
