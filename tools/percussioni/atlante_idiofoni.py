"""Atlante: idiofoni senza altezza determinata (disegni e schede)."""
import math
from forme import Disegno, cilindro, bacchetta, battente, piatto_profilo, asta, simmetrico
from atlante_membranofoni import V


# ---------------------------------------------------------------------------------- disegni
def piatti_a_due():
    d = Disegno()
    for cx, cy, ang in ((140, 260, -0.35), (260, 260, 0.35)):
        # piatti visti quasi di fronte, inclinati
        d.ellisse(cx, cy, 95, 110, sw=2.4, fill='tenue')
        for k in range(1, 5):
            d.ellisse(cx, cy, 95 - k * 14, 110 - k * 16, sw=0.6, fill='none')
        d.ellisse(cx, cy, 26, 30, sw=1.8, fill='tenue')
        d.path(f'M {cx - 8} {cy} C {cx - 30} {cy - 40} {cx + 30} {cy - 40} {cx + 8} {cy}', sw=2.4)   # maniglia di cuoio
    d.segno(1, 140, 330, 60, 440)
    d.segno(2, 260, 262, 340, 440)
    d.segno(3, 140, 230, 140, 90)
    d.segno(4, 330, 250, 375, 160)
    return d.svg()


def piatto_sospeso():
    d = Disegno()
    piatto_profilo(d, 200, 160, 150)
    asta(d, 200, 166, 400)
    battente(d, 360, 60, 290, 140, r=12)
    battente(d, 40, 60, 110, 140, r=12)
    d.segno(1, 200, 145, 200, 60)
    d.segno(2, 320, 165, 370, 220)
    d.segno(3, 200, 300, 300, 330)
    d.segno(4, 290, 140, 360, 120)
    return d.svg()


def piatti_batteria():
    d = Disegno()
    for (cx, cy, r, lab) in ((120, 120, 90, 'crash'), (290, 150, 100, 'ride'), (100, 330, 55, 'splash'), (290, 360, 85, 'china')):
        if lab == 'china':   # bordo rovesciato
            d.path(f'M {cx - r} {cy - 6} Q {cx} {cy + 18} {cx + r} {cy - 6}', sw=2.2)
            d.path(f'M {cx - r * 0.8} {cy + 4} Q {cx} {cy - 6} {cx + r * 0.8} {cy + 4}', sw=1.2, op=0.6)
            d.path(f'M {cx - 18} {cy + 2} Q {cx} {cy - 18} {cx + 18} {cy + 2}', sw=2, fill='tenue')
        else:
            piatto_profilo(d, cx, cy, r, spessore=6 if lab != 'ride' else 8)
        asta(d, cx, cy + 6, cy + 60, piedi=False, sw=1.8)
    d.segno(1, 120, 120, 40, 40)
    d.segno(2, 290, 140, 370, 60)
    d.segno(3, 290, 130, 230, 60)
    d.segno(4, 100, 328, 30, 260)
    d.segno(5, 360, 355, 380, 440)
    return d.svg()


def charleston():
    d = Disegno()
    piatto_profilo(d, 200, 150, 110, spessore=6)
    d.path('M 90 174 Q 200 196 310 174', sw=2.2)            # piatto inferiore (rovesciato)
    d.linea(200, 120, 200, 420, sw=2.4)                      # asta con tirante
    d.linea(180, 200, 180, 420, sw=2)
    d.linea(220, 200, 220, 420, sw=2)
    d.path('M 150 470 L 250 470 L 240 420 L 160 420 Z', sw=2, fill='tenue')   # pedale
    d.linea(200, 420, 200, 470, sw=1.4)
    d.segno(1, 200, 140, 80, 70)
    d.segno(2, 250, 186, 340, 230)
    d.segno(3, 200, 300, 300, 300)
    d.segno(4, 200, 450, 300, 490)
    d.segno(5, 200, 125, 200, 50)
    return d.svg()


def tam_tam():
    d = Disegno()
    d.path('M 60 60 L 60 480 M 340 60 L 340 480 M 40 60 L 360 60', sw=4)   # telaio
    d.linea(150, 60, 160, 105, sw=1.4)
    d.linea(250, 60, 240, 105, sw=1.4)
    d.cerchio(200, 260, 155, sw=2.6, fill='tenue')
    d.cerchio(200, 260, 140, sw=1.4)
    for k in range(1, 10):
        d.cerchio(200, 260, k * 13, sw=0.5, fill='none')
    battente(d, 380, 470, 300, 380, r=20)
    d.segno(1, 200, 260, 200, 470)
    d.segno(2, 340, 260, 380, 230)
    d.segno(3, 60, 300, 25, 330)
    d.segno(4, 155, 82, 100, 30)
    d.segno(5, 300, 380, 380, 380)
    return d.svg()


def crotali():
    d = Disegno()
    for cx, cy in ((140, 240), (260, 240)):
        d.ellisse(cx, cy, 70, 72, sw=2.4, fill='tenue')
        d.ellisse(cx, cy, 22, 24, sw=1.8, fill='tenue')
        d.cerchio(cx, cy, 4, sw=1, fill='pieno')
    d.path('M 140 216 C 140 140 260 140 260 216', sw=2)      # laccio di cuoio
    d.segno(1, 140, 290, 80, 400)
    d.segno(2, 260, 240, 340, 380)
    d.segno(3, 200, 160, 200, 90)
    return d.svg()


def triangolo():
    d = Disegno()
    d.path('M 200 110 L 330 360 L 80 360 L 185 155', sw=5)
    d.linea(200, 110, 200, 60, sw=1.4)                       # cordino
    d.path('M 180 60 C 180 30 220 30 220 60 Z', sw=2, fill='tenue')   # morsetto
    d.linea(330, 160, 260, 280, sw=3)                       # battente di metallo
    d.segno(1, 260, 235, 350, 200)
    d.segno(2, 200, 85, 300, 80)
    d.segno(3, 300, 210, 370, 130)
    d.segno(4, 190, 152, 90, 200)
    return d.svg()


def campanaccio():
    d = Disegno()
    d.path('M 120 140 L 280 140 L 320 380 L 80 380 Z', sw=2.6, fill='tenue')
    d.ellisse(200, 380, 120, 22, sw=2.2)
    d.rett(170, 100, 60, 40, r=6, sw=2.2)                   # maniglia
    bacchetta(d, 380, 470, 280, 330, oliva=False, sw=3)
    d.segno(1, 200, 260, 60, 250)
    d.segno(2, 200, 380, 200, 470)
    d.segno(3, 200, 110, 300, 70)
    d.segno(4, 330, 400, 380, 420)
    return d.svg()


