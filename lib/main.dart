import 'dart:io';

import 'package:apri_file/apri_file.dart';
import 'package:audio_session/audio_session.dart';
import 'package:flutter/material.dart';

import 'schermate/biblioteca_schermata.dart';
import 'schermate/lettura_schermata.dart';
import 'schermate/scrittura_schermata.dart';
import 'schermate/strumenti_schermata.dart';
import 'servizi/biblioteca.dart';
import 'servizi/sincronia.dart';
import 'schermate/impostazioni_schermata.dart';
import 'servizi/server_locale.dart';
import 'servizi/strumenti.dart';
import 'tema.dart';

/// Navigatore principale, per aprire i file che arrivano dal sistema.
final chiaveNavigatore = GlobalKey<NavigatorState>();

Future<void> main(List<String> argomenti) async {
  WidgetsFlutterBinding.ensureInitialized();
  if (Platform.isWindows && await ApriFile.passaAllaPrima(argomenti)) exit(0);
  await _preparaAudio();
  await Future.wait([
    ServerLocale.istanza.avvia(),
    Impostazioni.istanza.carica(),
    Catalogo.istanza.carica(),
    Biblioteca.istanza.carica(),
  ]);
  runApp(const Musicalia());
  Sincronia.istanza.avvio();
  WidgetsBinding.instance.addPostFrameCallback((_) => _fileDalSistema(argomenti));
}

/// File aperti con Musicalia: all'avvio (anche come argomenti su Windows) e mentre l'app è aperta.
Future<void> _fileDalSistema(List<String> argomenti) async {
  Future<void> apri(List<String> percorsi) async {
    final ctx = chiaveNavigatore.currentState?.overlay?.context;
    if (ctx == null || percorsi.isEmpty) return;
    await const BibliotecaSchermata().apriPercorsi(ctx, percorsi);
  }

  ApriFile.istanza.file.listen(apri);
  final iniziali = await ApriFile.istanza.avvia(argomenti: argomenti);
  await apri(iniziali);
}

