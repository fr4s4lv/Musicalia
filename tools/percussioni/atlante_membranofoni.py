"""Atlante: membranofoni senza altezza determinata (disegni e schede)."""
import math
from forme import Disegno, cilindro, bacchetta, battente, cornice, sonagli_cornice, calice, asta, piatto_profilo


def V(descrizione, suono, tecnica, storia, curiosita, parti):
    return {'descrizione': descrizione, 'suono': suono, 'tecnica': tecnica, 'storia': storia,
            'curiosita': curiosita, 'parti': [{'n': i + 1, 'nome': n, 'descrizione': t} for i, (n, t) in enumerate(parti)]}


# ---------------------------------------------------------------------------------- disegni
def d_rullante(militare=False):
    d = Disegno()
    h = 190 if militare else 120
    cx, top, w, _, ry = cilindro(d, 200, 170, 260, h, tiranti=0 if militare else 10)
    if militare:   # corde a zig-zag tese tra i due cerchi
        for i in range(9):
            a1 = math.pi * (i + 0.2) / 9
            a2 = math.pi * (i + 0.8) / 9
            x1 = 200 - math.cos(a1) * 125
            x2 = 200 - math.cos(a2) * 125
            d.linea(x1, top + 12 + math.sin(a1) * ry, x2, top + h - 12 + math.sin(a2) * ry, sw=1.2)
            d.linea(x2, top + h - 12 + math.sin(a2) * ry, 200 - math.cos(a1 + math.pi / 9) * 125, top + 12 + math.sin(a1 + math.pi / 9) * ry, sw=1.2)
        d.path('M 70 180 C 40 120 120 60 200 80 C 280 60 360 120 330 180', sw=1.6)   # tracolla
    # cordiera (vista nello spaccato sotto)
    yb = top + h + ry + 30
    d.ellisse(200, yb + 40, 120, 30, sw=1.4, fill='none')
    for i in range(12):
        d.linea(130 + i * 12.5, yb + 24, 130 + i * 12.5, yb + 56, sw=1)
    d.rett(316, top + h / 2 - 12, 16, 24, r=3, sw=1.6, fill='tenue')            # leva della cordiera
    bacchetta(d, 60, 110, 170, 155)
    bacchetta(d, 340, 100, 240, 152)
    d.segno(1, 200, top, 330, 90 if not militare else 60)
    d.segno(2, 75, top + h / 2, 30, top + h / 2)
    d.segno(3, 200 - 70, top + h / 2 + 14, 40, top + h + 20)
    d.segno(4, 200, yb + 40, 330, yb + 70)
    d.segno(5, 324, top + h / 2, 370, top + h / 2 - 30)
    d.segno(6, 110, 133, 70, 60)
    return d.svg()


def rullante():
    return d_rullante(False)


def tamburo_militare():
    return d_rullante(True)


def grancassa():
    d = Disegno()
    # vista di fronte, su un supporto inclinabile
    d.cerchio(200, 230, 150, sw=2.6, fill='tenue')
    d.cerchio(200, 230, 138, sw=1.2)
    for i in range(14):
        a = i / 14 * 2 * math.pi
        d.cerchio(200 + 145 * math.cos(a), 230 + 145 * math.sin(a), 3, sw=1, fill='pieno')
    d.path('M 120 380 L 90 470 M 280 380 L 310 470 M 70 470 L 330 470', sw=2.4)
    d.cerchio(200, 230, 8, sw=1.2, fill='pieno')
    battente(d, 330, 70, 250, 170, r=18)
    d.segno(1, 200, 230, 60, 60)
    d.segno(2, 340, 230, 380, 300)
    d.segno(3, 345, 230 - 40, 380, 140)
    d.segno(4, 250, 170, 300, 40)
    d.segno(5, 200, 470, 200, 505)
    return d.svg()


def batteria():
    d = Disegno()
    # cassa di fronte
    d.cerchio(200, 380, 95, sw=2.6, fill='tenue')
    d.cerchio(200, 380, 86, sw=1)
    # tom sulla cassa
    cilindro(d, 160, 230, 70, 50, tiranti=4, cerchi=False, sw=2)
    cilindro(d, 245, 225, 78, 56, tiranti=4, cerchi=False, sw=2)
    # rullante a sinistra, timpano a destra
    cilindro(d, 85, 300, 90, 45, tiranti=5, cerchi=False, sw=2)
    d.linea(85, 360, 85, 470, sw=2)
    cilindro(d, 330, 300, 100, 110, tiranti=5, cerchi=False, sw=2)
    for x in (295, 365):
        d.linea(x, 425, x, 475, sw=2)
    # piatti
    piatto_profilo(d, 120, 120, 70)
    asta(d, 120, 126, 210, piedi=False)
    piatto_profilo(d, 300, 110, 80)
    asta(d, 300, 116, 190, piedi=False)
    # charleston
    piatto_profilo(d, 45, 230, 34, spessore=4)
    piatto_profilo(d, 45, 240, 34, spessore=4)
    d.linea(45, 246, 45, 470, sw=2)
    d.rett(30, 470, 30, 12, r=2, sw=1.6, fill='tenue')
    # pedale della cassa
    d.rett(185, 478, 30, 14, r=2, sw=1.6, fill='tenue')
    d.segno(1, 200, 400, 120, 505)
    d.segno(2, 85, 300, 20, 330)
    d.segno(3, 160, 232, 150, 175)
    d.segno(4, 330, 330, 385, 270)
    d.segno(5, 45, 236, 20, 190)
    d.segno(6, 120, 115, 30, 60)
    d.segno(7, 300, 105, 380, 50)
    d.segno(8, 200, 485, 290, 505)
    return d.svg()


