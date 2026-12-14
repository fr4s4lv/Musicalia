"""Disegni di idiofoni, membranofoni ed elettrofoni."""
import math
from base import Disegno
from popolari import tasti_piano

CX = 200


def lamine(d, n, x0, x1, ybase, lmax, lmin, w=None, tondo=False):
    """Barre di una tastiera a percussione viste dall'alto: dalle gravi (sx, lunghe) alle acute."""
    passo = (x1 - x0) / n
    w = w or passo * 0.78
    centri = []
    for i in range(n):
        l = lmax - (lmax - lmin) * i / (n - 1)
        x = x0 + i * passo
        y = ybase - l / 2
        d.rett(x, y, w, l, r=3 if tondo else 1, sw=1.5, fill='tenue')
        d.cerchio(x + w / 2, y + l * 0.22, 1.6, sw=0.8, fill='pieno')
        d.cerchio(x + w / 2, y + l * 0.78, 1.6, sw=0.8, fill='pieno')
        centri.append((x + w / 2, ybase, l))
    return centri


def bacchetta(d, x, y, ang, l=110, r=8, sw=2):
    x2, y2 = x + l * math.cos(ang), y + l * math.sin(ang)
    d.linea(x, y, x2, y2, sw=sw)
    d.cerchio(x, y, r, sw=1.8, fill='tenue')


def celesta():
    d = Disegno()
    d.rett(70, 140, 260, 200, r=6, sw=2.4, fill='tenue')            # mobile
    d.rett(60, 128, 280, 14, r=3, sw=2)
    tasti_piano(d, 90, 230, 220, 40, 19)
    d.rett(90, 160, 220, 55, r=3, sw=1.4)                             # pannello: dentro le lamine
    for i in range(14):
        d.linea(100 + i * 15, 170, 100 + i * 15, 205 - i * 1.5, sw=2.4)
    d.rett(80, 340, 20, 110, sw=2)
    d.rett(300, 340, 20, 110, sw=2)
    d.rett(180, 420, 40, 12, r=2, sw=1.8, fill='tenue')               # pedale
    d.linea(200, 340, 200, 420, sw=1.4)
    d.segno(1, 200, 250, 200, 480)
    d.segno(2, 145, 190, 60, 80)
    d.segno(3, 250, 185, 340, 80)
    d.segno(4, 200, 426, 300, 470)
    d.segno(5, 75, 300, 30, 300)
    return d.svg()


def tastiera_percussione(tipo):
    d = Disegno()
    cfg = dict(glockenspiel=(22, 250, 150, False, False), xilofono=(26, 300, 170, True, False),
               vibrafono=(26, 300, 170, False, True), marimba=(28, 330, 180, True, True))[tipo]
    n, lmax, lmin, cornice_legno, risuonatori = cfg
    if tipo == 'glockenspiel':
        d.path('M 40 110 L 360 170 L 360 360 L 40 420 Z', sw=2.6, fill='tenue')    # custodia
        c = lamine(d, 15, 60, 340, 265, 250, 140)
        for x, y, l in c:
            pass
        bacchetta(d, 120, 460, -0.5, l=120, r=7)
        bacchetta(d, 220, 470, -0.3, l=120, r=7)
        d.segno(1, c[3][0], 265, 30, 60)
        d.segno(2, 200, 400, 300, 430)
        d.segno(3, 120, 460, 60, 490)
        d.segno(4, c[3][0], 265 - 250 * 0.3, 120, 60)
        return d.svg()
    # vista dall'alto: due file (diatoniche davanti, cromatiche dietro)
    n1 = 15
    c1 = lamine(d, n1, 40, 360, 390, 180, 100, tondo=cornice_legno)
    xs2 = []
    for i in range(n1 - 1):
        if i % 7 in (2, 6):
            continue
        xs2.append(i)
    passo = 320 / n1
    for j, i in enumerate(xs2):
        l = 160 - 70 * i / n1
        x = 40 + (i + 0.6) * passo
        d.rett(x, 195 - l / 2, passo * 0.7, l, r=3 if cornice_legno else 1, sw=1.5, fill='tenue')
    d.linea(30, 300, 370, 330, sw=1.3, op=0.6)                       # cordone di sospensione
    d.linea(30, 160, 370, 175, sw=1.3, op=0.6)
    if risuonatori:
        for i in range(0, n1, 2):
            x = 40 + i * passo + passo * 0.39
            h = 100 - 55 * i / n1
            d.rett(x - 6, 420, 12, h, r=5, sw=1.4)
    d.path('M 30 410 L 370 410', sw=3)
    d.linea(40, 410, 30, 500, sw=2.4)
    d.linea(360, 410, 370, 500, sw=2.4)
    if tipo == 'vibrafono':
        d.rett(160, 488, 80, 10, r=2, sw=1.8, fill='tenue')         # pedale smorzatore
        d.linea(200, 410, 200, 488, sw=1.2)
        d.cerchio(372, 430, 10, sw=1.6)                               # motore
    bacchetta(d, 130, 70, 0.7, l=90, r=9)
    d.segno(1, c1[2][0], 340, 30, 300)
    d.segno(2, 40 + 3.6 * passo, 150, 60, 60)
    d.segno(3, 200, 320, 300, 250)
    d.segno(4, 130, 70, 220, 40)
    if risuonatori:
        d.segno(5, 40 + passo * 0.39, 470, 100, 480)
    if tipo == 'vibrafono':
        d.segno(6, 200, 493, 280, 470)
        d.segno(7, 372, 430, 370, 480)
    return d.svg()