/// Su iPhone e iPad l'app suona anche con l'interruttore silenzioso attivo,
/// come un'app musicale (categoria audio «playback»).
Future<void> _preparaAudio() async {
  if (!Platform.isIOS) return;
  try {
    final sessione = await AudioSession.instance;
    await sessione.configure(const AudioSessionConfiguration.music());
    await sessione.setActive(true);
  } catch (_) {/* l'app funziona comunque */}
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
        navigatorKey: chiaveNavigatore,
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

class _GuscioState extends State<Guscio> with WidgetsBindingObserver {
  int _sezione = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState stato) {
    if (stato == AppLifecycleState.resumed) {
      ServerLocale.istanza.verifica();
      Sincronia.istanza.sincronizza();
    }
  }
  final Set<int> _visitate = {0};

  static const _voci = [
    (icona: Icons.library_music_outlined, attiva: Icons.library_music, nome: 'Biblioteca'),
    (icona: Icons.edit_note_outlined, attiva: Icons.edit_note, nome: 'Scrittura'),
    (icona: Icons.school_outlined, attiva: Icons.school, nome: 'Lettura'),
    (icona: Icons.piano_outlined, attiva: Icons.piano, nome: 'Strumenti'),
  ];

  void _vai(int i) => setState(() {
        _sezione = i;
        _visitate.add(i);
      });

  Widget _pagina(int i) {
    // le sezioni si costruiscono la prima volta che vengono aperte
    if (!_visitate.contains(i)) return const SizedBox.shrink();
    return switch (i) {
      0 => const BibliotecaSchermata(),
      1 => const ScritturaSchermata(),
      2 => const LetturaSchermata(),
      _ => const StrumentiSchermata(),
    };
  }

  @override
  Widget build(BuildContext context) {
    final largo = MediaQuery.sizeOf(context).width >= 820;
    final pagina = IndexedStack(
      index: _sezione,
      children: [for (var i = 0; i < _voci.length; i++) _pagina(i)],
    );
    if (!largo) {
      return Scaffold(
        body: SfondoMusicalia(child: pagina),
        bottomNavigationBar: NavigationBar(
          selectedIndex: _sezione,
          onDestinationSelected: _vai,
          destinations: [
            for (final v in _voci) NavigationDestination(icon: Icon(v.icona), selectedIcon: Icon(v.attiva), label: v.nome),
          ],
        ),
      );
    }
    final schema = Theme.of(context).colorScheme;
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final oroBarra = scuro ? Colori.oroLuce : Colori.oroBrunito;
    final testoBarra = scuro ? Colori.avorioTesto : Colori.inchiostro;
    final tenueBarra = scuro ? Colori.tenueScuro : Colori.tenueBarra;
    return Scaffold(
      body: SfondoMusicalia(
        child: Row(
          children: [
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(
                  begin: Alignment.topCenter,
                  end: Alignment.bottomCenter,
                  colors: scuro
                      ? const [Colori.noceProfondo, Colori.noceProfondo2]
                      : const [Colori.sabbia, Colori.sabbiaScura],
                ),
                border: Border(right: BorderSide(color: scuro ? Colori.noceBordo : Colori.sabbiaBordo)),
              ),
              child: SafeArea(
                right: false,
                child: Theme(
                  data: Theme.of(context).copyWith(
                    colorScheme: schema.copyWith(primary: oroBarra, onSurfaceVariant: tenueBarra),
                    iconTheme: IconThemeData(color: tenueBarra, size: 30),
                    iconButtonTheme: IconButtonThemeData(style: IconButton.styleFrom(iconSize: 30, foregroundColor: tenueBarra)),
                  ),
                  child: NavigationRail(
                    backgroundColor: Colors.transparent,
                    selectedIndex: _sezione,
                    onDestinationSelected: _vai,
                    labelType: NavigationRailLabelType.all,
                    minWidth: 124,
                    groupAlignment: -0.6,
                    indicatorColor: oroBarra.withValues(alpha: scuro ? 0.28 : 0.32),
                    selectedIconTheme: IconThemeData(size: 36, color: testoBarra),
                    unselectedIconTheme: IconThemeData(size: 36, color: tenueBarra),
                    selectedLabelTextStyle: TextStyle(fontSize: 15, fontWeight: FontWeight.w600, color: testoBarra).variato,
                    unselectedLabelTextStyle: TextStyle(fontSize: 14.5, color: tenueBarra),
                    leading: Padding(
                      padding: const EdgeInsets.only(top: 22, bottom: 30),
                      child: Image.asset('assets/img/chiave.png', height: 72, color: oroBarra),
                    ),
                    trailing: Expanded(
                      child: Align(
                        alignment: Alignment.bottomCenter,
                        child: Padding(
                          padding: const EdgeInsets.only(bottom: 18),
                          child: Column(mainAxisSize: MainAxisSize.min, children: [
                            const PulsanteTema(),
                            const SizedBox(height: 6),
                            IconButton(
                              tooltip: 'Impostazioni',
                              iconSize: 30,
                              color: tenueBarra,
                              icon: const Icon(Icons.settings_outlined),
                              onPressed: () => ImpostazioniSchermata.apri(context),
                            ),
                          ]),
                        ),
                      ),
                    ),
                    destinations: [
                      for (final v in _voci)
                        NavigationRailDestination(
                          icon: Icon(v.icona),
                          selectedIcon: Icon(v.attiva),
                          label: Text(v.nome),
                          padding: const EdgeInsets.symmetric(vertical: 12),
                        ),
                    ],
                  ),
                ),
              ),
            ),
            Expanded(child: pagina),
          ],
        ),
      ),
    );
  }
}

/// Alterna tema come il sistema, chiaro e scuro.
class PulsanteTema extends StatelessWidget {
  const PulsanteTema({super.key});

  @override
  Widget build(BuildContext context) {
    final imp = Impostazioni.istanza;
    return ValueListenableBuilder<ThemeMode>(
      valueListenable: imp.tema,
      builder: (context, modo, _) {
        final (icona, nome, prossimo) = switch (modo) {
          ThemeMode.system => (Icons.brightness_auto_outlined, 'Tema come il sistema', ThemeMode.light),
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
    applicationVersion: '0.2 — Scrittura e Lettura',
    applicationIcon: Image.asset('assets/img/chiave.png', height: 48, color: Theme.of(context).colorScheme.primary),
    children: const [
      SizedBox(height: 8),
      Text('Leggio, scrittura musicale, esercizi di lettura e atlante degli strumenti.'),
      SizedBox(height: 14),
      Text('Notazione: Verovio (LGPL). Suoni: FluidR3 GM, via midi-js-soundfonts (MIT); percussioni: FluidR3 GM e Versilian Community Sample Library (CC0). '
          'Caratteri: Cormorant Garamond e Inter (SIL Open Font License). PDF: jsPDF e svg2pdf.js (MIT). '
          'Brani di esempio: corpus di music21.'),
    ],
  );
}
