import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:path/path.dart' as p;

import '../main.dart' show PulsanteTema;
import '../servizi/anteprime.dart';
import '../servizi/biblioteca.dart';
import '../servizi/copertine.dart';
import '../servizi/salvataggio.dart';
import '../widget/scelta_lettura.dart';
import '../servizi/riconoscimento.dart';
import '../servizi/strumenti.dart';
import '../tema.dart';
import '../widget/ornamenti.dart';
import 'archivio_schermata.dart';
import '../servizi/composizioni.dart';
import 'scrittura_schermata.dart';
import 'leggio_schermata.dart';
import 'lettura_pdf_schermata.dart';
import 'impostazioni_schermata.dart';

class BibliotecaSchermata extends StatelessWidget {
  const BibliotecaSchermata({super.key});

  Future<void> _importa(BuildContext context) async {
    final messaggi = ScaffoldMessenger.of(context);
    final r = await FilePicker.platform.pickFiles(type: FileType.any, allowMultiple: true);
    if (r == null) return;
    final percorsi = <String>[];
    for (final f in r.files) {
      if (f.path == null) {
        messaggi.showSnackBar(SnackBar(content: Text('Non è stato possibile aprire «${f.name}».')));
      } else {
        percorsi.add(f.path!);
      }
    }
    if (context.mounted) await apriPercorsi(context, percorsi);
  }

  /// Apre file arrivati dal selettore o dal sistema («Apri con Musicalia»):
  /// i PDF vengono letti, gli spartiti aggiunti alla biblioteca, le composizioni aperte in Scrittura.
  Future<void> apriPercorsi(BuildContext context, List<String> percorsi) async {
    final messaggi = ScaffoldMessenger.of(context);
    var importati = 0;
    Brano? ultimo;
    final pdfs = <String>[];
    for (final percorso in percorsi) {
      final est = p.extension(percorso).toLowerCase();
      if (est == '.musicalia') {
        try {
          final id = await Composizioni.istanza.importa(percorso);
          if (context.mounted) {
            await Navigator.of(context).push(MaterialPageRoute(builder: (_) => EditorSchermata(id: id)));
            Composizioni.istanza.carica();
          }
        } catch (_) {
          messaggi.showSnackBar(SnackBar(content: Text('«${p.basename(percorso)}» non è una composizione di Musicalia.')));
        }
        continue;
      }
      if (est == '.pdf') {
        pdfs.add(percorso);
        continue;
      }
      try {
        ultimo = await Biblioteca.istanza.importa(percorso);
        importati++;
      } catch (_) {
        messaggi.showSnackBar(SnackBar(content: Text('«${p.basename(percorso)}» non è un file MusicXML.')));
      }
    }
    final scelta = pdfs.isNotEmpty && context.mounted ? await SceltaLettura.chiedi(context, pdf: pdfs.length) : null;
    if (scelta != null && context.mounted) {
      if (!Riconoscimento.istanza.disponibile) {
        // iPad, iPhone e Android: la lettura avviene sul dispositivo
        for (final pdf in pdfs) {
          if (!context.mounted) break;
          final brano = await LetturaPdfSchermata.apri(context, pdf, letture: scelta.letture, dpi: scelta.dpi);
          if (brano != null && context.mounted) _apri(context, brano);
        }
      } else {
        for (final pdf in pdfs) {
          if (!context.mounted) break;
          final brano = await _riconosci(context, pdf, scelta);
          if (brano != null && context.mounted) _apri(context, brano);
        }
      }
    }
    if (importati == 1 && percorsi.length == 1 && ultimo != null && context.mounted) {
      _apri(context, ultimo);
    } else if (importati > 0) {
      messaggi.showSnackBar(SnackBar(content: Text(importati == 1 ? 'Spartito aggiunto alla biblioteca.' : '$importati spartiti aggiunti alla biblioteca.')));
    }
  }

  Future<Brano?> _riconosci(BuildContext context, String pdf, SceltaLettura scelta) =>
      conAvanzamento(context, 'Lettura di «${p.basenameWithoutExtension(pdf)}»',
          (av) => Riconoscimento.istanza.riconosci(pdf, av, letture: scelta.letture, dpi: scelta.dpi, motore: scelta.motore));

