import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';

/// Chiede dove salvare un file e lo scrive. Restituisce true se salvato.
Future<bool> salvaFileConNome(String nome, String base64) async {
  final bytes = base64Decode(base64);
  final percorso = await FilePicker.platform.saveFile(
    dialogTitle: 'Salva «$nome»',
    fileName: nome,
    bytes: bytes,
  );
  if (percorso == null) return false;
  // su computer il file va scritto da noi; su iPhone e iPad lo scrive già il sistema
  if (Platform.isWindows || Platform.isMacOS || Platform.isLinux) {
    await File(percorso).writeAsBytes(bytes);
  }
  return true;
}
