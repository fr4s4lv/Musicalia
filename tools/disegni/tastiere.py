"""Disegni delle tastiere: pianoforte, clavicembalo, spinetta, clavicordo, organo, celesta, armonium."""
from base import Disegno


def tasti(d, x, y, w, h, n=26, nere=True):
    """Tastiera vista dall'alto: n tasti bianchi."""
    d.rett(x, y, w, h, r=2, sw=2, fill='tenue')
    lw = w / n
    for i in range(1, n):
        d.linea(x + i * lw, y, x + i * lw, y + h, sw=0.8)
    if nere:
        schema = [1, 1, 0, 1, 1, 1, 0]
        for i in range(n - 1):
            if schema[i % 7]:
                d.rett(x + (i + 1) * lw - lw * 0.3, y, lw * 0.6, h * 0.6, r=0.5, sw=0.6, fill='pieno')


def pianoforte():
    d = Disegno()
    # cassa a coda vista dall'alto
    contorno = 'M 70 400 L 70 70 C 70 40 100 28 130 34 C 190 46 220 110 250 170 C 280 230 330 250 330 310 L 330 400 Z'
    d.path(contorno, sw=2.6, fill='tenue')
    d.path('M 82 392 L 82 76 C 82 52 104 44 128 48 C 182 60 210 120 238 176 C 266 232 318 254 318 312 L 318 392', sw=1.2)  # telaio
    # fori del telaio in ghisa
    for (cx, cy, rx, ry) in ((120, 120, 14, 22), (175, 200, 16, 26), (240, 280, 20, 26), (130, 270, 18, 30)):
        d.ellisse(cx, cy, rx, ry, sw=1.2)
    # corde (convergono verso la coda)
    for i in range(16):
        x0 = 92 + i * 14
        y0 = 360
        x1 = 92 + i * 6.5
        y1 = 70 + i * 13 if i < 8 else 70 + i * 13 + (i - 8) * 9
        d.linea(x0, y0, x1, y1, sw=0.7, op=0.8)
    # ponticello
    d.path('M 92 74 C 140 100 180 170 220 240 C 250 290 290 300 312 320', sw=1.8)
    # somiere con caviglie
    d.rett(86, 362, 228, 16, r=2, sw=1.6, fill='tenue')
    for i in range(18):
        d.cerchio(94 + i * 12.5, 370, 2, sw=0.8, fill='pieno')
    # smorzatori
    d.rett(92, 340, 220, 10, r=2, sw=1.4, fill='pieno')
    # tastiera
    tasti(d, 60, 400, 280, 48, n=30)
    d.rett(52, 398, 296, 52, r=4, sw=1.8)
    # coperchio aperto (tratteggiato)
    d.path('M 70 70 C 40 120 30 220 40 330', sw=1.4, dash='5 5')
    # lira con i pedali
    d.path('M 190 458 L 186 488 M 210 458 L 214 488', sw=2)
    for px in (178, 200, 222):
        d.rett(px - 7, 488, 14, 18, r=3, sw=1.6, fill='tenue')
    d.segno(1, 200, 425, 360, 430)
    d.segno(2, 250, 345, 360, 345)
    d.segno(3, 200, 370, 40, 365)
    d.segno(4, 200, 220, 40, 215)
    d.segno(5, 120, 120, 40, 100)
    d.segno(6, 260, 200, 360, 190)
    d.segno(7, 150, 140, 220, 60)
    d.segno(8, 45, 300, 30, 300)
    d.segno(9, 222, 497, 300, 500)
    return d.svg()


def clavicembalo():
    d = Disegno()
    contorno = 'M 100 400 L 100 40 C 110 30 130 30 140 40 C 190 120 260 230 300 300 L 300 400 Z'
    d.path(contorno, sw=2.6, fill='tenue')
    for i in range(14):
        x0 = 112 + i * 13.5
        x1 = 112 + i * 4.2
        y1 = 46 + i * 20
        d.linea(x0, 352, x1, y1, sw=0.7, op=0.8)
    d.path('M 112 60 C 170 140 230 240 292 312', sw=1.8)           # ponticello
    d.cerchio(205, 250, 20, sw=1.4)                                 # rosa
    d.cerchio(205, 250, 13, sw=0.8)
    d.rett(106, 352, 188, 12, r=1, sw=1.6, fill='pieno')            # salterelli
    tasti(d, 96, 370, 208, 30, n=22)                                # due manuali
    tasti(d, 96, 404, 208, 30, n=22)
    d.rett(88, 366, 224, 72, r=4, sw=1.8)
    d.path('M 100 40 C 60 100 50 200 58 330', sw=1.4, dash='5 5')  # coperchio
    d.segno(1, 200, 420, 350, 425)
    d.segno(2, 200, 385, 350, 385)
    d.segno(3, 200, 358, 40, 355)
    d.segno(4, 160, 200, 40, 190)
    d.segno(5, 205, 250, 340, 220)
    d.segno(6, 250, 248, 345, 290)
    d.segno(7, 140, 95, 220, 50)
    d.segno(8, 56, 250, 30, 270)
    return d.svg()


