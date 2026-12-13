"""Disegni delle corde pizzicate e percosse."""
from base import Disegno, simmetrico

CX = 200


def corpo_chitarra(d, top, alt, larg_sup, larg_inf, vita, cx=CX):
    a = alt
    punti = [('M', cx, top),
             ('C', cx + larg_sup * 0.7, top, cx + larg_sup, top + a * 0.08, cx + larg_sup, top + a * 0.22),
             ('C', cx + larg_sup, top + a * 0.34, cx + vita, top + a * 0.36, cx + vita, top + a * 0.45),
             ('C', cx + vita, top + a * 0.54, cx + larg_inf, top + a * 0.55, cx + larg_inf, top + a * 0.74),
             ('C', cx + larg_inf, top + a * 0.93, cx + larg_inf * 0.55, top + a, cx, top + a)]
    d.path(simmetrico(punti, cx), sw=2.4, fill='tenue')


def corpo_pera(d, top, alt, larg, cx=CX):
    a = alt
    punti = [('M', cx, top),
             ('C', cx + larg * 0.35, top, cx + larg * 0.8, top + a * 0.3, cx + larg, top + a * 0.62),
             ('C', cx + larg * 1.05, top + a * 0.85, cx + larg * 0.6, top + a, cx, top + a)]
    d.path(simmetrico(punti, cx), sw=2.4, fill='tenue')


def manico(d, y0, y1, w0, w1, tasti=0, cx=CX, curvi=False):
    d.path(f'M {cx - w0:.1f} {y0:.1f} L {cx - w1:.1f} {y1:.1f} L {cx + w1:.1f} {y1:.1f} L {cx + w0:.1f} {y0:.1f} Z', sw=2, fill='tenue')
    if tasti:
        lung = y1 - y0
        for k in range(1, tasti + 1):
            pos = y0 + lung * (1 - 2 ** (-k / 12)) * 1.9
            if pos >= y1:
                break
            w = w0 + (w1 - w0) * (pos - y0) / lung
            if curvi:
                d.path(f'M {cx - w - 3:.1f} {pos + 3:.1f} Q {cx:.1f} {pos - 5:.1f} {cx + w + 3:.1f} {pos + 3:.1f}', sw=1.3)
            else:
                d.linea(cx - w, pos, cx + w, pos, sw=1.3)


def paletta(d, y0, alt, w, meccaniche=3, cx=CX, piroli=False):
    d.path(f'M {cx - w * 0.75:.1f} {y0 + alt:.1f} L {cx - w:.1f} {y0 + 6:.1f} Q {cx:.1f} {y0 - 6:.1f} {cx + w:.1f} {y0 + 6:.1f} L {cx + w * 0.75:.1f} {y0 + alt:.1f} Z', sw=2, fill='tenue')
    for i in range(meccaniche):
        yy = y0 + 12 + i * (alt - 20) / max(1, meccaniche - 1)
        for lato in (-1, 1):
            d.linea(cx + lato * w * 0.85, yy, cx + lato * (w + 9), yy, sw=2)
            if piroli:
                d.ellisse(cx + lato * (w + 13), yy, 5, 3.5, sw=1.5, fill='tenue')
            else:
                d.cerchio(cx + lato * (w + 12), yy, 3.5, sw=1.5, fill='tenue')


