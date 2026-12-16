import 'dart:async';
import 'dart:io';

import 'package:flutter/services.dart';

/// Nota da una tastiera MIDI: [acceso] false quando il tasto viene rilasciato.
class NotaMidi {
  const NotaMidi(this.acceso, this.numero, this.velocita);
  final bool acceso;
  final int numero;
  final int velocita;
}

/// Tastiere MIDI su iPhone, iPad e Mac (CoreMIDI). Su Windows si usa il MIDI del motore web.
class MidiIngresso {
  MidiIngresso._();
  static final MidiIngresso istanza = MidiIngresso._();

  static const _c = MethodChannel('musicalia/midi');
  final _note = StreamController<NotaMidi>.broadcast();
  bool _avviato = false;

  bool get supportato => Platform.isIOS || Platform.isMacOS;
  Stream<NotaMidi> get note => _note.stream;

  /// Avvia l'ascolto e restituisce i nomi dei dispositivi collegati.
  Future<List<String>> avvia() async {
    if (!supportato) return const [];
    if (!_avviato) {
      _avviato = true;
      _c.setMethodCallHandler((call) async {
        if (call.method == 'nota') {
          final a = (call.arguments as List).cast<int>();
          _note.add(NotaMidi(a[0] == 1, a[1], a[2]));
        }
      });
    }
    try {
      return (await _c.invokeListMethod<String>('avvia')) ?? const [];
    } on MissingPluginException {
      return const [];
    }
  }
}