def campane_tubolari():
    d = Disegno()
    d.rett(60, 50, 280, 16, r=3, sw=2.2, fill='tenue')               # telaio
    d.linea(70, 66, 70, 480, sw=3)
    d.linea(330, 66, 330, 480, sw=3)
    d.linea(50, 480, 350, 480, sw=3)
    for i in range(9):
        x = 95 + i * 27
        l = 360 - i * 18
        d.linea(x, 66, x, 80, sw=1)
        d.rett(x - 8, 80, 16, l, r=4, sw=1.8, fill='tenue')
        d.rett(x - 10, 80, 20, 10, r=3, sw=1.6, fill='pieno')        # cappuccio
    d.linea(75, 100, 325, 100, sw=3)                                  # barra smorzatrice
    d.rett(170, 486, 60, 10, r=2, sw=1.8)                             # pedale
    bacchetta(d, 340, 250, 2.3, l=0.1, r=0.1, sw=0.1)
    d.path('M 350 200 L 380 300', sw=3)
    d.rett(342, 185, 22, 16, r=4, sw=1.8, fill='tenue')               # martello
    d.segno(1, 176, 300, 30, 320)
    d.segno(2, 95, 85, 40, 140)
    d.segno(3, 200, 100, 200, 20)
    d.segno(4, 200, 491, 300, 505)
    d.segno(5, 353, 193, 370, 130)
    return d.svg()


def campana(d, x, y, s):
    d.path(f'M {x - 10 * s:.1f} {y:.1f} C {x - 14 * s:.1f} {y + 20 * s:.1f} {x - 16 * s:.1f} {y + 34 * s:.1f} {x - 26 * s:.1f} {y + 44 * s:.1f} '
           f'L {x + 26 * s:.1f} {y + 44 * s:.1f} C {x + 16 * s:.1f} {y + 34 * s:.1f} {x + 14 * s:.1f} {y + 20 * s:.1f} {x + 10 * s:.1f} {y:.1f} Z', sw=1.8, fill='tenue')


def carillon():
    d = Disegno()
    d.path('M 120 40 L 280 40 L 300 70 L 100 70 Z', sw=2)
    d.rett(100, 70, 200, 230, sw=2.2)                                # cella campanaria
    for r, (y, n, s) in enumerate(((90, 6, 0.8), (150, 5, 1.0), (215, 4, 1.25))):
        for i in range(n):
            x = 200 + (i - (n - 1) / 2) * 60 * s
            campana(d, x, y, s)
            d.linea(x, y + 44 * s, x, 300, sw=0.8, op=0.6)            # tiranti
    d.rett(90, 330, 220, 60, r=4, sw=2.2, fill='tenue')              # tastiera a pugni
    for i in range(12):
        d.rett(100 + i * 17, 340, 9, 22, r=4, sw=1.2, fill='pieno' if i % 3 == 1 else 'none')
    for i in range(8):
        d.rett(110 + i * 24, 410, 14, 50, r=2, sw=1.3)                # pedaliera
    d.segno(1, 200, 240, 360, 230)
    d.segno(2, 140, 305, 50, 300)
    d.segno(3, 151, 350, 50, 370)
    d.segno(4, 170, 440, 300, 480)
    d.segno(5, 200, 40, 300, 20)
    return d.svg()


