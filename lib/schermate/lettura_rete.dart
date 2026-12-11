import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import '../servizi/biblioteca.dart';
import '../servizi/rete_omr.dart';
import '../servizi/riconoscimento.dart';

// ======================================================================
// Computer: pannello «Lettura per iPhone e iPad»
// ======================================================================

Future<void> mostraServizioLettura(BuildContext context) async {
  final s = ServizioLettura.istanza;
  if (s.codice.isEmpty) await s.avvio();
  final indirizzi = await s.indirizzi();
  if (!context.mounted) return;
  await showDialog<void>(
    context: context,
    builder: (c) => StatefulBuilder(
      builder: (c, aggiorna) {
        final t = Theme.of(c).textTheme;
        final schema = Theme.of(c).colorScheme;
        return AlertDialog(
          title: const Text('Lettura per iPhone e iPad'),
          content: SizedBox(
            width: 460,
            child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(
                'Con questa funzione attiva, Musicalia su iPhone e iPad può far leggere i PDF a questo computer, '
                'purché sia acceso, con Musicalia aperta e collegato alla stessa rete Wi-Fi.',
                style: t.bodyMedium,
              ),
              const SizedBox(height: 12),
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text('Attiva'),
                value: s.attivo.value,
                onChanged: (v) async {
                  try {
                    v ? await s.accendi() : await s.spegni();
                  } catch (e) {
                    if (c.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Non è stato possibile attivare la funzione: $e')));
                    }
                  }
                  aggiorna(() {});
                },
              ),
              if (s.attivo.value) ...[
                const SizedBox(height: 8),
                Text('Codice da inserire su iPhone o iPad la prima volta', style: t.bodySmall?.copyWith(color: schema.onSurfaceVariant)),
                const SizedBox(height: 4),
                Row(children: [
                  SelectableText(
                    '${s.codice.substring(0, 3)} ${s.codice.substring(3)}',
                    style: t.displaySmall?.copyWith(fontWeight: FontWeight.w600, letterSpacing: 4, fontFeatures: const [FontFeature.tabularFigures()]),
                  ),
                  const Spacer(),
                  TextButton(
                    onPressed: () async {
                      await s.nuovoCodice();
                      aggiorna(() {});
                    },
                    child: const Text('Cambiare codice'),
                  ),
                ]),
                const SizedBox(height: 10),
                Text('Nome: ${s.nomeComputer}', style: t.bodySmall),
                if (indirizzi.isNotEmpty)
                  Text('Indirizzo (se l\'iPhone non trova il computer da solo): ${indirizzi.join(', ')}', style: t.bodySmall),
                if (Platform.isWindows) ...[
                  const SizedBox(height: 8),
                  Text(
                    'Se Windows chiede il permesso per la rete, consentire l\'accesso alle reti private.',
                    style: t.bodySmall?.copyWith(color: schema.onSurfaceVariant),
                  ),
                ],
              ],
            ]),
          ),
          actions: [TextButton(onPressed: () => Navigator.pop(c), child: const Text('Chiudi'))],
        );
      },
    ),
  );
}

// ======================================================================
// iPhone e iPad: lettura di un PDF tramite il computer
// ======================================================================

/// Sceglie il computer (trovato in rete o inserito a mano), chiede il codice se serve
/// e restituisce lettore e codice pronti per l'uso.
Future<(Lettore, String)?> scegliLettore(BuildContext context) async {
  final cliente = ClienteLettura.istanza;
  // la ricerca prosegue mentre il dialogo è aperto (iOS può chiedere prima il permesso per la rete locale)
  unawaited(cliente.cerca());
  Lettore? ultimo;
  try {
    ultimo = await cliente.ultimoUsato();
  } catch (_) {}
  if (!context.mounted) return null;

  final scelto = await showDialog<Lettore>(
    context: context,
    builder: (c) => AlertDialog(
      title: const Text('Leggere il PDF con il computer'),
      content: SizedBox(
        width: 420,
        child: ValueListenableBuilder<List<Lettore>>(
          valueListenable: cliente.lettori,
          builder: (c, trovati, _) {
            final t = Theme.of(c).textTheme;
            final elenco = [...trovati];
            final u = ultimo;
            if (u != null && !elenco.any((l) => l.chiave == u.chiave)) elenco.add(u);
            return Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(
                'Su iPhone e iPad lo spartito viene letto da Musicalia sul Mac o sul PC, collegato alla stessa rete Wi-Fi.',
                style: t.bodyMedium,
              ),
              const SizedBox(height: 12),
              for (final l in elenco)
                ListTile(
                  contentPadding: EdgeInsets.zero,
                  leading: const Icon(Icons.computer_rounded),
                  title: Text(l.nome),
                  subtitle: Text(trovati.contains(l) ? 'Trovato in rete' : 'Usato l\'ultima volta · ${l.indirizzo}'),
                  onTap: () => Navigator.pop(c, l),
                ),
              if (trovati.isEmpty) ...[
                const Row(children: [
                  SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)),
                  SizedBox(width: 12),
                  Expanded(child: Text('Ricerca dei computer…')),
                ]),
                const SizedBox(height: 12),
                Text(
                  'Sul computer: aprire Musicalia, nella Biblioteca toccare l\'icona con computer e telefono '
                  'e attivare «Lettura per iPhone e iPad».',
                  style: t.bodySmall,
                ),
              ],
            ]);
          },
        ),
      ),
      actions: [
        TextButton(
          onPressed: () async {
            final l = await _chiediIndirizzo(c);
            if (l != null && c.mounted) Navigator.pop(c, l);
          },
          child: const Text('Inserire l\'indirizzo'),
        ),
        TextButton(onPressed: () => Navigator.pop(c), child: const Text('Annulla')),
      ],
    ),
  );
  if (scelto == null || !context.mounted) return null;
  var codice = await cliente.codiceSalvato(scelto);
  if (codice == null) {
    codice = await _chiediCodice(context, scelto, false);
    if (codice == null) return null;
  }
  return (scelto, codice);
}