def timbales():
    d = Disegno()
    for cx, w in ((130, 140), (275, 160)):
        x0, x1 = cx - w / 2, cx + w / 2
        d.path(f'M {x0} 190 L {x0} 290 A {w / 2} {w * 0.15} 0 0 0 {x1} 290 L {x1} 190', sw=2.4, fill='tenue')
        d.ellisse(cx, 190, w / 2, w * 0.15, sw=2.4)
        for i in range(5):
            x = x0 + 12 + i * (w - 24) / 4
            d.linea(x, 196, x, 284, sw=1, op=0.6)
    d.path('M 130 300 L 130 360 L 275 360 L 275 305 M 200 360 L 200 440 M 200 440 L 150 480 M 200 440 L 250 480', sw=2.2)
    # campanaccio montato
    d.path('M 190 150 L 230 150 L 240 110 L 180 110 Z', sw=1.8, fill='tenue')
    d.linea(210, 150, 210, 186, sw=1.6)
    bacchetta(d, 40, 120, 110, 175, oliva=False)
    d.segno(1, 130, 190, 60, 90)
    d.segno(2, 70, 240, 25, 260)
    d.segno(3, 210, 128, 300, 70)
    d.segno(4, 200, 400, 300, 440)
    d.segno(5, 75, 148, 30, 150)
    return d.svg()


def bonghi():
    d = Disegno()
    for cx, r, h in ((130, 62, 120), (275, 78, 130)):
        d.path(f'M {cx - r} 200 C {cx - r} 260 {cx - r * 0.75} 300 {cx - r * 0.7} {200 + h} L {cx + r * 0.7} {200 + h} C {cx + r * 0.75} 300 {cx + r} 260 {cx + r} 200', sw=2.4, fill='tenue')
        d.ellisse(cx, 200, r, r * 0.22, sw=2.4)
        for i in range(4):
            a = math.pi * (i + 0.5) / 4
            x = cx - math.cos(a) * r * 0.95
            d.linea(x, 208 + math.sin(a) * r * 0.2, x * 0.98 + cx * 0.02, 260 + math.sin(a) * 6, sw=1.4)
    d.rett(185, 230, 40, 36, r=4, sw=2, fill='pieno')        # blocco che li unisce
    d.segno(1, 130, 200, 70, 110)
    d.segno(2, 275, 200, 340, 110)
    d.segno(3, 205, 248, 205, 360)
    d.segno(4, 85, 214, 30, 250)
    d.segno(5, 140, 300, 90, 420)
    return d.svg()


def congas():
    d = Disegno()
    for cx, top, r in ((95, 150, 50), (205, 140, 58), (315, 150, 66)):
        h = 320
        pts = f'M {cx - r} {top} C {cx - r * 1.35} {top + h * 0.45} {cx - r * 1.05} {top + h * 0.8} {cx - r * 0.8} {top + h} L {cx + r * 0.8} {top + h} C {cx + r * 1.05} {top + h * 0.8} {cx + r * 1.35} {top + h * 0.45} {cx + r} {top}'
        d.path(pts, sw=2.4, fill='tenue')
        d.ellisse(cx, top, r, r * 0.22, sw=2.4)
        d.path(f'M {cx - r} {top + 10} A {r} {r * 0.22} 0 0 0 {cx + r} {top + 10}', sw=1.4)
        for i in range(3):
            a = math.pi * (i + 0.5) / 3
            x = cx - math.cos(a) * r
            d.linea(x, top + 12 + math.sin(a) * r * 0.2, x - (cx - x) * 0.05, top + 70, sw=1.4)
            d.rett(x - 3, top + 70, 6, 12, r=2, sw=1, fill='pieno')
        for k in range(1, 9):
            d.linea(cx - r * 0.7 + k * r * 0.17, top + 90, cx - r * 0.75 + k * r * 0.17, top + h - 10, sw=0.7, op=0.4)   # doghe
    d.segno(1, 95, 150, 40, 70)
    d.segno(2, 205, 140, 205, 60)
    d.segno(3, 315, 150, 370, 70)
    d.segno(4, 205, 148, 150, 100)
    d.segno(5, 140, 210, 30, 230)
    d.segno(6, 315, 380, 370, 440)
    return d.svg()


def surdo():
    d = Disegno()
    cilindro(d, 200, 150, 240, 230, tiranti=8)
    d.path('M 80 150 C 60 80 340 80 320 150', sw=1.6)              # tracolla
    battente(d, 340, 70, 255, 140, r=14)
    d.segno(1, 200, 150, 60, 80)
    d.segno(2, 80, 270, 30, 300)
    d.segno(3, 109, 285, 60, 460)
    d.segno(4, 255, 140, 370, 160)
    d.segno(5, 200, 100, 200, 50)
    return d.svg()


def cuica():
    d = Disegno()
    cilindro(d, 200, 120, 200, 240, tiranti=6)
    # spaccato: la bacchetta interna legata al centro della pelle
    d.rett(140, 400, 120, 90, r=4, sw=1.2)
    d.linea(150, 405, 150, 485, sw=2.2)                         # pelle vista di taglio
    d.linea(150, 445, 240, 445, sw=3)                          # bacchetta di bambù
    d.path('M 200 428 C 215 438 215 452 200 462', sw=1.6)      # mano col panno umido
    d.segno(1, 200, 120, 60, 70)
    d.segno(2, 102, 240, 40, 260)
    d.segno(3, 230, 445, 330, 470)
    d.segno(4, 205, 445, 330, 420)
    return d.svg()


def putipu():
    d = Disegno()
    # vaso di terracotta (o barattolo) con la pelle e la canna al centro
    pts = 'M 120 200 C 90 260 100 380 150 430 L 250 430 C 300 380 310 260 280 200 Z'
    d.path(pts, sw=2.4, fill='tenue')
    d.ellisse(200, 200, 80, 18, sw=2.4)
    d.path('M 120 200 C 125 215 275 215 280 200', sw=1.4)   # legatura della pelle
    d.linea(200, 205, 200, 70, sw=4)                           # canna
    d.path('M 185 120 L 215 120', sw=1.4)
    d.path('M 150 80 C 175 70 180 110 200 100', sw=1.4, dash='3 3')   # mano che sfrega
    d.segno(1, 200, 200, 330, 180)
    d.segno(2, 200, 110, 300, 80)
    d.segno(3, 140, 330, 60, 360)
    d.segno(4, 130, 210, 50, 220)
    return d.svg()