def spinetta():
    d = Disegno()
    contorno = 'M 40 330 L 360 330 L 360 300 L 250 180 L 70 180 L 40 220 Z'
    d.path(contorno, sw=2.6, fill='tenue')
    for i in range(16):
        d.linea(70 + i * 14, 300, 140 + i * 13, 190 + i * 3, sw=0.7, op=0.8)
    d.path('M 120 196 C 200 200 280 220 340 296', sw=1.8)
    d.cerchio(250, 250, 16, sw=1.3)
    d.rett(60, 300, 280, 10, r=1, sw=1.4, fill='pieno')
    tasti(d, 100, 330, 200, 34, n=20)
    d.rett(92, 326, 216, 42, r=3, sw=1.8)
    # gambe
    for x in (60, 340):
        d.linea(x, 330, x, 470, sw=3)
    d.linea(60, 440, 340, 440, sw=1.6)
    d.segno(1, 200, 350, 200, 410)
    d.segno(2, 200, 305, 380, 260)
    d.segno(3, 170, 250, 120, 120)
    d.segno(4, 250, 250, 280, 130)
    d.segno(5, 300, 255, 380, 210)
    d.segno(6, 45, 260, 20, 160)
    return d.svg()


def clavicordo():
    d = Disegno()
    d.rett(30, 170, 340, 170, r=6, sw=2.6, fill='tenue')
    for i in range(10):
        y = 200 + i * 12
        d.linea(150, y, 360, y, sw=0.8, op=0.85)
    d.rett(300, 196, 14, 120, r=2, sw=1.6, fill='tenue')            # ponticello
    d.rett(150, 196, 26, 120, r=2, sw=1.2, fill='tenue')            # panno smorzatore
    for i in range(9):
        d.linea(160, 190, 160, 194, sw=1)
    for i in range(10):
        d.rett(188 + i * 9, 200 + i * 12 - 4, 3, 8, sw=1.2, fill='pieno')  # tangenti
    for i in range(10):
        d.cerchio(345, 200 + i * 12, 2, sw=0.8, fill='pieno')       # caviglie
    tasti(d, 40, 300, 150, 34, n=16)
    d.rett(260, 250, 40, 50, r=3, sw=1)                              # tavola
    d.segno(1, 110, 320, 110, 400)
    d.segno(2, 216, 260, 220, 400)
    d.segno(3, 163, 250, 70, 120)
    d.segno(4, 307, 250, 300, 120)
    d.segno(5, 250, 236, 200, 120)
    d.segno(6, 345, 230, 380, 120)
    d.segno(7, 280, 275, 330, 400)
    return d.svg()


def organo():
    d = Disegno()
    # facciata con canne
    altezze = [210, 240, 270, 300, 330, 300, 270, 240, 210]
    for i, h in enumerate(altezze):
        x = 70 + i * 30
        d.rett(x, 330 - h, 22, h, r=3, sw=1.8, fill='tenue')
        d.path(f'M {x:.1f} {330 - h * 0.18:.1f} L {x + 11:.1f} {330 - h * 0.12:.1f} L {x + 22:.1f} {330 - h * 0.18:.1f}', sw=1.4)  # bocca
        d.path(f'M {x:.1f} 330 L {x + 11:.1f} 352 L {x + 22:.1f} 330', sw=1.4)  # piede conico
    d.rett(50, 352, 300, 22, r=2, sw=2, fill='tenue')               # somiere
    # consolle
    d.rett(80, 374, 240, 90, r=6, sw=2.2, fill='tenue')
    tasti(d, 100, 392, 200, 18, n=24)
    tasti(d, 100, 414, 200, 18, n=24)
    for i in range(6):
        d.cerchio(92, 392 + i * 9, 3, sw=1.2)                        # registri
        d.cerchio(308, 392 + i * 9, 3, sw=1.2)
    tasti(d, 110, 470, 180, 26, n=13, nere=False)                   # pedaliera
    d.segno(1, 200, 60, 350, 40)
    d.segno(2, 211, 280, 360, 220)
    d.segno(3, 211, 342, 360, 330)
    d.segno(4, 200, 363, 30, 360)
    d.segno(5, 200, 405, 360, 410)
    d.segno(6, 92, 410, 30, 420)
    d.segno(7, 200, 483, 360, 490)
    return d.svg()


DISEGNI = {'pianoforte': pianoforte, 'clavicembalo': clavicembalo, 'spinetta': spinetta, 'clavicordo': clavicordo, 'organo': organo}