Future<Lettore?> _chiediIndirizzo(BuildContext context) async {
  final campo = TextEditingController();
  String? errore;
  var verifica = false;
  return showDialog<Lettore>(
    context: context,
    builder: (c) => StatefulBuilder(
      builder: (c, aggiorna) => AlertDialog(
        title: const Text('Indirizzo del computer'),
        content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
          const Text('Si legge sul computer, nel pannello «Lettura per iPhone e iPad».'),
          const SizedBox(height: 10),
          TextField(
            controller: campo,
            autofocus: true,
            keyboardType: const TextInputType.numberWithOptions(decimal: true),
            decoration: InputDecoration(hintText: '192.168.1.20', errorText: errore),
          ),
        ]),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c), child: const Text('Annulla')),
          FilledButton(
            onPressed: verifica
                ? null
                : () async {
                    aggiorna(() {
                      verifica = true;
                      errore = null;
                    });
                    try {
                      final l = await ClienteLettura.istanza.verifica(campo.text.trim());
                      if (c.mounted) Navigator.pop(c, l);
                    } catch (e) {
                      aggiorna(() {
                        verifica = false;
                        errore = '$e'.replaceFirst('Bad state: ', '');
                      });
                    }
                  },
            child: Text(verifica ? 'Verifica…' : 'Collegare'),
          ),
        ],
      ),
    ),
  );
}

Future<String?> _chiediCodice(BuildContext context, Lettore l, bool sbagliato) async {
  final campo = TextEditingController();
  final codice = await showDialog<String>(
    context: context,
    builder: (c) => AlertDialog(
      title: Text('Abbinamento con ${l.nome}'),
      content: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(sbagliato
            ? 'Il codice non è corretto (forse è stato cambiato sul computer). Inserire il codice attuale.'
            : 'Inserire il codice di 6 cifre mostrato sul computer, nel pannello «Lettura per iPhone e iPad». Serve solo la prima volta.'),
        const SizedBox(height: 10),
        TextField(
          controller: campo,
          autofocus: true,
          keyboardType: TextInputType.number,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(6)],
          style: const TextStyle(fontSize: 26, letterSpacing: 6),
          decoration: const InputDecoration(hintText: '000000'),
          onSubmitted: (v) => Navigator.pop(c, v),
        ),
      ]),
      actions: [
        TextButton(onPressed: () => Navigator.pop(c), child: const Text('Annulla')),
        FilledButton(onPressed: () => Navigator.pop(c, campo.text), child: const Text('Continuare')),
      ],
    ),
  );
  if (codice == null || codice.length != 6) return null;
  return codice;
}

/// Legge il PDF tramite il computer e aggiunge lo spartito alla biblioteca.
Future<Brano?> riconosciInRete(BuildContext context, String pdf) async {
  final scelta = await scegliLettore(context);
  if (scelta == null || !context.mounted) return null;
  var (lettore, codice) = scelta;
  final cliente = ClienteLettura.istanza;
  for (var tentativo = 0; tentativo < 3; tentativo++) {
    final stato = ValueNotifier(const Avanzamento(0, 0, 'Collegamento…'));
    String? xml;
    Object? errore;
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (c) => AlertDialog(
        title: Text('Lettura di «${p.basenameWithoutExtension(pdf)}»'),
        content: ValueListenableBuilder<Avanzamento>(
          valueListenable: stato,
          builder: (_, a, __) => Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.start, children: [
            LinearProgressIndicator(value: a.totali > 0 ? a.fatte / a.totali : null),
            const SizedBox(height: 12),
            Text(a.messaggio),
            const SizedBox(height: 6),
            Text('Lo spartito viene letto da ${lettore.nome}: da qualche secondo a mezzo minuto per pagina.', style: Theme.of(c).textTheme.bodySmall),
          ]),
        ),
        actions: [TextButton(onPressed: cliente.annulla, child: const Text('Annulla'))],
      ),
    );
    try {
      xml = await cliente.leggi(lettore, codice, pdf, (a) => stato.value = a);
    } catch (e) {
      errore = e;
    }
    if (context.mounted) Navigator.of(context, rootNavigator: true).pop();
    if (!context.mounted) return null;
    if (errore is CodiceSbagliato) {
      final nuovo = await _chiediCodice(context, lettore, true);
      if (nuovo == null || !context.mounted) return null;
      codice = nuovo;
      continue;
    }
    if (errore != null) {
      await showDialog<void>(
        context: context,
        builder: (c) => AlertDialog(
          title: const Text('Lettura non riuscita'),
          content: Text('$errore'.replaceFirst('Bad state: ', '')),
          actions: [TextButton(onPressed: () => Navigator.pop(c), child: const Text('Chiudi'))],
        ),
      );
      return null;
    }
    await cliente.salvaCodice(lettore, codice);
    final tmp = await getTemporaryDirectory();
    final nome = p.basenameWithoutExtension(pdf).replaceAll(RegExp(r'[\\/:*?"<>|]'), '');
    final f = File(p.join(tmp.path, '${nome.isEmpty ? 'Spartito' : nome}.musicxml'));
    await f.writeAsString(xml!);
    try {
      return await Biblioteca.istanza.importa(f.path, dettaglio: 'Riconosciuto da PDF', pdfOriginale: pdf);
    } finally {
      try {
        await f.delete();
      } catch (_) {}
    }
  }
  return null;
}
