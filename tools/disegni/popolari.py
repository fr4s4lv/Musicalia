"""Disegni di ance libere, flauti e ance popolari, voci."""
import math
from base import Disegno

CX = 200


def tasti_piano(d, x, y, w, h, n, neri=True, verticale=False):
    """Piccola tastiera: n tasti bianchi in un rettangolo."""
    if verticale:
        d.rett(x, y, w, h, sw=1.8, fill='tenue')
        for i in range(1, n):
            yy = y + h * i / n
            d.linea(x, yy, x + w, yy, sw=1)
        if neri:
            for i in range(n - 1):
                if i % 7 in (2, 6):
                    continue
                yy = y + h * (i + 1) / n
                d.rett(x, yy - h / n * 0.3, w * 0.6, h / n * 0.6, sw=0.8, fill='pieno')
    else:
        d.rett(x, y, w, h, sw=1.8, fill='tenue')
        for i in range(1, n):
            xx = x + w * i / n
            d.linea(xx, y, xx, y + h, sw=1)
        if neri:
            for i in range(n - 1):
                if i % 7 in (2, 6):
                    continue
                xx = x + w * (i + 1) / n
                d.rett(xx - w / n * 0.3, y, w / n * 0.6, h * 0.6, sw=0.8, fill='pieno')


def mantice(d, x0, x1, y0, y1, pieghe=9):
    """Mantice visto di fronte: pieghe verticali a zig-zag."""
    passo = (x1 - x0) / pieghe
    alto, basso = [], []
    for i in range(pieghe + 1):
        x = x0 + passo * i
        dy = 8 if i % 2 else 0
        alto.append(f'{x:.1f} {y0 + dy:.1f}')
        basso.append(f'{x:.1f} {y1 - dy:.1f}')
        d.linea(x, y0 + dy, x, y1 - dy, sw=1.2, op=0.8)
    d.path('M ' + ' L '.join(alto), sw=1.8)
    d.path('M ' + ' L '.join(basso), sw=1.8)


def fisarmonica():
    d = Disegno()
    # cassa destra (tastiera) e sinistra (bassi)
    d.rett(250, 90, 80, 340, r=8, sw=2.4, fill='tenue')
    tasti_piano(d, 268, 110, 46, 300, 22, verticale=True)
    d.rett(60, 90, 70, 340, r=8, sw=2.4, fill='tenue')
    for r in range(6):
        for c in range(4):
            d.cerchio(78 + c * 12 + (r % 2) * 5, 170 + r * 28, 4.2, sw=1.1, fill='pieno' if r == 2 else 'none')
    mantice(d, 130, 250, 100, 420, pieghe=10)
    d.rett(70, 440, 50, 10, r=3, sw=1.5)                       # cinghia dei bassi
    d.path('M 335 120 C 355 140 355 400 335 410', sw=1.6, dash='5 4')   # spallaccio
    d.cerchio(290, 70, 6, sw=1.5)                              # registri
    d.cerchio(310, 70, 6, sw=1.5)
    d.segno(1, 290, 250, 375, 250)
    d.segno(2, 190, 260, 190, 470)
    d.segno(3, 95, 240, 30, 300)
    d.segno(4, 300, 70, 360, 40)
    d.segno(5, 95, 440, 50, 490)
    d.segno(6, 250, 120, 210, 40)
    return d.svg()


def armonica():
    d = Disegno()
    # vista dall'alto e spaccato
    d.rett(60, 120, 280, 70, r=10, sw=2.4, fill='tenue')        # coperchio
    d.rett(70, 190, 260, 26, sw=2)                              # pettine
    for i in range(10):
        d.rett(78 + i * 25.5, 195, 16, 16, r=2, sw=1.2, fill='pieno')
    for i in range(10):
        d.linea(84 + i * 25.5, 135, 84 + i * 25.5, 175, sw=0.8, op=0.5)
    # spaccato di una camera con le due ance
    d.rett(120, 300, 160, 120, r=4, sw=2, fill='tenue')
    d.linea(120, 330, 280, 330, sw=1.6)
    d.linea(120, 390, 280, 390, sw=1.6)
    d.path('M 150 330 L 240 322', sw=2.6)                        # ancia superiore (soffiata)
    d.path('M 160 390 L 250 398', sw=2.6)                        # ancia inferiore (aspirata)
    d.path('M 290 360 L 330 360', sw=1.6)
    d.path('M 322 354 L 332 360 L 322 366', sw=1.6)
    d.linea(84, 216, 120, 300, sw=1, op=0.4)
    d.linea(110, 216, 280, 300, sw=1, op=0.4)
    d.segno(1, 200, 140, 200, 70)
    d.segno(2, 85, 203, 40, 260)
    d.segno(3, 330, 205, 370, 250)
    d.segno(4, 200, 326, 340, 300)
    d.segno(5, 210, 395, 340, 440)
    return d.svg()


