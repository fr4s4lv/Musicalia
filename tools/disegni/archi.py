"""Disegni degli archi."""
from base import Disegno, simmetrico

CX = 200


def corpo_violino(d, top, alt, larg, spalle_spioventi=False):
    """Cassa vista di fronte: top = inizio della cassa, alt = altezza, larg = mezza larghezza delle fasce inferiori."""
    k = alt / 280.0
    w = larg / 85.0
    y = lambda v: top + v * k  # noqa: E731
    x = lambda v: CX + v * w   # noqa: E731
    if spalle_spioventi:
        punti = [('M', CX, y(0)),
                 ('C', x(18), y(0), x(30), y(8), x(42), y(25)),
                 ('C', x(55), y(45), x(68), y(70), x(66), y(92)),
                 ('L', x(60), y(100)),
                 ('C', x(46), y(112), x(46), y(145), x(60), y(155)),
                 ('L', x(66), y(162)),
                 ('C', x(86), y(175), x(90), y(215), x(86), y(238)),
                 ('C', x(80), y(268), x(45), y(282), x(0), y(282))]
    else:
        punti = [('M', CX, y(0)),
                 ('C', x(35), y(-2), x(68), y(6), x(70), y(35)),
                 ('C', x(72), y(65), x(62), y(82), x(50), y(92)),
                 ('L', x(56), y(100)),
                 ('C', x(44), y(110), x(42), y(145), x(56), y(155)),
                 ('L', x(50), y(162)),
                 ('C', x(75), y(172), x(87), y(205), x(84), y(230)),
                 ('C', x(80), y(265), x(45), y(282), x(0), y(282))]
    d.path(simmetrico(punti, CX), sw=2.4, fill='tenue')
    # filetto
    interno = [(p[0],) + tuple((CX + (v - CX) * 0.94 if i % 2 == 0 else top + (v - top) * 0.985 + 4) for i, v in enumerate(p[1:])) for p in punti]
    d.path(simmetrico(interno, CX), sw=0.8)
    return y, x


def effe(d, cx, y0, h, s=1.0):
    """Foro di risonanza a «f»."""
    d.path(f'M {cx - 4*s:.1f} {y0:.1f} C {cx + 6*s:.1f} {y0 + h*0.2:.1f} {cx - 8*s:.1f} {y0 + h*0.75:.1f} {cx + 4*s:.1f} {y0 + h:.1f}', sw=2)
    d.cerchio(cx - 4*s, y0, 2.6*s, sw=1.4, fill='pieno')
    d.cerchio(cx + 4*s, y0 + h, 2.6*s, sw=1.4, fill='pieno')
    d.linea(cx - 5*s, y0 + h*0.48, cx + 3*s, y0 + h*0.5, sw=1.4)


def ce(d, cx, y0, h, s=1.0, verso=1):
    """Foro a «C» (viola da gamba)."""
    d.path(f'M {cx + 6*verso*s:.1f} {y0:.1f} C {cx - 10*verso*s:.1f} {y0 + h*0.25:.1f} {cx - 10*verso*s:.1f} {y0 + h*0.75:.1f} {cx + 6*verso*s:.1f} {y0 + h:.1f}', sw=2)


def testa_riccio(d, cx, y, s=1.0, piroli=4):
    # cavigliere
    d.path(f'M {cx - 9*s:.1f} {y + 24*s:.1f} L {cx - 7*s:.1f} {y + 92*s:.1f} L {cx + 7*s:.1f} {y + 92*s:.1f} L {cx + 9*s:.1f} {y + 24*s:.1f}', sw=2.2, fill='tenue')
    # riccio a spirale
    d.cerchio(cx, y + 14*s, 14*s, sw=2.2, fill='tenue')
    d.path(f'M {cx + 9*s:.1f} {y + 14*s:.1f} A {9*s:.1f} {9*s:.1f} 0 1 0 {cx:.1f} {y + 23*s:.1f} A {5*s:.1f} {5*s:.1f} 0 1 1 {cx + 3*s:.1f} {y + 12*s:.1f}', sw=1.4)
    # piroli
    for i in range(piroli):
        py = y + (38 + i * (48 / max(1, piroli - 1))) * s
        lato = -1 if i % 2 == 0 else 1
        d.path(f'M {cx + lato*8*s:.1f} {py:.1f} L {cx + lato*22*s:.1f} {py:.1f}', sw=2.4)
        d.ellisse(cx + lato*27*s, py, 6*s, 4.5*s, sw=1.8, fill='tenue')