def kalimba():
    d = Disegno()
    d.path('M 90 120 L 310 120 L 330 430 L 70 430 Z', sw=2.6, fill='tenue')   # cassa
    d.cerchio(200, 360, 26, sw=2)                                               # foro
    d.linea(85, 280, 315, 280, sw=3)                                            # ponticello
    d.linea(85, 300, 315, 300, sw=2)                                            # barra di pressione
    lunghe = [150, 140, 130, 118, 105, 92, 80, 70, 80, 92, 105, 118, 130, 140, 150, 158, 165]
    n = 17
    for i in range(n):
        x = 100 + i * 12.5
        l = [165, 150, 138, 125, 112, 98, 86, 74, 64, 74, 86, 98, 112, 125, 138, 150, 165][i]
        d.rett(x - 3.5, 280 - l, 7, l + 40, r=3, sw=1.2, fill='tenue')
    d.segno(1, 200, 210, 200, 60)
    d.segno(2, 300, 280, 360, 260)
    d.segno(3, 100, 300, 40, 320)
    d.segno(4, 200, 360, 300, 470)
    d.segno(5, 80, 400, 40, 470)
    return d.svg()


def steel_drum():
    d = Disegno()
    d.ellisse(200, 160, 150, 60, sw=2.6, fill='tenue')                # bordo superiore
    d.path('M 50 160 L 50 380 C 50 460 350 460 350 380 L 350 160', sw=2.6)   # gonna
    d.ellisse(200, 175, 130, 46, sw=1.6)                              # piatto concavo
    for i in range(8):
        a = i / 8 * 2 * math.pi
        x, y = 200 + 100 * math.cos(a), 175 + 34 * math.sin(a)
        d.ellisse(x, y, 18, 8, sw=1.3)
    for i in range(4):
        a = i / 4 * 2 * math.pi + 0.4
        d.ellisse(200 + 42 * math.cos(a), 175 + 14 * math.sin(a), 13, 6, sw=1.2)
    d.linea(50, 260, 350, 260, sw=1, op=0.5)
    d.linea(50, 340, 350, 340, sw=1, op=0.5)
    bacchetta(d, 300, 70, 2.6, l=80, r=7)
    d.segno(1, 300, 175, 370, 120)
    d.segno(2, 200, 175, 200, 40)
    d.segno(3, 60, 160, 30, 100)
    d.segno(4, 120, 320, 40, 330)
    d.segno(5, 300, 70, 380, 60)
    return d.svg()


def handpan():
    d = Disegno()
    d.ellisse(200, 220, 170, 150, sw=2.6, fill='tenue')               # guscio superiore (dall'alto)
    d.cerchio(200, 220, 38, sw=2)                                     # ding
    d.cerchio(200, 220, 22, sw=1.4)
    for i in range(8):
        a = i / 8 * 2 * math.pi - math.pi / 2
        d.ellisse(200 + 112 * math.cos(a), 220 + 98 * math.sin(a), 26, 20, sw=1.6)
    # profilo laterale
    d.path('M 60 450 C 60 390 340 390 340 450 C 340 480 60 480 60 450 Z', sw=2.2, fill='tenue')
    d.path('M 175 410 C 185 392 215 392 225 410', sw=1.6)
    d.linea(60, 452, 340, 452, sw=1.4)
    d.ellisse(200, 470, 22, 4, sw=1.2)
    d.segno(1, 200, 220, 300, 30)
    d.segno(2, 200 + 112 * math.cos(0.785), 220 + 98 * math.sin(0.785), 375, 330)
    d.segno(3, 60, 220, 25, 140)
    d.segno(4, 300, 452, 375, 440)
    d.segno(5, 200, 474, 120, 500)
    return d.svg()


