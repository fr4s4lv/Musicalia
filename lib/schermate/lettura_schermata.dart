import 'dart:async';

import 'package:flutter/material.dart';
import 'package:midi_ingresso/midi_ingresso.dart';

import '../main.dart' show PulsanteTema;
import '../servizi/biblioteca.dart';
import '../servizi/composizioni.dart';
import '../widget/pagina_web.dart';

class LetturaSchermata extends StatefulWidget {
  const LetturaSchermata({super.key});

  @override
  State<LetturaSchermata> createState() => _LetturaSchermataState();
}

class _LetturaSchermataState extends State<LetturaSchermata> {
  StreamSubscription<NotaMidi>? _midi;

  @override
  void dispose() {
    _midi?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final largo = MediaQuery.sizeOf(context).width >= 820;
    final scuro = Theme.of(context).brightness == Brightness.dark;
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
            child: PaginaWeb(
        key: ValueKey(scuro),
        percorso: '/app/lettura.html',
        parametri: {'tema': scuro ? 'scuro' : 'chiaro'},
        onCreata: (c) {
                c.addJavaScriptHandler(handlerName: 'leggiRecord', callback: (_) => RecordLettura.leggi());
                // spartiti della biblioteca per la lettura a prima vista
                c.addJavaScriptHandler(
                  handlerName: 'brani',
                  callback: (_) {
                    final b = Biblioteca.istanza;
                    return [
                      for (final x in [...b.importati, ...b.inclusi])
                        if (x.file.toLowerCase().endsWith('.musicxml') || x.file.toLowerCase().endsWith('.xml') || x.file.toLowerCase().endsWith('.mxl') || x.file.toLowerCase().endsWith('.mei'))
                          {'titolo': x.titolo, 'autore': x.autore, 'url': x.percorsoServer},
                    ];
                  },
                );
                // tastiera MIDI su iPhone, iPad e Mac: le note passano alla pagina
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