  Future<void> _apri(BuildContext context, Brano b, {Progresso? riprendi}) async {
    if (await Biblioteca.istanza.correzioneDaRimettere(b)) {
      if (!context.mounted) return;
      final scelta = await showDialog<String>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Rimettere la correzione?'),
          content: const Text('Questo spartito ha una correzione salvata, ma lo spartito attuale è diverso da quello che avevi corretto: '
              'forse è stato sostituito dalla sincronizzazione o da una nuova lettura.\n\n'
              'Si può rimettere la correzione, oppure tenere lo spartito così com\'è (la versione attuale resta comunque fra le versioni precedenti).'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c, 'tieni'), child: const Text('Tenere così')),
            FilledButton(onPressed: () => Navigator.pop(c, 'rimetti'), child: const Text('Rimettere la correzione')),
          ],
        ),
      );
      if (!context.mounted) return;
      if (scelta == 'rimetti') {
        await EditorSchermata.rimettiCorrezione(context, b);
      } else if (scelta == 'tieni') {
        await Biblioteca.istanza.tieniSpartito(b);
      } else {
        return;
      }
      if (!context.mounted) return;
    }
    Navigator.of(context).push(PageRouteBuilder(
      transitionDuration: const Duration(milliseconds: 420),
      pageBuilder: (_, __, ___) => LeggioSchermata(brano: b, riprendi: riprendi),
      transitionsBuilder: (_, a, __, child) => FadeTransition(
        opacity: CurvedAnimation(parent: a, curve: Curves.easeOut),
        child: SlideTransition(
          position: Tween(begin: const Offset(0, 0.03), end: Offset.zero).animate(CurvedAnimation(parent: a, curve: Curves.easeOutCubic)),
          child: child,
        ),
      ),
    ));
  }

  Future<void> _cestino(BuildContext context) async {
    await showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      builder: (c) => const _Cestino(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final largo = MediaQuery.sizeOf(context).width >= 820;
    return Scaffold(
      backgroundColor: Colors.transparent,
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => _importa(context),
        icon: const Icon(Icons.add),
        label: Text('Importa spartito', style: const TextStyle(fontWeight: FontWeight.w600).variato),
      ),
      body: ListenableBuilder(
        listenable: Biblioteca.istanza,
        builder: (context, _) {
          final bib = Biblioteca.istanza;
          return CustomScrollView(
            slivers: [
              SliverSafeArea(
                bottom: false,
                sliver: SliverPadding(
                  padding: const EdgeInsets.fromLTRB(28, 28, 20, 4),
                  sliver: SliverToBoxAdapter(
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text('MUSICALIA', style: t.labelSmall?.copyWith(color: schema.primary, letterSpacing: 4)),
                              const SizedBox(height: 6),
                              Text('Biblioteca', style: t.displayLarge?.copyWith(fontSize: largo ? 64 : 48)),
                              const SizedBox(height: 4),
                              Text('Gli spartiti da leggere, ascoltare e studiare',
                                  style: t.titleLarge?.copyWith(fontStyle: FontStyle.italic, fontWeight: FontWeight.w500, color: schema.onSurfaceVariant, fontSize: 21).variato),
                              const SizedBox(height: 16),
                              FilledButton.tonalIcon(
                                onPressed: () => Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ArchivioSchermata())),
                                icon: const Icon(Icons.travel_explore),
                                label: const Text('Cercare nell\'archivio di spartiti'),
                              ),
                            ],
                          ),
                        ),
                        if (!largo) const PulsanteTema(),
                        IconButton(tooltip: 'Cestino', icon: const Icon(Icons.delete_sweep_outlined), onPressed: () => _cestino(context)),
                        IconButton(tooltip: 'Impostazioni', icon: const Icon(Icons.settings_outlined), onPressed: () => ImpostazioniSchermata.apri(context)),
                      ],
                    ),
                  ),
                ),
              ),
              if (bib.daRiprendere case final r?)
                SliverPadding(
                  padding: const EdgeInsets.fromLTRB(24, 14, 24, 0),
                  sliver: SliverToBoxAdapter(
                    child: _Riprendi(brano: r.brano, progresso: r.progresso, onApri: () => _apri(context, r.brano, riprendi: r.progresso)),
                  ),
                ),
              SliverPadding(
                padding: const EdgeInsets.symmetric(horizontal: 24),
                sliver: SliverToBoxAdapter(
                  child: bib.importati.isEmpty
                      ? const TitoloSezione('I miei spartiti')
                      : FutureBuilder<List<Anteprima>>(
                          future: Future.wait(bib.importati.map(Anteprime.istanza.di)),
                          builder: (context, f) {
                            final n = bib.importati.length;
                            final dubbi = (f.data ?? const <Anteprima>[]).where((a) => a.dubbie > 0).length;
                            return TitoloSezione('I miei spartiti',
                                sottotitolo: '$n ${n == 1 ? 'brano' : 'brani'}${dubbi > 0 ? ' · $dubbi da controllare' : ''}');
                          },
                        ),
                ),
              ),
              if (bib.importati.isEmpty)
                SliverPadding(
                  padding: const EdgeInsets.symmetric(horizontal: 24),
                  sliver: SliverToBoxAdapter(child: _Vuoto(onImporta: () => _importa(context))),
                )
              else
                _griglia(context, bib.importati),
              const SliverPadding(
                padding: EdgeInsets.symmetric(horizontal: 24),
                sliver: SliverToBoxAdapter(child: TitoloSezione('Brani di esempio', sottotitolo: 'pubblico dominio')),
              ),
              _griglia(context, bib.inclusi),
              const SliverToBoxAdapter(child: SizedBox(height: 110)),
            ],
          );
        },
      ),
    );
  }

  Widget _griglia(BuildContext context, List<Brano> brani) {
    return SliverPadding(
      padding: const EdgeInsets.symmetric(horizontal: 24),
      sliver: SliverGrid(
        gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
          maxCrossAxisExtent: 330,
          mainAxisSpacing: 20,
          crossAxisSpacing: 20,
          mainAxisExtent: 238,
        ),
        delegate: SliverChildBuilderDelegate(
          (context, i) => _SchedaBrano(brano: brani[i], onApri: () => _apri(context, brani[i])),
          childCount: brani.length,
        ),
      ),
    );
  }
}

