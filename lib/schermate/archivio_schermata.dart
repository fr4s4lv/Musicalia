import 'package:flutter/material.dart';

import '../servizi/archivio.dart';
import '../tema.dart';
import 'leggio_schermata.dart';

class ArchivioSchermata extends StatefulWidget {
  const ArchivioSchermata({super.key});

  @override
  State<ArchivioSchermata> createState() => _ArchivioSchermataState();
}

class _ArchivioSchermataState extends State<ArchivioSchermata> {
  String _testo = '';
  String? _genere;
  String? _inCorso;
  bool _pronto = false;

  @override
  void initState() {
    super.initState();
    Archivio.istanza.carica().then((_) => setState(() => _pronto = true));
  }

  Future<void> _apri(BranoArchivio b) async {
    setState(() => _inCorso = b.chiave);
    final messaggi = ScaffoldMessenger.of(context);
    final nav = Navigator.of(context);
    try {
      final brano = await Archivio.istanza.scarica(b);
      if (!mounted) return;
      nav.push(MaterialPageRoute(builder: (_) => LeggioSchermata(brano: brano)));
    } catch (_) {
      messaggi.showSnackBar(const SnackBar(content: Text('Non è stato possibile scaricare il brano. Controllare la connessione.')));
    } finally {
      if (mounted) setState(() => _inCorso = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final a = Archivio.istanza;
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final risultati = _pronto ? a.cerca(_testo, genere: _genere) : <BranoArchivio>[];
    return Scaffold(
      backgroundColor: Colors.transparent,
      extendBodyBehindAppBar: false,
      appBar: AppBar(title: const Text('Archivio di spartiti')),
      body: SfondoMusicalia(
        child: !_pronto
            ? const Center(child: CircularProgressIndicator())
            : Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 8, 24, 4),
                  child: Text('${a.brani.length} brani in partitura digitale esatta: si aprono nel leggio e suonano senza errori di lettura.',
                      style: t.bodyMedium?.copyWith(color: schema.onSurfaceVariant)),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 10, 24, 6),
                  child: TextField(
                    onChanged: (v) => setState(() => _testo = v),
                    decoration: InputDecoration(
                      hintText: 'Cercare per autore, titolo, catalogo (es. «Beethoven 27», «BWV 846», «mazurka»)',
                      prefixIcon: const Icon(Icons.search),
                      filled: true,
                      fillColor: schema.surface.withValues(alpha: 0.7),
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: schema.outline)),
                      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide(color: schema.outline)),
                    ),
                  ),
                ),
                SizedBox(
                  height: 48,
                  child: ListView(
                    scrollDirection: Axis.horizontal,
                    padding: const EdgeInsets.symmetric(horizontal: 20),
                    children: [
                      for (final g in [null, ...a.generi])
                        Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 4),
                          child: ChoiceChip(
                            label: Text(g ?? 'Tutto'),
                            selected: _genere == g,
                            onSelected: (_) => setState(() => _genere = g),
                          ),
                        ),
                    ],
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(24, 4, 24, 4),
                  child: Text('${risultati.length} risultati', style: t.bodySmall),
                ),
                Expanded(
                  child: ListView.builder(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
                    itemCount: risultati.length + 1,
                    itemBuilder: (context, i) {
                      if (i == risultati.length) {
                        return Padding(
                          padding: const EdgeInsets.all(16),
                          child: Text(
                            'Fonte: ${a.fonte}, tramite GitHub. Le codifiche sono distribuite per uso non commerciale con citazione della fonte; '
                            'la licenza di ogni raccolta è indicata accanto al nome.',
                            style: t.bodySmall?.copyWith(fontStyle: FontStyle.italic),
                          ),
                        );
                      }
                      final b = risultati[i];
                      final inCorso = _inCorso == b.chiave;
                      return Card(
                        elevation: 0,
                        color: scuro ? Colori.noceCarta : Colori.carta,
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14), side: BorderSide(color: schema.outline)),
                        child: ListTile(
                          onTap: _inCorso == null ? () => _apri(b) : null,
                          title: Text(b.titolo, style: t.titleLarge?.copyWith(fontSize: 19)),
                          subtitle: Text(
                            [b.autore, if (b.dettaglio.isNotEmpty) b.dettaglio, '${b.raccolta.nome} · ${b.raccolta.licenza}'].join('\n'),
                            style: t.bodySmall,
                          ),
                          isThreeLine: true,
                          trailing: inCorso
                              ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2))
                              : Icon(Icons.download_outlined, color: schema.primary),
                        ),
                      );
                    },
                  ),
                ),
              ]),
      ),
    );
  }
}
