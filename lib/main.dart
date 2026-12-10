import 'package:flutter/material.dart';

import 'schermate/biblioteca_schermata.dart';
import 'schermate/strumenti_schermata.dart';
import 'servizi/biblioteca.dart';
import 'servizi/server_locale.dart';
import 'servizi/strumenti.dart';
import 'tema.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Future.wait([
    ServerLocale.istanza.avvia(),
    Impostazioni.istanza.carica(),
    Catalogo.istanza.carica(),
    Biblioteca.istanza.carica(),
  ]);
  runApp(const Musicalia());
}

class Musicalia extends StatelessWidget {
  const Musicalia({super.key});

  @override
  Widget build(BuildContext context) {
    return ValueListenableBuilder<ThemeMode>(
      valueListenable: Impostazioni.istanza.tema,
      builder: (context, modo, _) => MaterialApp(
        title: 'Musicalia',
        debugShowCheckedModeBanner: false,
        theme: temaMusicalia(Brightness.light),
        darkTheme: temaMusicalia(Brightness.dark),
        themeMode: modo,
        home: const Guscio(),
      ),
    );
  }
}

class Guscio extends StatefulWidget {
  const Guscio({super.key});

  @override
  State<Guscio> createState() => _GuscioState();
}

class _GuscioState extends State<Guscio> {
  int _sezione = 0;

  static const _voci = [
    (icona: Icons.library_music_outlined, attiva: Icons.library_music, nome: 'Biblioteca'),
    (icona: Icons.piano_outlined, attiva: Icons.piano, nome: 'Strumenti'),
  ];

  @override
  Widget build(BuildContext context) {
    final largo = MediaQuery.sizeOf(context).width >= 820;
    final pagina = IndexedStack(
      index: _sezione,
      children: const [BibliotecaSchermata(), StrumentiSchermata()],
    );
    if (!largo) {
      return Scaffold(
        body: SfondoMusicalia(child: pagina),
        bottomNavigationBar: NavigationBar(
          selectedIndex: _sezione,
          onDestinationSelected: (i) => setState(() => _sezione = i),
          destinations: [
            for (final v in _voci) NavigationDestination(icon: Icon(v.icona), selectedIcon: Icon(v.attiva), label: v.nome),
          ],
        ),
      );
    }
    final schema = Theme.of(context).colorScheme;
    return Scaffold(
      body: SfondoMusicalia(
        child: Row(
          children: [
            SafeArea(
              child: NavigationRail(
                selectedIndex: _sezione,
                onDestinationSelected: (i) => setState(() => _sezione = i),
                labelType: NavigationRailLabelType.all,
                leading: Padding(
                  padding: const EdgeInsets.only(top: 18, bottom: 26),
                  child: Image.asset('assets/img/chiave.png', height: 46, color: schema.primary),
                ),
                trailing: const Expanded(
                  child: Align(
                    alignment: Alignment.bottomCenter,
                    child: Padding(padding: EdgeInsets.only(bottom: 18), child: PulsanteTema()),
                  ),
                ),
                destinations: [
                  for (final v in _voci)
                    NavigationRailDestination(icon: Icon(v.icona), selectedIcon: Icon(v.attiva), label: Text(v.nome)),
                ],
              ),
            ),
            VerticalDivider(width: 1, color: schema.outline),
            Expanded(child: pagina),
          ],
        ),
      ),
    );
  }
}

/// Alterna tema automatico, chiaro e scuro.
class PulsanteTema extends StatelessWidget {
  const PulsanteTema({super.key});

  @override
  Widget build(BuildContext context) {
    final imp = Impostazioni.istanza;
    return ValueListenableBuilder<ThemeMode>(
      valueListenable: imp.tema,
      builder: (context, modo, _) {
        final (icona, nome, prossimo) = switch (modo) {
          ThemeMode.system => (Icons.brightness_auto_outlined, 'Tema automatico', ThemeMode.light),
          ThemeMode.light => (Icons.light_mode_outlined, 'Tema chiaro', ThemeMode.dark),
          ThemeMode.dark => (Icons.dark_mode_outlined, 'Tema scuro', ThemeMode.system),
        };
        return IconButton(tooltip: nome, icon: Icon(icona), onPressed: () => imp.impostaTema(prossimo));
      },
    );
  }
}

void mostraInformazioni(BuildContext context) {
  showAboutDialog(
    context: context,
    applicationName: 'Musicalia',
    applicationVersion: '0.1 — prima tappa',
    applicationIcon: Image.asset('assets/img/chiave.png', height: 48, color: Theme.of(context).colorScheme.primary),
    children: const [
      SizedBox(height: 8),
      Text('Leggio, esecuzione degli spartiti e atlante degli strumenti musicali.'),
      SizedBox(height: 14),
      Text('Notazione: Verovio (LGPL). Suoni: FluidR3 GM, via midi-js-soundfonts (MIT). '
          'Caratteri: Cormorant Garamond e Inter (SIL Open Font License). '
          'Brani di esempio: corpus di music21.'),
    ],
  );
}
