"""Disegni dei legni, dei sassofoni e degli ottoni."""
from base import Disegno

CX = 200


def chiavi(d, x, y0, y1, n, lato=1, r=5.5, piene=False):
    for i in range(n):
        y = y0 + (y1 - y0) * i / max(1, n - 1)
        d.cerchio(x, y, r, sw=1.5, fill='pieno' if piene else 'tenue')
        d.linea(x + lato * r, y, x + lato * (r + 9), y + 4, sw=1.1)


def tubo(d, x, y0, y1, w0, w1, sw=2.2):
    d.path(f'M {x - w0:.1f} {y0:.1f} L {x - w1:.1f} {y1:.1f} L {x + w1:.1f} {y1:.1f} L {x + w0:.1f} {y0:.1f} Z', sw=sw, fill='tenue')


def flauto(lung=1.0, contralto=False):
    d = Disegno()
    y0, y1 = 20, 20 + 470 * lung
    w = 9 if not contralto else 12
    tubo(d, CX, y0, y1, w, w)
    d.linea(CX - w - 2, y0 + 105 * lung, CX + w + 2, y0 + 105 * lung, sw=1.6)       # giunzione testata
    d.linea(CX - w - 2, y1 - 70 * lung, CX + w + 2, y1 - 70 * lung, sw=1.6)          # giunzione trombino
    d.path(f'M {CX + w:.1f} {y0 + 40 * lung:.1f} C {CX + w + 14:.1f} {y0 + 36 * lung:.1f} {CX + w + 14:.1f} {y0 + 64 * lung:.1f} {CX + w:.1f} {y0 + 60 * lung:.1f}', sw=1.8, fill='tenue')  # piastra
    d.ellisse(CX + w + 4, y0 + 50 * lung, 3, 5, sw=1.2, fill='pieno')               # foro d'imboccatura
    d.cerchio(CX, y0 + 6, w, sw=1.6, fill='tenue')                                   # tappo
    chiavi(d, CX, y0 + 140 * lung, y1 - 90 * lung, 8 if lung > 0.6 else 6, r=w * 0.65)
    d.linea(CX - w - 3, y0 + 150 * lung, CX - w - 3, y1 - 100 * lung, sw=1.4)        # asse delle chiavi
    if lung > 0.6:
        chiavi(d, CX, y1 - 60 * lung, y1 - 12, 3, r=w * 0.55, piene=True)
    return d, dict(testata=(CX - w, y0 + 60 * lung), imboccatura=(CX + w + 8, y0 + 50 * lung), corpo=(CX - w, y0 + 260 * lung),
                   chiavi=(CX + 6, y0 + 200 * lung), asse=(CX - w - 3, y0 + 330 * lung), trombino=(CX + w, y1 - 35 * lung), tappo=(CX + w, y0 + 6))


def flauto_traverso():
    d, p = flauto()
    d.segno(1, *p['tappo'], 300, 20)
    d.segno(2, *p['imboccatura'], 300, 70)
    d.segno(3, *p['testata'], 100, 70)
    d.segno(4, *p['corpo'], 100, 260)
    d.segno(5, *p['chiavi'], 300, 220)
    d.segno(6, *p['asse'], 100, 340)
    d.segno(7, *p['trombino'], 300, 460)
    return d.svg()


def ottavino():
    d, p = flauto(lung=0.55)
    d.segno(1, *p['imboccatura'], 300, 60)
    d.segno(2, *p['testata'], 100, 60)
    d.segno(3, *p['corpo'], 100, 170)
    d.segno(4, *p['chiavi'], 300, 160)
    return d.svg()


def flauto_contralto():
    d, p = flauto(contralto=True)
    d.segno(1, *p['imboccatura'], 300, 70)
    d.segno(2, *p['testata'], 100, 70)
    d.segno(3, *p['corpo'], 100, 260)
    d.segno(4, *p['chiavi'], 300, 220)
    d.segno(5, *p['trombino'], 300, 460)
    return d.svg()


