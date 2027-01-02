import 'dart:io';

import 'package:flutter/material.dart';

import '../main.dart' show mostraInformazioni;
import '../tema.dart';
import '../servizi/audiveris.dart';
import '../servizi/memoria.dart';
import '../servizi/riconoscimento.dart';
import '../servizi/sincronia.dart';
import '../servizi/strumenti.dart';
import '../widget/scelta_lettura.dart';

/// Impostazioni: aspetto, cartella condivisa (sincronizzazione), informazioni.
class ImpostazioniSchermata extends StatelessWidget {
  const ImpostazioniSchermata({super.key});

  static Future<void> apri(BuildContext context) =>
      Navigator.of(context).push(MaterialPageRoute(builder: (_) => const ImpostazioniSchermata()));

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    Widget titolo(String s) => Padding(
          padding: const EdgeInsets.fromLTRB(4, 26, 4, 8),
          child: Text(s, style: t.headlineSmall?.copyWith(fontFamily: 'Cormorant', fontWeight: FontWeight.w700).variato),
        );
    Widget scheda(List<Widget> figli) => Card(
          elevation: 0,
          color: schema.surfaceContainerLow,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18), side: BorderSide(color: schema.outlineVariant)),
          child: Padding(padding: const EdgeInsets.symmetric(vertical: 6), child: Column(children: figli)),
        );
    return Scaffold(
      appBar: AppBar(title: const Text('Impostazioni')),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 680),
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 40),
            children: [
              titolo('Aspetto'),
              scheda([
                ValueListenableBuilder<ThemeMode>(
                  valueListenable: Impostazioni.istanza.tema,
                  builder: (_, m, __) => Padding(
                    padding: const EdgeInsets.all(14),
                    child: SegmentedButton<ThemeMode>(
                      segments: const [
                        ButtonSegment(value: ThemeMode.system, label: Text('Come il sistema'), icon: Icon(Icons.brightness_auto_outlined)),
                        ButtonSegment(value: ThemeMode.light, label: Text('Chiaro'), icon: Icon(Icons.light_mode_outlined)),
                        ButtonSegment(value: ThemeMode.dark, label: Text('Scuro'), icon: Icon(Icons.dark_mode_outlined)),
                      ],
                      selected: {m},
                      onSelectionChanged: (s) => Impostazioni.istanza.impostaTema(s.first),
                    ),
                  ),
                ),
              ]),
              titolo('Lettura dei PDF'),
              scheda([
                ValueListenableBuilder<int>(
                  valueListenable: Impostazioni.istanza.letture,
                  builder: (_, n, __) => Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      SegmentedButton<int>(
                        segments: const [
                          ButtonSegment(value: 1, label: Text('Normale'), icon: Icon(Icons.bolt_outlined)),
                          ButtonSegment(value: 2, label: Text('Accurata'), icon: Icon(Icons.done_all)),
                          ButtonSegment(value: 3, label: Text('Massima'), icon: Icon(Icons.verified_outlined)),
                        ],
                        selected: {n},
                        onSelectionChanged: (s) => Impostazioni.istanza.impostaLetture(s.first),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        switch (n) {
                          1 => 'Una sola lettura per pagina: il modo più rapido.',
                          2 => 'Le pagine con battute dubbie vengono rilette e, battuta per battuta, si tiene la versione migliore. Più lento solo sulle pagine difficili.',
                          _ => 'Le pagine dubbie vengono lette tre volte. Il risultato più preciso, ma sulle pagine difficili richiede circa il triplo del tempo.',
                        },
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ]),
                  ),
                ),
                ValueListenableBuilder<int>(
                  valueListenable: Impostazioni.istanza.risoluzione,
                  builder: (_, dpi, __) {
                    final r = SceltaLettura.risoluzioni;
                    final sel = r.any((x) => x.$1 == dpi) ? dpi : r[1].$1;
                    return Padding(
                      padding: const EdgeInsets.fromLTRB(14, 0, 14, 8),
                      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                        Text('Risoluzione', style: Theme.of(context).textTheme.titleSmall),
                        const SizedBox(height: 8),
                        SegmentedButton<int>(
                          segments: [for (final x in r) ButtonSegment(value: x.$1, label: Text(x.$2), tooltip: x.$3)],
                          selected: {sel},
                          onSelectionChanged: (s) => Impostazioni.istanza.impostaRisoluzione(s.first),
                        ),
                        const SizedBox(height: 6),
                        Text(r.firstWhere((x) => x.$1 == sel).$3, style: Theme.of(context).textTheme.bodySmall),
                      ]),
                    );
                  },
                ),
                ValueListenableBuilder<bool>(
                  valueListenable: Impostazioni.istanza.originaleAccanto,
                  builder: (_, si, __) => SwitchListTile(
                    title: const Text('Aprire il PDF originale in correzione'),
                    subtitle: const Text('Su iPad e computer il PDF da cui è stato letto il brano si apre da solo accanto allo spartito'),
                    value: si,
                    onChanged: Impostazioni.istanza.impostaOriginaleAccanto,
                  ),
                ),
                ValueListenableBuilder<bool>(
                  valueListenable: Impostazioni.istanza.chiediAllaLettura,
                  builder: (_, si, __) => SwitchListTile(
                    title: const Text('Chiedere a ogni lettura'),
                    subtitle: const Text('Prima di leggere un PDF si possono scegliere precisione e risoluzione'),
                    value: si,
                    onChanged: Impostazioni.istanza.impostaChiedi,
                  ),
                ),
              ]),
              if (Audiveris.istanza.supportato) ...[
                titolo('Secondo motore: Audiveris'),
                const _Audiveris(),
              ],
              titolo('Memoria delle correzioni'),
              scheda([const _Memoria()]),
              titolo('Cartella condivisa'),
              const _Sincronizzazione(),
              titolo('Musicalia'),
              scheda([
                ListTile(
                  leading: const Icon(Icons.info_outline),
                  title: const Text('Informazioni'),
                  onTap: () => mostraInformazioni(context),
                ),
              ]),
            ],
          ),
        ),
      ),
    );
  }
}