class _SchedaBrano extends StatefulWidget {
  const _SchedaBrano({required this.brano, required this.onApri});
  final Brano brano;
  final VoidCallback onApri;

  @override
  State<_SchedaBrano> createState() => _SchedaBranoState();
}

class _SchedaBranoState extends State<_SchedaBrano> {
  bool _sopra = false;
  Anteprima? _anteprima;

  @override
  void initState() {
    super.initState();
    Copertine.istanza.addListener(_carica);
    _carica();
  }

  @override
  void didUpdateWidget(covariant _SchedaBrano old) {
    super.didUpdateWidget(old);
    // a ogni cambiamento della biblioteca: se lo spartito è stato corretto o sostituito, la copertina si aggiorna
    _carica();
  }

  Uint8List? _copertina;

  Future<void> _carica() async {
    final a = await Anteprime.istanza.di(widget.brano);
    if (mounted && !identical(a, _anteprima)) setState(() => _anteprima = a);
    final c = await Copertine.istanza.di(widget.brano);
    if (mounted && !identical(c, _copertina)) setState(() => _copertina = c);
  }

  @override
  void dispose() {
    Copertine.istanza.removeListener(_carica);
    super.dispose();
  }

  Future<void> _rileggi(String pdf) async {
    final b = widget.brano;
    final scelta = await SceltaLettura.chiedi(context, sempre: true, titolo: 'Rileggere «${b.titolo}»');
    if (scelta == null || !mounted) return;
    if (b.correzione != null) {
      final ok = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Rileggere il PDF?'),
          content: const Text('La nuova lettura sostituisce lo spartito e le correzioni fatte finora. '
              'Si potrà sempre tornare alla prima lettura dal menu dello spartito.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Annulla')),
            TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Rileggere')),
          ],
        ),
      );
      if (ok != true || !mounted) return;
    }
    final f = await conAvanzamento(context, 'Nuova lettura di «${b.titolo}»',
        (av) => Riconoscimento.istanza.leggi(pdf, av, letture: scelta.letture, dpi: scelta.dpi, motore: scelta.motore));
    if (f == null) return;
    try {
      await Biblioteca.istanza.sostituisciLettura(b, await f.readAsString(), switch (scelta.motore) {
        Motore.homr => 'Riletto da PDF',
        Motore.audiveris => 'Riletto da PDF (Audiveris)',
        Motore.entrambi => 'Riletto da PDF (homr e Audiveris)',
      });
    } finally {
      try {
        await f.parent.delete(recursive: true);
      } catch (_) {}
    }
    if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Nuova lettura salvata nello spartito.')));
  }

  Future<void> _menu() async {
    final b = widget.brano;
    if (!b.importato) return;
    final bib = Biblioteca.istanza;
    final copia = await bib.haLetturaOriginale(b);
    final pdf = b.originale == null ? null : p.join((await bib.cartellaImportati()).path, b.originale!);
    final rileggibile = Riconoscimento.istanza.disponibile && pdf != null && File(pdf).existsSync() && b.correggibile;
    final copie = await bib.copieDiSicurezza(b.file);
    if (!mounted) return;
    final scelta = await showModalBottomSheet<String>(
      context: context,
      showDragHandle: true,
      builder: (c) => SafeArea(
        child: Column(mainAxisSize: MainAxisSize.min, children: [
          ListTile(title: Text(b.titolo, style: Theme.of(c).textTheme.titleLarge), subtitle: b.autore.isEmpty ? null : Text(b.autore)),
          ListTile(leading: const Icon(Icons.edit_outlined), title: const Text('Rinominare'), onTap: () => Navigator.pop(c, 'rinomina')),
          if (b.correggibile)
            ListTile(
              leading: const Icon(Icons.edit_note_rounded),
              title: Text(b.correzione != null ? 'Continuare la correzione' : 'Correggere'),
              subtitle: const Text('Le modifiche vengono salvate nello spartito'),
              onTap: () => Navigator.pop(c, 'correggi'),
            ),
          if (rileggibile)
            ListTile(
              leading: const Icon(Icons.document_scanner_outlined),
              title: const Text('Rileggere il PDF…'),
              subtitle: const Text('Con un altro motore o con il confronto homr–Audiveris'),
              onTap: () => Navigator.pop(c, 'rileggi'),
            ),
          if (b.correzione != null || copia)
            ListTile(leading: const Icon(Icons.restore), title: const Text('Tornare alla lettura originale'), onTap: () => Navigator.pop(c, 'ripristina')),
          ListTile(leading: const Icon(Icons.save_alt_outlined), title: const Text('Salvare una copia del file…'), subtitle: Text(b.file), onTap: () => Navigator.pop(c, 'salva')),
          if (Platform.isMacOS || Platform.isWindows)
            ListTile(
              leading: const Icon(Icons.folder_open_outlined),
              title: Text(Platform.isMacOS ? 'Mostrare nel Finder' : 'Mostrare in Esplora file'),
              onTap: () => Navigator.pop(c, 'mostra'),
            ),
          if (b.correzione != null)
            ListTile(
              leading: const Icon(Icons.settings_backup_restore),
              title: const Text('Rimettere la correzione nello spartito'),
              subtitle: const Text('Se lo spartito è stato sostituito, per esempio dalla sincronizzazione'),
              onTap: () => Navigator.pop(c, 'rimetti'),
            ),
          if (copie.isNotEmpty)
            ListTile(
              leading: const Icon(Icons.history),
              title: const Text('Recuperare una versione precedente…'),
              subtitle: Text('${copie.length} ${copie.length == 1 ? 'copia' : 'copie'} di sicurezza'),
              onTap: () => Navigator.pop(c, 'versioni'),
            ),
          ListTile(leading: const Icon(Icons.delete_outline), title: const Text('Togliere o eliminare…'), onTap: () => Navigator.pop(c, 'rimuovi')),
          const SizedBox(height: 8),
        ]),
      ),
    );
    if (!mounted) return;
    if (scelta == 'rinomina') await _rinomina();
    if (scelta == 'correggi') {
      await EditorSchermata.correggi(context, b);
    }
    if (scelta == 'ripristina') {
      final ok = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Tornare alla lettura originale?'),
          content: const Text('Le correzioni e le nuove letture fatte su questo spartito andranno perse.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Annulla')),
            TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Ripristinare')),
          ],
        ),
      );
      if (ok == true) await Biblioteca.istanza.ripristinaLettura(b);
    }
    if (scelta == 'rileggi' && pdf != null) await _rileggi(pdf);
    if (scelta == 'rimuovi') await _rimuovi();
    if (scelta == 'versioni') await _versioni(copie);
    if (scelta == 'rimetti' && mounted) {
      final ok = await EditorSchermata.rimettiCorrezione(context, b);
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(ok ? 'Correzione rimessa nello spartito.' : 'Correzione non trovata su questo dispositivo.')));
    }
    if (scelta == 'salva' || scelta == 'mostra') {
      final percorso = p.join((await Biblioteca.istanza.cartellaImportati()).path, b.file);
      if (scelta == 'mostra') {
        if (Platform.isMacOS) {
          await Process.run('open', ['-R', percorso]);
        } else {
          await Process.run('explorer', ['/select,', percorso]);
        }
      } else {
        await salvaFileConNome(b.file, base64Encode(await File(percorso).readAsBytes()));
      }
    }
  }

  Future<void> _rinomina() async {
    final b = widget.brano;
    final titolo = TextEditingController(text: b.titolo);
    final autore = TextEditingController(text: b.autore);
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Rinominare lo spartito'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          TextField(
            controller: titolo,
            autofocus: true,
            textCapitalization: TextCapitalization.sentences,
            decoration: const InputDecoration(labelText: 'Titolo'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: autore,
            textCapitalization: TextCapitalization.words,
            decoration: const InputDecoration(labelText: 'Autore'),
            onSubmitted: (_) => Navigator.pop(c, true),
          ),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Annulla')),
          FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('Salvare')),
        ],
      ),
    );
    if (ok == true) await Biblioteca.istanza.rinomina(b, titolo.text, autore.text);
  }

  Future<void> _rimuovi() async {
    final b = widget.brano;
    final scelta = await showDialog<String>(
      context: context,
      builder: (c) => AlertDialog(
        title: Text('Togliere «${b.titolo}»?'),
        content: const Text(
          '«Togliere dalla biblioteca» lo sposta nel cestino: resta recuperabile per 30 giorni, con la correzione.\n\n'
          '«Eliminare definitivamente» cancella lo spartito, il PDF, le correzioni e le copie di sicurezza, '
          'anche dagli altri dispositivi collegati alla cartella condivisa.\n\n'
          'Il file da cui era stato importato, fuori da Musicalia, non viene toccato.',
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c), child: const Text('Annulla')),
          TextButton(
            onPressed: () => Navigator.pop(c, 'elimina'),
            style: TextButton.styleFrom(foregroundColor: Theme.of(c).colorScheme.error),
            child: const Text('Eliminare definitivamente'),
          ),
          FilledButton(onPressed: () => Navigator.pop(c, 'togli'), child: const Text('Togliere dalla biblioteca')),
        ],
      ),
    );
    if (scelta == 'togli') {
      await Biblioteca.istanza.togli(b);
      if (mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Spartito spostato nel cestino.')));
    } else if (scelta == 'elimina' && mounted) {
      final sicuro = await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Eliminare definitivamente?'),
          content: Text('«${b.titolo}» non si potrà più recuperare.'),
          actions: [
            TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Annulla')),
            TextButton(
              onPressed: () => Navigator.pop(c, true),
              style: TextButton.styleFrom(foregroundColor: Theme.of(c).colorScheme.error),
              child: const Text('Eliminare'),
            ),
          ],
        ),
      );
      if (sicuro == true) await Biblioteca.istanza.eliminaDefinitivamente(b);
    }
  }

  Future<void> _versioni(List<({File file, DateTime data, String motivo})> copie) async {
    final b = widget.brano;
    String data(DateTime d) =>
        '${d.day.toString().padLeft(2, '0')}/${d.month.toString().padLeft(2, '0')}/${d.year} ${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
    final scelta = await showDialog<File>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Versioni precedenti'),
        content: SizedBox(
          width: 420,
          child: ListView(shrinkWrap: true, children: [
            const Padding(
              padding: EdgeInsets.only(bottom: 8),
              child: Text('Ogni volta che lo spartito viene sostituito, la versione di prima viene conservata qui (le ultime cinque).'),
            ),
            for (final x in copie)
              ListTile(
                leading: const Icon(Icons.description_outlined),
                title: Text(data(x.data)),
                subtitle: Text(x.motivo.isEmpty ? 'copia di sicurezza' : x.motivo),
                onTap: () => Navigator.pop(c, x.file),
              ),
          ]),
        ),
        actions: [TextButton(onPressed: () => Navigator.pop(c), child: const Text('Chiudi'))],
      ),
    );
    if (scelta == null) return;
    await Biblioteca.istanza.recuperaCopia(b, scelta);
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Versione recuperata. Quella sostituita resta fra le versioni precedenti.')));
    }
  }

  @override
  Widget build(BuildContext context) {
    final b = widget.brano;
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final strumento = Catalogo.istanza.perId(b.strumento);
    return MouseRegion(
      onEnter: (_) => setState(() => _sopra = true),
      onExit: (_) => setState(() => _sopra = false),
      child: AnimatedScale(
        scale: _sopra ? 1.02 : 1,
        duration: const Duration(milliseconds: 180),
        child: GestureDetector(
          onTap: widget.onApri,
          onLongPress: _menu,
          onSecondaryTap: _menu,
          child: Container(
            decoration: BoxDecoration(
              color: scuro ? Colori.noceCarta : Colori.carta,
              borderRadius: BorderRadius.circular(18),
              boxShadow: ombraCarta(context),
              border: Border.all(color: schema.outline),
            ),
            clipBehavior: Clip.antiAlias,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Container(
                  height: 104,
                  width: double.infinity,
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: scuro ? [const Color(0xFF3A2D22), Colori.noceCarta] : [const Color(0xFFF4EBD8), Colori.carta],
                    ),
                  ),
                  padding: const EdgeInsets.fromLTRB(14, 10, 14, 0),
                  child: _copertina == null
                      ? PentagrammaDecorativo(seme: b.titolo, colore: scuro ? Colori.avorioTesto : Colori.inchiostro)
                      // il primo rigo vero: inchiostro colorato secondo il tema
                      : ColorFiltered(
                          colorFilter: ColorFilter.mode(scuro ? Colori.avorioScuro : Colori.inchiostro, BlendMode.srcIn),
                          child: Image.memory(_copertina!, fit: BoxFit.contain, filterQuality: FilterQuality.medium, gaplessPlayback: true),
                        ),
                ),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(18, 4, 18, 14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(b.titolo, maxLines: 2, overflow: TextOverflow.ellipsis, style: t.titleLarge),
                        const SizedBox(height: 3),
                        Text(
                            [b.autore.isEmpty ? 'Autore non indicato' : b.autore, if (b.dettaglio.isNotEmpty) b.dettaglio.toLowerCase()].join(' · '),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: t.bodyMedium?.copyWith(color: schema.onSurfaceVariant)),
                        const Spacer(),
                        Row(
                          children: [
                            Icon(Icons.music_note, size: 15, color: schema.primary),
                            const SizedBox(width: 4),
                            Flexible(child: Text(strumento?.nome ?? 'Pianoforte', overflow: TextOverflow.ellipsis, style: t.bodySmall)),
                            const SizedBox(width: 8),
                            _StatoBrano(brano: b, dubbie: _anteprima?.dubbie ?? 0),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// Etichetta sotto ogni brano: da controllare, da iniziare, in studio, studiato.
class _StatoBrano extends StatelessWidget {
  const _StatoBrano({required this.brano, required this.dubbie});
  final Brano brano;
  final int dubbie;

  static String quando(DateTime d) {
    final oggi = DateTime.now();
    final giorni = DateTime(oggi.year, oggi.month, oggi.day).difference(DateTime(d.year, d.month, d.day)).inDays;
    if (giorni <= 0) return 'oggi';
    if (giorni == 1) return 'ieri';
    if (giorni < 7) return '$giorni giorni fa';
    return 'il ${d.day}/${d.month}';
  }

  @override
  Widget build(BuildContext context) {
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final x = Biblioteca.istanza.progresso(brano);
    final (testo, tinta) = dubbie > 0
        ? ('$dubbie ${dubbie == 1 ? 'battuta' : 'battute'} da controllare', const Color(0xFFB2463A))
        : x == null
            ? ('Da iniziare', scuro ? Colori.tenueScuro : Colori.tenue)
            : x.aMeta
                ? ('In studio · battuta ${x.battuta}', Colori.oro)
                : ('Studiato ${quando(x.quando)}', const Color(0xFF5B7F2E));
    return Flexible(
      flex: 2,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
        decoration: BoxDecoration(color: tinta.withValues(alpha: scuro ? 0.24 : 0.14), borderRadius: BorderRadius.circular(999)),
        child: Text(
          testo,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: scuro ? Color.lerp(tinta, Colors.white, 0.45) : Color.lerp(tinta, Colors.black, 0.25)).variato,
        ),
      ),
    );
  }
}

/// Il brano lasciato a metà: un tocco e il leggio riparte dalla battuta e dal tempo di prima.
class _Riprendi extends StatelessWidget {
  const _Riprendi({required this.brano, required this.progresso, required this.onApri});
  final Brano brano;
  final Progresso progresso;
  final VoidCallback onApri;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    final scuro = Theme.of(context).brightness == Brightness.dark;
    final frazione = progresso.battute == 0 ? 0.0 : (progresso.battuta / progresso.battute).clamp(0.0, 1.0);
    return Material(
      color: scuro ? Colori.noceBordo : Colori.sabbia,
      borderRadius: BorderRadius.circular(18),
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onApri,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 18, 14),
          child: Row(children: [
            Container(
              width: 50,
              height: 50,
              decoration: const BoxDecoration(shape: BoxShape.circle, color: Colori.oro),
              child: const Icon(Icons.play_arrow_rounded, color: Colori.carta, size: 30),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(crossAxisAlignment: CrossAxisAlignment.start, mainAxisSize: MainAxisSize.min, children: [
                Text('Riprendere da dove si era rimasti · ${_StatoBrano.quando(progresso.quando)}',
                    maxLines: 1, overflow: TextOverflow.ellipsis, style: t.bodySmall?.copyWith(color: schema.onSurfaceVariant)),
                const SizedBox(height: 2),
                Text([brano.titolo, if (brano.autore.isNotEmpty) brano.autore].join(' · '),
                    maxLines: 1, overflow: TextOverflow.ellipsis, style: t.titleLarge),
                const SizedBox(height: 8),
                Row(children: [
                  Expanded(
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(3),
                      child: LinearProgressIndicator(
                        value: frazione,
                        minHeight: 5,
                        color: Colori.oro,
                        backgroundColor: scuro ? Colori.noceCarta : Colori.sabbiaScura,
                      ),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Text('battuta ${progresso.battuta} / ${progresso.battute} · ${progresso.tempo}%', style: t.bodySmall),
                ]),
              ]),
            ),
          ]),
        ),
      ),
    );
  }
}

class _Vuoto extends StatelessWidget {
  const _Vuoto({required this.onImporta});
  final VoidCallback onImporta;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(26),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: schema.primary.withValues(alpha: 0.4)),
        color: schema.surface.withValues(alpha: 0.5),
      ),
      child: Row(
        children: [
          Image.asset('assets/img/chiave.png', height: 58, color: schema.primary),
          const SizedBox(width: 20),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('La tua biblioteca è ancora vuota', style: t.titleLarge),
                const SizedBox(height: 4),
                Text('Importare uno spartito PDF o MusicXML, oppure cercarlo nell\'archivio.', style: t.bodyMedium?.copyWith(color: schema.onSurfaceVariant)),
              ],
            ),
          ),
          const SizedBox(width: 12),
          OutlinedButton(onPressed: onImporta, child: const Text('Importa')),
        ],
      ),
    );
  }
}