def flauto_dolce():
    d = Disegno()
    d.path('M 186 30 Q 200 20 214 30 L 216 120 L 213 420 Q 230 470 226 490 L 174 490 Q 170 470 187 420 L 184 120 Z', sw=2.4, fill='tenue')
    d.path('M 190 30 L 192 70 L 208 70 L 210 30', sw=1.2)                       # becco
    d.rett(192, 88, 16, 12, r=1, sw=1.8, fill='pieno')                              # finestra
    d.linea(186, 140, 214, 140, sw=1.4)
    d.linea(187, 400, 213, 400, sw=1.4)
    for i, y in enumerate((170, 200, 230, 265, 295, 325, 355)):
        d.cerchio(200, y, 5, sw=1.6, fill='pieno')
    d.cerchio(222, 190, 4, sw=1.4)                                                 # foro del pollice (dietro)
    d.segno(1, 200, 40, 300, 40)
    d.segno(2, 205, 94, 300, 100)
    d.segno(3, 214, 160, 300, 160)
    d.segno(4, 200, 265, 100, 265)
    d.segno(5, 222, 190, 300, 210)
    d.segno(6, 220, 460, 300, 460)
    return d.svg()


def ancia_doppia(d, x, y):
    d.path(f'M {x - 3:.1f} {y:.1f} L {x - 5:.1f} {y - 22:.1f} L {x + 5:.1f} {y - 22:.1f} L {x + 3:.1f} {y:.1f} Z', sw=1.6, fill='tenue')
    d.rett(x - 4, y, 8, 12, r=1, sw=1.4, fill='pieno')


def oboe(inglese=False):
    d = Disegno()
    top = 50
    fine = 470 if not inglese else 430
    if inglese:
        d.path(f'M {CX:.1f} {top + 10:.1f} C {CX:.1f} {top - 10:.1f} {CX - 30:.1f} {top - 15:.1f} {CX - 34:.1f} {top - 32:.1f}', sw=2.2)  # esse
        ancia_doppia(d, CX - 34, top - 32)
    else:
        ancia_doppia(d, CX, top)
    tubo(d, CX, top + 12, fine, 7, 13)
    d.linea(CX - 9, 200, CX + 9, 200, sw=1.4)
    d.linea(CX - 11, 340, CX + 11, 340, sw=1.4)
    if inglese:
        d.path(f'M {CX - 13:.1f} {fine:.1f} C {CX - 34:.1f} {fine + 10:.1f} {CX - 34:.1f} {fine + 50:.1f} {CX - 12:.1f} {fine + 60:.1f} L {CX + 12:.1f} {fine + 60:.1f} C {CX + 34:.1f} {fine + 50:.1f} {CX + 34:.1f} {fine + 10:.1f} {CX + 13:.1f} {fine:.1f}', sw=2.2, fill='tenue')  # campana a pera
    else:
        d.path(f'M {CX - 13:.1f} {fine:.1f} L {CX - 24:.1f} {fine + 30:.1f} L {CX + 24:.1f} {fine + 30:.1f} L {CX + 13:.1f} {fine:.1f}', sw=2.2, fill='tenue')
    chiavi(d, CX, 100, fine - 30, 10, r=4.5)
    for y in (120, 160, 260, 300):
        d.linea(CX - 12, y, CX - 18, y + 20, sw=1.2)
    d.segno(1, CX - (34 if inglese else 0), top - (40 if inglese else 18), 100, 30)
    if inglese:
        d.segno(2, CX - 14, top - 10, 300, 40)
    d.segno(3 if inglese else 2, CX + 8, 150, 300, 140)
    d.segno(4 if inglese else 3, CX - 10, 270, 100, 270)
    d.segno(5 if inglese else 4, CX, 200, 300, 220)
    d.segno(6 if inglese else 5, CX + 20, fine + 30, 300, fine + 20)
    return d.svg()


def bocchino_clarinetto(d, x, y):
    d.path(f'M {x - 9:.1f} {y + 40:.1f} L {x - 7:.1f} {y + 6:.1f} Q {x:.1f} {y - 4:.1f} {x + 7:.1f} {y + 6:.1f} L {x + 9:.1f} {y + 40:.1f} Z', sw=2, fill='pieno')
    d.path(f'M {x + 7:.1f} {y + 6:.1f} L {x + 10:.1f} {y + 34:.1f}', sw=2.4)       # ancia
    d.rett(x - 11, y + 22, 22, 9, r=2, sw=1.6, fill='tenue')                      # legatura