class _Sincronizzazione extends StatelessWidget {
  const _Sincronizzazione();

  String _quando(DateTime d) {
    final ora = DateTime.now();
    final diff = ora.difference(d);
    if (diff.inMinutes < 1) return 'pochi secondi fa';
    if (diff.inMinutes < 60) return '${diff.inMinutes} min fa';
    String due(int n) => n.toString().padLeft(2, '0');
    final orario = '${due(d.hour)}:${due(d.minute)}';
    if (d.year == ora.year && d.month == ora.month && d.day == ora.day) return 'oggi alle $orario';
    return '${d.day}/${d.month}/${d.year} alle $orario';
  }

  @override
  Widget build(BuildContext context) {
    final s = Sincronia.istanza;
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    return Card(
      elevation: 0,
      color: schema.surfaceContainerLow,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18), side: BorderSide(color: schema.outlineVariant)),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(18, 16, 18, 14),
        child: ListenableBuilder(
          listenable: Listenable.merge([s.nomeCartella, s.inCorso, s.ultima, s.errore]),
          builder: (context, _) {
            final nome = s.nomeCartella.value;
            return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(
                'Per avere gli stessi spartiti e le stesse composizioni su iPad, iPhone, Android, Mac e PC: '
                'scegliere su ogni dispositivo la stessa cartella di iCloud Drive, Google Drive, OneDrive o Dropbox. '
                'Musicalia vi copia gli spartiti importati (con i PDF originali) e le composizioni, e prende quelli degli altri dispositivi. '
                'Non serve nessun account: i file li spostano le app dei servizi cloud.'
                '${Platform.isAndroid ? ' Su Android, se la cartella del servizio non compare nella scelta, serve un\'app che la copi '
                    'nella memoria del dispositivo (per esempio MEGA, Autosync o FolderSync): poi si sceglie la cartella copiata.' : ''}',
                style: t.bodyMedium?.copyWith(color: schema.onSurfaceVariant, height: 1.4),
              ),
              const SizedBox(height: 16),
              Row(children: [
                Icon(nome == null ? Icons.folder_off_outlined : Icons.folder_shared_outlined, color: schema.primary),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                    Text(nome ?? 'Nessuna cartella scelta', style: t.titleMedium),
                    if (nome != null)
                      Text(
                        s.inCorso.value
                            ? 'Sincronizzazione in corso…'
                            : s.errore.value != null
                                ? 'Ultimo tentativo non riuscito: ${s.errore.value}'
                                : s.ultima.value != null
                                    ? 'Sincronizzato ${_quando(s.ultima.value!)}'
                                    : 'Non ancora sincronizzato',
                        style: t.bodySmall?.copyWith(color: s.errore.value != null ? schema.error : schema.onSurfaceVariant),
                      ),
                  ]),
                ),
                if (s.inCorso.value) const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2)),
              ]),
              const SizedBox(height: 14),
              Wrap(spacing: 10, runSpacing: 8, children: [
                FilledButton.tonalIcon(
                  icon: const Icon(Icons.create_new_folder_outlined),
                  label: Text(nome == null ? 'Scegliere la cartella' : 'Cambiare cartella'),
                  onPressed: () async {
                    try {
                      await s.scegli();
                    } catch (e) {
                      if (context.mounted) ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Cartella non disponibile: $e')));
                    }
                  },
                ),
                if (nome != null)
                  OutlinedButton.icon(
                    icon: const Icon(Icons.sync),
                    label: const Text('Sincronizzare ora'),
                    onPressed: s.inCorso.value ? null : s.sincronizza,
                  ),
                if (nome != null)
                  TextButton(
                    onPressed: () async {
                      final ok = await showDialog<bool>(
                        context: context,
                        builder: (c) => AlertDialog(
                          title: const Text('Scollegare la cartella?'),
                          content: const Text('Gli spartiti restano su questo dispositivo e nella cartella; semplicemente non verranno più sincronizzati.'),
                          actions: [
                            TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Annulla')),
                            TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Scollegare')),
                          ],
                        ),
                      );
                      if (ok == true) await s.scollega();
                    },
                    child: const Text('Scollegare'),
                  ),
              ]),
            ]);
          },
        ),
      ),
    );
  }
}