def chitarra(n_corde=6, scala=1.0, acustica=False, dodici=False, uke=False):
    d = Disegno()
    s = scala
    top_corpo = 230 if not uke else 290
    alt = (250 if not uke else 180) * s
    ls, li, vita = (88, 106, 64) if not acustica else (100, 118, 84)
    if uke:
        ls, li, vita = 62, 74, 48
    corpo_chitarra(d, top_corpo, alt, ls * s, li * s, vita * s)
    y_pal = 22 if not uke else 110
    pal_alt = 70 if not uke else 50
    paletta(d, y_pal, pal_alt, 18, meccaniche=(6 if dodici else (2 if uke else 3)))
    cap = y_pal + pal_alt
    manico(d, cap, top_corpo + alt * 0.33, 13, 16, tasti=12 if not uke else 12)
    d.linea(CX - 13, cap, CX + 13, cap, sw=3)                               # capotasto
    buca_y = top_corpo + alt * 0.42
    r = 30 * s if not uke else 20
    d.cerchio(CX, buca_y, r, sw=2)
    d.cerchio(CX, buca_y, r + 6, sw=0.8)                                       # rosetta
    pont_y = top_corpo + alt * 0.76
    if acustica:
        d.path(f'M {CX + 30:.1f} {buca_y + 18:.1f} C {CX + 70:.1f} {buca_y + 40:.1f} {CX + 70:.1f} {pont_y:.1f} {CX + 40:.1f} {pont_y + 30:.1f} L {CX + 20:.1f} {pont_y + 10:.1f} Z', sw=1.4, fill='tenue')  # battipenna
    d.rett(CX - 36 * s, pont_y - 6, 72 * s, 14, r=4, sw=2, fill='tenue')
    d.linea(CX - 28 * s, pont_y - 2, CX + 28 * s, pont_y - 2, sw=2.4)
    nc = n_corde
    for i in range(nc):
        xa = CX - 10 + i * (20 / max(1, nc - 1))
        xb = CX - 22 * s + i * (44 * s / max(1, nc - 1))
        d.linea(xa, cap, xb, pont_y - 2, sw=0.8, op=0.9)
    pts = dict(paletta=(CX + 16, y_pal + 30), capotasto=(CX + 12, cap), manico=(CX + 14, cap + 70), tasti=(CX - 14, cap + 40),
               buca=(CX + r, buca_y), tavola=(CX + li * s * 0.7, top_corpo + alt * 0.8), ponticello=(CX + 30 * s, pont_y),
               fasce=(CX + vita * s, top_corpo + alt * 0.45), corde=(CX - 4, buca_y - r - 30))
    return d, pts


def chitarra_classica():
    d, p = chitarra()
    d.segno(1, *p['paletta'], 300, 50)
    d.segno(2, *p['capotasto'], 90, 95)
    d.segno(3, *p['manico'], 300, 170)
    d.segno(4, *p['tasti'], 90, 160)
    d.segno(5, *p['corde'], 90, 230)
    d.segno(6, *p['buca'], 330, 300)
    d.segno(7, *p['tavola'], 340, 440)
    d.segno(8, *p['ponticello'], 330, 400)
    d.segno(9, *p['fasce'], 340, 340)
    return d.svg()


def chitarra_acustica(dodici=False):
    d, p = chitarra(acustica=True, dodici=dodici, n_corde=12 if dodici else 6)
    d.segno(1, *p['paletta'], 300, 50)
    d.segno(2, *p['capotasto'], 90, 95)
    d.segno(3, *p['manico'], 300, 170)
    d.segno(4, *p['tasti'], 90, 160)
    d.segno(5, *p['corde'], 90, 230)
    d.segno(6, *p['buca'], 350, 290)
    d.segno(7, CX + 50, 395, 360, 360)
    d.segno(8, *p['ponticello'], 350, 420)
    d.segno(9, *p['tavola'], 350, 470)
    return d.svg()


def ukulele():
    d, p = chitarra(n_corde=4, uke=True)
    d.segno(1, *p['paletta'], 290, 120)
    d.segno(2, *p['capotasto'], 100, 160)
    d.segno(3, *p['tasti'], 100, 220)
    d.segno(4, *p['buca'], 320, 360)
    d.segno(5, *p['ponticello'], 320, 430)
    d.segno(6, *p['tavola'], 320, 470)
    return d.svg()