def clarinetto():
    d = Disegno()
    bocchino_clarinetto(d, CX, 20)
    d.rett(CX - 11, 60, 22, 34, r=5, sw=2, fill='tenue')                          # barilotto
    tubo(d, CX, 94, 400, 10, 11)
    d.linea(CX - 12, 250, CX + 12, 250, sw=1.6)
    d.path(f'M {CX - 11:.1f} 400 C {CX - 14:.1f} 440 {CX - 40:.1f} 480 {CX - 44:.1f} 500 L {CX + 44:.1f} 500 C {CX + 40:.1f} 480 {CX + 14:.1f} 440 {CX + 11:.1f} 400 Z', sw=2.2, fill='tenue')
    chiavi(d, CX, 120, 380, 9, r=4.5)
    for y in (130, 175, 220, 290, 340):
        d.linea(CX - 11, y, CX - 20, y + 18, sw=1.2)
    d.segno(1, CX + 10, 34, 300, 30)
    d.segno(2, CX - 11, 47, 100, 40)
    d.segno(3, CX + 11, 77, 300, 80)
    d.segno(4, CX - 10, 170, 100, 170)
    d.segno(5, CX + 6, 300, 300, 290)
    d.segno(6, CX + 30, 490, 300, 480)
    return d.svg()


def clarinetto_basso():
    d = Disegno()
    d.path(f'M {CX:.1f} 70 C {CX:.1f} 40 {CX - 30:.1f} 40 {CX - 40:.1f} 60', sw=3)   # collo curvo
    bocchino_clarinetto(d, CX - 50, 20)
    tubo(d, CX, 70, 400, 13, 14)
    d.path(f'M {CX - 14:.1f} 400 C {CX - 16:.1f} 450 {CX + 10:.1f} 470 {CX + 40:.1f} 450 L {CX + 60:.1f} 410 L {CX + 82:.1f} 418 L {CX + 60:.1f} 470 C {CX + 30:.1f} 500 {CX - 30:.1f} 490 {CX - 30:.1f} 450 Z', sw=2.2, fill='tenue')  # campana rivolta in su
    chiavi(d, CX, 110, 380, 10, r=5.5)
    d.linea(CX, 490, CX, 515, sw=2.4)                                              # puntale
    d.segno(1, CX - 42, 34, 100, 30)
    d.segno(2, CX - 18, 46, 300, 40)
    d.segno(3, CX + 8, 200, 300, 200)
    d.segno(4, CX + 68, 425, 330, 400)
    d.segno(5, CX, 505, 300, 505)
    return d.svg()


def fagotto(contro=False):
    d = Disegno()
    if not contro:
        # canna lunga e canna piccola affiancate, unite dal piede (stivale)
        d.rett(CX + 4, 40, 26, 360, r=4, sw=2.2, fill='tenue')                     # canna lunga con campana
        d.rett(CX - 26, 140, 26, 260, r=4, sw=2.2, fill='tenue')                   # ala (canna piccola)
        d.rett(CX - 30, 400, 64, 90, r=12, sw=2.4, fill='tenue')                   # piede
        d.path(f'M {CX - 14:.1f} 140 C {CX - 14:.1f} 90 {CX - 60:.1f} 80 {CX - 70:.1f} 104', sw=2.6)  # esse
        ancia_doppia(d, CX - 70, 104)
        chiavi(d, CX - 13, 200, 390, 6, lato=-1, r=4.5)
        chiavi(d, CX + 17, 300, 470, 4, r=4.5)
        d.ellisse(CX + 17, 40, 14, 4, sw=1.8)
        d.segno(1, CX - 70, 90, 90, 70)
        d.segno(2, CX - 40, 92, 90, 140)
        d.segno(3, CX - 13, 300, 90, 300)
        d.segno(4, CX + 30, 200, 310, 200)
        d.segno(5, CX + 30, 50, 310, 40)
        d.segno(6, CX + 34, 450, 310, 450)
        return d.svg()
    # controfagotto: tubo ripiegato più volte, campana rivolta in basso
    for i, x in enumerate((CX - 60, CX - 20, CX + 20, CX + 60)):
        d.rett(x - 10, 80, 20, 360, r=6, sw=2.2, fill='tenue')
    for x in (CX - 40, CX + 40):
        d.path(f'M {x - 30:.1f} 440 Q {x:.1f} 480 {x + 30:.1f} 440', sw=2.2)
    d.path(f'M {CX - 10:.1f} 80 Q {CX:.1f} 50 {CX + 10:.1f} 80', sw=2.2)
    d.path(f'M {CX + 50:.1f} 440 L {CX + 40:.1f} 500 L {CX + 82:.1f} 500 L {CX + 70:.1f} 440', sw=2.2, fill='tenue')
    d.path(f'M {CX - 60:.1f} 80 C {CX - 60:.1f} 40 {CX - 100:.1f} 40 {CX - 110:.1f} 60', sw=2.6)
    ancia_doppia(d, CX - 110, 60)
    chiavi(d, CX - 20, 150, 400, 6, r=4.5)
    d.linea(CX - 60, 440, CX - 60, 512, sw=2.4)
    d.segno(1, CX - 110, 46, 90, 40)
    d.segno(2, CX - 90, 46, 300, 30)
    d.segno(3, CX + 20, 200, 320, 200)
    d.segno(4, CX - 20, 300, 90, 300)
    d.segno(5, CX + 60, 495, 330, 480)
    d.segno(6, CX - 60, 500, 90, 500)
    return d.svg()