def d_cornice(cx=200, cy=210, rx=150, ry=95, prof=26, sonagli=0, bacch=False, croce=False, w=16, anelli=False):
    d = Disegno()
    cornice(d, cx, cy, rx, ry, prof)
    if sonagli:
        sonagli_cornice(d, cx, cy, rx, ry, prof, n=sonagli, w=w)
    if anelli:   # anelli metallici all'interno (daf)
        for i in range(16):
            a = i / 16 * 2 * math.pi
            d.ellisse(cx + (rx - 18) * math.cos(a), cy + (ry - 12) * math.sin(a), 6, 4, sw=1, fill='none')
    if croce:    # barre di legno incrociate dietro la pelle (bodhrán)
        d.linea(cx - rx * 0.7, cy - ry * 0.7 + 40, cx + rx * 0.7, cy + ry * 0.7 + 40, sw=1.4, op=0.5)
        d.linea(cx + rx * 0.7, cy - ry * 0.7 + 40, cx - rx * 0.7, cy + ry * 0.7 + 40, sw=1.4, op=0.5)
    if bacch:    # tipper: bacchetta a doppia testa
        d.linea(260, 420, 360, 340, sw=3)
        d.ellisse(260, 420, 8, 6, sw=1.6, fill='pieno')
        d.ellisse(360, 340, 8, 6, sw=1.6, fill='pieno')
    d.segno(1, cx, cy, cx, cy - ry - 50)
    d.segno(2, cx - rx, cy + prof / 2, cx - rx - 20, cy + prof + 60)
    n = 3
    if sonagli:
        d.segno(n, cx - rx * math.cos(math.pi * 0.5 / sonagli), cy + prof / 2 + ry * math.sin(math.pi * 0.5 / sonagli), 40, cy + ry + 90)
        n += 1
    if anelli:
        d.segno(n, cx + rx - 18, cy, cx + rx + 20, cy - 70)
        n += 1
    if croce:
        d.segno(n, cx + rx * 0.35, cy + ry * 0.35 + 40, cx + rx + 10, cy + ry + 60)
        n += 1
    if bacch:
        d.segno(n, 310, 380, 370, 430)
    return d.svg()


def tamburello():
    return d_cornice(rx=120, ry=75, prof=36, sonagli=5)


def tamburo_a_cornice():
    return d_cornice(rx=160, ry=100, prof=24)


def tamburello_salentino():
    return d_cornice(rx=160, ry=100, prof=40, sonagli=6, w=20)


def bodhran():
    return d_cornice(rx=160, ry=100, prof=50, croce=True, bacch=True)


def daf():
    return d_cornice(rx=170, ry=105, prof=34, anelli=True)


def riq():
    return d_cornice(rx=110, ry=68, prof=44, sonagli=5, w=18)


def pandeiro():
    return d_cornice(rx=130, ry=80, prof=34, sonagli=5)


def darbuka():
    d = Disegno()
    yc = calice(d, 200, 130, 100, 42, 70, 330, collo=0.5)
    for k in range(1, 6):   # decori dell'intarsio
        d.path(f'M {200 - 90 + k * 2} {150 + k * 14} Q 200 {165 + k * 14} {200 + 90 - k * 2} {150 + k * 14}', sw=0.8, op=0.5)
    d.segno(1, 200, 130, 330, 70)
    d.segno(2, 102, 150, 40, 180)
    d.segno(3, 158, yc, 60, yc + 20)
    d.segno(4, 200, 460, 300, 490)
    d.segno(5, 200, 138, 110, 70)
    return d.svg()


def djembe():
    d = Disegno()
    yc = calice(d, 200, 120, 110, 50, 80, 340, collo=0.48)
    # corde di accordatura a rombi
    for i in range(10):
        x = 100 + i * 22
        d.linea(x, 130, x + 11, 180, sw=1.1)
        d.linea(x + 11, 180, x + 22, 130, sw=1.1)
    d.path(f'M 90 130 C 120 140 280 140 310 130', sw=1.4)
    d.path(f'M 100 185 C 130 195 270 195 300 185', sw=1.6)
    d.segno(1, 200, 120, 330, 60)
    d.segno(2, 150, 155, 40, 140)
    d.segno(3, 200, 190, 340, 230)
    d.segno(4, 150, yc, 60, yc + 30)
    d.segno(5, 200, 455, 300, 495)
    return d.svg()


def tabla():
    d = Disegno()
    # dayan (legno, cilindrico) a sinistra, bayan (metallo, a ciotola) a destra
    d.path('M 80 210 C 74 300 82 380 95 420 L 175 420 C 188 380 196 300 190 210', sw=2.4, fill='tenue')
    d.ellisse(135, 210, 55, 14, sw=2.4)
    d.ellisse(135, 210, 18, 5, sw=1.2, fill='pieno')
    for i in range(7):
        x = 88 + i * 15
        d.linea(x, 222, x + 2, 400, sw=1)
        d.rett(x - 3, 330, 8, 16, r=3, sw=1, fill='tenue')            # blocchetti di accordatura
    d.path('M 225 240 C 215 330 255 420 300 420 C 345 420 385 330 375 240', sw=2.4, fill='tenue')
    d.ellisse(300, 240, 75, 18, sw=2.4)
    d.ellisse(315, 242, 20, 6, sw=1.2, fill='pieno')
    for x in (130, 300):
        d.ellisse(x, 440, 50, 12, sw=1.4)                                  # anelli di appoggio
    d.segno(1, 135, 210, 60, 120)
    d.segno(2, 300, 240, 340, 150)
    d.segno(3, 135, 210, 180, 120)
    d.segno(4, 103, 338, 40, 330)
    d.segno(5, 300, 440, 300, 495)
    return d.svg()


