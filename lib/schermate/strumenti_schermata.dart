import 'package:flutter/material.dart';

import '../main.dart' show PulsanteTema;
import '../servizi/strumenti.dart';
import '../tema.dart';
import '../widget/ornamenti.dart';
import 'strumento_schermata.dart';

class StrumentiSchermata extends StatefulWidget {
  const StrumentiSchermata({super.key});

  @override
  State<StrumentiSchermata> createState() => _StrumentiSchermataState();
}

class _StrumentiSchermataState extends State<StrumentiSchermata> {
  String _filtro = '';

  @override
  Widget build(BuildContext context) {
    final cat = Catalogo.istanza;
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final largo = MediaQuery.sizeOf(context).width >= 820;
    final f = _filtro.toLowerCase();
    final visibili = cat.strumenti.where((s) => f.isEmpty || s.nome.toLowerCase().contains(f) || s.famiglia.toLowerCase().contains(f)).toList();

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            bottom: false,
            sliver: SliverPadding(
              padding: const EdgeInsets.fromLTRB(28, 28, 20, 8),
              sliver: SliverToBoxAdapter(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(child: Text('ATLANTE', style: t.labelSmall?.copyWith(color: schema.primary, letterSpacing: 4))),
                        if (!largo) const PulsanteTema(),
                      ],
                    ),
                    Text('Strumenti', style: t.displayLarge?.copyWith(fontSize: largo ? 64 : 48)),
                    const SizedBox(height: 4),
                    Text('${cat.strumenti.length} voci, ordinate secondo la classificazione Hornbostel-Sachs',
                        style: t.titleLarge?.copyWith(fontStyle: FontStyle.italic, fontWeight: FontWeight.w500, color: schema.onSurfaceVariant, fontSize: 21).variato),
                    const SizedBox(height: 20),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 460),
                      child: TextField(
                        onChanged: (v) => setState(() => _filtro = v),
                        decoration: InputDecoration(
                          hintText: 'Cerca uno strumento',
                          prefixIcon: const Icon(Icons.search),
                          filled: true,
                          fillColor: schema.surface.withValues(alpha: 0.7),
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: schema.outline)),
                          enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: schema.outline)),
                          focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: schema.primary)),
                        ),
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ),
          for (final c in cat.classi) ...() {
            final del = visibili.where((s) => s.classe == c.id).toList();
            if (del.isEmpty) return <Widget>[];
            return [
              SliverPadding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                sliver: SliverToBoxAdapter(child: TitoloSezione(c.nome, sottotitolo: c.sottotitolo)),
              ),
              SliverPadding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                sliver: SliverGrid(
                  gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                    maxCrossAxisExtent: 260,
                    mainAxisExtent: 86,
                    mainAxisSpacing: 14,
                    crossAxisSpacing: 14,
                  ),
                  delegate: SliverChildBuilderDelegate((context, i) => _Scheda(strumento: del[i]), childCount: del.length),
                ),
              ),
            ];
          }(),
          const SliverToBoxAdapter(child: SizedBox(height: 40)),
        ],
      ),
    );
  }
}

class _Scheda extends StatelessWidget {
  const _Scheda({required this.strumento});
  final Strumento strumento;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final scuro = Theme.of(context).brightness == Brightness.dark;
    return Material(
      color: scuro ? Colori.noceCarta : Colori.carta,
      borderRadius: BorderRadius.circular(16),
      child: InkWell(
        borderRadius: BorderRadius.circular(16),
        onTap: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => StrumentoSchermata(strumento: strumento))),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(16),
            border: Border.all(color: schema.outline),
          ),
          child: Row(
            children: [
              Hero(tag: 'med-${strumento.id}', child: Medaglione(testo: strumento.iniziale, dimensione: 50)),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(strumento.nome, maxLines: 1, overflow: TextOverflow.ellipsis, style: t.titleLarge?.copyWith(fontSize: 21)),
                    Text(strumento.famiglia, maxLines: 1, overflow: TextOverflow.ellipsis, style: t.bodySmall),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
