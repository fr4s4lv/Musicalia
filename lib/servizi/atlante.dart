import 'dart:convert';

import 'package:flutter/services.dart';

/// Una parte dello strumento, numerata come nel disegno.
class Parte {
  const Parte(this.numero, this.nome, this.descrizione);
  final int numero;
  final String nome;
  final String descrizione;
}

/// Scheda dell'atlante: descrizione, suono, tecnica, storia, curiosità e parti.
class VoceAtlante {
  const VoceAtlante({
    required this.descrizione,
    required this.suono,
    required this.tecnica,
    required this.storia,
    required this.curiosita,
    required this.parti,
  });

  final List<String> descrizione;
  final List<String> suono;
  final List<String> tecnica;
  final List<String> storia;
  final List<String> curiosita;
  final List<Parte> parti;

  static List<String> _testi(dynamic x) => x == null ? const [] : (x is String ? [x] : (x as List).cast<String>());

  factory VoceAtlante.daJson(Map<String, dynamic> j) => VoceAtlante(
        descrizione: _testi(j['descrizione']),
        suono: _testi(j['suono']),
        tecnica: _testi(j['tecnica']),
        storia: _testi(j['storia']),
        curiosita: _testi(j['curiosita']),
        parti: [
          for (final (i, p) in ((j['parti'] as List?) ?? const []).indexed)
            Parte((p['n'] as int?) ?? i + 1, p['nome'] as String, (p['descrizione'] as String?) ?? ''),
        ],
      );
}

/// Le schede stanno in assets/dati/atlante/, un file per famiglia di strumenti.
class Atlante {
  Atlante._();
  static final Atlante istanza = Atlante._();

  static const _file = [
    'tastiere', 'archi', 'pizzicate', 'legni', 'sassofoni', 'ottoni', 'ance', 'popolari', 'voci',
    'idiofoni', 'membranofoni', 'elettrofoni',
  ];

  Map<String, VoceAtlante>? _voci;

  Future<VoceAtlante?> voce(String id) async {
    if (_voci == null) {
      final tutte = <String, VoceAtlante>{};
      for (final nome in _file) {
        try {
          final j = jsonDecode(await rootBundle.loadString('assets/dati/atlante/$nome.json')) as Map<String, dynamic>;
          j.forEach((k, v) => tutte[k] = VoceAtlante.daJson(v as Map<String, dynamic>));
        } catch (_) {}
      }
      _voci = tutte;
    }
    return _voci![id];
  }

  /// Disegno dello strumento, se c'è.
  Future<String?> disegno(String id) async {
    try {
      return await rootBundle.loadString('assets/img/strumenti/$id.svg');
    } catch (_) {
      return null;
    }
  }
}
