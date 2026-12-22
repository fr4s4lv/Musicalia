"""Posizione di ogni battuta nella pagina del PDF.

homr lascia accanto a ogni nota un commento «imgpos: x, y» con il punto sull'immagine della
pagina. Da questi punti si ricava il riquadro di ogni battuta (larghezza della battuta, altezza
del suo sistema) e lo si scrive come attributo della battuta:

    <measure number="12" musicalia-pos="2,0.1234,0.3011,0.3567,0.4120">

cioè pagina del PDF (da 1), x0, y0, x1, y1 in frazioni della pagina. Così l'editor può mostrare
la battuta sul PDF originale e rileggerne il sistema. Gli attributi sconosciuti non disturbano
gli altri programmi che leggono il MusicXML.
"""
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

ATTR = 'musicalia-pos'
_PAGINA = re.compile(r'_(\d+)$')


def numero_pagina(percorso):
    """spartito.musicxml -> 1, spartito_1.musicxml -> 2 (homr numera così le pagine del PDF)."""
    base = os.path.splitext(os.path.basename(percorso))[0]
    m = _PAGINA.search(base)
    return int(m.group(1)) + 1 if m else 1


def _misure_immagine(percorso_xml):
    """Larghezza e altezza della pagina intera e spostamento del ritaglio (se la pagina è
    stata ritagliata prima della lettura, come su iPhone e iPad)."""
    base = os.path.splitext(percorso_xml)[0]
    info = base + '.pagina.json'
    if os.path.exists(info):
        with open(info, encoding='utf-8') as f:
            d = json.load(f)
        return d['w'], d['h'], d.get('scarto', [0, 0])
    try:
        import cv2
        im = cv2.imread(base + '.png', cv2.IMREAD_GRAYSCALE)
        if im is not None:
            return im.shape[1], im.shape[0], [0, 0]
    except Exception:  # noqa: BLE001
        pass
    return None


def annota_file(percorso_xml):
    """Scrive musicalia-pos sulle battute di una pagina letta da homr. Restituisce quante."""
    import testi
    misure = _misure_immagine(percorso_xml)
    if not misure:
        return 0
    w, h, (ox, oy) = misure
    battute = testi.battute_della_pagina(percorso_xml)
    # i punti sono sull'immagine ritagliata: si riportano sulla pagina intera
    battute = [[(x + ox, y + oy) for x, y in punti] for punti in battute]
    righe = testi.sistemi(battute, w)
    pagina = numero_pagina(percorso_xml)
    riquadri = {}
    for r in righe:
        # le note stanno dentro il rigo: un margine verticale lo prende tutto (anche le stanghette)
        alto = max(r['y1'] - r['y0'], h * 0.03)
        y0 = max(0.0, r["y0"] - alto * 0.12 - h * 0.01)
        y1 = min(float(h), r["y1"] + alto * 0.12 + h * 0.01)
        for b in r['battute']:
            riquadri[b['i']] = (b['da'], y0, b['a'], y1)
    if not riquadri:
        return 0
    albero = ET.parse(percorso_xml, parser=ET.XMLParser(target=ET.TreeBuilder(insert_comments=True)))
    n = 0
    for parte in albero.getroot().iter('part'):
        for i, mis in enumerate(parte.findall('measure')):
            if i in riquadri:
                x0, y0, x1, y1 = riquadri[i]
                mis.set(ATTR, f'{pagina},{x0 / w:.4f},{y0 / h:.4f},{x1 / w:.4f},{y1 / h:.4f}')
                n += 1
    albero.write(percorso_xml, encoding='UTF-8', xml_declaration=True)
    return n


def annota(percorsi):
    n = 0
    for p in percorsi:
        try:
            n += annota_file(p)
        except Exception as e:  # noqa: BLE001
            print(f'Posizioni delle battute non registrate ({os.path.basename(p)}): {e}', file=sys.stderr, flush=True)
    print(f'Posizioni delle battute registrate: {n}', file=sys.stderr, flush=True)
    return n
