"""Strumenti di base per i disegni al tratto dell'atlante.

Ogni disegno è un SVG con viewBox 0 0 400 520: tratti in currentColor (l'app lo colora
con l'inchiostro del tema), parti numerate con cerchi dorati e linee di richiamo.
"""
import math

ORO = '#A8793A'


class Disegno:
    def __init__(self, w=400, h=520):
        self.w, self.h = w, h
        self.el = []
        self.segni = []   # (numero, x, y, xe, ye): punto sulla parte, posizione dell'etichetta

    # ---------------------------------------------------------- primitive
    def path(self, d, sw=2.2, fill='none', op=1.0, dash=None):
        extra = f' stroke-dasharray="{dash}"' if dash else ''
        f = fill if fill != 'tenue' else 'currentColor'
        fo = ' fill-opacity="0.08"' if fill == 'tenue' else (f' fill-opacity="{op}"' if fill not in ('none',) and op != 1 else '')
        self.el.append(f'<path d="{d}" fill="{f}"{fo} stroke="currentColor" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"{extra}/>')

    def linea(self, x1, y1, x2, y2, sw=1.6, op=1.0):
        o = f' stroke-opacity="{op}"' if op != 1 else ''
        self.el.append(f'<line x1="{x1:.1f}" y1="{y1:.1f}" x2="{x2:.1f}" y2="{y2:.1f}" stroke="currentColor" stroke-width="{sw}" stroke-linecap="round"{o}/>')

    def rett(self, x, y, w, h, r=0, sw=2.2, fill='none'):
        f = 'currentColor' if fill == 'pieno' else ('currentColor' if fill == 'tenue' else 'none')
        fo = ' fill-opacity="0.08"' if fill == 'tenue' else ''
        self.el.append(f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{r}" fill="{f}"{fo} stroke="currentColor" stroke-width="{sw}"/>')

    def cerchio(self, cx, cy, r, sw=2.2, fill='none'):
        f = 'currentColor' if fill in ('pieno', 'tenue') else 'none'
        fo = ' fill-opacity="0.08"' if fill == 'tenue' else ''
        self.el.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="{f}"{fo} stroke="currentColor" stroke-width="{sw}"/>')

    def ellisse(self, cx, cy, rx, ry, sw=2.2, fill='none'):
        f = 'currentColor' if fill in ('pieno', 'tenue') else 'none'
        fo = ' fill-opacity="0.08"' if fill == 'tenue' else ''
        self.el.append(f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" fill="{f}"{fo} stroke="currentColor" stroke-width="{sw}"/>')

    def corde(self, xs, y1, y2, sw=0.9):
        for x in xs:
            self.linea(x, y1, x, y2, sw=sw, op=0.85)

    def segno(self, n, x, y, xe, ye):
        """Parte n: punto (x, y) sul disegno, etichetta in (xe, ye)."""
        self.segni.append((n, x, y, xe, ye))

    # ---------------------------------------------------------- uscita
    def svg(self):
        out = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}">']
        out += self.el
        for n, x, y, xe, ye in self.segni:
            out.append(f'<line x1="{x:.1f}" y1="{y:.1f}" x2="{xe:.1f}" y2="{ye:.1f}" stroke="{ORO}" stroke-width="1.3"/>')
            out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="2.6" fill="{ORO}"/>')
            out.append(f'<circle cx="{xe:.1f}" cy="{ye:.1f}" r="11" fill="{ORO}"/>')
            out.append(f'<text x="{xe:.1f}" y="{ye + 4.2:.1f}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="#ffffff">{n}</text>')
        out.append('</svg>')
        return '\n'.join(out)


def simmetrico(punti, cx):
    """Profilo destro (lista di comandi con coordinate assolute) → tracciato chiuso simmetrico.
    punti: [('M', x, y), ('C', x1, y1, x2, y2, x, y), ('L', x, y) ...] sul lato destro, dall'alto al basso."""
    def specchio(x):
        return 2 * cx - x
    d = []
    for p in punti:
        d.append(p[0] + ' ' + ' '.join(f'{v:.1f}' for v in p[1:]))
    # ritorno sul lato sinistro, in ordine inverso
    inv = []
    prec = punti[-1]
    for i in range(len(punti) - 1, 0, -1):
        p, q = punti[i], punti[i - 1]
        qx, qy = q[-2], q[-1]
        if p[0] == 'C':
            x1, y1, x2, y2 = p[1], p[2], p[3], p[4]
            inv.append(f'C {specchio(x2):.1f} {y2:.1f} {specchio(x1):.1f} {y1:.1f} {specchio(qx):.1f} {qy:.1f}')
        else:
            inv.append(f'L {specchio(qx):.1f} {qy:.1f}')
    last = punti[-1]
    return ' '.join(d) + f' L {specchio(last[-2]):.1f} {last[-1]:.1f} ' + ' '.join(inv) + ' Z'
