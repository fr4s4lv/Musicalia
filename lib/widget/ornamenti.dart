import 'dart:math';

import 'package:flutter/material.dart';

import '../servizi/anteprime.dart';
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
        style: TextStyle(fontFamily: fontTitoli, fontSize: dimensione * 0.52, fontWeight: FontWeight.w600, color: const Color(0xFF1B140E), height: 1.1),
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

/// Copertina di uno spartito: l'inizio vero del primo rigo (note, pause, stanghette).
class CopertinaSpartito extends StatelessWidget {
  const CopertinaSpartito({super.key, required this.anteprima, this.colore});
  final Anteprima anteprima;
  final Color? colore;

  @override
  Widget build(BuildContext context) {
    return CustomPaint(
      painter: _PittoreCopertina(anteprima, colore ?? Colori.inchiostro),
      size: Size.infinite,
    );
  }
}

class _PittoreCopertina extends CustomPainter {
  _PittoreCopertina(this.a, this.colore);
  final Anteprima a;
  final Color colore;

  @override
  void paint(Canvas canvas, Size size) {
    final passo = size.height / 9;
    final alto = size.height / 2 - passo * 2;
    final basso = alto + passo * 4;
    final linea = Paint()
      ..color = colore.withValues(alpha: 0.32)
      ..strokeWidth = 1;
    for (var i = 0; i < 5; i++) {
      final y = alto + i * passo;
      canvas.drawLine(Offset(0, y), Offset(size.width, y), linea);
    }
    final inchiostro = Paint()..color = colore.withValues(alpha: 0.82);
    final tratto = Paint()
      ..color = colore.withValues(alpha: 0.82)
      ..strokeWidth = 1.3
      ..style = PaintingStyle.stroke;
    // gradino della riga più bassa per ogni chiave: Mi4 (violino), Sol2 (basso), Fa3 (contralto)
    final riferimento = switch (a.chiave) { 'F' => 18, 'C' => 24, _ => 30 };
    double yDi(int grado) => basso - (grado - riferimento) * passo / 2;

    // raggruppa gli accordi: ogni gruppo è una colonna
    final colonne = <List<NotaCopertina>?>[];
    for (final e in a.elementi) {
      if (e == null) {
        colonne.add(null);
      } else if (e.accordo && colonne.isNotEmpty && colonne.last != null) {
        colonne.last!.add(e);
      } else {
        colonne.add([e]);
      }
    }
    // spazio: le stanghette contano mezza nota; non si allarga oltre una spaziatura naturale
    final unita = colonne.fold<double>(0, (s, c) => s + (c == null ? 0.6 : 1));
    final inizio = passo * 1.6;
    final largo = size.width - inizio - passo;
    final dx = unita == 0 ? 0.0 : (largo / unita).clamp(0, passo * 3.4).toDouble();
    var x = inizio;

    void tagli(double xc, int pos) {
      // tagli addizionali sotto e sopra il rigo
      for (var q = -2; q >= pos; q -= 2) {
        final y = basso - q * passo / 2;
        canvas.drawLine(Offset(xc - passo * 0.95, y), Offset(xc + passo * 0.95, y), linea);
      }
      for (var q = 10; q <= pos; q += 2) {
        final y = basso - q * passo / 2;
        canvas.drawLine(Offset(xc - passo * 0.95, y), Offset(xc + passo * 0.95, y), linea);
      }
    }

    for (final c in colonne) {
      if (c == null) {
        final bx = x + dx * 0.05;
        canvas.drawLine(Offset(bx, alto), Offset(bx, basso), linea..strokeWidth = 1.2);
        linea.strokeWidth = 1;
        x += dx * 0.6;
        continue;
      }
      final xc = x + dx * 0.45;
      final prima = c.first;
      if (prima.pausa) {
        _pausa(canvas, prima.tipo, xc, alto, passo, inchiostro, tratto);
        x += dx;
        continue;
      }
      final aperta = prima.tipo == 'whole' || prima.tipo == 'half';
      var minimo = 1 << 20, massimo = -(1 << 20);
      for (final n in c) {
        final pos = n.grado - riferimento;
        minimo = pos < minimo ? pos : minimo;
        massimo = pos > massimo ? pos : massimo;
        tagli(xc, pos);
        final y = yDi(n.grado);
        canvas.save();
        canvas.translate(xc, y);
        canvas.rotate(-0.35);
        final testa = Rect.fromCenter(center: Offset.zero, width: passo * 1.3, height: passo * 0.9);
        if (aperta) {
          canvas.drawOval(testa, tratto);
        } else {
          canvas.drawOval(testa, inchiostro);
        }
        canvas.restore();
        if (n.alterazione != 0) {
          final tp = TextPainter(
            text: TextSpan(text: n.alterazione > 0 ? '♯' : '♭', style: TextStyle(color: colore.withValues(alpha: 0.82), fontSize: passo * 2, height: 1)),
            textDirection: TextDirection.ltr,
          )..layout();
          tp.paint(canvas, Offset(xc - passo * 1.1 - tp.width, y - tp.height * (n.alterazione > 0 ? 0.5 : 0.7)));
        }
      }
      if (prima.tipo != 'whole' && prima.tipo != 'breve') {
        // gambo in su se la colonna sta sotto la riga centrale, in giù altrimenti
        final su = (minimo + massimo) / 2 < 4;
        final gx = su ? xc + passo * 0.6 : xc - passo * 0.6;
        final yA = yDi(riferimento + (su ? massimo : minimo));
        final yB = yDi(riferimento + (su ? minimo : massimo));
        final fine = su ? yA - passo * 3.3 : yA + passo * 3.3;
        canvas.drawLine(Offset(gx, yB), Offset(gx, fine), tratto);
        final code = switch (prima.tipo) { 'eighth' => 1, '16th' => 2, '32nd' => 3, _ => 0 };
        for (var k = 0; k < code; k++) {
          final y0 = fine + (su ? 1 : -1) * k * passo * 0.75;
          canvas.drawLine(Offset(gx, y0), Offset(gx + passo * 0.9, y0 + (su ? 1 : -1) * passo * 1.4), tratto);
        }
      }
      x += dx;
    }
  }

