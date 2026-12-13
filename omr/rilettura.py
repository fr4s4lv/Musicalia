"""Lettura doppia o tripla delle pagine dubbie.

Dopo la prima lettura di una pagina si contano le battute in cui il ritmo non torna.
Se ce ne sono, la pagina viene riletta da immagini leggermente diverse (tratti più
spessi, tratti più sottili): il motore sbaglia in punti diversi, quindi per ogni battuta
si tiene la versione che torna con il tempo e che somiglia di più alle altre letture.

Sul banco di prova: Mozart 99,3% → 100%, pagine Chopin difficili 63,4% → 65,4%
(due letture), senza peggiorare le pagine già buone.
"""
import os
import sys
import xml.etree.ElementTree as ET
from collections import Counter
from fractions import Fraction
from math import gcd

VARIANTI = ['spesso', 'sottile']  # seconda e terza lettura
PESO_COERENZA = 4.0
letture = 1  # 1 = normale, 2 = accurata, 3 = massima

_PASSI = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def _avvisa(testo):
    print(testo, file=sys.stderr, flush=True)


def _int(el, tag, pred=None):
    x = el.find(tag)
    if x is None or not (x.text or '').strip():
        return pred
    try:
        return int(float(x.text))
    except ValueError:
        return pred


# ------------------------------------------------------------------ immagini

def immagine_variante(percorso, variante):
    import cv2
    import numpy as np
    im = cv2.imread(percorso)
    if im is None:
        return None
    nucleo = np.ones((2, 2), np.uint8)
    if variante == 'spesso':
        im = cv2.erode(im, nucleo)      # su fondo bianco: tratti neri più spessi
    elif variante == 'sottile':
        im = cv2.dilate(im, nucleo)
    base, est = os.path.splitext(percorso)
    uscita = f'{base}_{variante}{est}'
    cv2.imwrite(uscita, im)
    return uscita


# ------------------------------------------------------------------ battute

def _divisioni(radice):
    for d in radice.iter('divisions'):
        return _int_testo(d.text, 1)
    return 1


def _int_testo(t, pred):
    try:
        return int(float(t))
    except (TypeError, ValueError):
        return pred


def _parti(radice):
    return radice.findall('part')


def _metro(parte):
    """Lunghezza attesa di ogni battuta (in divisioni), dal tempo indicato o dal più frequente."""
    div = None
    bt = un = None
    out = []
    lunghezze = Counter()
    fini = []
    for mis in parte.findall('measure'):
        a = mis.find('attributes')
        if a is not None:
            div = _int(a, 'divisions', div)
            t = a.find('time')
            if t is not None:
                bt, un = _int(t, 'beats', bt), _int(t, 'beat-type', un)
        f = max(_fini_voci(mis).values(), default=0)
        fini.append(f)
        if f:
            lunghezze[f] += 1
        out.append(Fraction(bt * 4 * div, un) if (bt and un and div) else None)
    comune = lunghezze.most_common(1)[0][0] if lunghezze else None
    return [L if L is not None else comune for L in out]


def _fini_voci(mis):
    pos, fini = 0, {}
    for el in mis:
        if el.tag == 'backup':
            pos -= _int(el, 'duration', 0)
        elif el.tag == 'forward':
            pos += _int(el, 'duration', 0)
        elif el.tag == 'note' and el.find('grace') is None and el.find('chord') is None:
            pos += _int(el, 'duration', 0)
            k = (el.findtext('staff') or '1', el.findtext('voice') or '1')
            fini[k] = max(fini.get(k, 0), pos)
    return fini


def armature(radice):
    """Tonalità (quinte) in vigore a ogni battuta, dalla prima parte."""
    out, q = [], 0
    parti = _parti(radice)
    if not parti:
        return out
    for mis in parti[0].findall('measure'):
        for k in mis.iter('key'):
            q = _int(k, 'fifths', q)
        out.append(q)
    return out


def coerenza(radice):
    """Per ogni battuta (indice), la quota di voci che riempiono esattamente il metro."""
    per = {}
    for parte in _parti(radice):
        metri = _metro(parte)
        for k, mis in enumerate(parte.findall('measure')):
            L = metri[k]
            fini = _fini_voci(mis)
            a = per.setdefault(k, [0, 0])
            for f in fini.values():
                a[1] += 1
                a[0] += 1 if (L and f == L) else 0
    return [per[k][0] / per[k][1] if per[k][1] else 0.0 for k in sorted(per)]