/// Esegue una lettura sul computer mostrando l'avanzamento; null se annullata o non riuscita
/// (l'errore viene mostrato).
Future<T?> conAvanzamento<T>(BuildContext context, String titolo, Future<T> Function(void Function(Avanzamento)) lavoro) async {
  final stato = ValueNotifier(const Avanzamento(0, 0, 'Avvio…'));
  T? risultato;
  Object? errore;
  showDialog<void>(
    context: context,
    barrierDismissible: false,
    builder: (c) => AlertDialog(
      title: Text(titolo),
      content: ValueListenableBuilder<Avanzamento>(
        valueListenable: stato,
        builder: (_, a, __) => Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          LinearProgressIndicator(value: a.totali > 0 ? a.fatte / a.totali : null),
          const SizedBox(height: 12),
          Text(a.messaggio),
          const SizedBox(height: 6),
          Text('Il riconoscimento richiede da qualche secondo a mezzo minuto per pagina.', style: Theme.of(c).textTheme.bodySmall),
        ]),
      ),
      actions: [
        TextButton(onPressed: Riconoscimento.istanza.annulla, child: const Text('Annulla')),
      ],
    ),
  );
  try {
    risultato = await lavoro((a) => stato.value = a);
  } catch (e) {
    errore = e;
  }
  if (context.mounted) Navigator.of(context, rootNavigator: true).pop();
  final testo = '$errore'.replaceFirst('Bad state: ', '');
  if (errore != null && context.mounted && testo != 'Lettura annullata.') {
    await showDialog<void>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Lettura non riuscita'),
        content: Text(testo),
        actions: [TextButton(onPressed: () => Navigator.pop(c), child: const Text('Chiudi'))],
      ),
    );
  }
  return risultato;
}