def armonium():
    d = Disegno()
    d.path('M 70 120 L 330 120 L 330 330 L 70 330 Z', sw=2.4, fill='tenue')   # cassa
    d.path('M 60 120 L 340 120 L 330 100 L 70 100 Z', sw=2)
    d.rett(80, 140, 240, 28, sw=1.6)                         # registri
    for i in range(8):
        d.cerchio(98 + i * 29, 154, 6, sw=1.3)
    tasti_piano(d, 85, 190, 230, 45, 25)
    d.linea(70, 250, 330, 250, sw=1.6)
    d.rett(70, 330, 30, 120, sw=2)
    d.rett(300, 330, 30, 120, sw=2)
    # pedali-mantice
    d.path('M 130 440 L 180 410 L 190 430 L 140 460 Z', sw=2, fill='tenue')
    d.path('M 270 440 L 220 410 L 210 430 L 260 460 Z', sw=2, fill='tenue')
    d.rett(110, 270, 180, 50, r=4, sw=1.4, fill='tenue')     # serbatoio interno (tratteggio)
    d.segno(1, 200, 212, 200, 60)
    d.segno(2, 98, 154, 40, 150)
    d.segno(3, 160, 435, 100, 490)
    d.segno(4, 200, 295, 365, 290)
    d.segno(5, 80, 300, 30, 340)
    return d.svg()


def bandoneon():
    d = Disegno()
    d.path('M 40 130 L 120 130 L 120 390 L 40 390 Z', sw=2.4, fill='tenue')
    d.path('M 280 130 L 360 130 L 360 390 L 280 390 Z', sw=2.4, fill='tenue')
    for lato in (60, 300):
        for r in range(7):
            for c in range(4):
                d.cerchio(lato + c * 14, 165 + r * 30 + (c % 2) * 8, 4.6, sw=1.2, fill='pieno')
    mantice(d, 120, 280, 140, 380, pieghe=12)
    d.rett(48, 400, 64, 12, r=4, sw=1.5)
    d.rett(288, 400, 64, 12, r=4, sw=1.5)
    d.cerchio(80, 115, 5, sw=1.4)
    d.segno(1, 60, 165, 30, 80)
    d.segno(2, 314, 225, 375, 200)
    d.segno(3, 200, 260, 200, 470)
    d.segno(4, 320, 406, 360, 460)
    d.segno(5, 80, 115, 130, 70)
    return d.svg()


def melodica():
    d = Disegno()
    d.path('M 50 230 L 330 230 Q 350 230 350 250 L 350 300 Q 350 320 330 320 L 50 320 Q 30 320 30 300 L 30 250 Q 30 230 50 230 Z', sw=2.4, fill='tenue')
    tasti_piano(d, 55, 240, 270, 60, 23)
    d.path('M 30 270 L 20 270', sw=4)
    d.path('M 20 270 C 0 270 20 150 80 150 L 120 150', sw=3)   # tubo
    d.rett(120, 140, 40, 20, r=8, sw=2.2, fill='tenue')            # boccaglio
    d.path('M 340 245 L 360 245', sw=2)
    for i in range(5):
        d.linea(60 + i * 12, 310, 66 + i * 12, 318, sw=0.8)
    d.segno(1, 140, 150, 200, 100)
    d.segno(2, 40, 175, 60, 100)
    d.segno(3, 180, 280, 180, 400)
    d.segno(4, 345, 300, 360, 380)
    return d.svg()