def timpani():
    d = Disegno()
    d.ellisse(200, 140, 150, 40, sw=2.4, fill='tenue')                # pelle
    d.path('M 50 140 C 50 300 120 350 200 350 C 280 350 350 300 350 140', sw=2.6, fill='tenue')   # caldaia
    d.ellisse(200, 140, 156, 44, sw=2)                                # cerchio
    for i in range(8):
        x = 60 + i * 40
        d.linea(x, 150 + abs(i - 3.5) * -3 + 20, x, 190 - abs(i - 3.5) * 6, sw=2.4)   # tiranti
        d.cerchio(x, 160 - abs(i - 3.5) * 2 + 10, 4, sw=1.2, fill='pieno')
    d.linea(110, 330, 80, 480, sw=3)                                  # gambe
    d.linea(290, 330, 320, 480, sw=3)
    d.linea(200, 350, 200, 470, sw=2.4)
    d.path('M 200 450 L 270 470 L 270 485 L 200 470 Z', sw=2, fill='tenue')   # pedale
    bacchetta(d, 120, 60, 0.4, l=100, r=10)
    d.segno(1, 200, 130, 200, 40)
    d.segno(2, 340, 152, 375, 120)
    d.segno(3, 100, 175, 30, 200)
    d.segno(4, 260, 280, 360, 300)
    d.segno(5, 240, 470, 340, 500)
    d.segno(6, 120, 60, 40, 60)
    return d.svg()


def tamburo(d, cx, top, w, h, fusto='tenue', tiranti=8):
    d.ellisse(cx, top, w, w * 0.25, sw=2.4, fill='tenue')
    d.path(f'M {cx - w:.1f} {top:.1f} L {cx - w:.1f} {top + h:.1f} C {cx - w:.1f} {top + h + w * 0.32:.1f} {cx + w:.1f} {top + h + w * 0.32:.1f} {cx + w:.1f} {top + h:.1f} L {cx + w:.1f} {top:.1f}', sw=2.4, fill=fusto)
    for i in range(tiranti):
        x = cx - w * 0.85 + i * (w * 1.7 / (tiranti - 1))
        d.linea(x, top + w * 0.22, x, top + h, sw=1.6)
        d.rett(x - 3, top + h * 0.45, 6, 12, r=2, sw=1.1, fill='pieno')


def tom():
    d = Disegno()
    tamburo(d, 200, 140, 130, 230)
    d.ellisse(200, 140, 136, 36, sw=2)                                # cerchio
    d.linea(200, 380, 200, 490, sw=3)                                 # supporto
    d.linea(200, 490, 140, 505, sw=2.4)
    d.linea(200, 490, 260, 505, sw=2.4)
    bacchetta(d, 90, 70, 0.3, l=130, r=3, sw=3)
    d.segno(1, 200, 140, 200, 50)
    d.segno(2, 333, 140, 375, 100)
    d.segno(3, 100, 300, 30, 300)
    d.segno(4, 76, 236, 30, 200)
    d.segno(5, 200, 440, 300, 450)
    d.segno(6, 90, 70, 40, 40)
    return d.svg()


def taiko():
    d = Disegno()
    # nagado-daiko: fusto a botte, pelli inchiodate
    d.path('M 80 140 C 40 220 40 300 80 380 L 320 380 C 360 300 360 220 320 140 Z', sw=2.6, fill='tenue')
    d.ellisse(200, 140, 120, 24, sw=2.4, fill='tenue')
    d.ellisse(200, 380, 120, 24, sw=2)
    for i in range(24):
        a = i / 24 * 2 * math.pi
        d.cerchio(200 + 116 * math.cos(a), 140 + 22 * math.sin(a) + 8, 2.4, sw=0.8, fill='pieno')
    for x in (80, 320):
        d.cerchio(x - (10 if x < 200 else -10), 260, 10, sw=2)          # anelli
    d.path('M 120 420 L 100 500 M 280 420 L 300 500 M 90 420 L 310 420', sw=3)   # supporto
    d.linea(300, 30, 200, 120, sw=5)                                  # bachi
    d.linea(340, 50, 250, 125, sw=5)
    d.segno(1, 200, 140, 200, 60)
    d.segno(2, 316, 148, 370, 180)
    d.segno(3, 110, 300, 40, 320)
    d.segno(4, 330, 260, 375, 260)
    d.segno(5, 260, 80, 360, 110)
    d.segno(6, 200, 420, 300, 480)
    return d.svg()


# ------------------------------------------------------------------ elettrofoni

