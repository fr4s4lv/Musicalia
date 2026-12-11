import 'dart:io';

import 'package:flutter/material.dart';
import 'package:path/path.dart' as p;
import 'package:wakelock_plus/wakelock_plus.dart';

import '../servizi/biblioteca.dart';
import '../servizi/server_locale.dart';
import '../widget/pagina_web.dart';

/// Lettura di uno spartito PDF direttamente sul dispositivo (iPad, iPhone…):
/// la pagina web disegna il PDF e lo legge con homr in Pyodide.
/// Restituisce il brano aggiunto alla biblioteca, oppure null.
class LetturaPdfSchermata extends StatefulWidget {
  const LetturaPdfSchermata({super.key, required this.pdf});
  final String pdf;

  static Future<Brano?> apri(BuildContext context, String pdf) =>
      Navigator.of(context).push<Brano>(MaterialPageRoute(fullscreenDialog: true, builder: (_) => LetturaPdfSchermata(pdf: pdf)));

  @override
  State<LetturaPdfSchermata> createState() => _LetturaPdfSchermataState();
}

class _LetturaPdfSchermataState extends State<LetturaPdfSchermata> {
  String? _servito;
  bool _finito = false;
  bool _errore = false;

  @override
  void initState() {
    super.initState();
    WakelockPlus.enable().catchError((_) {});
    _prepara();
  }

  @override
  void dispose() {
    WakelockPlus.disable().catchError((_) {});
    super.dispose();
  }

  Future<void> _prepara() async {
    final cartella = await ServerLocale.cartellaLavoro();
    for (final f in cartella.listSync()) {
      try {
        f.deleteSync(recursive: true);
      } catch (_) {}
    }
    final nome = 'spartito-${DateTime.now().millisecondsSinceEpoch}.pdf';
    await File(widget.pdf).copy(p.join(cartella.path, nome));
    if (mounted) setState(() => _servito = '/lavoro/$nome');
  }

  Future<void> _fatto(String xml) async {
    final cartella = await ServerLocale.cartellaLavoro();
    final nome = p.basenameWithoutExtension(widget.pdf).replaceAll(RegExp(r'[\\/:*?"<>|]'), '').trim();
    final f = File(p.join(cartella.path, '${nome.isEmpty ? 'Spartito' : nome}.musicxml'));
    await f.writeAsString(xml);
    final brano = await Biblioteca.istanza.importa(f.path, dettaglio: 'Riconosciuto da PDF', pdfOriginale: widget.pdf);
    _finito = true;
    if (mounted) Navigator.of(context).pop(brano);
  }

  Future<bool> _confermaUscita() async {
    if (_finito || _errore) return true;
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Interrompere la lettura?'),
        content: const Text('Lo spartito non verrà aggiunto alla biblioteca.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Continuare')),
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Interrompere')),
        ],
      ),
    );
    return ok == true;
  }

  @override
  Widget build(BuildContext context) {
    final scuro = Theme.of(context).brightness == Brightness.dark;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (fatto, _) async {
        if (fatto) return;
        if (await _confermaUscita() && context.mounted) Navigator.of(context).pop();
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text(p.basenameWithoutExtension(widget.pdf), overflow: TextOverflow.ellipsis),
          leading: IconButton(
            icon: const Icon(Icons.close),
            tooltip: 'Interrompere',
            onPressed: () async {
              if (await _confermaUscita() && context.mounted) Navigator.of(context).pop();
            },
          ),
        ),
        body: _servito == null
            ? const Center(child: CircularProgressIndicator())
            : PaginaWeb(
                percorso: '/app/lettura-pdf.html',
                parametri: {'pdf': _servito!, 'titolo': p.basenameWithoutExtension(widget.pdf), 'tema': scuro ? 'scuro' : 'chiaro'},
                onCreata: (c) {
                  c.addJavaScriptHandler(
                    handlerName: 'fatto',
                    callback: (a) {
                      if (a.isNotEmpty && a.first is String) _fatto(a.first as String);
                      return null;
                    },
                  );
                  c.addJavaScriptHandler(
                    handlerName: 'errore',
                    callback: (a) {
                      _errore = true;
                      return null;
                    },
                  );
                },
              ),
      ),
    );
  }
}