def flauto_di_pan():
    d = Disegno()
    n = 12
    for i in range(n):
        x = 70 + i * 22
        h = 320 - i * 19
        d.rett(x, 100, 18, h, r=8, sw=2, fill='tenue')
        d.ellisse(x + 9, 100, 7, 3, sw=1.4, fill='pieno')
    d.path('M 64 180 Q 200 200 340 180', sw=3)       # legatura
    d.path('M 64 190 Q 200 210 340 190', sw=3)
    d.segno(1, 79, 100, 40, 60)
    d.segno(2, 79, 350, 40, 430)
    d.segno(3, 200, 196, 200, 470)
    d.segno(4, 323, 120, 370, 60)
    return d.svg()


def ocarina():
    d = Disegno()
    d.path('M 80 260 C 80 170 200 150 280 190 C 320 210 340 250 330 280 C 320 320 260 350 180 345 C 120 340 80 320 80 260 Z', sw=2.6, fill='tenue')
    d.path('M 80 250 L 30 236 L 26 262 L 80 272', sw=2.4, fill='tenue')   # boccaglio
    d.rett(98, 240, 18, 10, r=2, sw=1.6, fill='pieno')                     # finestra
    for x, y in ((150, 230), (180, 220), (210, 222), (240, 232), (165, 290), (200, 300), (235, 298), (268, 285)):
        d.cerchio(x, y, 7, sw=1.6, fill='pieno')
    d.cerchio(300, 250, 5, sw=1.4)
    d.segno(1, 30, 250, 40, 160)
    d.segno(2, 107, 245, 110, 140)
    d.segno(3, 210, 222, 230, 120)
    d.segno(4, 300, 250, 360, 230)
    d.segno(5, 200, 330, 200, 430)
    return d.svg()


def shakuhachi():
    d = Disegno()
    d.path('M 186 40 L 214 40 L 222 440 Q 230 480 200 490 Q 170 480 178 440 Z', sw=2.4, fill='tenue')
    d.path('M 186 40 L 196 60 L 214 40', sw=1.6, fill='pieno', op=0.3)   # utaguchi
    for y in (150, 300, 420):
        d.linea(180, y, 220, y, sw=1.4)
        d.linea(180, y + 6, 220, y + 6, sw=0.8)
    for y in (270, 300, 330, 360):
        d.cerchio(200, y, 5.5, sw=1.5, fill='pieno')
    d.cerchio(218, 220, 4, sw=1.3)
    d.segno(1, 200, 45, 300, 40)
    d.segno(2, 220, 153, 300, 150)
    d.segno(3, 200, 300, 100, 300)
    d.segno(4, 218, 220, 300, 230)
    d.segno(5, 205, 470, 300, 470)
    return d.svg()


def cornamusa():
    d = Disegno()
    d.path('M 120 200 C 90 150 160 110 230 130 C 300 150 320 260 270 320 C 230 370 150 360 130 300 C 120 270 140 240 120 200 Z', sw=2.6, fill='tenue')   # sacca
    d.path('M 140 180 L 70 120', sw=5)                               # cannello d'insufflazione
    d.rett(58, 108, 18, 12, r=3, sw=1.6)
    d.path('M 200 345 L 190 495', sw=7)                              # chanter
    for i in range(7):
        d.cerchio(193 - i * 0.2, 380 + i * 15, 2.5, sw=1, fill='pieno')
    for i, (x0, y0, l) in enumerate(((230, 130, 100), (258, 140, 85), (282, 160, 70))):
        x1 = x0 + 40 + i * 10
        y1 = y0 - l
        d.path(f'M {x0} {y0} L {x1} {y1}', sw=6)
        d.linea(x0 + (x1 - x0) * 0.5 - 6, y0 + (y1 - y0) * 0.5, x0 + (x1 - x0) * 0.5 + 6, y0 + (y1 - y0) * 0.5, sw=2)
        d.rett(x1 - 7, y1 - 14, 14, 16, r=3, sw=1.8, fill='tenue')
    d.segno(1, 220, 250, 360, 300)
    d.segno(2, 90, 138, 40, 200)
    d.segno(3, 193, 420, 100, 430)
    d.segno(4, 283, 97, 360, 60)
    return d.svg()