/// Spartiti tolti dalla biblioteca: si ripristinano o si eliminano per sempre (dopo 30 giorni da soli).
class _Cestino extends StatefulWidget {
  const _Cestino();

  @override
  State<_Cestino> createState() => _CestinoState();
}

class _CestinoState extends State<_Cestino> {
  List<({Brano brano, DateTime tolto})>? _voci;

  @override
  void initState() {
    super.initState();
    _carica();
  }

  Future<void> _carica() async {
    final v = await Biblioteca.istanza.cestino();
    if (mounted) setState(() => _voci = v);
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final voci = _voci;
    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.75),
        child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 4),
            child: Text('Cestino', style: t.titleLarge),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(24, 0, 24, 8),
            child: Text('Gli spartiti tolti dalla biblioteca restano qui per 30 giorni.', style: t.bodySmall),
          ),
          if (voci == null)
            const Padding(padding: EdgeInsets.all(24), child: Center(child: CircularProgressIndicator()))
          else if (voci.isEmpty)
            const Padding(padding: EdgeInsets.all(24), child: Center(child: Text('Il cestino è vuoto.')))
          else
            Flexible(
              child: ListView(shrinkWrap: true, children: [
                for (final v in voci)
                  ListTile(
                    leading: const Icon(Icons.music_note_outlined),
                    title: Text(v.brano.titolo),
                    subtitle: Text('${v.brano.autore.isEmpty ? '' : '${v.brano.autore} · '}tolto il ${v.tolto.day}/${v.tolto.month}/${v.tolto.year}'),
                    trailing: Row(mainAxisSize: MainAxisSize.min, children: [
                      IconButton(
                        tooltip: 'Ripristinare',
                        icon: const Icon(Icons.restore_from_trash_outlined),
                        onPressed: () async {
                          await Biblioteca.istanza.ripristina(v.brano);
                          await _carica();
                        },
                      ),
                      IconButton(
                        tooltip: 'Eliminare definitivamente',
                        icon: Icon(Icons.delete_forever_outlined, color: Theme.of(context).colorScheme.error),
                        onPressed: () async {
                          await Biblioteca.istanza.eliminaDefinitivamente(v.brano);
                          await _carica();
                        },
                      ),
                    ]),
                  ),
              ]),
            ),
          if (voci != null && voci.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 8, 24, 12),
              child: TextButton.icon(
                onPressed: () async {
                  final ok = await showDialog<bool>(
                    context: context,
                    builder: (c) => AlertDialog(
                      title: const Text('Svuotare il cestino?'),
                      content: const Text('Gli spartiti del cestino non si potranno più recuperare.'),
                      actions: [
                        TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Annulla')),
                        TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Svuotare')),
                      ],
                    ),
                  );
                  if (ok != true) return;
                  for (final v in voci) {
                    await Biblioteca.istanza.eliminaDefinitivamente(v.brano);
                  }
                  await _carica();
                },
                icon: const Icon(Icons.delete_forever_outlined),
                label: const Text('Svuotare il cestino'),
              ),
            ),
        ]),
      ),
    );
  }
}
