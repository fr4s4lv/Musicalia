import 'package:flutter/material.dart';

/// Palette e tipografia di Musicalia: avorio, inchiostro, oro brunito.
class Colori {
  static const avorio = Color(0xFFEFE7D8);
  static const avorioScuro = Color(0xFFE6DCC8);
  static const carta = Color(0xFFFBF7EE);
  static const inchiostro = Color(0xFF231D18);
  static const tenue = Color(0xFF7A6D60);
  static const oro = Color(0xFFA8793A);
  static const oroChiaro = Color(0xFFC9A262);
  static const porpora = Color(0xFF7A2338);

  static const noce = Color(0xFF17120F);
  static const noceChiaro = Color(0xFF211A15);
  static const noceCarta = Color(0xFF2A211B);
  static const avorioTesto = Color(0xFFEDE4D3);
  static const tenueScuro = Color(0xFFA89A88);

  // barra laterale (iPad, iPhone orizzontale, Mac, Windows)
  static const sabbia = Color(0xFFE4D4B6);
  static const sabbiaScura = Color(0xFFD9C7A6);
  static const sabbiaBordo = Color(0xFFC9B48E);
  static const oroBrunito = Color(0xFF8F6428);
  static const tenueBarra = Color(0xFF5E5044);
  static const noceProfondo = Color(0xFF0E0A08);
  static const noceProfondo2 = Color(0xFF130E0B);
  static const noceBordo = Color(0xFF3A2D22);
  static const oroLuce = Color(0xFFD4AE6E);
}

const fontTitoli = 'Cormorant';
const fontTesto = 'Inter';

ThemeData temaMusicalia(Brightness luminosita) {
  final scuro = luminosita == Brightness.dark;
  final schema = ColorScheme(
    brightness: luminosita,
    primary: scuro ? Colori.oroChiaro : Colori.oro,
    onPrimary: const Color(0xFF1B140E),
    secondary: Colori.porpora,
    onSecondary: Colors.white,
    error: Colori.porpora,
    onError: Colors.white,
    surface: scuro ? Colori.noceChiaro : Colori.carta,
    onSurface: scuro ? Colori.avorioTesto : Colori.inchiostro,
    surfaceContainerHighest: scuro ? Colori.noceCarta : Colori.avorioScuro,
    onSurfaceVariant: scuro ? Colori.tenueScuro : Colori.tenue,
    outline: scuro ? const Color(0x33EDE4D3) : const Color(0x22231D18),
  );
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: schema,
    brightness: luminosita,
    fontFamily: fontTesto,
    scaffoldBackgroundColor: scuro ? Colori.noce : Colori.avorio,
  );
  final testo = base.textTheme;
  final colTesto = schema.onSurface;
  return base.copyWith(
    textTheme: testo.copyWith(
      displayLarge: TextStyle(fontFamily: fontTitoli, fontSize: 64, fontWeight: FontWeight.w500, color: colTesto, letterSpacing: 0.5, height: 1.0),
      headlineMedium: TextStyle(fontFamily: fontTitoli, fontSize: 34, fontWeight: FontWeight.w600, color: colTesto),
      titleLarge: TextStyle(fontFamily: fontTitoli, fontSize: 25, fontWeight: FontWeight.w600, color: colTesto, height: 1.15),
      titleMedium: TextStyle(fontFamily: fontTesto, fontSize: 15, fontWeight: FontWeight.w600, color: colTesto),
      bodyMedium: TextStyle(fontFamily: fontTesto, fontSize: 14, color: colTesto, height: 1.45),
      bodySmall: TextStyle(fontFamily: fontTesto, fontSize: 12.5, color: schema.onSurfaceVariant),
      labelSmall: TextStyle(fontFamily: fontTesto, fontSize: 11, letterSpacing: 1.4, fontWeight: FontWeight.w600, color: schema.onSurfaceVariant),
    ),
    appBarTheme: AppBarTheme(
      backgroundColor: Colors.transparent,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      foregroundColor: colTesto,
      centerTitle: false,
      titleTextStyle: TextStyle(fontFamily: fontTitoli, fontSize: 26, fontWeight: FontWeight.w600, color: colTesto),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: scuro ? Colori.noceChiaro : Colori.carta,
      indicatorColor: schema.primary.withValues(alpha: 0.22),
      surfaceTintColor: Colors.transparent,
      labelTextStyle: WidgetStatePropertyAll(TextStyle(fontFamily: fontTesto, fontSize: 12, color: colTesto)),
    ),
    navigationRailTheme: NavigationRailThemeData(
      backgroundColor: Colors.transparent,
      indicatorColor: schema.primary.withValues(alpha: 0.22),
      selectedLabelTextStyle: TextStyle(fontFamily: fontTesto, fontSize: 12, fontWeight: FontWeight.w600, color: colTesto),
      unselectedLabelTextStyle: TextStyle(fontFamily: fontTesto, fontSize: 12, color: schema.onSurfaceVariant),
    ),
    floatingActionButtonTheme: FloatingActionButtonThemeData(
      backgroundColor: schema.primary,
      foregroundColor: const Color(0xFF1B140E),
      shape: const StadiumBorder(),
    ),
  );
}

/// Sfondo con un leggero alone caldo in alto.
class SfondoMusicalia extends StatelessWidget {
  const SfondoMusicalia({super.key, required this.child});
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final scuro = Theme.of(context).brightness == Brightness.dark;
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: RadialGradient(
          center: const Alignment(0, -1.3),
          radius: 1.4,
          colors: scuro
              ? const [Color(0xFF2B2119), Colori.noce]
              : const [Color(0xFFF8F1E2), Colori.avorio],
        ),
      ),
      child: child,
    );
  }
}

List<BoxShadow> ombraCarta(BuildContext context) {
  final scuro = Theme.of(context).brightness == Brightness.dark;
  return [
    BoxShadow(color: (scuro ? Colors.black : const Color(0xFF3C2814)).withValues(alpha: scuro ? 0.45 : 0.12), blurRadius: 28, offset: const Offset(0, 12)),
    BoxShadow(color: (scuro ? Colors.black : const Color(0xFF3C2814)).withValues(alpha: scuro ? 0.3 : 0.06), blurRadius: 4, offset: const Offset(0, 1)),
  ];
}