def chitarra_elettrica(basso=False, fretless=False, distorta=False):
    d = Disegno()
    # corpo solido a doppia spalla mancante
    d.path('M 160 292 C 150 274 144 258 154 254 C 166 250 174 266 184 280 L 216 280 C 224 262 236 248 250 254 C 262 260 258 282 248 298 '
           'C 300 320 312 380 292 430 C 270 480 130 480 108 430 C 90 385 100 325 160 292 Z', sw=2.6, fill='tenue')
    lungo = 230 if basso else 200
    top = 270 - lungo
    d.rett(188, top, 24, lungo + 50, sw=2)                             # manico
    d.path(f'M 186 {top} L 180 {top - 40} L 220 {top - 46} L 214 {top} Z', sw=2, fill='tenue')   # paletta
    nc = 4 if basso else 6
    for i in range(nc):
        y = top - 8 - i * (34 / nc)
        d.cerchio(176 if i % 2 else 224, y, 3.5 if not basso else 4.5, sw=1.2, fill='pieno')
    if not fretless:
        for i in range(1, 20):
            y = top + lungo * (1 - 0.94 ** i) * 1.05
            if y < 300:
                d.linea(188, y, 212, y, sw=1)
    else:
        for i in (3, 5, 7, 9, 12):
            y = top + lungo * (1 - 0.94 ** i) * 1.05
            d.linea(186, y, 189, y, sw=1.4)
    for k in range(nc):
        x = 192 + k * (16 / (nc - 1))
        d.linea(x, top, x, 425, sw=0.7 if not basso else 1.1, op=0.9)
    npick = 1 if basso else 2
    for j in range(npick):
        y = 340 + j * 45
        d.rett(178, y, 44, 16, r=4, sw=1.8, fill='tenue')
        for k in range(nc):
            d.cerchio(184 + k * (32 / (nc - 1)), y + 8, 1.6, sw=0.6, fill='pieno')
    d.rett(180, 418, 40, 12, r=2, sw=1.8, fill='pieno')                # ponte
    for k, (x, y) in enumerate(((250, 400), (268, 425), (245, 440))):
        d.cerchio(x, y, 8, sw=1.6)
    d.path('M 290 430 C 330 450 350 480 370 470', sw=2)                 # cavo jack
    if distorta:
        # pedale di distorsione
        d.rett(310, 470, 60, 40, r=5, sw=2, fill='tenue')
        d.cerchio(340, 482, 5, sw=1.4)
        d.cerchio(325, 498, 3, sw=1)
        d.cerchio(355, 498, 3, sw=1)
    d.segno(1, 200, top - 22, 300, top - 30)
    d.segno(2, 200, top + 80, 100, top + 80)
    d.segno(3, 200, 348, 100, 340)
    d.segno(4, 200, 424, 100, 470)
    d.segno(5, 258, 418, 360, 380)
    d.segno(6, 260, 320, 340, 290)
    if distorta:
        d.segno(7, 340, 490, 380, 510)
    return d.svg()


def piano_elettrico():
    d = Disegno()
    d.path('M 30 200 L 370 200 L 370 300 L 30 300 Z', sw=2.4, fill='tenue')
    d.path('M 30 200 C 30 170 370 170 370 200', sw=2)                     # coperchio
    tasti_piano(d, 45, 250, 310, 45, 26)
    # spaccato: martelletto, lamella (tine) e pickup
    d.rett(80, 340, 240, 130, r=4, sw=1.6)
    d.path('M 110 450 L 170 450 L 180 430', sw=2)                        # tasto e martelletto
    d.rett(176, 410, 14, 18, r=6, sw=1.6, fill='tenue')
    d.linea(150, 400, 280, 400, sw=2.4)                                   # lamella
    d.rett(150, 380, 100, 10, r=2, sw=1.6, fill='tenue')                  # risuonatore (tone bar)
    d.rett(284, 392, 16, 16, r=3, sw=1.6, fill='pieno')                   # pickup
    d.linea(80, 300, 80, 340, sw=1, op=0.4)
    d.linea(320, 300, 320, 340, sw=1, op=0.4)
    d.segno(1, 200, 270, 200, 130)
    d.segno(2, 183, 418, 120, 500)
    d.segno(3, 230, 400, 230, 500)
    d.segno(4, 200, 385, 120, 360)
    d.segno(5, 292, 400, 360, 440)
    return d.svg()


