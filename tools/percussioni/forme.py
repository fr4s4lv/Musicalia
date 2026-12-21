"""Forme ricorrenti per i disegni delle percussioni (stile al tratto dell'atlante, viewBox 400×520)."""
import math
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'disegni'))
from base import Disegno, simmetrico  # noqa: E402,F401


def cilindro(d, cx, top, w, h, ry=None, fill='tenue', tiranti=8, cerchi=True, sw=2.4):
    """Tamburo cilindrico visto di tre quarti: pelle in alto (ellisse), fusto, bordo inferiore."""
    ry = ry or w * 0.16
    x0, x1 = cx - w / 2, cx + w / 2
    d.path(f'M {x0} {top} L {x0} {top + h} A {w / 2} {ry} 0 0 0 {x1} {top + h} L {x1} {top}', sw=sw, fill=fill)
    d.ellisse(cx, top, w / 2, ry, sw=sw, fill='none')
    d.ellisse(cx, top, w / 2 - 5, ry - 3, sw=1, fill='none')
    if cerchi:
        d.path(f'M {x0} {top + 8} A {w / 2} {ry} 0 0 0 {x1} {top + 8}', sw=1.6)
        d.path(f'M {x0} {top + h - 8} A {w / 2} {ry} 0 0 0 {x1} {top + h - 8}', sw=1.6)
    for i in range(tiranti):
        a = math.pi * (i + 0.5) / tiranti
        x = cx - math.cos(a) * w / 2 * 0.96
        dy = math.sin(a) * ry
        d.linea(x, top + 10 + dy, x, top + h - 10 + dy, sw=1.4, op=0.8)
        d.rett(x - 3, top + h / 2 - 7 + dy, 6, 14, r=2, sw=1.1, fill='pieno')
    return (cx, top, w, h, ry)


def piatto_profilo(d, cx, cy, r, campana=0.22, spessore=7, sw=2.2):
    """Piatto visto di lato, appena inclinato: corpo, campana, foro."""
    d.path(f'M {cx - r} {cy + spessore} Q {cx} {cy - spessore * 1.2} {cx + r} {cy + spessore}', sw=sw)
    d.path(f'M {cx - r} {cy + spessore} Q {cx} {cy + spessore * 0.4} {cx + r} {cy + spessore}', sw=1.4, op=0.6)
    rb = r * campana
    d.path(f'M {cx - rb} {cy - spessore * 0.55} Q {cx} {cy - spessore * 3.2} {cx + rb} {cy - spessore * 0.55}', sw=sw, fill='tenue')


def asta(d, x, y_top, y_bot, piedi=True, sw=2.2):
    d.linea(x, y_top, x, y_bot, sw=sw)
    if piedi:
        d.linea(x, y_bot, x - 46, y_bot + 40, sw=sw)
        d.linea(x, y_bot, x + 46, y_bot + 40, sw=sw)
        d.linea(x, y_bot, x, y_bot + 44, sw=sw)


def bacchetta(d, x1, y1, x2, y2, punta=4, sw=2.4, oliva=True):
    d.linea(x1, y1, x2, y2, sw=sw)
    if oliva:
        d.ellisse(x2, y2, punta, punta * 0.8, sw=1.4, fill='pieno')


def battente(d, x1, y1, x2, y2, r=10):
    d.linea(x1, y1, x2, y2, sw=2.2)
    d.cerchio(x2, y2, r, sw=1.8, fill='tenue')


def cornice(d, cx, cy, rx, ry, prof=16, fill='tenue', sw=2.4):
    """Tamburo a cornice visto inclinato: pelle (ellisse) e cerchio di legno."""
    d.path(f'M {cx - rx} {cy} L {cx - rx} {cy + prof} A {rx} {ry} 0 0 0 {cx + rx} {cy + prof} L {cx + rx} {cy}', sw=sw, fill=fill)
    d.ellisse(cx, cy, rx, ry, sw=sw)
    d.ellisse(cx, cy, rx - 6, ry - 4, sw=1, fill='none')


def sonagli_cornice(d, cx, cy, rx, ry, prof, n=5, w=16):
    """Coppie di piattini metallici nelle fessure della cornice."""
    for i in range(n):
        a = math.pi * (i + 0.5) / n
        x = cx - math.cos(a) * rx
        y = cy + prof / 2 + math.sin(a) * ry
        d.rett(x - w / 2, y - 5, w, 10, r=2, sw=1.1, fill='none')
        d.ellisse(x, y, w * 0.38, 4, sw=1.2, fill='pieno')


def calice(d, cx, top, rtop, rcollo, rbase, h, collo=0.55, fill='tenue', sw=2.4):
    """Tamburo a calice (darbuka, djembe): coppa in alto, collo stretto, piede che si allarga."""
    yc = top + h * collo
    pts = [('M', cx + rtop, top),
           ('C', cx + rtop, top + h * 0.25, cx + rcollo * 1.4, yc - h * 0.12, cx + rcollo, yc),
           ('C', cx + rcollo * 0.9, yc + h * 0.15, cx + rbase, top + h * 0.9, cx + rbase, top + h)]
    d.path(simmetrico(pts, cx), sw=sw, fill=fill)
    d.ellisse(cx, top, rtop, rtop * 0.2, sw=sw)
    return yc