def sassofono(tipo):
    d = Disegno()
    if tipo == 'soprano':
        bocchino_clarinetto(d, CX, 20)
        d.path(f'M {CX - 8:.1f} 60 L {CX - 20:.1f} 440 C {CX - 40:.1f} 470 {CX - 50:.1f} 490 {CX - 52:.1f} 505 L {CX + 52:.1f} 505 C {CX + 50:.1f} 490 {CX + 40:.1f} 470 {CX + 20:.1f} 440 L {CX + 8:.1f} 60 Z', sw=2.2, fill='tenue')
        chiavi(d, CX, 110, 420, 9, r=6, lato=1)
        d.segno(1, CX + 10, 34, 300, 30)
        d.segno(2, CX - 11, 47, 100, 40)
        d.segno(3, CX + 10, 240, 300, 240)
        d.segno(4, CX - 15, 300, 100, 300)
        d.segno(5, CX + 40, 500, 300, 490)
        return d.svg()
    s = {'contralto': 1.0, 'tenore': 1.08, 'baritono': 1.12}[tipo]
    # collo
    if tipo == 'baritono':
        d.path('M 170 150 C 170 60 120 60 120 100 C 120 130 150 120 150 90', sw=4)
        bocchino_clarinetto(d, 150, 50)
    else:
        d.path(f'M {CX - 30:.1f} 140 C {CX - 30:.1f} 80 {CX - 50:.1f} 60 {CX - 80:.1f} 60', sw=4)
        bocchino_clarinetto(d, CX - 92, 22)
    # corpo conico, curva e campana
    d.path(f'M {CX - 40:.1f} 140 L {CX - 50 * s:.1f} 420 C {CX - 52 * s:.1f} 480 {CX + 10:.1f} 500 {CX + 40:.1f} 460 L {CX + 60:.1f} 380 '
           f'C {CX + 60:.1f} 360 {CX + 90 * s:.1f} 330 {CX + 100 * s:.1f} 320 L {CX + 30 * s:.1f} 320 C {CX + 30:.1f} 340 {CX + 20:.1f} 380 {CX + 10:.1f} 420 '
           f'C {CX:.1f} 445 {CX - 20:.1f} 440 {CX - 22:.1f} 420 L {CX - 20:.1f} 140 Z', sw=2.2, fill='tenue')
    d.ellisse(CX + 65 * s, 320, 35 * s, 7, sw=2)
    chiavi(d, CX - 32, 180, 400, 8, r=7, lato=1)
    for y in (220, 300, 360):
        d.linea(CX - 45, y, CX - 60, y + 14, sw=1.4)
    d.segno(1, CX - 82 if tipo != 'baritono' else 150, 36 if tipo != 'baritono' else 64, 60, 40)
    d.segno(2, CX - 55 if tipo != 'baritono' else 125, 70 if tipo != 'baritono' else 80, 300, 60)
    d.segno(3, CX - 25, 260, 320, 230)
    d.segno(4, CX - 46, 330, 70, 330)
    d.segno(5, CX + 10, 470, 300, 490)
    d.segno(6, CX + 70 * s, 322, 340, 280)
    return d.svg()


# -------------------------------------------------------------------------- ottoni
def bocchino_ottone(d, x, y, lato=-1):
    d.path(f'M {x:.1f} {y - 7:.1f} L {x + lato * 18:.1f} {y - 4:.1f} L {x + lato * 18:.1f} {y + 4:.1f} L {x:.1f} {y + 7:.1f} Z', sw=1.8, fill='tenue')
    d.path(f'M {x + lato * 18:.1f} {y - 9:.1f} Q {x + lato * 26:.1f} {y:.1f} {x + lato * 18:.1f} {y + 9:.1f}', sw=2)