def shehnai():
    d = Disegno()
    d.path('M 196 60 L 204 60 L 212 360 L 188 360 Z', sw=2.2, fill='tenue')
    d.path('M 197 60 L 199 30 L 201 30 L 203 60', sw=1.6)              # ancia
    d.ellisse(200, 75, 14, 3, sw=1.6)                                    # disco per le labbra
    for y in range(140, 330, 26):
        d.cerchio(200, y, 4.5, sw=1.3, fill='pieno')
    d.path('M 188 360 C 170 400 120 430 110 470 L 290 470 C 280 430 230 400 212 360 Z', sw=2.4, fill='tenue')   # campana
    d.segno(1, 200, 35, 300, 35)
    d.segno(2, 212, 75, 300, 90)
    d.segno(3, 200, 218, 100, 220)
    d.segno(4, 205, 300, 300, 300)
    d.segno(5, 200, 440, 300, 470)
    return d.svg()


def profilo_testa(d, x, y, s=1.0):
    d.path(f'M {x:.1f} {y:.1f} C {x - 60 * s:.1f} {y:.1f} {x - 70 * s:.1f} {y + 90 * s:.1f} {x - 40 * s:.1f} {y + 130 * s:.1f} '
           f'L {x - 30 * s:.1f} {y + 190 * s:.1f}', sw=2.2)


def voce():
    d = Disegno()
    # sezione della testa e del collo (profilo rivolto a destra)
    d.path('M 150 60 C 230 30 320 70 320 150 C 320 180 330 190 345 215 C 350 225 340 230 330 232 '
           'C 335 245 330 250 325 255 C 330 262 330 270 322 275 C 330 300 310 320 280 315 '
           'L 260 330 L 262 470 L 150 470 L 150 330 C 110 300 90 250 100 180 C 105 120 120 80 150 60 Z', sw=2.4, fill='tenue')
    d.path('M 330 232 C 300 236 280 240 270 250 C 260 262 262 290 248 300', sw=1.6)   # cavità orale
    d.path('M 230 200 C 270 180 310 190 325 215', sw=1.6)                              # palato
    d.path('M 240 250 C 260 230 300 230 318 245', sw=2.4, fill='tenue')                # lingua
    d.path('M 238 260 L 238 470', sw=1.6)                                               # faringe/trachea
    d.path('M 262 330 L 262 470', sw=1.6)
    d.rett(236, 345, 28, 30, r=4, sw=2)                                                 # laringe
    d.linea(240, 362, 258, 358, sw=2.4)                                                 # corde vocali
    d.path('M 200 400 C 170 420 160 460 170 470', sw=1.4, dash='4 3')                   # verso i polmoni
    d.segno(1, 250, 360, 360, 380)
    d.segno(2, 238, 300, 120, 320)
    d.segno(3, 280, 245, 370, 160)
    d.segno(4, 330, 240, 370, 270)
    d.segno(5, 270, 200, 270, 90)
    d.segno(6, 250, 440, 360, 460)
    return d.svg()


def coro():
    d = Disegno()
    # quattro file di cantanti stilizzati, ciascuna una sezione
    for fila, (y, n, r) in enumerate(((140, 7, 13), (210, 8, 14), (285, 9, 15), (365, 10, 16))):
        larg = n * r * 2.4
        x0 = CX - larg / 2 + r * 1.2
        for i in range(n):
            x = x0 + i * r * 2.4
            d.cerchio(x, y, r * 0.55, sw=1.6, fill='tenue')
            d.path(f'M {x - r:.1f} {y + r * 1.9:.1f} Q {x:.1f} {y + r * 0.3:.1f} {x + r:.1f} {y + r * 1.9:.1f}', sw=1.6)
    d.rett(170, 430, 60, 30, r=3, sw=1.8, fill='tenue')      # podio del direttore
    d.cerchio(200, 410, 9, sw=1.8, fill='tenue')
    d.linea(212, 420, 240, 396, sw=1.6)                      # bacchetta
    d.segno(1, 200, 140, 360, 120)
    d.segno(2, 200, 210, 30, 200)
    d.segno(3, 200, 285, 370, 280)
    d.segno(4, 200, 365, 30, 370)
    d.segno(5, 200, 420, 300, 480)
    return d.svg()


DISEGNI = {
    'fisarmonica': fisarmonica, 'armonica': armonica, 'armonium': armonium, 'bandoneon': bandoneon, 'melodica': melodica,
    'flauto-di-pan': flauto_di_pan, 'ocarina': ocarina, 'shakuhachi': shakuhachi, 'cornamusa': cornamusa, 'shehnai': shehnai,
    'voce': voce, 'coro': coro,
}
