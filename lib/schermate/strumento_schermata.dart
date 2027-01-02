import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../servizi/atlante.dart';
import '../servizi/strumenti.dart';
import '../tema.dart';
import '../widget/ornamenti.dart';
import '../widget/pagina_web.dart';

class StrumentoSchermata extends StatefulWidget {
  const StrumentoSchermata({super.key, required this.strumento});
  final Strumento strumento;

  @override
  State<StrumentoSchermata> createState() => _StrumentoSchermataState();
}

class _StrumentoSchermataState extends State<StrumentoSchermata> {
  final _scorrimento = ScrollController();

  /// Altezza del riquadro suonabile: la pagina la comunica appena disegnata.
  double? _altezza;

  @override
  void dispose() {
    _scorrimento.dispose();
    super.dispose();
  }

  void _collega(InAppWebViewController c) {
    // la rotella e il trackpad sopra il riquadro fanno scorrere la scheda (su Mac e Windows
    // il riquadro tratterrebbe lo scorrimento e la pagina sotto resterebbe ferma)
    c.addJavaScriptHandler(
      handlerName: 'scorri',
      callback: (a) {
        if (!_scorrimento.hasClients || a.isEmpty) return null;
        final p = _scorrimento.position;
        _scorrimento.jumpTo((p.pixels + (a.first as num).toDouble()).clamp(p.minScrollExtent, p.maxScrollExtent));
        return null;
      },
    );
    c.addJavaScriptHandler(
      handlerName: 'altezza',
      callback: (a) {
        if (a.isEmpty || !mounted) return null;
        final h = (a.first as num).toDouble().clamp(120.0, 900.0);
        if (_altezza == null || (h - _altezza!).abs() > 2) setState(() => _altezza = h);
        return null;
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final s = widget.strumento;
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final classe = Catalogo.istanza.classe(s.classe);

    return Scaffold(
      backgroundColor: Colors.transparent,
      extendBodyBehindAppBar: true,
      appBar: AppBar(),
      body: SfondoMusicalia(
        child: ListView(
          controller: _scorrimento,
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
                              Text(s.percussione ? 'Senza altezza determinata' : 'Estensione: ${nomeNota(s.min)} – ${nomeNota(s.max)}',
                                  style: t.titleLarge?.copyWith(fontStyle: FontStyle.italic, fontWeight: FontWeight.w500, color: schema.onSurfaceVariant, fontSize: 19).variato),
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
                      height: _altezza ?? (!s.percussione ? 330 : (s.senzaSuono ? 200 : (s.batteria ? 470 : 420))),
                      child: PaginaWeb(
                        key: ValueKey(scuro),
                        onCreata: _collega,
                        percorso: '/app/strumento.html',
                        parametri: {
                          'suono': s.suono,
                          'min': '${s.min}',
                          'max': '${s.max}',
                          'tema': scuro ? 'scuro' : 'chiaro',
                          if (s.percussione) ...{'perc': '1', 'id': s.id},
                        },
                      ),
                    ),
                    const SizedBox(height: 18),
                    _Scheda(strumento: s),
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

/// Scheda dell'atlante: disegno con le parti numerate, descrizione, suono, tecnica, storia.
class _Scheda extends StatelessWidget {
  const _Scheda({required this.strumento});
  final Strumento strumento;

  static Future<(VoceAtlante?, String?)> _carica(String id) async {
    final v = await Atlante.istanza.voce(id);
    final svg = await Atlante.istanza.disegno(id);
    return (v, svg);
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final inchiostro = scuro ? Colori.avorioTesto : Colori.inchiostro;

    Widget carta(Widget figlio) => Container(
          width: double.infinity,
          margin: const EdgeInsets.only(bottom: 18),
          padding: const EdgeInsets.all(24),
          decoration: BoxDecoration(
            color: scuro ? Colori.noceCarta : Colori.carta,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: schema.outline),
            boxShadow: ombraCarta(context),
          ),
          child: figlio,
        );
    Widget titolo(String x) => Padding(
          padding: const EdgeInsets.only(bottom: 10, top: 4),
          child: Text(x, style: t.headlineMedium?.copyWith(fontSize: 28)),
        );
    List<Widget> paragrafi(List<String> p) => [
          for (final x in p)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: Text(x, style: t.bodyLarge?.copyWith(height: 1.55, fontSize: 16.5)),
            ),
        ];

    return FutureBuilder<(VoceAtlante?, String?)>(
      future: _carica(strumento.id),
      builder: (context, snap) {
        if (!snap.hasData) return const SizedBox(height: 120);
        final (v, svg) = snap.data!;
        if (v == null) {
          return carta(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            titolo('Descrizione e storia'),
            Text('Questa voce dell\'atlante è in preparazione.', style: t.bodyMedium?.copyWith(color: schema.onSurfaceVariant)),
          ]));
        }
        final legenda = Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            for (final p in v.parti)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Container(
                    width: 26,
                    height: 26,
                    alignment: Alignment.center,
                    decoration: const BoxDecoration(color: Colori.oro, shape: BoxShape.circle),
                    child: Text('${p.numero}', style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 13).variato),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text.rich(TextSpan(children: [
                      TextSpan(text: p.nome, style: const TextStyle(fontWeight: FontWeight.w700).variato),
                      if (p.descrizione.isNotEmpty) TextSpan(text: ' — ${p.descrizione}'),
                    ]), style: t.bodyMedium?.copyWith(height: 1.4)),
                  ),
                ]),
              ),
          ],
        );
        final disegno = svg == null
            ? const SizedBox.shrink()
            : SvgPicture.string(svg, theme: SvgTheme(currentColor: inchiostro), fit: BoxFit.contain);
        return Column(children: [
          carta(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            titolo('Com\'è fatto'),
            LayoutBuilder(builder: (context, c) {
              final largo = c.maxWidth > 680;
              if (!largo) {
                return Column(children: [SizedBox(height: 380, child: disegno), const SizedBox(height: 16), legenda]);
              }
              return Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                SizedBox(width: c.maxWidth * 0.46, height: 460, child: disegno),
                const SizedBox(width: 24),
                Expanded(child: legenda),
              ]);
            }),
          ])),
          carta(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            titolo('Lo strumento'),
            ...paragrafi(v.descrizione),
            if (v.suono.isNotEmpty) ...[titolo('Il suono'), ...paragrafi(v.suono)],
            if (v.tecnica.isNotEmpty) ...[titolo('Come si suona'), ...paragrafi(v.tecnica)],
          ])),
          if (v.storia.isNotEmpty) carta(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [titolo('Storia'), ...paragrafi(v.storia)])),
          if (v.curiosita.isNotEmpty)
            carta(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              titolo('Curiosità'),
              for (final x in v.curiosita)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Padding(padding: const EdgeInsets.only(top: 7, right: 10), child: Icon(Icons.circle, size: 6, color: Colori.oro)),
                    Expanded(child: Text(x, style: t.bodyLarge?.copyWith(height: 1.5, fontSize: 16))),
                  ]),
                ),
            ])),
        ]);
      },
    );
  }
}