def archetto(d, x1, y1, x2, y2):
    d.linea(x1, y1, x2, y2, sw=3)                 # bacchetta
    d.linea(x1 + 6, y1 + 10, x2 + 2, y2 + 12, sw=1)  # crini
    d.rett(x2 - 7, y2 - 2, 14, 22, r=3, sw=1.8, fill='tenue')  # tallone
    d.path(f'M {x1:.1f} {y1:.1f} L {x1 + 4:.1f} {y1 + 12:.1f} L {x1 + 8:.1f} {y1 + 9:.1f}', sw=2)  # punta


def famiglia_violino(nome, scala=1.0, mentoniera=True, puntale=False, archetto_si=True):
    d = Disegno()
    s = scala
    top_testa = 14
    testa_riccio(d, CX, top_testa, s=0.95, piroli=4)
    capotasto = top_testa + 92 * 0.95
    top_cassa = 200
    alt = 270 * s
    y, x = corpo_violino(d, top_cassa, alt, 82 * s)
    # manico e tastiera
    fine_tastiera = top_cassa + 140 * s
    d.path(f'M {CX - 7:.1f} {capotasto:.1f} L {CX - 13:.1f} {fine_tastiera:.1f} L {CX + 13:.1f} {fine_tastiera:.1f} L {CX + 7:.1f} {capotasto:.1f} Z', sw=2, fill='tenue')
    d.linea(CX - 8, capotasto, CX + 8, capotasto, sw=3)
    # effe
    effe(d, CX - 36 * s, top_cassa + 150 * s, 62 * s, s)
    effe(d, CX + 36 * s, top_cassa + 150 * s, 62 * s, -s)
    # ponticello
    pont = top_cassa + 183 * s
    d.path(f'M {CX - 24:.1f} {pont + 4:.1f} Q {CX:.1f} {pont - 8:.1f} {CX + 24:.1f} {pont + 4:.1f} L {CX + 20:.1f} {pont + 9:.1f} L {CX - 20:.1f} {pont + 9:.1f} Z', sw=1.8, fill='tenue')
    # cordiera
    c0, c1 = pont + 26 * s, top_cassa + 262 * s
    d.path(f'M {CX - 13:.1f} {c0:.1f} L {CX - 9:.1f} {c1:.1f} Q {CX:.1f} {c1 + 6:.1f} {CX + 9:.1f} {c1:.1f} L {CX + 13:.1f} {c0:.1f} Z', sw=2, fill='pieno')
    # corde
    for i in range(4):
        xn = CX - 5 + i * 3.4
        xb = CX - 10.5 + i * 7
        d.linea(xn, capotasto, xb, c0, sw=0.9, op=0.9)
    fondo = top_cassa + alt + 2
    if mentoniera:
        d.path(f'M {CX - 64*s:.1f} {fondo - 30:.1f} C {CX - 60*s:.1f} {fondo - 50:.1f} {CX - 20:.1f} {fondo - 48:.1f} {CX - 14:.1f} {fondo - 26:.1f} C {CX - 26:.1f} {fondo - 14:.1f} {CX - 56*s:.1f} {fondo - 14:.1f} {CX - 64*s:.1f} {fondo - 30:.1f} Z', sw=1.8, fill='tenue')
    if puntale:
        d.linea(CX, fondo, CX, 512, sw=3)
    else:
        d.cerchio(CX, fondo, 3, sw=1.6, fill='pieno')
    if archetto_si:
        archetto(d, 330, 120, 368, 470)
    return d, dict(riccio=(CX + 14, top_testa + 14), cavigliere=(CX + 22 * 0.95 + 6, top_testa + 62),
                   capotasto=(CX + 8, capotasto), tastiera=(CX + 10, top_cassa + 60 * s), cassa=(x(68), y(220)),
                   effe=(CX + 36 * s, top_cassa + 180 * s), ponticello=(CX + 22, pont + 2), cordiera=(CX + 11, c0 + 30 * s),
                   mentoniera=(CX - 50 * s, fondo - 30), fondo=(CX, fondo), fasce=(x(48), y(120)), archetto=(349, 300))