def note(radice):
    """Per ogni battuta (indice), le note come (istante in quarti, altezza MIDI)."""
    per = {}
    for parte in _parti(radice):
        div = 1
        for k, mis in enumerate(parte.findall('measure')):
            a = mis.find('attributes')
            if a is not None:
                div = _int(a, 'divisions', div) or 1
            lista = per.setdefault(k, [])
            pos, inizio = 0, 0
            for el in mis:
                if el.tag == 'backup':
                    pos -= _int(el, 'duration', 0)
                elif el.tag == 'forward':
                    pos += _int(el, 'duration', 0)
                elif el.tag == 'note':
                    if el.find('grace') is not None:
                        continue
                    if el.find('chord') is None:
                        inizio = pos
                        pos += _int(el, 'duration', 0)
                    p = el.find('pitch')
                    if p is not None:
                        midi = 12 * (_int(p, 'octave', 4) + 1) + _PASSI.get(p.findtext('step'), 0) + (_int(p, 'alter', 0) or 0)
                        lista.append((round(Fraction(inizio, div) * 8) / 8, midi))
    return [per[k] for k in sorted(per)]


def _f1(a, b):
    if not a and not b:
        return 1.0
    ca, cb = Counter(a), Counter(b)
    c = sum((ca & cb).values())
    if not c:
        return 0.0
    p, r = c / sum(cb.values()), c / sum(ca.values())
    return 2 * p * r / (p + r)


def _uguali_in_ordine(a, b):
    """Somiglianza fra due sequenze di altezze (sottosequenza comune più lunga)."""
    if not a and not b:
        return 1.0
    if not a or not b:
        return 0.0
    prec = [0] * (len(b) + 1)
    for x in a:
        cor = [0]
        for j, y in enumerate(b):
            cor.append(prec[j] + 1 if x == y else max(prec[j + 1], cor[j]))
        prec = cor
    return 2 * prec[-1] / (len(a) + len(b))


def allinea(a, b):
    """Corrispondenza fra le battute di due letture (confronto delle altezze)."""
    n, m = len(a), len(b)
    INF = 1e9
    costo = [[INF] * (m + 1) for _ in range(n + 1)]
    da = [[None] * (m + 1) for _ in range(n + 1)]
    costo[0][0] = 0
    for i in range(n + 1):
        for j in range(m + 1):
            c = costo[i][j]
            if c >= INF:
                continue
            if i < n and j < m:
                x = c + 1 - _f1([h for _, h in a[i]], [h for _, h in b[j]])
                if x < costo[i + 1][j + 1]:
                    costo[i + 1][j + 1], da[i + 1][j + 1] = x, (i, j)
            if i < n and c + 1 < costo[i + 1][j]:
                costo[i + 1][j], da[i + 1][j] = c + 1, (i, j)
            if j < m and c + 1 < costo[i][j + 1]:
                costo[i][j + 1], da[i][j + 1] = c + 1, (i, j)
    coppie, i, j = {}, n, m
    while (i, j) != (0, 0):
        pi, pj = da[i][j]
        if pi == i - 1 and pj == j - 1:
            coppie[i - 1] = j - 1
        i, j = pi, pj
    return coppie


# ------------------------------------------------------------------ unione

def _scala_durate(radice, fattore):
    if fattore == 1:
        return
    for el in radice.iter():
        if el.tag in ('note', 'backup', 'forward'):
            d = el.find('duration')
            if d is not None and d.text:
                d.text = str(int(round(float(d.text) * fattore)))
        elif el.tag == 'divisions' and el.text:
            el.text = str(int(round(float(el.text) * fattore)))


def _divisioni_uniche(radice):
    valori = {_int_testo(d.text, 1) for d in radice.iter('divisions')}
    return valori.pop() if len(valori) == 1 else None


