#!/usr/bin/env python3
"""Aggiorna in assets/web/omr/omr.zip solo i moduli Python di Musicalia (senza riscaricare homr,
i modelli e Pyodide come fa prepara.py).

Uso: python3 tools/omr_web/aggiorna_moduli.py   (dalla cartella del progetto)
"""
import os
import zipfile

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.dirname(os.path.dirname(QUI))
ZIP = os.path.join(RADICE, 'assets', 'web', 'omr', 'omr.zip')
MODULI = ['correzione', 'pagine', 'testi', 'allineamento', 'rilettura', 'pulizia', 'posizioni', 'controllo', 'memoria', 'finitura']

nuovi = {f'{m}.py': os.path.join(RADICE, 'omr', f'{m}.py') for m in MODULI}
nuovi['musicalia_omr.py'] = os.path.join(QUI, 'pyodide_lib', 'musicalia_omr.py')
tmp = ZIP + '.nuovo'
with zipfile.ZipFile(ZIP) as vecchio, zipfile.ZipFile(tmp, 'w', zipfile.ZIP_DEFLATED) as z:
    for voce in vecchio.infolist():
        if voce.filename not in nuovi:
            z.writestr(voce, vecchio.read(voce.filename))
    for nome, percorso in nuovi.items():
        z.write(percorso, nome)
os.replace(tmp, ZIP)
print('omr.zip aggiornato:', ', '.join(sorted(nuovi)))