def agogo():
    d = Disegno()
    d.path('M 110 120 L 170 120 L 190 300 L 90 300 Z', sw=2.4, fill='tenue')
    d.path('M 220 170 L 290 170 L 315 330 L 195 330 Z', sw=2.4, fill='tenue')
    d.path('M 140 300 C 140 420 255 420 255 330', sw=4)     # manico ricurvo
    d.linea(200, 420, 200, 480, sw=4)
    bacchetta(d, 380, 100, 300, 160, oliva=False, sw=3)
    d.segno(1, 140, 210, 50, 180)
    d.segno(2, 255, 250, 350, 250)
    d.segno(3, 200, 450, 300, 470)
    d.segno(4, 330, 140, 380, 60)
    return d.svg()


def sonagli():
    d = Disegno()
    d.rett(80, 230, 240, 40, r=20, sw=2.4, fill='tenue')
    d.rett(310, 238, 70, 24, r=12, sw=2.2)                  # impugnatura
    for i in range(7):
        for j in (-1, 1):
            cx = 100 + i * 33
            d.cerchio(cx, 250 + j * 42, 15, sw=1.8, fill='tenue')
            d.linea(cx - 9, 250 + j * 42, cx + 9, 250 + j * 42, sw=1.4)
    d.segno(1, 133, 292, 120, 400)
    d.segno(2, 200, 250, 200, 150)
    d.segno(3, 345, 250, 370, 320)
    return d.svg()


def albero_di_campane():
    d = Disegno()
    d.linea(200, 60, 200, 470, sw=3)
    for i in range(10):
        r = 70 - i * 5
        y = 90 + i * 38
        d.path(f'M {200 - r} {y + 14} Q 200 {y - 18} {200 + r} {y + 14}', sw=2, fill='tenue')
    battente(d, 360, 120, 280, 230, r=7)
    d.segno(1, 230, 105, 320, 60)
    d.segno(2, 200, 450, 300, 480)
    d.segno(3, 280, 230, 360, 260)
    return d.svg()


def mark_tree():
    d = Disegno()
    d.rett(40, 80, 320, 20, r=4, sw=2.4, fill='tenue')
    for i in range(24):
        x = 55 + i * 12.5
        h = 330 - i * 9
        d.linea(x, 100, x, 100 + h * 0.2, sw=0.8)
        d.rett(x - 2.5, 100 + h * 0.2, 5, h * 0.8, r=2, sw=1.2, fill='tenue')
    d.linea(80, 40, 80, 80, sw=2)
    d.linea(320, 40, 320, 80, sw=2)
    bacchetta(d, 200, 470, 100, 400, oliva=False)
    d.segno(1, 200, 90, 200, 30)
    d.segno(2, 105, 300, 60, 470)
    d.segno(3, 330, 200, 370, 300)
    return d.svg()


def incudine():
    d = Disegno()
    d.path('M 60 150 L 300 150 C 340 150 370 165 380 185 L 280 205 L 280 230 L 240 260 L 250 380 L 150 380 L 160 260 L 120 230 L 120 205 C 90 200 60 180 60 150 Z', sw=2.6, fill='tenue')
    d.rett(120, 380, 160, 30, r=3, sw=2.4, fill='tenue')
    battente(d, 380, 60, 260, 130, r=0)
    d.rett(240, 115, 40, 26, r=3, sw=2, fill='pieno')       # martello
    d.segno(1, 200, 150, 200, 70)
    d.segno(2, 340, 180, 370, 250)
    d.segno(3, 200, 395, 300, 460)
    d.segno(4, 260, 128, 130, 70)
    return d.svg()


def freno():
    d = Disegno()
    d.ellisse(200, 220, 150, 50, sw=2.6, fill='tenue')
    d.path('M 50 220 L 50 320 A 150 50 0 0 0 350 320 L 350 220', sw=2.6, fill='tenue')
    d.ellisse(200, 220, 100, 32, sw=1.4)
    for i in range(6):
        a = i / 6 * 2 * math.pi
        d.cerchio(200 + 75 * math.cos(a), 220 + 24 * math.sin(a), 4, sw=1, fill='pieno')
    bacchetta(d, 380, 80, 290, 190, oliva=False, sw=3)
    d.segno(1, 200, 220, 200, 110)
    d.segno(2, 80, 300, 40, 400)
    d.segno(3, 330, 140, 380, 140)
    return d.svg()


def flexatone():
    d = Disegno()
    d.path('M 120 90 L 150 90 L 150 380 L 120 380', sw=3)       # telaio a U
    d.path('M 150 110 Q 280 160 250 240 Q 220 320 330 360', sw=2.4, fill='tenue')   # lamina d'acciaio
    for (x, y) in ((220, 140), (300, 330)):
        d.linea(150, 235, x, y, sw=1.4)
        d.cerchio(x, y, 10, sw=1.8, fill='pieno')
    d.linea(135, 380, 135, 480, sw=4)
    d.segno(1, 250, 240, 340, 220)
    d.segno(2, 220, 140, 300, 90)
    d.segno(3, 135, 440, 60, 460)
    return d.svg()


def legnetti():
    d = Disegno()
    d.rett(60, 230, 280, 32, r=16, sw=2.4, fill='tenue')
    d.rett(140, 300, 220, 30, r=15, sw=2.4, fill='tenue')
    d.path('M 50 275 C 90 300 170 300 210 275', sw=1.4, dash='3 3')    # mano a coppa
    d.segno(1, 200, 246, 200, 160)
    d.segno(2, 250, 315, 330, 400)
    d.segno(3, 130, 292, 70, 380)
    return d.svg()


def wood_block():
    d = Disegno()
    d.rett(70, 200, 260, 110, r=10, sw=2.6, fill='tenue')
    d.path('M 90 230 L 310 230', sw=4)
    d.path('M 90 280 L 310 280', sw=4)
    battente(d, 380, 90, 260, 190, r=10)
    d.segno(1, 200, 255, 200, 400)
    d.segno(2, 150, 230, 80, 140)
    d.segno(3, 260, 190, 360, 170)
    return d.svg()


def temple_blocks():
    d = Disegno()
    d.rett(40, 300, 320, 12, r=4, sw=2)
    for i, r in enumerate((58, 52, 46, 40, 34)):
        cx = 70 + i * 66
        d.path(f'M {cx - r * 0.55} 300 C {cx - r * 0.7} {300 - r * 1.4} {cx + r * 0.7} {300 - r * 1.4} {cx + r * 0.55} 300 Z', sw=2.2, fill='tenue')
        d.path(f'M {cx - r * 0.35} {300 - r * 0.45} Q {cx} {300 - r * 0.25} {cx + r * 0.35} {300 - r * 0.45}', sw=1.6)
    asta(d, 200, 312, 420)
    d.segno(1, 70, 250, 40, 160)
    d.segno(2, 70, 275, 30, 360)
    d.segno(3, 200, 380, 300, 380)
    return d.svg()


