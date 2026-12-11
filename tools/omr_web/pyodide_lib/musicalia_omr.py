"""Riconoscimento degli spartiti dentro l'app (Pyodide): stesse fasi del programma
per Mac e Windows (homr + correzione del ritmo), con i modelli in onnxruntime-web."""
import os
import sys
import cv2

from homr.autocrop import autocrop
from homr import main as homr_main
from homr.music_xml_generator import XmlGeneratorArguments


def prepara_pagine(percorsi):
    """Le pagine arrivano da pdf.js: come in homr si ritaglia il foglio."""
    for p in percorsi:
        img = cv2.imread(p)
        if img is None:
            raise RuntimeError(f'pagina illeggibile: {p}')
        cv2.imwrite(p, autocrop(img))


async def riconosci(percorsi, uscita):
    prepara_pagine(percorsi)
    cfg = homr_main.ProcessingConfig(False, False, False, False, -1, False, False, False, False)
    await homr_main.run_homr(list(percorsi), cfg, XmlGeneratorArguments(False, None, None))
    prodotto = os.path.splitext(percorsi[0])[0] + '.musicxml'
    import correzione
    n = correzione.correggi_file(prodotto, uscita)
    return n