def pistoni(d, xs, y, h=46, w=13):
    for x in xs:
        d.rett(x - w / 2, y, w, h, r=3, sw=2, fill='tenue')
        d.rett(x - w / 2 - 2, y - 10, w + 4, 8, r=2, sw=1.6, fill='pieno')
        d.linea(x, y + h, x, y + h + 8, sw=2)


def campana(d, x, y, r, direzione=1, lung=90):
    """Campana orizzontale che si apre verso destra (direzione 1) o sinistra."""
    d.path(f'M {x:.1f} {y - 8:.1f} C {x + direzione * lung * 0.6:.1f} {y - 10:.1f} {x + direzione * lung * 0.9:.1f} {y - r * 0.5:.1f} {x + direzione * lung:.1f} {y - r:.1f} '
           f'L {x + direzione * lung:.1f} {y + r:.1f} C {x + direzione * lung * 0.9:.1f} {y + r * 0.5:.1f} {x + direzione * lung * 0.6:.1f} {y + 10:.1f} {x:.1f} {y + 8:.1f} Z', sw=2.2, fill='tenue')
    d.ellisse(x + direzione * lung, y, 6, r, sw=1.8)


def tromba(tipo='tromba'):
    d = Disegno()
    y = 230
    lung_campana = {'tromba': 140, 'cornetta': 100, 'flicorno': 120}[tipo]
    r = {'tromba': 46, 'cornetta': 40, 'flicorno': 56}[tipo]
    # tubo principale con ritorte
    d.path(f'M 60 {y:.1f} L 180 {y:.1f}', sw=7)
    d.path(f'M 60 {y:.1f} L 180 {y:.1f}', sw=4.5)
    d.path(f'M 140 {y + 70:.1f} L 260 {y + 70:.1f} C 300 {y + 70:.1f} 300 {y:.1f} 260 {y:.1f} L 240 {y:.1f}', sw=7)
    d.path(f'M 100 {y + 70:.1f} C 50 {y + 70:.1f} 50 {y + 20:.1f} 90 {y + 20:.1f} L 150 {y + 20:.1f}', sw=6)   # pompa d'accordatura
    pistoni(d, (165, 195, 225), y - 10, h=96)
    bocchino_ottone(d, 60, y)
    campana(d, 240, y + 70, r, 1, lung_campana)
    if tipo == 'cornetta':
        d.path(f'M 120 {y + 110:.1f} C 90 {y + 110:.1f} 90 {y + 140:.1f} 120 {y + 140:.1f} L 200 {y + 140:.1f}', sw=5)
    d.segno(1, 45, y, 60, y - 80)
    d.segno(2, 120, y, 120, y - 120)
    d.segno(3, 195, y - 15, 200, y - 140)
    d.segno(4, 60, y + 45, 40, y + 140)
    d.segno(5, 240 + lung_campana, y + 70 - r + 10, 360, y - 40)
    d.segno(6, 200, y + 70, 220, y + 180)
    return d.svg()


def trombone():
    d = Disegno()
    # coulisse: due tubi paralleli fino alla curva
    d.path('M 40 220 L 330 220 Q 358 220 358 250 Q 358 280 330 280 L 130 280', sw=5)
    d.linea(130, 214, 130, 286, sw=3)          # tirante fisso
    d.linea(250, 214, 250, 286, sw=3)          # tirante della coulisse mobile
    bocchino_ottone(d, 40, 220)
    # sezione della campana: dal raccordo torna indietro, curva (pompa) e va verso la campana
    d.path('M 130 280 L 90 280 C 50 280 50 130 90 130 L 130 130', sw=5)
    campana(d, 130, 130, 50, 1, 160)
    d.segno(1, 40, 220, 40, 170)
    d.segno(2, 300, 220, 310, 170)
    d.segno(3, 250, 250, 250, 340)
    d.segno(4, 355, 250, 375, 320)
    d.segno(5, 58, 205, 30, 300)
    d.segno(6, 290, 110, 360, 60)
    return d.svg()