def nacchere():
    d = Disegno()
    for cx in (150, 260):
        d.path(f'M {cx} 150 C {cx + 80} 150 {cx + 80} 330 {cx} 330 C {cx - 80} 330 {cx - 80} 150 {cx} 150 Z', sw=2.4, fill='tenue')
        d.ellisse(cx, 240, 30, 50, sw=1.2)
        d.cerchio(cx, 170, 5, sw=1.4, fill='pieno')
    d.path('M 150 165 C 150 100 260 100 260 165', sw=2)
    d.segno(1, 150, 280, 80, 400)
    d.segno(2, 260, 240, 360, 340)
    d.segno(3, 205, 115, 205, 50)
    return d.svg()


def frusta():
    d = Disegno()
    d.path('M 120 120 L 140 440 L 170 440 L 150 120 Z', sw=2.4, fill='tenue')
    d.path('M 150 440 L 290 150 L 315 160 L 175 445 Z', sw=2.4, fill='tenue')
    d.cerchio(158, 432, 10, sw=1.6, fill='pieno')            # cerniera
    d.rett(110, 300, 22, 50, r=4, sw=1.6, fill='tenue')      # impugnature
    d.rett(240, 290, 22, 50, r=4, sw=1.6, fill='tenue')
    d.segno(1, 135, 200, 60, 180)
    d.segno(2, 250, 250, 340, 230)
    d.segno(3, 158, 432, 260, 470)
    d.segno(4, 121, 325, 50, 330)
    return d.svg()


def raganella():
    d = Disegno()
    d.cerchio(200, 300, 50, sw=2, fill='tenue')               # ruota dentata
    for i in range(12):
        a = i / 12 * 2 * math.pi
        d.path(f'M {200 + 50 * math.cos(a)} {300 + 50 * math.sin(a)} L {200 + 64 * math.cos(a + 0.12)} {300 + 64 * math.sin(a + 0.12)} L {200 + 50 * math.cos(a + 0.4)} {300 + 50 * math.sin(a + 0.4)}', sw=1.6)
    d.rett(80, 200, 240, 40, r=6, sw=2.4, fill='tenue')       # telaio con la lamella
    d.path('M 300 240 L 250 286', sw=3)
    d.linea(200, 350, 200, 470, sw=4)                         # impugnatura / manovella
    d.segno(1, 200, 300, 60, 360)
    d.segno(2, 270, 270, 360, 330)
    d.segno(3, 150, 220, 100, 140)
    d.segno(4, 200, 440, 300, 470)
    return d.svg()


def tamburo_a_fessura():
    d = Disegno()
    d.path('M 50 220 L 350 220 L 360 370 L 40 370 Z', sw=2.6, fill='tenue')
    d.path('M 90 245 L 310 245 L 310 260 L 200 260 L 200 290 L 90 290 Z', sw=1.8)   # fessura a H
    battente(d, 380, 100, 260, 200, r=12)
    d.segno(1, 145, 268, 70, 160)
    d.segno(2, 255, 252, 330, 160)
    d.segno(3, 200, 330, 200, 450)
    d.segno(4, 260, 200, 360, 240)
    return d.svg()


def cajon():
    d = Disegno()
    d.path('M 110 90 L 300 90 L 300 440 L 110 440 Z', sw=2.6, fill='tenue')
    d.path('M 300 90 L 350 120 L 350 460 L 300 440', sw=2.4)
    d.cerchio(325, 280, 26, sw=1.8)                           # foro sul retro (visto di scorcio)
    for i in range(4):
        d.linea(130 + i * 50, 110, 140 + i * 50, 200, sw=0.8, op=0.5)   # corde dietro la tapa
    d.segno(1, 205, 300, 60, 300)
    d.segno(2, 200, 110, 200, 40)
    d.segno(3, 325, 280, 380, 250)
    d.segno(4, 160, 150, 60, 150)
    return d.svg()


def triccheballacche():
    d = Disegno()
    d.rett(70, 430, 260, 24, r=4, sw=2.4, fill='tenue')
    for i, x in enumerate((130, 200, 270)):
        if i == 1:
            d.linea(x, 430, x, 140, sw=6)
        else:
            d.linea(x, 430, x + (x - 200) * 0.4, 150, sw=6)
        d.rett(x - 22 + (x - 200) * 0.4 * (i != 1), 150, 44, 50, r=6, sw=2, fill='tenue')
    for x in (150, 250):
        d.ellisse(x, 260, 14, 6, sw=1.4, fill='pieno')       # piattini
        d.ellisse(x, 300, 14, 6, sw=1.4, fill='pieno')
    d.segno(1, 200, 170, 200, 80)
    d.segno(2, 100, 175, 40, 110)
    d.segno(3, 150, 260, 60, 300)
    d.segno(4, 200, 442, 300, 490)
    return d.svg()


def maracas():
    d = Disegno()
    for cx, ang in ((140, -0.25), (260, 0.25)):
        d.ellisse(cx, 190, 60, 72, sw=2.4, fill='tenue')
        d.rett(cx - 10, 260, 20, 200, r=6, sw=2.2, fill='tenue')
    import random
    rnd = random.Random(3)
    for _ in range(14):
        d.cerchio(140 + rnd.uniform(-30, 30), 190 + rnd.uniform(-30, 30), 2.5, sw=0.6, fill='pieno')
    d.segno(1, 140, 140, 60, 70)
    d.segno(2, 140, 200, 50, 260)
    d.segno(3, 260, 360, 350, 380)
    return d.svg()


def shaker():
    d = Disegno()
    d.rett(160, 80, 80, 360, r=38, sw=2.6, fill='tenue')
    import random
    rnd = random.Random(5)
    for _ in range(40):
        d.cerchio(rnd.uniform(178, 222), rnd.uniform(320, 420), 2.2, sw=0.6, fill='pieno')
    d.segno(1, 200, 200, 320, 200)
    d.segno(2, 200, 380, 320, 400)
    return d.svg()