def liuto_base(d, top_corpo=230, alt=250, larg=105, piegato=True, rose=1, tasti=8, n_corde=11, tiorba=False):
    corpo_pera(d, top_corpo, alt, larg)
    # doghe del fondo accennate ai lati
    d.path(f'M {CX - larg * 0.9:.1f} {top_corpo + alt * 0.7:.1f} C {CX - larg * 0.7:.1f} {top_corpo + alt * 0.95:.1f} {CX + larg * 0.7:.1f} {top_corpo + alt * 0.95:.1f} {CX + larg * 0.9:.1f} {top_corpo + alt * 0.7:.1f}', sw=0.8)
    fine_manico = top_corpo + 16
    inizio = 70
    manico(d, inizio, fine_manico + 40, 17, 22, tasti=tasti)
    if piegato:
        d.path(f'M {CX - 17:.1f} {inizio:.1f} L {CX - 40:.1f} {inizio - 50:.1f} L {CX - 22:.1f} {inizio - 58:.1f} L {CX + 17:.1f} {inizio:.1f} Z', sw=2, fill='tenue')
        for k in range(5):
            xx, yy = CX - 18 - k * 4.5, inizio - 8 - k * 9.5
            d.linea(xx - 12, yy - 4, xx + 22, yy + 8, sw=1.8)
    if tiorba:
        # secondo cavigliere sul prolungamento del manico
        d.path(f'M {CX + 6:.1f} {inizio - 4:.1f} L {CX + 10:.1f} 14 L {CX + 26:.1f} 14 L {CX + 22:.1f} {inizio - 4:.1f}', sw=2, fill='tenue')
        for k in range(6):
            d.linea(CX + 4, 22 + k * 8, CX + 30, 22 + k * 8, sw=1.6)
        for k in range(4):
            d.linea(CX + 14 + k * 2.5, 14, CX + 28 + k * 2.2, top_corpo + alt * 0.72, sw=0.6, op=0.8)
    yr = top_corpo + alt * 0.33
    if rose == 1:
        d.cerchio(CX, yr, 26, sw=1.8)
        for k in range(8):
            import math
            a = k * math.pi / 4
            d.linea(CX + 8 * math.cos(a), yr + 8 * math.sin(a), CX + 24 * math.cos(a), yr + 24 * math.sin(a), sw=0.8)
        d.cerchio(CX, yr, 8, sw=0.8)
    else:
        d.cerchio(CX, yr, 18, sw=1.6)
        d.cerchio(CX - 46, yr + 50, 10, sw=1.4)
        d.cerchio(CX + 46, yr + 50, 10, sw=1.4)
    pont = top_corpo + alt * 0.78
    d.rett(CX - 40, pont - 5, 80, 10, r=3, sw=2, fill='tenue')
    for i in range(n_corde):
        d.linea(CX - 12 + i * 24 / (n_corde - 1), inizio, CX - 32 + i * 64 / (n_corde - 1), pont, sw=0.6, op=0.85)
    return yr, pont


def liuto():
    d = Disegno()
    yr, pont = liuto_base(d)
    d.segno(1, CX - 30, 30, 90, 30)
    d.segno(2, CX + 15, 72, 300, 80)
    d.segno(3, CX - 17, 150, 90, 150)
    d.segno(4, CX + 20, yr, 320, 280)
    d.segno(5, CX + 80, 380, 340, 380)
    d.segno(6, CX + 30, pont, 330, 440)
    d.segno(7, CX - 90, 420, 60, 460)
    return d.svg()


def tiorba():
    d = Disegno()
    yr, pont = liuto_base(d, tiorba=True, tasti=8, n_corde=14)
    d.segno(1, CX - 30, 30, 90, 30)
    d.segno(2, CX + 26, 40, 330, 40)
    d.segno(3, CX + 22, 150, 330, 150)
    d.segno(4, CX - 17, 160, 90, 170)
    d.segno(5, CX + 20, yr, 330, 270)
    d.segno(6, CX + 30, pont, 330, 440)
    d.segno(7, CX - 90, 420, 60, 460)
    return d.svg()