def mridangam():
    d = Disegno()
    d.path('M 60 200 C 120 150 280 150 340 200 C 350 240 350 300 340 340 C 280 390 120 390 60 340 C 50 300 50 240 60 200 Z', sw=2.4, fill='tenue')
    d.ellisse(60, 270, 18, 72, sw=2.4)
    d.ellisse(342, 270, 16, 66, sw=2.4)
    d.ellisse(342, 270, 6, 22, sw=1.2, fill='pieno')
    for i in range(10):
        y = 205 + i * 14
        d.linea(64, y, 338, y + 2, sw=0.9, op=0.6)
    d.segno(1, 342, 270, 380, 160)
    d.segno(2, 60, 270, 30, 160)
    d.segno(3, 200, 240, 200, 120)
    d.segno(4, 342, 270, 380, 380)
    return d.svg()


def talking_drum():
    d = Disegno()
    pts = 'M 120 120 C 160 180 170 240 170 260 C 170 280 160 340 120 400 L 280 400 C 240 340 230 280 230 260 C 230 240 240 180 280 120 Z'
    d.path(pts, sw=2.4, fill='tenue')
    d.ellisse(200, 120, 80, 16, sw=2.4)
    d.ellisse(200, 400, 80, 16, sw=2.4)
    for i in range(12):
        x1 = 125 + i * 14
        d.linea(x1, 128, x1 + (200 - x1) * 0.38, 260, sw=1)
        d.linea(x1 + (200 - x1) * 0.38, 260, x1, 392, sw=1)
    d.path('M 330 170 C 360 200 360 250 330 280', sw=2.2)      # bacchetta ricurva
    d.ellisse(330, 170, 6, 5, sw=1.4, fill='pieno')
    d.segno(1, 200, 120, 60, 60)
    d.segno(2, 165, 200, 50, 220)
    d.segno(3, 200, 260, 320, 340)
    d.segno(4, 345, 225, 380, 140)
    return d.svg()


def ocean_drum():
    d = Disegno()
    cornice(d, 200, 230, 165, 110, prof=30)
    import random
    rnd = random.Random(7)
    for _ in range(40):
        a = rnd.random() * 2 * math.pi
        r = math.sqrt(rnd.random())
        d.cerchio(200 + 140 * r * math.cos(a), 230 + 90 * r * math.sin(a), 2.2, sw=0.6, fill='pieno')
    d.segno(1, 200, 230, 200, 80)
    d.segno(2, 250, 260, 330, 420)
    d.segno(3, 35, 245, 30, 340)
    return d.svg()


