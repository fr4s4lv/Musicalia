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


def _risparmia_memoria():
    """La segmentazione elabora la pagina a riquadri: due alla volta invece di otto,
    per stare nella memoria di iPhone e iPad (i riquadri sono indipendenti: stesso risultato)."""
    from homr.segmentation import inference_segnet as seg
    if getattr(seg, '_musicalia', False):
        return
    originale = seg.inference

    async def inference(image_org, use_gpu_inference, batch_size, step_size, win_size):
        return await originale(image_org, use_gpu_inference, min(batch_size, 2), step_size, win_size)

    seg.inference = inference
    seg._musicalia = True


async def riconosci(percorsi, uscita):
    _risparmia_memoria()
    import pagine
    pagine.installa(homr_main)
    prepara_pagine(percorsi)
    cfg = homr_main.ProcessingConfig(False, False, False, False, -1, False, False, False, False)
    await homr_main.run_homr(list(percorsi), cfg, XmlGeneratorArguments(False, None, None))
    prodotto = os.path.splitext(percorsi[0])[0] + '.musicxml'
    import correzione
    n = correzione.correggi_file(prodotto, uscita)
    return n