def cabasa():
    d = Disegno()
    d.cerchio(200, 190, 100, sw=2.4, fill='tenue')
    for i in range(9):
        y = 110 + i * 20
        w = math.sqrt(max(0, 100 ** 2 - (y - 190) ** 2))
        for j in range(int(w // 9)):
            d.cerchio(200 - w + 9 + j * 18, y, 3.5, sw=0.8, fill='pieno')
    d.rett(185, 290, 30, 180, r=8, sw=2.2, fill='tenue')
    d.segno(1, 200, 190, 330, 120)
    d.segno(2, 200, 96, 200, 40)
    d.segno(3, 200, 400, 300, 420)
    return d.svg()


def guiro():
    d = Disegno()
    d.path('M 60 250 C 60 190 340 170 360 240 C 370 300 80 320 60 250 Z', sw=2.6, fill='tenue')
    for i in range(22):
        x = 90 + i * 11
        d.linea(x, 220, x + 2, 285, sw=1.2)
    d.ellisse(200, 290, 26, 8, sw=1.4, fill='pieno')        # fori per le dita (sotto)
    d.linea(140, 400, 330, 330, sw=3)                         # bacchetta / raschietto
    d.segno(1, 200, 250, 200, 140)
    d.segno(2, 200, 292, 120, 360)
    d.segno(3, 260, 360, 340, 420)
    return d.svg()


def vibraslap():
    d = Disegno()
    d.path('M 80 380 C 80 200 200 120 300 120', sw=4)          # asta ricurva
    d.cerchio(320, 130, 30, sw=2.2, fill='pieno')              # pallina
    d.path('M 50 360 L 130 360 L 140 430 L 40 430 Z', sw=2.2, fill='tenue')   # cassetta con i rivetti
    for i in range(3):
        d.cerchio(70 + i * 25, 395, 4, sw=1, fill='pieno')
    d.segno(1, 320, 130, 370, 60)
    d.segno(2, 140, 230, 60, 160)
    d.segno(3, 90, 395, 200, 470)
    return d.svg()


def udu():
    d = Disegno()
    pts = 'M 200 120 C 330 150 360 300 310 380 C 270 440 130 440 90 380 C 40 300 70 150 200 120 Z'
    d.path(pts, sw=2.6, fill='tenue')
    d.path('M 175 120 L 172 70 L 228 70 L 225 120', sw=2.2, fill='tenue')   # collo
    d.ellisse(250, 250, 26, 30, sw=2)                         # foro laterale
    d.segno(1, 200, 70, 300, 50)
    d.segno(2, 250, 250, 350, 200)
    d.segno(3, 140, 330, 60, 420)
    return d.svg()


def scacciapensieri():
    d = Disegno()
    d.path('M 200 120 C 120 120 110 240 180 300 L 180 450 M 200 120 C 280 120 290 240 220 300 L 220 450', sw=4)   # telaio
    d.linea(200, 140, 200, 470, sw=1.8)                       # linguetta
    d.path('M 200 470 Q 215 480 230 470', sw=2)
    d.segno(1, 150, 200, 60, 180)
    d.segno(2, 200, 400, 300, 400)
    d.segno(3, 215, 476, 320, 480)
    return d.svg()


def eolifono():
    d = Disegno()
    d.cerchio(200, 230, 120, sw=2.6, fill='tenue')            # tamburo a doghe
    for i in range(16):
        a = i / 16 * 2 * math.pi
        d.linea(200, 230, 200 + 120 * math.cos(a), 230 + 120 * math.sin(a), sw=0.7, op=0.4)
    d.path('M 80 230 C 80 300 320 300 320 230', sw=1.2)
    d.path('M 70 170 C 90 330 310 330 330 170', sw=2.4, fill='tenue')   # telo
    d.path('M 200 230 L 340 230 L 340 300', sw=3)             # manovella
    d.path('M 120 360 L 90 470 M 280 360 L 310 470', sw=3)
    d.segno(1, 200, 160, 200, 60)
    d.segno(2, 120, 300, 40, 360)
    d.segno(3, 340, 270, 380, 330)
    return d.svg()


# ---------------------------------------------------------------------------------- schede
VOCI = {
    'piatti-a-due': (piatti_a_due, V(
        ['I piatti a due sono una coppia di grandi dischi di bronzo, con una leggera cupola al centro, che si percuotono l\'uno contro l\'altro tenendoli per le maniglie di cuoio.',
         'Sono il punto culminante di tante pagine orchestrali e un elemento immancabile della banda.'],
        ['Uno scroscio brillante e potente che si allarga e risuona a lungo; avvicinandoli al petto si smorza il suono di colpo.'],
        ['I due piatti si fanno strisciare l\'uno sull\'altro, non si sbattono di piatto (l\'aria intrappolata farebbe un suono sordo). Si possono far risuonare alzandoli o smorzare subito.'],
        ['Piatti di bronzo erano suonati in Asia e nel Mediterraneo antico. In Europa arrivarono nel Settecento con la musica dei giannizzeri turchi; la fabbrica Zildjian, fondata a Costantinopoli nel 1623, li produce ancora oggi.'],
        ['La lega dei piatti più pregiati, circa ottanta parti di rame e venti di stagno, era un segreto di famiglia tramandato per secoli.'],
        [('Piatto sinistro', 'disco di bronzo.'), ('Piatto destro', 'disco di bronzo.'), ('Maniglia', 'cinghia di cuoio.'), ('Cupola', 'la parte centrale rialzata.')])),
    'piatto-sospeso': (piatto_sospeso, V(
        ['Il piatto sospeso è un singolo piatto montato orizzontale su un\'asta e suonato con bacchette o battenti.',
         'In orchestra serve soprattutto per i rulli in crescendo, che salgono da un sussurro a un\'onda sonora.'],
        ['Con battenti morbidi: un fruscio che cresce; con la bacchetta: un colpo chiaro e scintillante; sulla campana: un suono quasi di campanella.'],
        ['Si suona con due battenti di feltro (per il rullo), con bacchette di legno, con spazzole o persino con l\'archetto di contrabbasso strofinato sul bordo, che dà un suono lungo e spettrale.'],
        ['Divenne comune nell\'orchestra di fine Ottocento, quando compositori come Debussy e Rimskij-Korsakov cercavano nuovi colori.'],
        ['Il rullo di piatto sospeso in crescendo è uno degli effetti più usati nelle colonne sonore per annunciare un momento importante.'],
        [('Campana', 'la cupola centrale.'), ('Corpo', 'la superficie principale.'), ('Asta', 'regge il piatto.'), ('Battenti', 'di feltro per i rulli.')])),
    'piatti-batteria': (piatti_batteria, V(
        ['Nella batteria ci sono piatti di tipi diversi, ognuno con un compito: il crash per gli accenti, il ride per tenere il tempo, lo splash per piccoli accenti brillanti, il china per un colpo aspro ed esotico.',
         'Si distinguono per diametro, spessore e forma.'],
        ['Il crash esplode e svanisce; il ride ha un «ping» definito, con un alone; la campana del ride è squillante; lo splash è corto e frizzante; il china è ruvido e tagliente.'],
        ['Si suonano con le bacchette, colpendo con la punta (suono definito) o con il fianco (suono pieno). Si smorzano afferrando il bordo con la mano.'],
        ['I piatti moderni nacquero negli anni Venti e Trenta del Novecento, quando i batteristi jazz chiesero ai costruttori piatti più sottili e reattivi.'],
        ['Il china prende il nome dai piatti cinesi, con il bordo rivolto all\'insù, che ne hanno ispirato la forma.'],
        [('Crash', 'per gli accenti.'), ('Ride', 'per tenere il tempo.'), ('Campana del ride', 'suono squillante.'), ('Splash', 'piccolo e brillante.'), ('China', 'con il bordo rovesciato.')])),
    'charleston': (charleston, V(
        ['Il charleston (in inglese hi-hat) è formato da due piatti uguali montati uno sopra l\'altro su un\'asta: un pedale li chiude e li apre.',
         'È uno dei pezzi più importanti della batteria: tiene la suddivisione del tempo.'],
        ['Chiuso: un «tic» corto e preciso; aperto: un fruscio lungo; chiuso col piede: un «ciac» secco.'],
        ['Si suona con la bacchetta, aprendo e chiudendo i piatti col piede per ottenere colpi corti, lunghi o a metà. Il batterista lo suona spesso con la mano incrociata sopra il rullante.'],
        ['Nacque negli anni Venti dal «low-boy», due piatti a pedale bassi, vicino al pavimento; poi l\'asta si alzò per poterli suonare con le bacchette.'],
        ['Il nome italiano viene dal charleston, il ballo di moda negli anni in cui nacque lo strumento.'],
        [('Piatto superiore', 'si muove con il pedale.'), ('Piatto inferiore', 'fisso.'), ('Asta', 'con il tirante interno.'), ('Pedale', 'apre e chiude i piatti.'), ('Frizione', 'blocca il piatto superiore sul tirante.')])),
    'tam-tam': (tam_tam, V(
        ['Il tam-tam è un grande disco di bronzo, piatto e con il bordo ripiegato, appeso a un telaio. Spesso viene chiamato gong, ma a differenza dei gong intonati non ha una nota precisa.',
         'In orchestra è lo strumento dei momenti solenni, tragici o misteriosi.'],
        ['Un rombo che parte quasi in silenzio, si gonfia per qualche istante e poi risuona a lungo, ricchissimo di vibrazioni.'],
        ['Si suona con un grande battente morbido; conviene «svegliarlo» prima con un colpo leggerissimo, perché il suono si sviluppi bene. Strofinandolo con un triangolo o una spazzola si ottengono effetti stridenti.'],
        ['Viene dalla Cina, dove i gong si usano da oltre duemila anni; entrò in orchestra alla fine del Settecento, nella musica per i funerali della Rivoluzione francese.'],
        ['Il colpo di gong che apriva i film della Rank Organisation è uno dei suoni più famosi della storia del cinema.'],
        [('Disco', 'di bronzo, battuto a mano.'), ('Bordo', 'ripiegato.'), ('Telaio', 'regge lo strumento.'), ('Cordini', 'lo tengono sospeso.'), ('Battente', 'grande e morbido.')])),
    'crotali': (crotali, V(
        ['I cimbalini (o cimbali a dita) sono due piccoli piatti di bronzo uniti da un laccio, che si fanno tintinnare uno contro l\'altro.',
         'Dalle danzatrici orientali, che li portano alle dita, al mondo tibetano, dove due dischi simili (tingsha) si usano nella meditazione.'],
        ['Un tintinnio acuto, puro e lunghissimo, simile a una campanella.'],
        ['Si colpiscono di bordo, l\'uno contro l\'altro, oppure si appoggiano per smorzarli. In orchestra si possono anche appendere e percuotere con un battente.'],
        ['Erano già suonati nell\'antica Grecia e a Roma (i «crotala» e i «cymbala»), nei riti in onore di Dioniso e di Cibele.'],
        ['Debussy li usò nel «Prélude à l\'après-midi d\'un faune», con un effetto delicatissimo verso la fine del brano.'],
        [('Cimbalino', 'piccolo disco di bronzo.'), ('Secondo cimbalino', 'uguale al primo.'), ('Laccio', 'unisce i due dischi.')])),
    'triangolo': (triangolo, V(
        ['Il triangolo è una barra d\'acciaio piegata a forma di triangolo, con un angolo lasciato aperto. Si appende a un cordino e si percuote con un battente di metallo.',
         'Pur essendo piccolo, si sente anche sopra un\'orchestra intera.'],
        ['Un suono acuto, scintillante e senza altezza precisa, che risuona a lungo; il trillo tra due lati è un tintinnio continuo.'],
        ['Si colpisce di solito sul lato orizzontale o sul lato esterno. Il trillo si fa muovendo rapidamente il battente dentro un angolo. Con le dita della mano che lo regge si smorza.'],
        ['Nel Medioevo aveva spesso anelli infilati sul lato inferiore, come un sonaglio. Arrivò in orchestra nel Settecento con la «musica turca».'],
        ['Nel Concerto per pianoforte n. 1 di Liszt il triangolo ha un assolo così evidente che il brano fu soprannominato «concerto del triangolo».'],
        [('Barra', 'd\'acciaio piegata.'), ('Cordino', 'lo tiene sospeso.'), ('Battente', 'di metallo.'), ('Angolo aperto', 'evita che la barra suoni come una campana intonata.')])),
    'campanaccio': (campanaccio, V(
        ['Il campanaccio è una campana di metallo senza batacchio, schiacciata e squadrata, come quelle appese al collo delle mucche. Nella musica si percuote con una bacchetta.',
         'Si usa nella musica latinoamericana, nel rock e talvolta in orchestra.'],
        ['Un colpo metallico secco e squillante; colpendo vicino alla bocca è più aperto, verso la chiusura più cupo.'],
        ['Si tiene in mano o si monta sui timbales o sulla batteria; si alternano colpi sul bordo e sulla superficie, aperti e smorzati.'],
        ['Deriva dalle campane per il bestiame; Mahler la usò nella Sesta Sinfonia per evocare i pascoli d\'alta montagna.'],
        ['Nella salsa il campanaccio del bongosero (cencerro) segna il passaggio alle parti più trascinanti del brano.'],
        [('Corpo', 'di metallo piegato.'), ('Bocca', 'aperta.'), ('Maniglia', 'per tenerlo o montarlo.'), ('Bacchetta', 'di legno.')])),
    'agogo': (agogo, V(
        ['L\'agogô è formato da due (o più) campane di metallo di misura diversa, unite da un manico ricurvo.',
         'Viene dall\'Africa occidentale e oggi è tipico della samba e della capoeira brasiliane.'],
        ['Due suoni metallici, uno acuto e uno grave, che si alternano in un dialogo squillante.'],
        ['Si colpisce con una bacchetta di legno; stringendo le campane fra loro si ottiene anche un colpo secco.'],
        ['Discende dalle campane rituali degli yoruba, che lo chiamano proprio «agogo», cioè «campana».'],
        ['Esistono agogô di legno o di noce di cocco: hanno un suono più morbido.'],
        [('Campana acuta', 'la più piccola.'), ('Campana grave', 'la più grande.'), ('Manico', 'ricurvo, unisce le campane.'), ('Bacchetta', 'di legno.')])),
    'sonagli': (sonagli, V(
        ['I sonagli sono campanelline di metallo chiuse, con una pallina dentro, fissate a una striscia di cuoio o a un manico.',
         'Il loro suono è subito associato all\'inverno e alle slitte.'],
        ['Un tintinnio allegro e brillante, continuo quando si scuotono.'],
        ['Si scuotono a ritmo oppure si tengono fermi e si colpiscono il manico con il pugno, per avere colpi più netti.'],
        ['Venivano appesi ai finimenti dei cavalli perché le slitte, silenziose sulla neve, si sentissero arrivare.'],
        ['Mozart li usò nella «Slittata» (la terza delle sue Danze tedesche K 605), Leroy Anderson nella celebre «Sleigh Ride».'],
        [('Sonaglio', 'campanella chiusa con una pallina dentro.'), ('Supporto', 'striscia o manico.'), ('Impugnatura', 'per scuoterli.')])),
    'albero-di-campane': (albero_di_campane, V(
        ['L\'albero di campane è una pila di piccole campane a coppa, infilate su un\'asta verticale dalla più grande alla più piccola.',
         'Strisciando un battente lungo la pila si ottiene una cascata di suoni.'],
        ['Una scala di tintinnii che sale o scende, come uno scintillio magico.'],
        ['Si fa scorrere un battente di metallo dall\'alto in basso o viceversa; si possono anche colpire le campane una alla volta.'],
        ['Ricorda le pile di campanelle rituali di molte culture; si diffuse nell\'orchestra e nella musica leggera occidentale nel Novecento.'],
        ['È un effetto amatissimo nelle colonne sonore, per accompagnare una magia o una stella cadente.'],
        [('Campane', 'a coppa, sempre più piccole.'), ('Asta', 'verticale.'), ('Battente', 'di metallo.')])),
    'mark-tree': (mark_tree, V(
        ['I campanelli a vento (mark tree) sono una fila di tubetti metallici di lunghezza crescente appesi a un\'asta orizzontale.',
         'Sfiorandoli con la mano o con una bacchetta producono una cascata di tintinnii.'],
        ['Un luccichio sonoro, leggero e veloce, che sale o scende.'],
        ['Si sfiora la fila da un capo all\'altro; più lenti si sfiorano, più distinto è ogni tubetto.'],
        ['Prende il nome dal batterista americano Mark Stevens, che lo ideò negli anni Sessanta.'],
        ['Si sente in moltissime canzoni pop: è quel brillio che introduce un ritornello.'],
        [('Barra', 'a cui sono appesi i tubetti.'), ('Tubetti', 'di lunghezza crescente.'), ('Bacchetta', 'per sfiorarli.')])),
    'incudine': (incudine, V(
        ['In orchestra l\'incudine è un blocco d\'acciaio (spesso una barra apposita, non una vera incudine da fabbro) percosso con un martello.',
         'Si usa per evocare il lavoro della forgia.'],
        ['Un colpo metallico duro, squillante e brevissimo.'],
        ['Si percuote con un martello di metallo; per i ritmi rapidi si usano due martelli.'],
        ['Verdi la scrisse nel «Trovatore» (il coro degli zingari), Wagner nell\'«Oro del Reno», dove ne vuole diciotto per la discesa nel regno dei Nibelunghi.'],
        ['Le incudini del «Trovatore» sono così famose che il brano è spesso chiamato «Coro delle incudini».'],
        [('Piano', 'la superficie da battere.'), ('Corno', 'la punta conica.'), ('Base', 'robusta.'), ('Martello', 'di metallo.')])),
    'freno': (freno, V(
        ['Il tamburo di freno è proprio il tamburo dei freni di un\'automobile, riciclato come strumento. È diventato uno strumento d\'orchestra moderno.',
         'Si usa al posto dell\'incudine o del campanaccio quando serve un colpo metallico pesante.'],
        ['Un rintocco metallico grave e corposo, meno acuto di un campanaccio.'],
        ['Si percuote con un martello o con bacchette dure; con battenti di lana il suono diventa più morbido.'],
        ['I compositori del Novecento, da Varèse a John Cage, cercarono suoni nuovi negli oggetti di tutti i giorni.'],
        ['Molti percussionisti cercano il loro tamburo di freno dagli sfasciacarrozze, provandone il suono uno per uno.'],
        [('Superficie', 'dove si colpisce.'), ('Corpo', 'di ghisa o acciaio.'), ('Martello', 'o bacchetta dura.')])),
    'flexatone': (flexatone, V(
        ['Il flexatone è una lamina d\'acciaio flessibile montata su un telaio, con due palline su molle ai lati.',
         'Scuotendolo, le palline colpiscono la lamina; piegandola con il pollice si cambia l\'altezza.'],
        ['Un suono vibrante e ondeggiante, un po\' comico e un po\' misterioso, che sale e scende come una sirena.'],
        ['Si scuote con una mano, mentre il pollice preme la lamina per cambiare il suono.'],
        ['Brevettato negli anni Venti negli Stati Uniti, piacque subito a compositori come Schönberg e Šostakovič.'],
        ['È il suono che nei cartoni animati accompagna le cadute e gli spaventi.'],
        [('Lamina', 'd\'acciaio flessibile.'), ('Palline', 'su molle.'), ('Impugnatura', 'del telaio.')])),
    'legnetti': (legnetti, V(
        ['I legnetti (claves) sono due bastoncini cilindrici di legno durissimo che si battono l\'uno contro l\'altro.',
         'Pochi strumenti sono così semplici, eppure sono fondamentali in tutta la musica cubana.'],
        ['Un «toc» secco, acuto e penetrante.'],
        ['Un legnetto si appoggia sulla mano a coppa (che fa da cassa di risonanza), l\'altro lo colpisce. Il ritmo della «clave», di cinque colpi su due battute, regge tutta la salsa e il son.'],
        ['Nacquero nei cantieri navali dell\'Avana, forse dai pioli di legno usati per costruire le navi.'],
        ['Nella musica cubana si dice che un musicista «va in clave» quando suona d\'accordo con quel ritmo.'],
        [('Legnetto battente', 'colpisce l\'altro.'), ('Legnetto appoggiato', 'sulla mano.'), ('Mano a coppa', 'fa da cassa di risonanza.')])),
    'wood-block': (wood_block, V(
        ['Il wood-block è un blocco di legno duro scavato da una o due fessure, che fanno da cassa di risonanza.',
         'Si percuote con bacchette o battenti duri.'],
        ['Un colpo di legno chiaro e asciutto, come uno zoccolo di cavallo; più acuto o più grave a seconda del lato.'],
        ['Si colpisce vicino alla fessura, dove risuona meglio; si possono usare due blocchi di dimensioni diverse.'],
        ['Deriva dai pesci di legno (mokugyo) dei templi buddisti e dai blocchi delle orchestre cinesi.'],
        ['Nei film e nei cartoni animati imita il trotto dei cavalli e il ticchettio degli orologi.'],
        [('Blocco', 'di legno duro.'), ('Fessura', 'cassa di risonanza.'), ('Bacchetta', 'o battente duro.')])),
    'temple-blocks': (temple_blocks, V(
        ['I temple blocks sono una serie di blocchi di legno cavi e tondeggianti, di misura diversa, montati su un supporto.',
         'Ognuno ha un suono più acuto o più grave, ma senza un\'intonazione precisa.'],
        ['Un «tok» di legno rotondo e cavo, come un passo su un pavimento di legno.'],
        ['Si suonano con battenti di gomma o di feltro duro, come una piccola tastiera.'],
        ['Discendono dai mokugyo, i pesci di legno usati nei templi buddisti per scandire la recitazione dei sutra.'],
        ['Le vecchie batterie jazz degli anni Venti avevano quasi sempre una fila di temple blocks.'],
        [('Blocco', 'cavo, a forma di testa di pesce.'), ('Bocca', 'la fessura che risuona.'), ('Supporto', 'tiene i blocchi in fila.')])),
    'nacchere': (nacchere, V(
        ['Le nacchere sono due conchiglie di legno duro unite da un cordoncino, che si fanno schioccare l\'una contro l\'altra con le dita.',
         'Sono il simbolo della danza spagnola, in particolare del flamenco e delle sevillanas.'],
        ['Un crepitio secco e rapido; nei rulli diventa un ticchettio fittissimo.'],
        ['Il cordoncino si avvolge al pollice; le altre dita battono le due metà. Le ballerine ne tengono una coppia per mano, una più acuta e una più grave. In orchestra si usano nacchere montate su un manico o su un supporto.'],
        ['Strumenti simili esistevano già nell\'antichità mediterranea; il nome spagnolo «castañuelas» viene dal legno di castagno.'],
        ['Bizet le usò nella «Carmen», Ravel nella «Rapsodia spagnola».'],
        [('Conchiglia', 'di legno duro.'), ('Seconda conchiglia', 'uguale alla prima.'), ('Cordoncino', 'le unisce e si avvolge al pollice.')])),
    'frusta': (frusta, V(
        ['In orchestra la frusta (slapstick) non è una vera frusta: sono due assicelle di legno unite da una cerniera, che si chiudono di scatto.',
         'Imita lo schiocco di una frusta o di un colpo di pistola.'],
        ['Uno schiocco secco e violentissimo.'],
        ['Si tengono le impugnature e si sbattono le assicelle una contro l\'altra; esiste anche una versione a molla, che si suona con una mano sola.'],
        ['Mahler, Ravel e Šostakovič la usano per colpi improvvisi; nel Concerto in sol di Ravel apre il brano con uno schiocco.'],
        ['Il nome inglese «slapstick» è diventato il nome di un genere comico, quello delle torte in faccia e delle cadute.'],
        [('Assicella', 'di legno.'), ('Seconda assicella', 'di legno.'), ('Cerniera', 'le unisce.'), ('Impugnature', 'per afferrarle.')])),
    'raganella': (raganella, V(
        ['La raganella è una ruota dentata che gira contro una o più lamelle di legno elastiche: le lamelle scattano da un dente all\'altro e crepitano.',
         'Era un tempo un giocattolo e uno strumento delle feste popolari.'],
        ['Un crepitio ruvido e rumoroso, come il gracidare di una rana (da cui il nome).'],
        ['Si fa girare la manovella, o si ruota lo strumento intorno all\'impugnatura; più veloce si gira, più fitto è il crepitio.'],
        ['Nella Settimana Santa, quando le campane tacciono, si usava al loro posto per chiamare i fedeli.'],
        ['Richard Strauss la usò in «Till Eulenspiegel» per gli scherzi del protagonista.'],
        [('Ruota dentata', 'fa scattare le lamelle.'), ('Lamella', 'di legno elastico.'), ('Telaio', 'contiene la lamella.'), ('Impugnatura', 'o manovella.')])),
    'tamburo-a-fessura': (tamburo_a_fessura, V(
        ['Il tamburo a fessura è una cassa di legno, spesso un tronco scavato, con una fessura a forma di H sulla parte superiore: le due linguette che ne nascono danno due suoni diversi.',
         'Esiste in moltissime culture, dall\'Africa all\'Oceania.'],
        ['Un colpo di legno profondo e risonante, morbido e caldo.'],
        ['Si percuote con battenti di gomma o di legno su una linguetta o sull\'altra.'],
        ['Nelle isole del Pacifico grandi tamburi a fessura, alti come una persona, servivano a mandare segnali fra i villaggi.'],
        ['Il teponaztli degli Aztechi era un tamburo a fessura considerato sacro.'],
        [('Linguetta acuta', 'la più corta.'), ('Linguetta grave', 'la più lunga.'), ('Cassa', 'di legno, risuona.'), ('Battente', 'di gomma o legno.')])),
    'cajon': (cajon, V(
        ['Il cajón è una cassa di legno su cui ci si siede; si suona battendo con le mani sulla faccia anteriore, sottile, detta «tapa». Un foro sul retro lascia uscire il suono.',
         'Dentro, corde o molle di cordiera appoggiate alla tapa aggiungono un fruscio simile a quello del rullante.'],
        ['Colpi bassi profondi al centro e colpi secchi e schioccanti vicino all\'angolo superiore: in pratica cassa e rullante in un solo strumento.'],
        ['Si suona seduti a cavalcioni, chinati in avanti, con il palmo, le dita e il tallone della mano.'],
        ['Nacque in Perù fra gli schiavi africani, a cui era proibito suonare i tamburi; negli anni Settanta Paco de Lucía lo portò nel flamenco.'],
        ['«Cajón» in spagnolo significa semplicemente «cassone».'],
        [('Tapa', 'la faccia anteriore, che si colpisce.'), ('Cassa', 'di legno.'), ('Foro', 'sul retro.'), ('Cordiera', 'dietro la tapa.')])),
    'triccheballacche': (triccheballacche, V(
        ['Il triccheballacche è uno strumento napoletano formato da tre (o più) martelletti di legno infilati in una base: quelli esterni sono mobili, quello centrale fisso.',
         'Sui martelletti sono inchiodati piattini di latta che tintinnano.'],
        ['Un battere secco di legno con un tintinnio metallico, allegro e chiassoso.'],
        ['Si tengono i martelletti esterni e si fanno battere su quello centrale, a ritmo.'],
        ['È legato alle feste popolari e al Carnevale di Napoli, insieme al putipù, allo scetavajasse e al tamburo.'],
        ['Il nome è un\'onomatopea del suono che fa.'],
        [('Martelletto centrale', 'fisso.'), ('Martelletti laterali', 'mobili.'), ('Piattini', 'di latta.'), ('Base', 'di legno.')])),
    'maracas': (maracas, V(
        ['Le maracas sono una coppia di sonagli: un piccolo contenitore tondo (in origine una zucca svuotata) riempito di semi o sassolini, con un manico.',
         'Sono simbolo della musica latinoamericana.'],
        ['Un fruscio secco e preciso a ogni movimento.'],
        ['Si scuotono a ritmo con un colpo deciso del polso: i semi devono cadere tutti insieme per avere un suono netto.'],
        ['Furono usate dai popoli indigeni dei Caraibi e del Sudamerica nei riti; poi entrarono nella musica popolare.'],
        ['Nelle orchestre di salsa il cantante spesso suona le maracas mentre canta.'],
        [('Guscio', 'zucca, legno o plastica.'), ('Semi', 'o sassolini all\'interno.'), ('Manico', 'per impugnarle.')])),
    'shaker': (shaker, V(
        ['Lo shaker è un tubo chiuso, di metallo, legno o plastica, riempito di semi, sabbia o pallini.',
         'È uno dei sonagli più usati nella musica di oggi.'],
        ['Un fruscio regolare e continuo, che sottolinea la suddivisione del ritmo.'],
        ['Si scuote avanti e indietro con un movimento regolare, accentando alcune scosse.'],
        ['Discende dai sonagli di canne e di zucca di tutte le culture del mondo.'],
        ['Molti studi di registrazione hanno una scatola piena di shaker diversi: ognuno ha il suo colore.'],
        [('Tubo', 'chiuso alle estremità.'), ('Riempimento', 'semi, sabbia o pallini.')])),
    'cabasa': (cabasa, V(
        ['La cabasa è un cilindro con la superficie ondulata, intorno al quale sono avvolte catenelle di perline d\'acciaio; ha un manico.',
         'In origine era una zucca coperta da una rete di semi.'],
        ['Un fruscio metallico, ruvido e preciso.'],
        ['Si appoggia la mano sulle perline e si ruota il manico avanti e indietro, oppure la si colpisce sul palmo.'],
        ['Deriva dallo shekere africano, una zucca avvolta in una rete di semi o conchiglie.'],
        ['La cabasa moderna, in metallo, fu inventata negli anni Sessanta per avere un suono più costante.'],
        [('Catenelle', 'di perline d\'acciaio.'), ('Cilindro', 'con superficie ondulata.'), ('Manico', 'per ruotarla.')])),
    'guiro': (guiro, V(
        ['Il güiro è una zucca allungata e svuotata, con una serie di scanalature incise sulla superficie. Si raschia con una bacchetta.',
         'È tipico della musica cubana e caraibica.'],
        ['Un raschio ritmico, ruvido e chiaro; lungo o corto a seconda del gesto.'],
        ['Si tiene con le dita infilate nei fori sotto e si raschia con una bacchetta, alternando raschiate lunghe e brevi.'],
        ['Discende dagli strumenti dei popoli taíno dei Caraibi.'],
        ['Stravinskij lo usò nella «Sagra della primavera» come raschietto, chiamandolo con il nome francese «râpe».'],
        [('Corpo', 'zucca allungata.'), ('Fori', 'per le dita.'), ('Bacchetta', 'per raschiare.')])),
    'vibraslap': (vibraslap, V(
        ['Il vibraslap è una moderna versione della quijada: un\'asta di metallo ricurva con una pallina a un capo e una cassetta di legno con rivetti metallici all\'altro.',
         'Colpendo la pallina, la cassetta vibra e i rivetti crepitano.'],
        ['Un crepitio ronzante che si spegne lentamente.'],
        ['Si tiene per l\'asta e si colpisce la pallina con il palmo della mano.'],
        ['La quijada è una mascella d\'asino essiccata: colpita, fa vibrare i denti allentati. Si usa nella musica afro-peruviana e messicana.'],
        ['Il vibraslap fu inventato negli anni Sessanta proprio per sostituire la mascella d\'asino, difficile da trovare e fragile.'],
        [('Pallina', 'si colpisce con la mano.'), ('Asta', 'di metallo ricurva.'), ('Cassetta', 'con i rivetti.')])),
    'udu': (udu, V(
        ['L\'udu è un vaso di terracotta della Nigeria, con un foro laterale oltre all\'apertura in alto.',
         'In lingua igbo «udu» significa proprio «vaso».'],
        ['Un suono profondo e liquido, come una goccia d\'acqua in un pozzo.'],
        ['Si colpisce il foro laterale con il palmo: l\'aria spinta dentro il vaso produce il suono grave; si suona anche sulla superficie con le dita.'],
        ['Nato come vaso per l\'acqua, era usato dalle donne igbo nelle cerimonie.'],
        ['Unisce due famiglie: è un idiofono quando se ne percuote la superficie, e funziona come un aerofono quando si colpisce il foro.'],
        [('Collo', 'con l\'apertura in alto.'), ('Foro laterale', 'da percuotere.'), ('Corpo', 'di terracotta.')])),
    'scacciapensieri': (scacciapensieri, V(
        ['Lo scacciapensieri è un telaio metallico a forma di ferro di cavallo con una linguetta d\'acciaio sottile al centro. Si appoggia ai denti e si pizzica la linguetta.',
         'La bocca fa da cassa di risonanza: cambiandone la forma si ottengono melodie di armonici.'],
        ['Un ronzio metallico fisso, sopra il quale si muovono note acute come una voce che canta.'],
        ['Si tiene il telaio appoggiato alle labbra, si pizzica la linguetta con il dito e si modella il suono con la bocca e il respiro.'],
        ['Diffuso in tutto il mondo, in Italia è tipico della Sicilia (marranzanu) e della Sardegna (trunfa).'],
        ['Il marranzanu è diventato un simbolo sonoro della Sicilia nei film.'],
        [('Telaio', 'a ferro di cavallo.'), ('Linguetta', 'd\'acciaio, vibra.'), ('Punta', 'dove si pizzica.')])),
    'eolifono': (eolifono, V(
        ['L\'eolifono, o macchina del vento, è un grande cilindro di doghe di legno che ruota grazie a una manovella sfregando contro un telo teso.',
         'Imita il soffio del vento.'],
        ['Un sibilo che cresce e cala con la velocità della rotazione, dal soffio leggero alla bufera.'],
        ['Si gira la manovella più o meno velocemente; tirando il telo il suono diventa più acuto.'],
        ['Nato come macchina per gli effetti teatrali, entrò in orchestra con Richard Strauss («Don Chisciotte», «Sinfonia delle Alpi») e Ravel («Dafni e Cloe»).'],
        ['Il nome viene da Eolo, il dio dei venti.'],
        [('Cilindro', 'di doghe di legno.'), ('Telo', 'teso, sfregato dal cilindro.'), ('Manovella', 'lo fa ruotare.')])),
}