def scegli(percorsi, uscita):
    """Unisce più letture della stessa pagina (la prima è quella di riferimento).
    Restituisce il numero di battute prese da un'altra lettura."""
    parser = lambda: ET.XMLParser(target=ET.TreeBuilder(insert_comments=True))  # noqa: E731
    alberi = [ET.parse(p, parser=parser()) for p in percorsi]
    radici = [a.getroot() for a in alberi]
    rif = radici[0]
    n_parti = len(_parti(rif))
    righi = lambda r: [max([_int_testo(s.text, 1) for s in p.iter('staves')] or [1]) for p in _parti(r)]  # noqa: E731
    buone = [0] + [i for i in range(1, len(radici)) if len(_parti(radici[i])) == n_parti and righi(radici[i]) == righi(rif)]
    if len(buone) < 2:
        alberi[0].write(uscita, encoding='UTF-8', xml_declaration=True)
        return 0
    # stesse divisioni per tutte le letture
    divs = {i: _divisioni_uniche(radici[i]) for i in buone}
    if any(d is None for d in divs.values()):
        alberi[0].write(uscita, encoding='UTF-8', xml_declaration=True)
        return 0
    comune = 1
    for d in divs.values():
        comune = comune * d // gcd(comune, d)
    for i in buone:
        _scala_durate(radici[i], comune // divs[i])
    notes = {i: note(radici[i]) for i in buone}
    # le alterazioni delle note dipendono dall'armatura letta: si prende una battuta da
    # un'altra lettura solo se lì la tonalità letta è la stessa
    arm = {i: armature(radici[i]) for i in buone}
    coer = {i: coerenza(radici[i]) for i in buone}
    doppie = {i: _doppioni([n for n in note(radici[i])]) for i in buone}
    dominante = Counter(arm[0]).most_common(1)[0][0] if arm[0] else 0
    mappe = {0: {k: k for k in range(len(notes[0]))}}
    for i in buone[1:]:
        mappe[i] = allinea(notes[0], notes[i])
    parti = {i: _parti(radici[i]) for i in buone}
    misure = {i: [p.findall('measure') for p in parti[i]] for i in buone}
    prese = 0
    for k in range(len(notes[0])):
        def stessa_tonalita(i, j):
            if k >= len(arm[0]) or j >= len(arm[i]):
                return False
            if arm[i][j] == arm[0][k]:
                return True
            # la prima lettura ha sbagliato l'armatura qui (diversa da quella del resto della pagina)
            # e l'altra lettura ha quella giusta
            return arm[0][k] != dominante and arm[i][j] == dominante

        versioni = [(i, mappe[i][k]) for i in buone if k in mappe[i] and stessa_tonalita(i, mappe[i][k])]
        # una battuta di un'altra lettura vale solo se è davvero la stessa battuta: le stesse
        # altezze, in buona parte, nello stesso ordine (le battute di un tema ripetuto si somigliano)
        alt = lambda x: [h for _, h in sorted(x)]  # noqa: E731
        vicine = [alt(notes[0][q]) for q in (k - 1, k + 1) if 0 <= q < len(notes[0])]

        def stessa(i, j):
            if i == 0:
                return True
            c = alt(notes[i][j])
            qui = _uguali_in_ordine(alt(notes[0][k]), c)
            accanto = [_uguali_in_ordine(v, c) for v in vicine]
            # è quasi identica a una battuta vicina della prima lettura: è quella, non questa
            if any(x >= 0.95 and x > qui for x in accanto):
                return False
            # battuta della prima lettura del tutto sbagliata nel ritmo: si accetta l'altra lettura
            if (k < len(coer[0]) and coer[0][k] == 0) or k in doppie[0]:
                return True
            return qui >= 0.75 or all(qui > x for x in accanto)

        versioni = [(i, j) for i, j in versioni if stessa(i, j)]
        if len(versioni) < 2:
            continue

        def valore(v):
            i, j = v
            sostegno = sum(_f1(notes[i][j], notes[i2][j2]) for i2, j2 in versioni if (i2, j2) != v)
            c = coer[i][j] if j < len(coer[i]) else 0.0
            # una battuta identica a quella accanto è con ogni probabilità una ripetizione sbagliata
            doppia = -PESO_COERENZA if j in doppie[i] else 0.0
            # un'armatura diversa da quella della pagina è con ogni probabilità sbagliata
            fuori = -1.0 if j < len(arm[i]) and arm[i][j] != dominante else 0.0
            return (PESO_COERENZA * c + sostegno + doppia + fuori, i == 0)

        i, j = max(versioni, key=valore)
        if i == 0:
            continue
        # la battuta k di ogni parte del riferimento prende il contenuto della lettura i
        for ip in range(n_parti):
            if k >= len(misure[0][ip]) or j >= len(misure[i][ip]):
                break
            vecchia, nuova = misure[0][ip][k], misure[i][ip][j]
            tieni = [el for el in vecchia if el.tag in ('attributes', 'print')]
            for el in list(vecchia):
                vecchia.remove(el)
            for el in tieni:
                vecchia.append(el)
            for el in nuova:
                if el.tag not in ('attributes', 'print'):
                    vecchia.append(el)
        else:
            prese += 1
    alberi[0].write(uscita, encoding='UTF-8', xml_declaration=True)
    return prese


def _doppioni(notes):
    """Indici delle battute identiche alla precedente (il motore a volte legge due volte
    la stessa battuta e perde quella vera)."""
    out = set()
    for k in range(1, len(notes)):
        # stesse altezze nello stesso ordine (i valori possono essere letti diversi)
        a = [h for _, h in sorted(notes[k - 1])]
        if len(a) >= 6 and a == [h for _, h in sorted(notes[k])]:
            out.add(k - 1)
            out.add(k)
    return out


def dubbia(percorso_xml):
    """Battute sospette: ritmo che non torna (dopo l'allineamento), battute lette due
    volte, cambi d'armatura dentro la pagina (quasi sempre letture sbagliate)."""
    import shutil
    import tempfile
    try:
        import allineamento
        prova = os.path.join(tempfile.gettempdir(), 'musicalia-prova-ritmo.musicxml')
        shutil.copy(percorso_xml, prova)
        allineamento.allinea_file(prova)
        radice = ET.parse(prova).getroot()
    except Exception:  # noqa: BLE001
        radice = ET.parse(percorso_xml).getroot()
    n = sum(1 for c in coerenza(radice) if c < 1)
    n += len(_doppioni(note(radice)))
    arm = armature(radice)
    n += sum(1 for k in range(1, len(arm)) if arm[k] != arm[k - 1])
    return n


def _prepara_letture(xml_base, immagini):
    """Allinea ogni lettura su una copia: si sceglie fra versioni già corrette."""
    import shutil
    import allineamento
    copie = []
    for p in [xml_base] + immagini:
        c = p.replace('.musicxml', '.scelta.musicxml')
        shutil.copy(p, c)
        try:
            allineamento.allinea_file(c)
        except Exception:  # noqa: BLE001
            pass
        copie.append(c)
    return copie


def installa(homr_main):
    """Rilegge le pagine dubbie quando sono chieste più letture."""
    if getattr(homr_main, '_musicalia_rilettura', False):
        return
    import inspect
    originale = homr_main.process_image

    def varianti_da_fare(xml):
        if letture <= 1:
            return []
        n = dubbia(xml)
        if not n:
            _avvisa('Pagina senza battute dubbie: una lettura basta')
            return []
        return VARIANTI[:letture - 1]

    def concludi(xml, prodotti):
        if not prodotti:
            return xml
        copie = _prepara_letture(xml, prodotti)
        prese = scegli(copie, xml)
        _avvisa(f'Letture confrontate: {len(copie)}, battute prese dalle altre letture: {prese}')
        extra = []
        for p in prodotti:
            base = os.path.splitext(p)[0]
            extra += [base + '.png', base + '_teaser.png', base + '.jpg']
        for c in copie + prodotti + extra:
            try:
                os.remove(c)
            except OSError:
                pass
        return xml

    if inspect.iscoroutinefunction(originale):
        async def process_image(image_path, *a, **k):
            xml = await originale(image_path, *a, **k)
            prodotti = []
            for v in varianti_da_fare(xml):
                img = immagine_variante(image_path, v)
                if not img:
                    continue
                _avvisa(f'Rilettura della pagina ({v})')
                try:
                    prodotti.append(await originale(img, *a, **k))
                except Exception as e:  # noqa: BLE001
                    _avvisa(f'Rilettura non riuscita: {e}')
            return concludi(xml, prodotti)
    else:
        def process_image(image_path, *a, **k):
            xml = originale(image_path, *a, **k)
            prodotti = []
            for v in varianti_da_fare(xml):
                img = immagine_variante(image_path, v)
                if not img:
                    continue
                _avvisa(f'Rilettura della pagina ({v})')
                try:
                    prodotti.append(originale(img, *a, **k))
                except Exception as e:  # noqa: BLE001
                    _avvisa(f'Rilettura non riuscita: {e}')
            return concludi(xml, prodotti)

    homr_main.process_image = process_image
    homr_main._musicalia_rilettura = True