def corno():
    d = Disegno()
    cx, cy = 190, 260
    for rr in (120, 102, 84):
        d.cerchio(cx, cy, rr, sw=5 if rr == 120 else 3.5)
    d.cerchio(cx, cy, 120, sw=2.6)
    # valvole rotative
    for i, x in enumerate((150, 178, 206)):
        d.cerchio(x, cy - 4, 11, sw=2, fill='tenue')
        d.path(f'M {x - 6:.1f} {cy - 22:.1f} L {x + 6:.1f} {cy - 22:.1f} L {x:.1f} {cy - 36:.1f} Z', sw=1.4, fill='pieno')  # palette
    # bocchino
    d.path(f'M {cx - 60:.1f} {cy + 40:.1f} L 60 {cy + 110:.1f}', sw=4)
    bocchino_ottone(d, 60, cy + 110)
    # campana larga in basso a destra
    d.path(f'M {cx + 100:.1f} {cy + 60:.1f} C {cx + 120:.1f} {cy + 120:.1f} {cx + 140:.1f} {cy + 160:.1f} {cx + 180:.1f} {cy + 170:.1f} '
           f'L {cx + 100:.1f} {cy + 240:.1f} C {cx + 100:.1f} {cy + 190:.1f} {cx + 80:.1f} {cy + 140:.1f} {cx + 60:.1f} {cy + 100:.1f} Z', sw=2.2, fill='tenue')
    d.ellisse(cx + 140, cy + 205, 10, 52, sw=1.8)
    d.segno(1, 50, cy + 112, 40, cy + 60)
    d.segno(2, 120, cy + 70, 70, cy + 180)
    d.segno(3, 178, cy - 4, 180, 60)
    d.segno(4, 178, cy - 30, 300, 80)
    d.segno(5, cx + 120, cy - 30, 360, 200)
    d.segno(6, cx + 150, cy + 220, 360, 470)
    return d.svg()


def tuba(eufonio=False):
    d = Disegno()
    s = 0.85 if eufonio else 1.0
    cx = 200
    # corpo verticale con campana in alto
    d.path(f'M {cx - 40 * s:.1f} 470 L {cx - 30 * s:.1f} 160 C {cx - 40 * s:.1f} 110 {cx - 90 * s:.1f} 60 {cx - 110 * s:.1f} 40 L {cx + 110 * s:.1f} 40 '
           f'C {cx + 90 * s:.1f} 60 {cx + 40 * s:.1f} 110 {cx + 30 * s:.1f} 160 L {cx + 30 * s:.1f} 400', sw=2.4, fill='tenue')
    d.ellisse(cx, 40, 110 * s, 12, sw=2)
    d.path(f'M {cx - 40 * s:.1f} 470 C {cx - 40 * s:.1f} 505 {cx + 30 * s:.1f} 505 {cx + 30 * s:.1f} 470 L {cx + 30 * s:.1f} 400', sw=2.4)
    # pistoni
    pistoni(d, (cx + 55, cx + 77, cx + 99, cx + 121) if not eufonio else (cx + 55, cx + 77, cx + 99), 250, h=80, w=14)
    d.path(f'M {cx + 30 * s:.1f} 260 L {cx + 130:.1f} 260 M {cx + 30 * s:.1f} 340 L {cx + 130:.1f} 340', sw=5)
    d.path(f'M {cx - 40 * s:.1f} 350 C {cx - 110:.1f} 350 {cx - 110:.1f} 420 {cx - 40 * s:.1f} 420', sw=5)   # pompa
    d.path(f'M {cx + 55:.1f} 250 L {cx + 40:.1f} 200 L {cx + 90:.1f} 170', sw=4)
    bocchino_ottone(d, cx + 90, 170, lato=1)
    d.segno(1, cx + 112, 170, 350, 150)
    d.segno(2, cx + 66, 280, 350, 290)
    d.segno(3, cx - 100, 385, 60, 385)
    d.segno(4, cx, 300, 60, 260)
    d.segno(5, cx + 100 * s, 40, 350, 60)
    return d.svg()


DISEGNI = {
    'flauto': flauto_traverso, 'ottavino': ottavino, 'flauto-contralto': flauto_contralto, 'flauto-dolce': flauto_dolce,
    'oboe': oboe, 'corno-inglese': lambda: oboe(inglese=True), 'clarinetto': clarinetto, 'clarinetto-basso': clarinetto_basso,
    'fagotto': fagotto, 'controfagotto': lambda: fagotto(contro=True),
    'sax-soprano': lambda: sassofono('soprano'), 'sax-contralto': lambda: sassofono('contralto'),
    'sax-tenore': lambda: sassofono('tenore'), 'sax-baritono': lambda: sassofono('baritono'),
    'tromba': tromba, 'cornetta': lambda: tromba('cornetta'), 'flicorno': lambda: tromba('flicorno'),
    'trombone': trombone, 'corno': corno, 'tuba': tuba, 'eufonio': lambda: tuba(eufonio=True),
}
