import 'dart:math';

import 'package:flutter/material.dart';

import '../tema.dart';

/// Piccolo frammento di pentagramma con note, diverso per ogni brano.
class PentagrammaDecorativo extends StatelessWidget {
  const PentagrammaDecorativo({super.key, required this.seme, this.colore});
  final String seme;
  final Color? colore;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      painter: _Pittore(seme.hashCode, colore ?? Colori.inchiostro),
      size: Size.infinite,
    );
  }
}

class _Pittore extends CustomPainter {
  _Pittore(this.seme, this.colore);
  final int seme;
  final Color colore;

  @override
  void paint(Canvas canvas, Size size) {
    final r = Random(seme);
    final linea = Paint()
      ..color = colore.withValues(alpha: 0.28)
      ..strokeWidth = 1;
    final passo = size.height / 9;
    final alto = size.height / 2 - passo * 2;
    for (var i = 0; i < 5; i++) {
      final y = alto + i * passo;
      canvas.drawLine(Offset(0, y), Offset(size.width, y), linea);
    }
    final nota = Paint()..color = colore.withValues(alpha: 0.75);
    final gambo = Paint()
      ..color = colore.withValues(alpha: 0.75)
      ..strokeWidth = 1.3;
    final n = 7 + r.nextInt(4);
    final larghezzaUtile = size.width - 40;
    var prec = 4;
    for (var i = 0; i < n; i++) {
      final x = 24 + larghezzaUtile * i / n;
      prec = (prec + r.nextInt(5) - 2).clamp(0, 8);
      final y = alto + passo * 4 - prec * passo / 2;
      canvas.save();
      canvas.translate(x, y);
      canvas.rotate(-0.35);
      canvas.drawOval(Rect.fromCenter(center: Offset.zero, width: passo * 1.25, height: passo * 0.85), nota);
      canvas.restore();
      final suGiu = prec < 4 ? -1 : 1;
      final gx = suGiu < 0 ? x + passo * 0.58 : x - passo * 0.58;
      canvas.drawLine(Offset(gx, y), Offset(gx, y + suGiu * -passo * 3.3), gambo);
      if (i % 4 == 3) {
        final bx = x + 12;
        canvas.drawLine(Offset(bx, alto - 2), Offset(bx, alto + passo * 4 + 2), linea..strokeWidth = 1.2);
        linea.strokeWidth = 1;
      }
    }
  }

  @override
  bool shouldRepaint(covariant _Pittore old) => old.seme != seme || old.colore != colore;
}

/// Medaglione con l'iniziale dello strumento.
class Medaglione extends StatelessWidget {
  const Medaglione({super.key, required this.testo, this.dimensione = 54});
  final String testo;
  final double dimensione;

  @override
  Widget build(BuildContext context) {
    final schema = Theme.of(context).colorScheme;
    return Container(
      width: dimensione,
      height: dimensione,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        gradient: const RadialGradient(center: Alignment(-0.3, -0.4), colors: [Colori.oroChiaro, Colori.oro]),
        boxShadow: [BoxShadow(color: Colori.oro.withValues(alpha: 0.35), blurRadius: 12, offset: const Offset(0, 4))],
        border: Border.all(color: schema.surface, width: 2),
      ),
      child: Text(
        testo,
        style: TextStyle(fontFamily: fontTitoli, fontSize: dimensione * 0.52, fontWeight: FontWeight.w600, color: const Color(0xFF1B140E), height: 1.1).variato,
      ),
    );
  }
}

/// Titolo di sezione con filetto dorato.
class TitoloSezione extends StatelessWidget {
  const TitoloSezione(this.testo, {super.key, this.sottotitolo});
  final String testo;
  final String? sottotitolo;

  @override
  Widget build(BuildContext context) {
    final t = Theme.of(context).textTheme;
    return Padding(
      padding: const EdgeInsets.fromLTRB(4, 26, 4, 14),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Text(testo, style: t.headlineMedium?.copyWith(fontSize: 28)),
          if (sottotitolo != null) ...[
            const SizedBox(width: 12),
            Padding(
              padding: const EdgeInsets.only(bottom: 5),
              child: Text(sottotitolo!, style: t.bodySmall?.copyWith(fontStyle: FontStyle.italic, fontFamily: fontTitoli, fontSize: 16)),
            ),
          ],
          const SizedBox(width: 14),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Container(height: 1, color: Theme.of(context).colorScheme.primary.withValues(alpha: 0.35)),
            ),
          ),
        ],
      ),
    );
  }
}