def oud():
    d = Disegno()
    yr, pont = liuto_base(d, top_corpo=200, alt=270, larg=112, tasti=0, rose=3, n_corde=11)
    d.segno(1, CX - 30, 30, 90, 30)
    d.segno(2, CX + 18, 120, 300, 110)
    d.segno(3, CX + 18, yr, 320, 240)
    d.segno(4, CX - 46, yr + 50, 70, 330)
    d.segno(5, CX + 35, pont, 330, 430)
    d.segno(6, CX + 95, 360, 345, 360)
    return d.svg()


def mandolino():
    d = Disegno()
    top, alt = 250, 200
    corpo_pera(d, top, alt, 92)
    paletta(d, 70, 60, 17, meccaniche=4)
    manico(d, 130, top + 40, 12, 15, tasti=12)
    d.path(f'M {CX - 60:.1f} {top + 90:.1f} Q {CX:.1f} {top + 75:.1f} {CX + 60:.1f} {top + 90:.1f}', sw=1.4)  # piega della tavola
    d.ellisse(CX, top + 62, 22, 20, sw=2)
    d.path(f'M {CX + 25:.1f} {top + 100:.1f} C {CX + 70:.1f} {top + 110:.1f} {CX + 70:.1f} {top + 150:.1f} {CX + 40:.1f} {top + 160:.1f}', sw=1.4, fill='tenue')  # battipenna
    pont = top + 130
    d.rett(CX - 26, pont - 4, 52, 8, r=2, sw=2, fill='tenue')
    d.path(f'M {CX - 14:.1f} {top + alt - 6:.1f} L {CX + 14:.1f} {top + alt - 6:.1f} L {CX + 10:.1f} {top + alt + 6:.1f} L {CX - 10:.1f} {top + alt + 6:.1f} Z', sw=1.8, fill='pieno')
    for i in range(8):
        d.linea(CX - 8 + i * 16 / 7, 130, CX - 16 + i * 32 / 7, top + alt - 6, sw=0.6, op=0.85)
    d.segno(1, CX + 15, 95, 300, 90)
    d.segno(2, CX - 12, 180, 90, 180)
    d.segno(3, CX + 22, top + 62, 320, 290)
    d.segno(4, CX + 50, top + 85, 340, 330)
    d.segno(5, CX + 22, pont, 330, 380)
    d.segno(6, CX + 55, top + 135, 345, 420)
    d.segno(7, CX + 12, top + alt, 320, 470)
    return d.svg()


def bouzouki():
    d = Disegno()
    top, alt = 280, 190
    corpo_pera(d, top, alt, 88)
    paletta(d, 20, 60, 16, meccaniche=4)
    manico(d, 80, top + 40, 11, 14, tasti=16)
    d.cerchio(CX, top + 60, 20, sw=1.8)
    d.cerchio(CX, top + 60, 26, sw=0.8)
    pont = top + 135
    d.rett(CX - 24, pont - 4, 48, 8, r=2, sw=2, fill='tenue')
    for i in range(8):
        d.linea(CX - 8 + i * 16 / 7, 80, CX - 15 + i * 30 / 7, pont, sw=0.6, op=0.85)
    d.segno(1, CX + 15, 45, 300, 50)
    d.segno(2, CX - 12, 180, 90, 180)
    d.segno(3, CX + 20, top + 60, 320, 320)
    d.segno(4, CX + 20, pont, 330, 410)
    d.segno(5, CX + 80, top + 130, 350, 460)
    return d.svg()


def balalaika():
    d = Disegno()
    d.path('M 200 250 L 330 450 Q 200 470 70 450 Z', sw=2.4, fill='tenue')
    paletta(d, 40, 60, 15, meccaniche=2)
    manico(d, 100, 262, 10, 12, tasti=14)
    d.cerchio(200, 350, 14, sw=1.8)
    for k in range(6):
        import math
        a = k * math.pi / 3
        d.cerchio(200 + 22 * math.cos(a), 350 + 22 * math.sin(a), 3, sw=1)
    d.rett(180, 420, 40, 7, r=2, sw=2, fill='tenue')
    for i in range(3):
        d.linea(196 + i * 4, 100, 190 + i * 10, 422, sw=0.8, op=0.85)
    d.segno(1, 212, 70, 300, 70)
    d.segno(2, 188, 180, 90, 180)
    d.segno(3, 214, 350, 320, 330)
    d.segno(4, 215, 423, 320, 480)
    d.segno(5, 300, 430, 360, 410)
    return d.svg()