  void _pausa(Canvas canvas, String tipo, double xc, double alto, double passo, Paint pieno, Paint tratto) {
    switch (tipo) {
      case 'whole':
        canvas.drawRect(Rect.fromLTWH(xc - passo * 0.6, alto + passo, passo * 1.2, passo * 0.5), pieno);
      case 'half':
        canvas.drawRect(Rect.fromLTWH(xc - passo * 0.6, alto + passo * 1.5, passo * 1.2, passo * 0.5), pieno);
      case 'quarter':
        final p = Path()
          ..moveTo(xc - passo * 0.3, alto + passo * 0.6)
          ..lineTo(xc + passo * 0.35, alto + passo * 1.4)
          ..lineTo(xc - passo * 0.3, alto + passo * 2.2)
          ..lineTo(xc + passo * 0.35, alto + passo * 2.9)
          ..quadraticBezierTo(xc - passo * 0.6, alto + passo * 2.9, xc - passo * 0.05, alto + passo * 3.5);
        canvas.drawPath(p, tratto..strokeWidth = 1.6);
        tratto.strokeWidth = 1.3;
      default:
        canvas.drawCircle(Offset(xc - passo * 0.25, alto + passo * 1.6), passo * 0.28, pieno);
        canvas.drawLine(Offset(xc + passo * 0.4, alto + passo * 1.4), Offset(xc - passo * 0.1, alto + passo * 3.2), tratto);
        canvas.drawLine(Offset(xc - passo * 0.25, alto + passo * 1.75), Offset(xc + passo * 0.4, alto + passo * 1.4), tratto);
    }
  }

  @override
  bool shouldRepaint(covariant _PittoreCopertina old) => old.a != a || old.colore != colore;
}
