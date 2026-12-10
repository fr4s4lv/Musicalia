import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart' show rootBundle;

import 'biblioteca.dart';

class Raccolta {
  Raccolta(this.repo, this.ramo, this.nome, this.genere, this.licenza);
  final String repo;
  final String ramo;
  final String nome;
  final String genere;
  final String licenza;
}

class BranoArchivio {
  BranoArchivio(this.raccolta, this.file, this.titolo, this.autore, this.dettaglio, this.righi);
  final Raccolta raccolta;
  final String file;
  final String titolo;
  final String autore;
  final String dettaglio;
  final int righi;

  String get url => 'https://raw.githubusercontent.com/${raccolta.repo}/${raccolta.ramo}/${file.split('/').map(Uri.encodeComponent).join('/')}';
  String get chiave => '${raccolta.repo}/$file';
  late final String _testoRicerca = '$titolo $autore $dettaglio ${raccolta.nome}'.toLowerCase();
}

/// Catalogo dei brani di KernScores, scaricati da GitHub quando si aprono.
class Archivio {
  Archivio._();
  static final Archivio istanza = Archivio._();

  final List<Raccolta> raccolte = [];
  final List<BranoArchivio> brani = [];
  String fonte = '';

  Future<void> carica() async {
    if (brani.isNotEmpty) return;
    final j = jsonDecode(await rootBundle.loadString('assets/dati/archivio.json')) as Map<String, dynamic>;
    fonte = j['fonte'] as String? ?? '';
    for (final r in j['raccolte'] as List) {
      raccolte.add(Raccolta(r['repo'] as String, r['ramo'] as String, r['nome'] as String, r['genere'] as String, r['licenza'] as String? ?? ''));
    }
    for (final b in j['brani'] as List) {
      brani.add(BranoArchivio(raccolte[b['r'] as int], b['f'] as String, b['t'] as String, b['a'] as String, b['d'] as String? ?? '', b['p'] as int? ?? 1));
    }
  }

  List<String> get generi => {for (final r in raccolte) r.genere}.toList();

  List<BranoArchivio> cerca(String testo, {String? genere}) {
    final parole = testo.toLowerCase().split(RegExp(r'\s+')).where((p) => p.isNotEmpty).toList();
    return brani.where((b) {
      if (genere != null && b.raccolta.genere != genere) return false;
      return parole.every(b._testoRicerca.contains);
    }).toList();
  }

  /// Scarica il brano e lo aggiunge alla biblioteca (o lo ritrova se c'è già).
  Future<Brano> scarica(BranoArchivio b) async {
    final bib = Biblioteca.istanza;
    for (final x in bib.importati) {
      if (x.dettaglio == b.raccolta.nome && x.titolo == _titoloCompleto(b)) return x;
    }
    final client = HttpClient()..connectionTimeout = const Duration(seconds: 20);
    try {
      final req = await client.getUrl(Uri.parse(b.url));
      final res = await req.close();
      if (res.statusCode != 200) throw HttpException('Errore ${res.statusCode}');
      final testo = await res.transform(utf8.decoder).join();
      final nome = b.file.split('/').last;
      return bib.aggiungiTesto(nome, testo,
          titolo: _titoloCompleto(b), autore: b.autore, dettaglio: b.raccolta.nome, strumento: _strumento(b));
    } finally {
      client.close();
    }
  }

  String _titoloCompleto(BranoArchivio b) => b.dettaglio.isEmpty ? b.titolo : '${b.titolo} (${b.dettaglio})';

  String _strumento(BranoArchivio b) {
    switch (b.raccolta.genere) {
      case 'Archi':
        return 'violino';
      case 'Coro':
        return 'organo';
      default:
        return 'pianoforte';
    }
  }
}