def banjo():
    d = Disegno()
    paletta(d, 20, 60, 16, meccaniche=2)
    manico(d, 80, 290, 12, 14, tasti=17)
    d.cerchio(200, 360, 110, sw=2.6, fill='tenue')         # cerchio di metallo
    d.cerchio(200, 360, 98, sw=1.2)                         # pelle
    for k in range(24):
        import math
        a = k * math.pi / 12
        d.linea(200 + 98 * math.cos(a), 360 + 98 * math.sin(a), 200 + 110 * math.cos(a), 360 + 110 * math.sin(a), sw=1)
    d.rett(176, 380, 48, 8, r=2, sw=2, fill='tenue')        # ponticello
    d.path('M 186 452 L 214 452 L 208 470 L 192 470 Z', sw=1.8, fill='pieno')  # cordiera
    for i in range(5):
        x0 = 192 + i * 4 if i < 4 else 212
        d.linea(x0, 80 if i < 4 else 160, 188 + i * 6, 452, sw=0.7, op=0.85)
    d.linea(212, 160, 228, 160, sw=2)                       # pirolo della quinta corda
    d.cerchio(232, 160, 3.5, sw=1.5, fill='tenue')
    d.segno(1, 214, 45, 300, 50)
    d.segno(2, 232, 160, 310, 150)
    d.segno(3, 188, 220, 90, 220)
    d.segno(4, 250, 320, 340, 290)
    d.segno(5, 300, 380, 360, 380)
    d.segno(6, 210, 384, 330, 430)
    d.segno(7, 200, 462, 300, 490)
    return d.svg()


def sitar():
    d = Disegno()
    # zucca di risonanza in basso, lungo manico, zucca superiore
    d.ellisse(200, 420, 92, 80, sw=2.4, fill='tenue')
    d.ellisse(200, 70, 32, 28, sw=2, fill='tenue')
    manico(d, 70, 360, 16, 18, tasti=0)
    for k in range(16):
        y = 100 + k * 16
        d.path(f'M {184:.1f} {y + 3:.1f} Q 200 {y - 5:.1f} 216 {y + 3:.1f}', sw=1.4)   # tasti ricurvi
    for i in range(6):
        d.linea(190 + i * 4, 60, 188 + i * 5, 440, sw=0.7, op=0.85)
    for i in range(11):
        d.cerchio(222, 110 + i * 22, 2.4, sw=1, fill='tenue')                         # piroli delle corde simpatiche
    for i in range(6):
        d.linea(176, 60 + i * 12, 162, 60 + i * 12, sw=2)                             # piroli principali
    d.rett(176, 430, 48, 10, r=3, sw=2, fill='tenue')                                 # ponticello a sella
    d.segno(1, 200, 70, 90, 50)
    d.segno(2, 165, 84, 80, 110)
    d.segno(3, 200, 196, 90, 200)
    d.segno(4, 222, 220, 320, 220)
    d.segno(5, 210, 435, 330, 460)
    d.segno(6, 270, 400, 350, 380)
    return d.svg()


def koto():
    d = Disegno()
    # tavola lunga vista dall'alto, in diagonale verticale
    d.path('M 150 20 L 250 20 L 262 500 L 138 500 Z', sw=2.4, fill='tenue')
    for i in range(13):
        x0 = 158 + i * 7
        d.linea(x0, 40, x0 - 6 + i * 1.2, 480, sw=0.7, op=0.85)
        yb = 260 + ((i * 37) % 160) - 80
        d.path(f'M {x0 - 6 + i * 0.5:.1f} {yb + 6:.1f} L {x0 - 2 + i * 0.5:.1f} {yb - 4:.1f} L {x0 + 2 + i * 0.5:.1f} {yb + 6:.1f}', sw=1.4, fill='tenue')  # ponticelli mobili (ji)
    d.rett(150, 34, 100, 8, r=2, sw=1.8, fill='pieno')
    d.rett(140, 470, 120, 8, r=2, sw=1.8, fill='pieno')
    d.segno(1, 200, 38, 330, 40)
    d.segno(2, 186, 300, 320, 260)
    d.segno(3, 180, 150, 80, 150)
    d.segno(4, 245, 400, 330, 400)
    d.segno(5, 200, 474, 330, 480)
    return d.svg()