def violino(nome='violino', scala=1.0):
    d, p = famiglia_violino(nome, scala)
    d.segno(1, *p['riccio'], 70, 30)
    d.segno(2, *p['cavigliere'], 290, 70)
    d.segno(3, *p['capotasto'], 70, 120)
    d.segno(4, *p['tastiera'], 70, 230)
    d.segno(5, *p['cassa'], 300, 380)
    d.segno(6, *p['effe'], 70, 330)
    d.segno(7, *p['ponticello'], 300, 340)
    d.segno(8, *p['cordiera'], 300, 440)
    d.segno(9, *p['mentoniera'], 70, 470)
    d.segno(10, *p['fasce'], 70, 290)
    d.segno(11, *p['archetto'], 375, 250)
    return d.svg()


def viola():
    return violino('viola', scala=1.06)


def violoncello():
    d, p = famiglia_violino('violoncello', scala=1.08, mentoniera=False, puntale=True)
    d.segno(1, *p['riccio'], 70, 30)
    d.segno(2, *p['cavigliere'], 290, 70)
    d.segno(3, *p['tastiera'], 70, 230)
    d.segno(4, *p['cassa'], 300, 390)
    d.segno(5, *p['effe'], 70, 340)
    d.segno(6, *p['ponticello'], 300, 345)
    d.segno(7, *p['cordiera'], 300, 450)
    d.segno(8, CX, 500, 250, 505)
    d.segno(9, *p['archetto'], 375, 250)
    return d.svg()


def contrabbasso():
    d = Disegno()
    testa_riccio(d, CX, 10, s=0.95, piroli=4)
    capotasto = 10 + 92 * 0.95
    top = 190
    y, x = corpo_violino(d, top, 290, 92, spalle_spioventi=True)
    fine = top + 150
    d.path(f'M {CX - 7:.1f} {capotasto:.1f} L {CX - 14:.1f} {fine:.1f} L {CX + 14:.1f} {fine:.1f} L {CX + 7:.1f} {capotasto:.1f} Z', sw=2, fill='tenue')
    d.linea(CX - 8, capotasto, CX + 8, capotasto, sw=3)
    effe(d, CX - 40, top + 158, 64, 1.05)
    effe(d, CX + 40, top + 158, 64, -1.05)
    pont = top + 192
    d.path(f'M {CX - 26:.1f} {pont + 4:.1f} Q {CX:.1f} {pont - 9:.1f} {CX + 26:.1f} {pont + 4:.1f} L {CX + 22:.1f} {pont + 10:.1f} L {CX - 22:.1f} {pont + 10:.1f} Z', sw=1.8, fill='tenue')
    c0, c1 = pont + 28, top + 272
    d.path(f'M {CX - 14:.1f} {c0:.1f} L {CX - 9:.1f} {c1:.1f} Q {CX:.1f} {c1 + 6:.1f} {CX + 9:.1f} {c1:.1f} L {CX + 14:.1f} {c0:.1f} Z', sw=2, fill='pieno')
    for i in range(4):
        d.linea(CX - 5 + i * 3.4, capotasto, CX - 11 + i * 7.3, c0, sw=1, op=0.9)
    d.linea(CX, top + 292, CX, 514, sw=3.2)
    archetto(d, 330, 150, 368, 470)
    d.segno(1, CX + 14, 24, 70, 30)
    d.segno(2, CX + 26, 62, 290, 70)
    d.segno(3, CX + 10, top + 60, 70, 230)
    d.segno(4, x(42), y(25), 300, 210)
    d.segno(5, x(80), y(220), 305, 400)
    d.segno(6, CX + 40, top + 188, 70, 350)
    d.segno(7, CX + 24, pont + 2, 300, 360)
    d.segno(8, CX + 12, c0 + 25, 300, 460)
    d.segno(9, CX, 505, 250, 508)
    d.segno(10, 349, 300, 378, 250)
    return d.svg()


