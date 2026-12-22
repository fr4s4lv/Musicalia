"""Pulizia delle pagine prima della lettura.

Interviene solo dove serve, così le pagine già buone restano come sono:
  - bordi neri della scansione (fasce scure lungo i margini) -> bianco;
  - fondo irregolare (ombre, carta ingiallita, foto con luce non uniforme) -> fondo bianco uniforme;
  - pagina storta (più di 0,3°) -> raddrizzata usando le righe dei pentagrammi;
  - risoluzione bassa (righe del pentagramma troppo vicine) -> pagina ingrandita;
  - puntini isolati di sporco -> tolti (solo quelli più piccoli di un punto di staccato).
"""
import math
import sys

INTERLINEA_MINIMA = 14   # px fra due righe del pentagramma sotto cui si ingrandisce (a 300 dpi sono circa 20-26)
INTERLINEA_OBIETTIVO = 22


def _avvisa(t):
    print(t, file=sys.stderr, flush=True)


def interlinea(grigio):
    """Distanza tipica fra i centri di due righe del pentagramma: la somma più frequente di un
    tratto nero sottile e del bianco che lo segue, lungo molte colonne."""
    import numpy as np
    nero = grigio < 160
    alto, largo = nero.shape
    conta = np.zeros(300, int)
    for c in np.linspace(largo * 0.15, largo * 0.85, 60).astype(int):
        col = nero[:, c].astype(np.int8)
        cambi = np.flatnonzero(np.diff(col)) + 1
        tratti = np.diff(np.concatenate(([0], cambi, [alto])))
        primo_nero = bool(col[0])
        for k in range(len(tratti) - 1):
            e_nero = primo_nero == (k % 2 == 0)
            if e_nero and tratti[k] < tratti[k + 1] and tratti[k] <= 8:
                d = tratti[k] + tratti[k + 1]
                if 6 <= d < 300:
                    conta[d] += 1
    if conta.sum() < 80:
        return None
    return int(np.argmax(conta))


def bordi_neri(grigio):
    """Fasce scure attaccate ai margini (scansione oltre il foglio): diventano bianche."""
    import cv2
    import numpy as np
    alto, largo = grigio.shape
    scuro = (grigio < 90).astype(np.uint8)
    tolti = 0
    for lato in ('sinistra', 'destra', 'sopra', 'sotto'):
        if lato in ('sinistra', 'destra'):
            prof = scuro.mean(axis=0)
            idx = range(largo) if lato == 'sinistra' else range(largo - 1, -1, -1)
        else:
            prof = scuro.mean(axis=1)
            idx = range(alto) if lato == 'sopra' else range(alto - 1, -1, -1)
        n = 0
        for k in idx:
            if prof[k] > 0.6:     # colonna (o riga) quasi tutta nera: è bordo, non musica
                n += 1
            else:
                break
        if n >= 3:
            m = n + 4
            if lato == 'sinistra':
                grigio[:, :m] = 255
            elif lato == 'destra':
                grigio[:, largo - m:] = 255
            elif lato == 'sopra':
                grigio[:m, :] = 255
            else:
                grigio[alto - m:, :] = 255
            tolti += 1
    return tolti


def fondo_uniforme(grigio):
    """Toglie ombre e ingiallimenti dividendo per il fondo stimato. Ritorna True se l'ha fatto."""
    import cv2
    import numpy as np
    piccolo = cv2.resize(grigio, None, fx=0.125, fy=0.125, interpolation=cv2.INTER_AREA)
    fondo = cv2.dilate(piccolo, np.ones((9, 9), np.uint8))       # toglie le note: resta la carta
    fondo = cv2.medianBlur(fondo, 21)
    # fondo già bianco e uniforme: niente da fare
    p5, p95 = np.percentile(fondo, (5, 95))
    if p5 > 225 and p95 - p5 < 18:
        return False
    fondo = cv2.resize(fondo, (grigio.shape[1], grigio.shape[0]), interpolation=cv2.INTER_LINEAR).astype(np.float32)
    norm = np.clip(grigio.astype(np.float32) / np.maximum(fondo, 1) * 255.0, 0, 255)
    norm = cv2.GaussianBlur(norm, (0, 0), 0.7)          # smorza la grana della carta
    # contrasto: la carta diventa bianca piena, l'inchiostro nero pieno
    carta = float(np.percentile(norm, 55)) - 6           # la maggior parte della pagina è carta
    inchiostro = float(np.percentile(norm, 1.5))
    if carta - inchiostro > 40:
        norm = np.clip((norm - inchiostro) / (carta - inchiostro) * 255.0, 0, 255)
    grigio[:] = norm.astype(np.uint8)
    return True