def shamisen():
    d = Disegno()
    d.rett(130, 330, 140, 130, r=18, sw=2.4, fill='tenue')
    d.rett(140, 340, 120, 110, r=14, sw=1)
    manico(d, 70, 335, 10, 12, tasti=0)
    d.path('M 190 70 L 186 20 L 214 20 L 210 70 Z', sw=2, fill='tenue')
    for i in range(3):
        d.linea(178, 34 + i * 12, 222, 34 + i * 12, sw=2)
        d.ellisse(226, 34 + i * 12, 6, 3.5, sw=1.4, fill='tenue')
    d.path('M 178 420 L 222 420 L 216 428 L 184 428 Z', sw=1.8, fill='tenue')      # koma (ponticello)
    for i in range(3):
        d.linea(196 + i * 4, 70, 192 + i * 8, 424, sw=0.8, op=0.85)
    d.path('M 300 320 L 360 300 L 345 380 Z', sw=2, fill='tenue')                   # bachi
    d.segno(1, 210, 40, 300, 40)
    d.segno(2, 190, 200, 90, 200)
    d.segno(3, 250, 360, 330, 360)
    d.segno(4, 205, 424, 320, 470)
    d.segno(5, 335, 330, 370, 260)
    return d.svg()


def arpa(celtica=False):
    d = Disegno()
    if celtica:
        d.path('M 120 440 L 290 120 Q 300 100 280 96 L 120 70 Z', sw=0)            # guida invisibile
        d.el.pop()
        d.path('M 118 440 L 150 470 L 300 150 L 276 110 Z', sw=2.6, fill='tenue')   # cassa
        d.path('M 118 440 C 100 330 100 170 118 70 L 132 70 C 116 170 116 330 132 430', sw=2.4, fill='tenue')  # colonna
        d.path('M 118 70 C 170 40 230 110 290 120 L 300 150 C 240 135 170 80 132 82 Z', sw=2.4, fill='tenue')  # mensola
        for i in range(18):
            xa = 140 + i * 8.6
            ya = 82 + i * 3 + (i * i) * 0.12
            xb = 140 + i * 8.6
            yb = 440 - i * 17
            if yb > ya:
                d.linea(xa, ya, xb, yb, sw=0.7, op=0.85)
        for i in range(18):
            d.cerchio(140 + i * 8.6, 84 + i * 3 + (i * i) * 0.12, 1.8, sw=1, fill='pieno')
        d.segno(1, 120, 250, 60, 250)
        d.segno(2, 200, 92, 200, 30)
        d.segno(3, 260, 210, 340, 210)
        d.segno(4, 175, 300, 330, 330)
        d.segno(5, 166, 96, 90, 120)
        return d.svg()
    # arpa da concerto
    d.path('M 120 470 L 150 490 L 310 150 L 286 120 Z', sw=2.6, fill='tenue')      # cassa
    d.path('M 112 470 L 112 70 L 132 70 L 132 470 Z', sw=2.4, fill='tenue')         # colonna
    d.path('M 104 70 L 140 70 L 140 54 C 120 30 108 40 104 54 Z', sw=2, fill='tenue')   # capitello
    d.path('M 132 70 C 190 40 250 100 296 122 L 310 150 C 250 130 190 90 132 92 Z', sw=2.4, fill='tenue')  # mensola
    for i in range(20):
        xa = 142 + i * 8
        ya = 92 + i * 2.6 + (i * i) * 0.1
        yb = 470 - i * 16.5
        if yb > ya:
            d.linea(xa, ya, xa, yb, sw=0.7, op=0.85)
    d.path('M 96 470 L 170 470 L 176 500 L 90 500 Z', sw=2.2, fill='tenue')         # base
    for k in range(7):
        d.rett(96 + k * 11, 500, 7, 8, r=1, sw=1.2, fill='pieno')                    # pedali
    d.segno(1, 122, 60, 60, 40)
    d.segno(2, 122, 280, 60, 280)
    d.segno(3, 210, 92, 220, 30)
    d.segno(4, 250, 230, 340, 220)
    d.segno(5, 190, 320, 330, 360)
    d.segno(6, 130, 504, 230, 510)
    return d.svg()