# ---------------------------------------------------------------------------------- schede
VOCI = {
    'rullante': (rullante, V(
        ['Il tamburo rullante è un tamburo basso e largo con due pelli. Sotto la pelle inferiore è tesa la cordiera, una fila di sottili molle metalliche che vibrano contro la pelle a ogni colpo e danno il caratteristico suono frusciante.',
         'Una leva sul fusto permette di staccare la cordiera: il tamburo suona allora più cupo, quasi come un tom. È il cuore della batteria e una presenza costante in orchestra e nelle bande.'],
        ['Il suono è secco, brillante e crepitante. Nei rulli le note si fondono in un fruscio continuo che può crescere da un mormorio a un fragore.'],
        ['Si suona con due bacchette di legno. La tecnica è fatta di «rudimenti»: colpi singoli e doppi, rulli, acciaccature (flam) e paradiddle. Il colpo sul cerchio con la bacchetta appoggiata sulla pelle si chiama side stick; il colpo che prende insieme pelle e cerchio, rimshot.'],
        ['Discende dai tamburi militari medievali, che avevano una corda di budello tesa sulla pelle. Nell\'Ottocento il fusto si abbassò e le corde furono sostituite da tiranti a vite e dalla cordiera metallica.'],
        ['Nel «Boléro» di Ravel il rullante ripete lo stesso ritmo per circa quindici minuti, senza mai fermarsi, crescendo dal pianissimo al fortissimo.'],
        [('Pelle battente', 'quella superiore, che si colpisce.'), ('Fusto', 'di legno o di metallo.'), ('Tiranti', 'regolano la tensione delle pelli.'),
         ('Cordiera', 'molle metalliche sotto la pelle inferiore.'), ('Leva della cordiera', 'la stacca o la riattacca.'), ('Bacchette', 'di legno, con punta a oliva.')])),
    'tamburo-militare': (tamburo_militare, V(
        ['Il tamburo militare è più alto e profondo del rullante. Le pelli sono tese da corde incrociate a zig-zag fra i due cerchi, tirate da passanti di cuoio; anche qui una cordiera sotto la pelle inferiore dà il suono frusciante.',
         'Si porta a tracolla, appeso al fianco, per suonare camminando: è lo strumento delle marce, delle parate e delle bande di paese.'],
        ['Più pieno e meno secco di quello del rullante, con un rombo profondo nei rulli; si sente bene all\'aperto e da lontano.'],
        ['Si suona con due bacchette, con la tecnica dei rudimenti militari; nelle marce il tamburino tiene il passo e dà i segnali alla banda.'],
        ['Fin dal Medioevo i tamburi accompagnavano i pifferi nelle truppe svizzere e lanzichenecche; per secoli trasmisero ordini sul campo di battaglia, con ritmi diversi per ogni comando.'],
        ['I tamburini dei reggimenti erano spesso ragazzi: il «piccolo tamburino sardo» del libro «Cuore» di De Amicis ne è un ricordo letterario.'],
        [('Pelle battente', 'quella superiore.'), ('Fusto', 'alto, di legno o metallo.'), ('Corde di tensione', 'incrociate a zig-zag fra i cerchi.'),
         ('Cordiera', 'sotto la pelle inferiore.'), ('Leva della cordiera', 'la stacca o la riattacca.'), ('Bacchette', 'di legno.')])),
    'grancassa': (grancassa, V(
        ['La grancassa è il tamburo più grande dell\'orchestra e della banda: due pelli molto ampie tese su un fusto poco profondo. In orchestra sta appoggiata su un supporto che la tiene verticale o inclinata; nella banda si porta davanti al petto.',
         'A differenza dei timpani non ha un\'intonazione precisa: dà un colpo grave e profondo che si sente più nel corpo che nell\'orecchio.'],
        ['Il suono è un rimbombo grave, morbido nei colpi piani, potentissimo nei forti; il rullo con due battenti imita il tuono.'],
        ['Si suona con un grosso battente dalla testa di feltro o di lana, colpendo la pelle un po\' fuori dal centro. Con la mano o con il ginocchio sull\'altra pelle si smorza la risonanza.'],
        ['Arrivò in Europa nel Settecento con la musica dei giannizzeri turchi, insieme ai piatti e al triangolo. Mozart («Il ratto dal serraglio») e Haydn la usarono per dare un colore «alla turca».'],
        ['Nel «Requiem» di Verdi i colpi isolati di grancassa nel «Dies irae» sono scritti per essere suonati con la pelle tesissima, come colpi secchi di cannone.'],
        [('Pelle battente', 'molto ampia.'), ('Fusto', 'largo e poco profondo.'), ('Tiranti', 'tendono le pelli.'), ('Battente', 'con testa di feltro o lana.'), ('Supporto', 'tiene il tamburo inclinato.')])),
    'batteria': (batteria, V(
        ['La batteria riunisce in un solo strumento, suonato da una persona sola, tamburi e piatti di diverso tipo: la cassa suonata con un pedale, il rullante, due o più tom, il timpano, il charleston e i piatti crash e ride.',
         'Il batterista usa mani e piedi insieme: le bacchette sui tamburi e sui piatti, il piede destro sulla cassa, il sinistro sul pedale del charleston.'],
        ['Ogni pezzo ha un ruolo: la cassa segna i tempi forti, il rullante i contrattempi, charleston e ride tengono la suddivisione, i tom riempiono i passaggi, i crash sottolineano gli accenti.'],
        ['Si suona con bacchette, spazzole (per il jazz più delicato) o bacchette di bambù a fascio. L\'indipendenza fra mani e piedi è la parte più difficile dello studio; i ritmi si scrivono su un pentagramma con la chiave di percussione, dove ogni riga corrisponde a un pezzo.'],
        ['Nacque all\'inizio del Novecento a New Orleans, quando si inventò il pedale per la grancassa e un solo musicista poté suonare più tamburi. Negli anni Venti arrivò il charleston, poi i tom e i piatti moderni; con il rock la batteria divenne il cuore della musica popolare.'],
        ['Il nome inglese «drum kit» si accompagnava una volta a quello di «trap set», dai «contraptions»: i tanti aggeggi (campanelli, fischietti, raganelle) che i primi batteristi tenevano a portata di mano.'],
        [('Cassa', 'suonata con il pedale.'), ('Rullante', 'il tamburo con la cordiera.'), ('Tom', 'montati sulla cassa.'), ('Timpano', 'il tom grande a terra.'),
         ('Charleston', 'due piatti aperti o chiusi dal pedale.'), ('Crash', 'per gli accenti.'), ('Ride', 'per tenere il tempo.'), ('Pedale della cassa', 'con il battente.')])),
    'timbales': (timbales, V(
        ['I timbales sono una coppia di tamburi cilindrici di metallo con una sola pelle, montati su un supporto. Spesso vi si aggiungono uno o due campanacci e un piatto.',
         'Sono uno degli strumenti principali della salsa e della musica cubana da ballo.'],
        ['Squillante e metallico; i colpi sulla pelle sono acuti e risonanti, quelli sul fusto (la «cáscara») secchi e taglienti.'],
        ['Si suonano in piedi con bacchette sottili e dritte. Il timbalero alterna colpi sulla pelle, rimshot, colpi sul fusto e sul campanaccio, e chiude le frasi con rulli e «abanico».'],
        ['Derivano dai timpani dell\'orchestra europea, adattati a Cuba all\'inizio del Novecento in versione più piccola ed economica per le orchestre di danzón.'],
        ['Tito Puente, il «re dei timbales», li suonava in piedi davanti all\'orchestra: fu lui a farne uno strumento solista spettacolare.'],
        [('Pelle', 'una per tamburo.'), ('Fusto', 'di metallo.'), ('Campanaccio', 'montato sul supporto.'), ('Supporto', 'regolabile.'), ('Bacchette', 'dritte e sottili.')])),
    'bonghi': (bonghi, V(
        ['I bonghi sono due piccoli tamburi uniti da un blocco di legno: il più piccolo, acuto, si chiama macho; il più grande, grave, hembra. Hanno una sola pelle e il fondo aperto.',
         'Si tengono fra le ginocchia, con il macho a sinistra per chi suona con la destra.'],
        ['Suono acuto e penetrante, molto vivace; i colpi aperti risuonano, quelli smorzati sono secchi.'],
        ['Si suonano con le dita e il palmo. Il ritmo base, il «martillo», è un flusso continuo di colpi; il bongosero fa anche scivolare un dito umido sulla pelle per ottenere un suono che sale e scende.'],
        ['Nacquero a Cuba alla fine dell\'Ottocento nella musica son, dalla fusione di tradizioni africane e spagnole.'],
        ['Negli anni Cinquanta il bongo divenne il simbolo dei poeti beat e dei caffè di Greenwich Village.'],
        [('Macho', 'il tamburo piccolo, acuto.'), ('Hembra', 'il tamburo grande, grave.'), ('Blocco', 'unisce i due tamburi.'), ('Pelle', 'una per tamburo.'), ('Fusto', 'aperto in basso.')])),
    'congas': (congas, V(
        ['Le congas sono tamburi alti e affusolati, a forma di botte allungata, con una sola pelle. Si usano di solito in gruppi di due o tre: il quinto (acuto), la conga e la tumba (grave).',
         'Si suonano in piedi o seduti, con il tamburo inclinato o su un supporto.'],
        ['Suono caldo e rotondo; colpi aperti risonanti, slap schioccanti, colpi bassi profondi nel centro.'],
        ['Si suonano solo con le mani: colpo aperto (dita sul bordo), slap (mano a coppa), colpo basso (palmo al centro), tocco di punta e di tallone. Con più tamburi si costruiscono melodie ritmiche, come il «tumbao».'],
        ['Discendono dai tamburi africani portati a Cuba dagli schiavi; negli anni Quaranta entrarono nel jazz con Chano Pozo, che suonò con Dizzy Gillespie.'],
        ['Le prime congas erano fatte con doghe di botte e pelli inchiodate: per accordarle si scaldavano vicino al fuoco.'],
        [('Quinto', 'il più piccolo e acuto.'), ('Conga', 'quello intermedio.'), ('Tumba', 'il più grande e grave.'), ('Pelle', 'di vacca o sintetica.'), ('Tiranti', 'tendono la pelle.'), ('Fusto', 'a doghe di legno o di vetroresina.')])),
    'surdo': (surdo, V(
        ['Il surdo è un grande tamburo brasiliano cilindrico, con due pelli, portato a tracolla. Nelle scuole di samba se ne usano di tre misure, che si rispondono.',
         'È il «cuore» della batucada: tiene il tempo per tutto il gruppo.'],
        ['Grave e profondo, con colpi aperti che rimbombano e colpi smorzati più corti.'],
        ['Si suona con un battente imbottito in una mano, mentre l\'altra smorza o colpisce la pelle. Il colpo forte cade sul secondo tempo della battuta, come un battito del cuore.'],
        ['È nato nelle scuole di samba di Rio de Janeiro negli anni Venti e Trenta del Novecento.'],
        ['Il nome significa «sordo» in portoghese: forse perché il suo suono profondo si sente più nel petto che nelle orecchie.'],
        [('Pelle', 'una per lato.'), ('Fusto', 'di metallo leggero.'), ('Tiranti', 'tendono le pelli.'), ('Battente', 'con testa imbottita.'), ('Tracolla', 'per suonare marciando.')])),
    'cuica': (cuica, V(
        ['La cuíca è un tamburo a frizione: al centro della pelle, all\'interno del fusto, è legata una sottile bacchetta di bambù. Il suono non nasce dal colpo ma dallo sfregamento della bacchetta.',
         'È tipica della samba brasiliana.'],
        ['Un verso acuto e lamentoso, simile a un richiamo o a una risata, che sale e scende di altezza.'],
        ['Con un panno umido nella mano si sfrega la bacchetta interna; con il pollice dell\'altra mano si preme la pelle dall\'esterno, vicino al centro, per cambiare altezza.'],
        ['Ha origini africane (in Angola e in Congo si usano tamburi simili) ed è arrivata in Brasile con la tratta degli schiavi.'],
        ['I suonatori dicono di far «ridere» o «piangere» la cuíca: è la voce più riconoscibile di una scuola di samba.'],
        [('Pelle', 'una sola, tesa sul fusto.'), ('Fusto', 'cilindrico, di metallo.'), ('Bacchetta interna', 'di bambù, legata al centro della pelle.'), ('Panno umido', 'per sfregare la bacchetta.')])),
    'putipu': (putipu, V(
        ['Il putipù (o caccavella) è un tamburo a frizione della tradizione napoletana: un vaso di terracotta o un barattolo, chiuso da una pelle con una canna fissata al centro.',
         'Sfregando la canna su e giù con la mano umida, la pelle vibra e produce un suono grave e borbottante.'],
        ['Un brontolio sordo e ritmico, che ricorda un grugnito; più veloce è lo sfregamento, più incalzante il ritmo.'],
        ['Si tiene sotto il braccio e si sfrega la canna con la mano bagnata, a ritmo, accompagnando le tammurriate e i canti di Carnevale insieme al triccheballacche e allo scetavajasse.'],
        ['Strumenti simili esistono in tutta Europa (il «rommelpot» olandese, lo «zambomba» spagnolo); a Napoli il putipù è legato al Carnevale e alle feste popolari.'],
        ['Il nome è un\'onomatopea: imita proprio il suono che fa.'],
        [('Pelle', 'tesa sulla bocca del vaso.'), ('Canna', 'fissata al centro della pelle.'), ('Vaso', 'di terracotta o di latta.'), ('Legatura', 'fissa la pelle al vaso.')])),
    'tamburello': (tamburello, V(
        ['Il tamburello (detto anche tamburo basco) è un piccolo tamburo a cornice con una sola pelle; nella cornice sono infilate coppie di piattini metallici, i cimbalini, che tintinnano a ogni colpo.',
         'In orchestra si usa per dare colore spagnolo, zingaresco o festoso.'],
        ['Un colpo secco accompagnato da un tintinnio metallico; scosso produce un brusio continuo di sonagli.'],
        ['Si colpisce con le dita, il palmo o il pugno, o lo si scuote. Il «rullo col pollice» si ottiene strisciando il pollice umido sul bordo della pelle: il dito salta e fa vibrare i cimbalini.'],
        ['Tamburi a cornice con sonagli erano diffusi già nell\'antico Egitto, in Grecia e a Roma; in Europa ebbe grande fortuna nella musica popolare e nell\'Ottocento romantico.'],
        ['Čajkovskij lo usò nella danza araba e nella danza russa dello «Schiaccianoci».'],
        [('Pelle', 'una sola.'), ('Cornice', 'di legno, sottile.'), ('Cimbalini', 'piattini metallici nelle fessure.')])),
    'tamburo-a-cornice': (tamburo_a_cornice, V(
        ['Il tamburo a cornice è il tipo più antico e semplice di tamburo: una pelle tesa su un cerchio di legno largo e basso. Senza sonagli, lascia sentire solo la pelle.',
         'Se ne trovano di ogni misura, dal piccolo tamburello a mano a dischi larghi più di mezzo metro.'],
        ['Profondo e avvolgente al centro, più asciutto e acuto vicino al bordo; con la mano si ottengono infinite sfumature.'],
        ['Si tiene in verticale con una mano e si suona con le dita dell\'altra (e con quelle della mano che lo regge), alternando colpi al centro, sul bordo e colpi smorzati.'],
        ['Rappresentato già nei bassorilievi mesopotamici e nelle pitture egizie, era spesso suonato dalle donne nei riti e nelle feste.'],
        ['Molti tamburi a cornice si accordano scaldandoli: la pelle, asciugandosi, si tende.'],
        [('Pelle', 'tesa su un lato.'), ('Cornice', 'cerchio di legno largo e basso.')])),
    'tamburello-salentino': (tamburello_salentino, V(
        ['Il tamburello salentino (tamburreddhu) è un grande tamburo a cornice con numerosi cimbalini di latta. È lo strumento della pizzica e della taranta del Salento e, con forme simili, delle tammurriate campane.',
         'È grande e pesante: si tiene con una mano e si suona con l\'altra per ore, nelle feste che durano fino all\'alba.'],
        ['Un battito pieno e incalzante, con un tappeto di tintinnii metallici che riempie l\'aria.'],
        ['Si suona con la mano destra che colpisce in movimento rotatorio, alternando polso, dita e palmo; la mano sinistra regge lo strumento e lo inclina per variare il suono.'],
        ['Legato al tarantismo: si credeva che il morso della taranta si curasse ballando per giorni al ritmo dei tamburelli e dei violini.'],
        ['La «Notte della Taranta», a Melpignano, riunisce ogni estate migliaia di musicisti e ballerini.'],
        [('Pelle', 'di capra o pecora.'), ('Cornice', 'larga e robusta.'), ('Cimbalini', 'di latta, in molte coppie.')])),
    'bodhran': (bodhran, V(
        ['Il bodhrán è il tamburo a cornice irlandese: una pelle di capra tesa su un cerchio di legno largo, a volte con una o due barre incrociate sul retro.',
         'Si suona con una piccola bacchetta a doppia testa, il tipper.'],
        ['Profondo e caldo, con un\'altezza che cambia premendo la pelle dall\'interno con la mano.'],
        ['Si tiene verticale sul ginocchio; la mano interna preme la pelle per modulare il suono, quella esterna fa oscillare il tipper colpendo con entrambe le teste.'],
        ['Diffuso nelle campagne irlandesi, divenne protagonista della musica tradizionale dagli anni Sessanta del Novecento, con i gruppi del revival.'],
        ['In passato si usava anche per setacciare il grano: secondo alcuni il nome viene proprio da un utensile agricolo.'],
        [('Pelle', 'di capra.'), ('Cornice', 'di legno.'), ('Barre', 'incrociate sul retro (non sempre).'), ('Tipper', 'bacchetta a doppia testa.')])),
    'daf': (daf, V(
        ['Il daf è un grande tamburo a cornice persiano e curdo. All\'interno della cornice sono appesi decine di piccoli anelli metallici che frusciano a ogni colpo.',
         'È lo strumento della musica sufi e delle feste curde.'],
        ['Un colpo profondo avvolto da un fruscio metallico, quasi come pioggia.'],
        ['Si tiene con entrambe le mani, verticale; le dita colpiscono il centro e il bordo, e lo strumento si scuote per far vibrare gli anelli.'],
        ['Antichissimo, è citato nella poesia persiana medievale; i mistici sufi lo usavano nelle cerimonie di preghiera e danza.'],
        ['Molti suonatori di daf cantano mentre suonano: voce e tamburo si sostengono a vicenda nelle lunghe cerimonie.'],
        [('Pelle', 'sottile, tesa sulla cornice.'), ('Cornice', 'larga, di legno.'), ('Anelli', 'metallici, appesi all\'interno.')])),
    'riq': (riq, V(
        ['Il riq è un piccolo tamburo a cornice egiziano e arabo con cinque coppie di cimbalini pesanti e ben accordati. Ha una pelle sottile, spesso di pesce o di capra.',
         'È lo strumento ritmico principale dell\'orchestra araba classica (takht).'],
        ['Brillante e preciso: colpi della pelle chiari e un tintinnio metallico ricco ma controllato.'],
        ['Si tiene verticale; le dita di entrambe le mani colpiscono pelle e cimbalini con una tecnica molto raffinata, fatta di rulli, schiocchi e colpi smorzati.'],
        ['Discende dai tamburelli del mondo antico; la forma attuale si definì nella musica classica egiziana del Novecento.'],
        ['Un buon suonatore di riq sa far «parlare» i cimbalini separatamente dalla pelle, come se fossero due strumenti.'],
        [('Pelle', 'sottile.'), ('Cornice', 'di legno intarsiata.'), ('Cimbalini', 'cinque coppie di piattini pesanti.')])),
    'pandeiro': (pandeiro, V(
        ['Il pandeiro è il tamburello brasiliano: una pelle tesa da tiranti su una cornice con cimbalini metallici concavi.',
         'Con questo piccolo strumento un buon suonatore riesce a imitare un\'intera sezione ritmica.'],
        ['Colpi di pelle gravi e acuti, schiocchi e un tintinnio controllato.'],
        ['Si tiene con una mano e si suona con l\'altra alternando pollice, punta delle dita, palmo e tallone della mano, mentre la mano che lo regge lo fa oscillare.'],
        ['Arrivò in Brasile con i portoghesi ed è diventato lo strumento della samba, del choro e della capoeira.'],
        ['Nella roda di capoeira il pandeiro accompagna il berimbau e scandisce il gioco dei lottatori.'],
        [('Pelle', 'tesa da tiranti.'), ('Cornice', 'di legno.'), ('Cimbalini', 'concavi, in coppie.')])),
    'darbuka': (darbuka, V(
        ['La darbuka è un tamburo a calice del Medio Oriente e del Nord Africa: un corpo a forma di calice, di terracotta o metallo, con una sola pelle sulla bocca più larga.',
         'Si tiene sotto il braccio o sulla gamba, appoggiata di lato.'],
        ['Tre suoni principali: il «dum», grave, al centro; il «tek», secco e acuto, sul bordo; il «ka», con l\'altra mano. Ne nasce un dialogo vivacissimo.'],
        ['Si suona con le dita e il palmo. I ritmi tradizionali (maqsum, baladi, saidi) combinano dum e tek; i suonatori aggiungono rulli rapidissimi e schiocchi.'],
        ['Tamburi a calice di argilla erano in uso in Mesopotamia già migliaia di anni fa; oggi la darbuka accompagna la musica araba, turca e la danza orientale.'],
        ['I nomi dei suoni «dum» e «tek» si usano anche per insegnare i ritmi a voce, prima di suonarli.'],
        [('Pelle', 'una sola, tesa sulla bocca.'), ('Coppa', 'la parte larga, che risuona.'), ('Collo', 'stretto.'), ('Piede', 'aperto in basso.'), ('Bordo', 'dove nasce il «tek».')])),
    'djembe': (djembe, V(
        ['Il djembe è un tamburo a calice dell\'Africa occidentale, scavato in un unico tronco e coperto da una pelle di capra tesa da corde.',
         'Si suona in piedi, con lo strumento inclinato tra le gambe o appeso a una tracolla.'],
        ['Molto potente: colpi bassi profondi al centro, toni rotondi vicino al bordo e slap acuti e schioccanti.'],
        ['Si suona a mani nude. I tre colpi base (basso, tono, slap) si combinano in ritmi intrecciati con altri djembe e con i tamburi bassi (dundun).'],
        ['Nasce fra i popoli mandinka, nell\'area dell\'antico Impero del Mali, dove accompagnava cerimonie, feste e lavori collettivi.'],
        ['Secondo un detto, il nome viene da «tutti si riuniscano in pace»: il djembe chiama a raccolta il villaggio.'],
        [('Pelle', 'di capra.'), ('Corde', 'tese a rombi, regolano la tensione.'), ('Anelli', 'metallici, ancorano le corde.'), ('Corpo', 'scavato in un tronco.'), ('Piede', 'aperto.')])),
    'tabla': (tabla, V(
        ['La tabla è una coppia di tamburi dell\'India del Nord: il dayan, di legno, acuto e accordato su una nota precisa, e il bayan, di metallo, grave.',
         'Al centro di entrambe le pelli c\'è un disco nero (syahi), una pasta di ferro e riso applicata a strati, che dà il suono intonato e ricco di armonici.'],
        ['Straordinariamente vario: colpi squillanti e intonati, bassi che «cantano» cambiando altezza sotto la pressione del palmo, colpi secchi e smorzati.'],
        ['Si suona con le dita e il palmo. Ogni colpo ha un nome (bol: na, tin, ge, ka, dha…) e le sequenze si recitano a voce prima di suonarle.'],
        ['Si diffuse nel Settecento alla corte dei Moghul; oggi accompagna la musica classica hindustana, il canto e la danza kathak.'],
        ['Un brano di tabla può durare decine di minuti in un assolo improvvisato a partire da un ciclo ritmico (tala).'],
        [('Dayan', 'il tamburo acuto, di legno.'), ('Bayan', 'il tamburo grave, di metallo.'), ('Syahi', 'il disco nero al centro della pelle.'), ('Blocchetti', 'di legno per l\'accordatura.'), ('Anelli', 'cuscini su cui poggiano i tamburi.')])),
    'mridangam': (mridangam, V(
        ['Il mridangam è il tamburo dell\'India del Sud: un fusto di legno a botte con due pelli, una più piccola e acuta con il disco nero al centro, l\'altra più grande e grave.',
         'Si tiene orizzontale sulle gambe, seduti a terra.'],
        ['Suono intonato e ricchissimo: il lato acuto canta come una piccola campana, il grave rimbomba e cambia altezza.'],
        ['Si suona con le dita e il palmo di entrambe le mani. Come per la tabla, i colpi hanno nomi che si recitano (konnakol).'],
        ['È uno degli strumenti più antichi dell\'India: il nome viene da «mrid», argilla, perché un tempo il corpo era di terracotta.'],
        ['È considerato uno strumento sacro: secondo la mitologia lo suonava Nandi, il toro di Shiva.'],
        [('Pelle acuta', 'con il disco nero.'), ('Pelle grave', 'più grande.'), ('Fusto', 'di legno, a botte.'), ('Lacci', 'di cuoio, tendono le pelli.')])),
    'talking-drum': (talking_drum, V(
        ['Il tamburo parlante dell\'Africa occidentale ha la forma di una clessidra, con due pelli unite da decine di lacci di cuoio. Stringendo i lacci sotto il braccio, la pelle si tende e il suono sale.',
         'Così il tamburo può imitare le inflessioni delle lingue tonali, come lo yoruba.'],
        ['Un suono che sale e scende come una voce, con colpi brevi e glissati.'],
        ['Si tiene sotto l\'ascella e si colpisce con una bacchetta ricurva; il braccio stringe o allenta i lacci mentre si suona.'],
        ['Con questi tamburi si trasmettevano messaggi da un villaggio all\'altro, anche a chilometri di distanza.'],
        ['In lingua yoruba si chiama «dùndún»: i suonatori riescono a recitare proverbi e lodi che gli ascoltatori capiscono come parole.'],
        [('Pelle', 'una per estremità.'), ('Lacci', 'di cuoio, uniscono le due pelli.'), ('Fusto', 'a clessidra.'), ('Bacchetta', 'ricurva.')])),
    'ocean-drum': (ocean_drum, V(
        ['L\'ocean drum è un tamburo a cornice con due pelli, chiuso, che contiene migliaia di piccole sfere metalliche.',
         'Inclinandolo lentamente, le sfere rotolano sulla pelle e imitano il rumore delle onde.'],
        ['Un fruscio continuo che cresce e si ritira, proprio come la risacca.'],
        ['Si tiene orizzontale con due mani e si inclina dolcemente; ruotandolo o scuotendolo si cambiano intensità e carattere del suono.'],
        ['È uno strumento d\'effetto moderno, usato in orchestra, nei film e nella musicoterapia.'],
        ['Una delle pelli è spesso trasparente: si vedono le sfere correre come la spuma del mare.'],
        [('Pelle', 'una per lato.'), ('Sfere', 'metalliche, dentro il tamburo.'), ('Cornice', 'di legno.')])),
}