def viola_da_gamba():
    d = Disegno()
    testa_riccio(d, CX, 10, s=0.95, piroli=6)
    capotasto = 10 + 92 * 0.95
    top = 185
    y, x = corpo_violino(d, top, 285, 86, spalle_spioventi=True)
    fine = top + 165
    d.path(f'M {CX - 8:.1f} {capotasto:.1f} L {CX - 15:.1f} {fine:.1f} L {CX + 15:.1f} {fine:.1f} L {CX + 8:.1f} {capotasto:.1f} Z', sw=2, fill='tenue')
    # legacci (tasti di budello)
    for i in range(7):
        yy = capotasto + 14 + i * 17 - i * i * 0.4
        ww = 9 + (yy - capotasto) * 0.025
        d.linea(CX - ww - 2, yy, CX + ww + 2, yy, sw=1.6)
    ce(d, CX - 38, top + 150, 60, 1, verso=1)
    ce(d, CX + 38, top + 150, 60, 1, verso=-1)
    d.cerchio(CX, top + 85, 14, sw=1.2)   # rosa
    pont = top + 195
    d.path(f'M {CX - 26:.1f} {pont + 4:.1f} Q {CX:.1f} {pont - 9:.1f} {CX + 26:.1f} {pont + 4:.1f} L {CX + 22:.1f} {pont + 9:.1f} L {CX - 22:.1f} {pont + 9:.1f} Z', sw=1.8, fill='tenue')
    c0, c1 = pont + 26, top + 268
    d.path(f'M {CX - 15:.1f} {c0:.1f} L {CX - 10:.1f} {c1:.1f} Q {CX:.1f} {c1 + 6:.1f} {CX + 10:.1f} {c1:.1f} L {CX + 15:.1f} {c0:.1f} Z', sw=2, fill='pieno')
    for i in range(6):
        d.linea(CX - 6 + i * 2.4, capotasto, CX - 12.5 + i * 5, c0, sw=0.8, op=0.9)
    archetto(d, 334, 140, 368, 460)
    d.segno(1, CX + 14, 24, 70, 30)
    d.segno(2, CX + 26, 70, 290, 80)
    d.segno(3, CX + 12, capotasto + 48, 70, 160)
    d.segno(4, x(42), y(25), 300, 200)
    d.segno(5, CX + 33, top + 180, 300, 330)
    d.segno(6, CX + 14, top + 85, 70, 260)
    d.segno(7, CX + 24, pont + 2, 70, 380)
    d.segno(8, CX + 12, c0 + 22, 300, 440)
    d.segno(9, 351, 300, 380, 250)
    return d.svg()


def ghironda():
    d = Disegno()
    # cassa a liuto vista di lato-dall'alto: ovale allungato, testa a sinistra, manovella a destra
    d.path('M 60 250 C 60 170 150 140 230 150 C 310 160 350 210 350 260 C 350 320 300 360 220 360 C 140 362 60 330 60 250 Z', sw=2.4, fill='tenue')
    # cassetta dei tasti (tastiera a tangenti)
    d.rett(95, 215, 175, 44, r=6, sw=2.2, fill='tenue')
    for i in range(12):
        d.rett(102 + i * 13.6, 259, 9, 16, r=2, sw=1.4, fill='pieno')
    # testa con piroli
    d.path('M 95 225 L 40 205 L 28 230 L 30 260 L 95 252', sw=2.2, fill='tenue')
    for px in (44, 58, 72):
        d.cerchio(px, 238, 5, sw=1.6, fill='tenue')
    # ruota (coperta dall'arco di protezione)
    d.path('M 280 212 C 290 190 320 190 330 212', sw=2.2)
    d.ellisse(305, 240, 26, 26, sw=1.4)
    # manovella
    d.path('M 305 240 L 365 210 L 372 222', sw=3)
    d.cerchio(372, 226, 6, sw=2, fill='tenue')
    # corde sopra la tavola
    for k, yy in enumerate((276, 290, 304, 318)):
        d.linea(40, yy - 30 + k * 3, 340, yy, sw=0.9, op=0.85)
    # ponticello e cagnolino (trompette)
    d.rett(250, 300, 12, 24, r=2, sw=1.8, fill='tenue')
    d.rett(230, 324, 10, 14, r=2, sw=1.6, fill='pieno')
    # fori di risonanza
    d.path('M 175 315 C 185 300 195 330 205 315', sw=1.8)
    d.segno(1, 200, 237, 200, 120)
    d.segno(2, 150, 268, 120, 420)
    d.segno(3, 305, 215, 330, 140)
    d.segno(4, 365, 214, 385, 170)
    d.segno(5, 50, 235, 40, 160)
    d.segno(6, 255, 300, 280, 420)
    d.segno(7, 235, 330, 200, 440)
    d.segno(8, 190, 315, 70, 400)
    d.segno(9, 330, 290, 380, 330)
    return d.svg()


DISEGNI = {
    'violino': violino, 'viola': viola, 'violoncello': violoncello, 'contrabbasso': contrabbasso,
    'viola-da-gamba': viola_da_gamba, 'violino-popolare': lambda: violino('violino-popolare'), 'ghironda': ghironda,
}