def cetra():
    d = Disegno()
    d.path('M 60 140 L 340 140 L 340 400 C 340 440 300 460 260 460 L 60 460 Z', sw=2.4, fill='tenue')
    d.rett(80, 170, 100, 260, r=3, sw=1.8, fill='tenue')            # tastiera con tasti
    for k in range(14):
        d.linea(80, 180 + k * 18, 180, 180 + k * 18, sw=1.1)
    d.cerchio(250, 300, 34, sw=1.8)
    for i in range(5):
        d.linea(95 + i * 18, 150, 95 + i * 18, 445, sw=0.8, op=0.85)  # corde melodiche
    for i in range(12):
        d.linea(200 + i * 11, 150, 200 + i * 11, 445, sw=0.6, op=0.75)  # corde d'accompagnamento
    for i in range(17):
        d.cerchio(95 + i * 14, 150, 2.4, sw=1, fill='pieno')         # caviglie
    d.segno(1, 130, 250, 40, 260)
    d.segno(2, 250, 300, 360, 300)
    d.segno(3, 113, 330, 40, 370)
    d.segno(4, 255, 380, 360, 400)
    d.segno(5, 200, 150, 200, 100)
    return d.svg()


def salterio():
    d = Disegno()
    d.path('M 40 380 L 360 380 L 300 150 L 100 150 Z', sw=2.6, fill='tenue')
    for i in range(16):
        y = 170 + i * 13
        x0 = 100 - (y - 150) * 60 / 230 + 6
        x1 = 300 + (y - 150) * 60 / 230 - 6
        d.linea(x0, y, x1, y, sw=0.7, op=0.85)
    d.path('M 150 165 L 128 372', sw=3)                                  # ponticello sinistro
    d.path('M 250 165 L 276 372', sw=3)                                  # ponticello destro
    d.cerchio(200, 240, 18, sw=1.4)
    d.cerchio(200, 320, 14, sw=1.4)
    # bacchette
    d.path('M 120 440 C 160 425 200 425 240 440', sw=2.4)
    d.ellisse(116, 442, 8, 5, sw=1.8, fill='tenue')
    d.path('M 160 470 C 200 455 240 455 280 470', sw=2.4)
    d.ellisse(156, 472, 8, 5, sw=1.8, fill='tenue')
    d.segno(1, 200, 210, 200, 110)
    d.segno(2, 140, 260, 60, 250)
    d.segno(3, 200, 240, 330, 220)
    d.segno(4, 330, 300, 370, 300)
    d.segno(5, 200, 428, 330, 450)
    return d.svg()


DISEGNI = {
    'chitarra-classica': chitarra_classica, 'chitarra-acustica': chitarra_acustica, 'chitarra-12': lambda: chitarra_acustica(dodici=True),
    'ukulele': ukulele, 'liuto': liuto, 'tiorba': tiorba, 'oud': oud, 'mandolino': mandolino, 'bouzouki': bouzouki,
    'balalaika': balalaika, 'banjo': banjo, 'sitar': sitar, 'koto': koto, 'shamisen': shamisen, 'arpa': arpa,
    'arpa-celtica': lambda: arpa(celtica=True), 'cetra': cetra, 'salterio': salterio,
}