def organo_hammond():
    d = Disegno()
    d.rett(60, 100, 280, 150, r=4, sw=2.4, fill='tenue')                  # consolle
    d.rett(50, 90, 300, 14, r=3, sw=2)
    for i in range(9):
        x = 100 + i * 14
        d.rett(x, 110, 8, 40 + (i % 3) * 8, r=1, sw=1.2, fill='pieno' if i % 2 else 'tenue')   # tiranti armonici
    for i in range(9):
        x = 236 + i * 10
        d.rett(x, 110, 6, 30 + (i % 4) * 6, r=1, sw=1, fill='tenue')
    tasti_piano(d, 80, 170, 240, 30, 22)
    tasti_piano(d, 80, 205, 240, 30, 22)
    d.rett(60, 250, 20, 160, sw=2)
    d.rett(320, 250, 20, 160, sw=2)
    for i in range(10):
        d.rett(100 + i * 20, 420, 14, 60 - (i % 2) * 6, r=2, sw=1.3)     # pedaliera
    # ruota fonica (dettaglio)
    d.cerchio(200, 320, 34, sw=1.8)
    for i in range(16):
        a = i / 16 * 2 * math.pi
        d.linea(200 + 34 * math.cos(a), 320 + 34 * math.sin(a), 200 + 39 * math.cos(a), 320 + 39 * math.sin(a), sw=2)
    d.rett(244, 312, 20, 16, r=3, sw=1.6, fill='pieno')
    d.segno(1, 104, 130, 40, 60)
    d.segno(2, 200, 185, 375, 180)
    d.segno(3, 200, 360, 120, 360)
    d.segno(4, 254, 320, 360, 330)
    d.segno(5, 200, 450, 300, 500)
    return d.svg()


def sintetizzatore():
    d = Disegno()
    d.path('M 30 180 L 370 180 L 370 370 L 30 370 Z', sw=2.4, fill='tenue')
    tasti_piano(d, 80, 300, 280, 60, 22)
    # ruote pitch e modulazione
    d.rett(40, 305, 12, 50, r=5, sw=1.6, fill='tenue')
    d.rett(58, 305, 12, 50, r=5, sw=1.6, fill='tenue')
    # pannello: oscillatori, filtro, inviluppo
    for j, (x, n) in enumerate(((50, 3), (150, 2), (230, 4))):
        d.rett(x, 195, 20 + n * 22, 90, r=3, sw=1.2)
        for i in range(n):
            for r in range(2):
                d.cerchio(x + 16 + i * 22, 220 + r * 36, 8, sw=1.4)
                d.linea(x + 16 + i * 22, 220 + r * 36, x + 16 + i * 22, 212 + r * 36, sw=1.4)
    d.rett(325, 200, 34, 20, r=2, sw=1.4, fill='pieno')                   # display
    # schema a blocchi
    for k, (x, t) in enumerate(((40, 'VCO'), (125, 'VCF'), (210, 'VCA'), (295, 'OUT'))):
        d.rett(x, 420, 66, 34, r=6, sw=1.6, fill='tenue')
        if k < 3:
            d.path(f'M {x + 66} 437 L {x + 85} 437', sw=1.6)
            d.path(f'M {x + 79} 432 L {x + 85} 437 L {x + 79} 442', sw=1.6)
    d.path('M 131 475 L 185 475 Q 191 475 191 481 L 191 495 Q 191 501 185 501 L 131 501 Q 125 501 125 495 L 125 481 Q 125 475 131 475 Z', sw=1.2, dash='4 3')
    d.path('M 158 475 L 158 454', sw=1.2, dash='3 3')
    d.path('M 191 488 L 243 488 L 243 454', sw=1.2, dash='3 3')
    d.segno(1, 72, 240, 40, 140)
    d.segno(2, 172, 240, 170, 140)
    d.segno(3, 274, 240, 290, 140)
    d.segno(4, 220, 320, 380, 400)
    d.segno(5, 52, 330, 20, 400)
    d.segno(6, 158, 488, 80, 505)
    return d.svg()


DISEGNI = {
    'celesta': celesta,
    'glockenspiel': lambda: tastiera_percussione('glockenspiel'), 'xilofono': lambda: tastiera_percussione('xilofono'),
    'vibrafono': lambda: tastiera_percussione('vibrafono'), 'marimba': lambda: tastiera_percussione('marimba'),
    'campane-tubolari': campane_tubolari, 'carillon': carillon, 'kalimba': kalimba, 'steel-drum': steel_drum, 'handpan': handpan,
    'timpani': timpani, 'tom': tom, 'taiko': taiko,
    'chitarra-elettrica': chitarra_elettrica, 'basso-elettrico': lambda: chitarra_elettrica(basso=True),
    'chitarra-distorta': lambda: chitarra_elettrica(distorta=True), 'basso-fretless': lambda: chitarra_elettrica(basso=True, fretless=True),
    'piano-elettrico': piano_elettrico, 'organo-hammond': organo_hammond, 'sintetizzatore': sintetizzatore,
}