/// Secondo motore di riconoscimento: scaricamento, scelta, rimozione.
class _Audiveris extends StatefulWidget {
  const _Audiveris();

  @override
  State<_Audiveris> createState() => _AudiverisState();
}

class _AudiverisState extends State<_Audiveris> {
  final a = Audiveris.istanza;

  @override
  void initState() {
    super.initState();
    a.controlla();
  }

  Future<void> _installa() async {
    try {
      await a.installa();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Audiveris è pronto: si può scegliere nella lettura dei PDF.')));
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Audiveris non installato: ${'$e'.replaceFirst('Bad state: ', '')}')));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    final schema = Theme.of(context).colorScheme;
    return Card(
      elevation: 0,
      color: schema.surfaceContainerLow,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18), side: BorderSide(color: schema.outlineVariant)),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: ListenableBuilder(
          listenable: Listenable.merge([a.installato, a.scaricamento, Impostazioni.istanza.motore]),
          builder: (context, _) {
            final scarico = a.scaricamento.value;
            return Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(
                'Audiveris è un programma libero di riconoscimento degli spartiti che lavora in modo diverso da homr: '
                'i due motori sbagliano in punti diversi. Con «Confronto» Musicalia legge con entrambi e tiene, battuta per battuta, '
                'la versione che torna, recuperando anche le battute perse. Il risultato arriva sugli altri dispositivi con la cartella condivisa.',
                style: t.bodySmall,
              ),
              const SizedBox(height: 12),
              if (scarico != null) ...[
                LinearProgressIndicator(value: scarico > 0 ? scarico : null),
                const SizedBox(height: 8),
                Row(children: [
                  Expanded(child: Text(scarico < 0.92 ? 'Scaricamento… ${(scarico / 0.92 * 100).round()}%' : 'Installazione…')),
                  TextButton(onPressed: a.annullaScaricamento, child: const Text('Annulla')),
                ]),
              ] else if (!a.installato.value)
                FilledButton.tonalIcon(
                  onPressed: _installa,
                  icon: const Icon(Icons.download_outlined),
                  label: const Text('Scaricare Audiveris (circa 80 MB)'),
                )
              else ...[
                Text('Motore predefinito', style: t.titleSmall),
                const SizedBox(height: 8),
                SegmentedButton<Motore>(
                  segments: [for (final m in Motore.values) ButtonSegment(value: m, label: Text(m.etichetta))],
                  selected: {Motore.daNome(Impostazioni.istanza.motore.value)},
                  onSelectionChanged: (s) => Impostazioni.istanza.impostaMotore(s.first.name),
                ),
                const SizedBox(height: 8),
                Row(children: [
                  Expanded(child: Text('Audiveris ${Audiveris.versione} installato', style: t.bodySmall)),
                  TextButton(
                    onPressed: () async {
                      await a.rimuovi();
                      if (Impostazioni.istanza.motore.value != 'homr') await Impostazioni.istanza.impostaMotore('homr');
                    },
                    child: const Text('Rimuovere'),
                  ),
                ]),
              ],
            ]);
          },
        ),
      ),
    );
  }
}


/// Battute corrette a mano che l'app ricorda per le letture successive.
class _Memoria extends StatefulWidget {
  const _Memoria();

  @override
  State<_Memoria> createState() => _MemoriaState();
}

class _MemoriaState extends State<_Memoria> {
  int? _quante;

  @override
  void initState() {
    super.initState();
    _conta();
  }

  Future<void> _conta() async {
    final n = await MemoriaCorrezioni.istanza.quante();
    if (mounted) setState(() => _quante = n);
  }

  Future<void> _dimentica() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Dimenticare le correzioni?'),
        content: const Text('Le prossime letture non useranno più le battute corrette finora. Gli spartiti già corretti restano come sono.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Annulla')),
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Dimenticare')),
        ],
      ),
    );
    if (ok != true) return;
    await MemoriaCorrezioni.istanza.dimentica();
    await _conta();
  }

  @override
  Widget build(BuildContext context) {
    final n = _quante;
    return ListTile(
      leading: const Icon(Icons.auto_fix_high_outlined),
      title: Text(n == null ? '…' : (n == 0 ? 'Nessuna battuta ricordata' : (n == 1 ? '1 battuta ricordata' : '$n battute ricordate'))),
      subtitle: const Text('Quando si salva la correzione di uno spartito letto da PDF, le battute cambiate vengono ricordate: '
          'se una lettura successiva sbaglia nello stesso modo, la correzione viene applicata da sola (e la battuta resta da controllare). '
          'Tutto resta su questo dispositivo.'),
      isThreeLine: true,
      trailing: n != null && n > 0 ? TextButton(onPressed: _dimentica, child: const Text('Dimenticare')) : null,
    );
  }
}
