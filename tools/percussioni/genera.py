#!/usr/bin/env python3
"""Disegni e schede dell'atlante per le percussioni senza altezza: assets/img/strumenti e assets/dati/atlante.

Uso: python3 tools/percussioni/genera.py [--anteprima]
"""
import json
import os
import subprocess
import sys

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.dirname(os.path.dirname(QUI))
sys.path.insert(0, QUI)
import atlante_idiofoni  # noqa: E402
import atlante_membranofoni  # noqa: E402
from catalogo import STRUMENTI  # noqa: E402

classe = {s['id']: s['classe'] for s in STRUMENTI}
for mod in (atlante_membranofoni, atlante_idiofoni):
    for id_, (disegno, voce) in mod.VOCI.items():
        svg = disegno()
        p = os.path.join(RADICE, 'assets', 'img', 'strumenti', f'{id_}.svg')
        open(p, 'w').write(svg)
        if '--anteprima' in sys.argv:
            os.makedirs('/tmp/anteprime', exist_ok=True)
            subprocess.run(['rsvg-convert', '-w', '260', '-b', '#FBF7EE', p, '-o', f'/tmp/anteprime/{id_}.png'], check=True)
        f = os.path.join(RADICE, 'assets', 'dati', 'atlante', f'{classe[id_]}.json')
        dati = json.load(open(f, encoding='utf-8'))
        dati[id_] = voce
        json.dump(dati, open(f, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
mancanti = [s['id'] for s in STRUMENTI if s['id'] not in atlante_membranofoni.VOCI and s['id'] not in atlante_idiofoni.VOCI]
print('schede:', len(atlante_membranofoni.VOCI) + len(atlante_idiofoni.VOCI), 'mancanti:', mancanti)