def angolo(grigio):
    """Inclinazione delle righe dei pentagrammi, in gradi (positivo = in senso antiorario)."""
    import cv2
    import numpy as np
    nero = (grigio < 140).astype(np.uint8) * 255
    larghezza = grigio.shape[1]
    # solo i tratti orizzontali lunghi (le righe), non note e gambi
    nucleo = cv2.getStructuringElement(cv2.MORPH_RECT, (max(30, larghezza // 40), 1))
    righe = cv2.morphologyEx(nero, cv2.MORPH_OPEN, nucleo)
    linee = cv2.HoughLinesP(righe, 1, np.pi / 1800, threshold=200, minLineLength=larghezza // 6, maxLineGap=20)
    if linee is None or len(linee) < 5:
        return 0.0
    angoli = []
    for x1, y1, x2, y2 in linee.reshape(-1, 4):
        a = math.degrees(math.atan2(y2 - y1, x2 - x1))
        if abs(a) < 8:
            angoli.append(a)
    if len(angoli) < 5:
        return 0.0
    return -float(np.median(angoli))


def raddrizza(grigio, gradi):
    import cv2
    alto, largo = grigio.shape
    M = cv2.getRotationMatrix2D((largo / 2, alto / 2), -gradi, 1.0)
    return cv2.warpAffine(grigio, M, (largo, alto), flags=cv2.INTER_CUBIC, borderValue=255)


def puntini(grigio, inter):
    """Toglie le macchioline isolate più piccole di un punto di staccato."""
    import cv2
    import numpy as np
    nero = (grigio < 128).astype(np.uint8)
    n, etichette, stat, _ = cv2.connectedComponentsWithStats(nero, connectivity=8)
    soglia = max(2, int((inter * 0.12) ** 2))       # un punto di staccato è circa (interlinea/3)²
    piccoli = np.flatnonzero(stat[1:, cv2.CC_STAT_AREA] <= soglia) + 1
    if len(piccoli) == 0:
        return 0
    maschera = np.isin(etichette, piccoli)
    grigio[maschera] = 255
    return int(len(piccoli))


def pulisci(percorso, uscita=None):
    """Pulisce l'immagine della pagina (sul posto, se non si indica l'uscita). Ritorna le operazioni fatte."""
    import cv2
    im = cv2.imread(percorso, cv2.IMREAD_GRAYSCALE)
    if im is None:
        return []
    fatte = []
    if bordi_neri(im):
        fatte.append('bordi')
    a = angolo(im)          # prima del fondo: le righe si trovano meglio sull'immagine com'è
    if abs(a) > 0.3:
        im = raddrizza(im, a)
        fatte.append(f'raddrizzata {a:+.1f}°')
    if fondo_uniforme(im):
        fatte.append('fondo')
    inter = interlinea(im)
    if inter and inter < INTERLINEA_MINIMA:
        f = INTERLINEA_OBIETTIVO / inter
        im = cv2.resize(im, None, fx=f, fy=f, interpolation=cv2.INTER_CUBIC)
        fatte.append(f'ingrandita ×{f:.2f}')
        inter = INTERLINEA_OBIETTIVO
    if 'fondo' in fatte or 'bordi' in fatte:
        n = puntini(im, inter or 20)
        if n:
            fatte.append(f'{n} puntini')
    if fatte:
        cv2.imwrite(uscita or percorso, im)
    return fatte


def installa(homr_main):
    """Ogni pagina viene pulita prima che homr la legga (le riletture partono dalla pagina pulita)."""
    if getattr(homr_main, '_musicalia_pulizia', False):
        return
    import inspect
    originale = homr_main.process_image

    def prepara(percorso):
        try:
            f = pulisci(percorso)
            _avvisa(f'Pulizia della pagina: {", ".join(f) if f else "non serve"}')
        except Exception as e:  # noqa: BLE001
            _avvisa(f'Pulizia della pagina non riuscita: {e}')

    if inspect.iscoroutinefunction(originale):
        async def process_image(image_path, *a, **k):
            prepara(image_path)
            return await originale(image_path, *a, **k)
    else:
        def process_image(image_path, *a, **k):
            prepara(image_path)
            return originale(image_path, *a, **k)

    homr_main.process_image = process_image
    homr_main._musicalia_pulizia = True
