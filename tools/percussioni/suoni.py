#!/usr/bin/env python3
"""Prepara i campioni delle percussioni in assets/suoni/percussioni e le voci di strumenti.json.

Serve una sola volta (i file prodotti fanno parte del progetto). Fonti, da scaricare prima:
  - FluidR3_GM.sf2 (licenza MIT; pacchetto Debian/Ubuntu «fluid-soundfont-gm»), con fluidsynth
  - VCSL, github.com/sgossner/VCSL (CC0), le cartelle citate in catalogo.py

Uso: python3 tools/percussioni/suoni.py SF2 CARTELLA_VCSL
Numeri dei campioni: set Standard = nota General MIDI (27–87, tutti: servono anche per
le parti di batteria degli spartiti), set Orchestra = 100 + nota, VCSL = 200, 201, …
"""
import json
import os
import subprocess
import sys
import tempfile

import mido

QUI = os.path.dirname(os.path.abspath(__file__))
RADICE = os.path.dirname(os.path.dirname(QUI))
sys.path.insert(0, QUI)
from catalogo import STRUMENTI  # noqa: E402

DEST = os.path.join(RADICE, 'assets', 'suoni', 'percussioni')
LUNGHI = ('roll', 'Roll', 'cresc', 'gong', 'Slow', 'long', 'asc', 'desc', 'random', 'Sus_', 'shake', 'Shake', 'bow', 'Stroke', 'Rub', 'Med', 'Fast', 'scrape')


def campioni_vcsl():
    tutti = []
    for s in STRUMENTI:
        for p in s['pezzi']:
            for c in p['colpi']:
                if c['s'].startswith('v:') and c['s'] not in tutti:
                    tutti.append(c['s'])
    return {v: 200 + i for i, v in enumerate(sorted(tutti))}


def numero(rif, vcsl):
    if rif.startswith('k:'):
        return int(rif[2:])
    if rif.startswith('o:'):
        return 100 + int(rif[2:])
    return vcsl[rif]


def converti(entrata, uscita, durata):
    """Taglia il silenzio iniziale, limita la durata, normalizza e salva in mp3 mono."""
    picco = subprocess.run(['ffmpeg', '-i', entrata, '-af', 'volumedetect', '-f', 'null', '-'],
                           capture_output=True, text=True).stderr
    mx = 0.0
    for r in picco.splitlines():
        if 'max_volume' in r:
            mx = float(r.split(':')[1].split()[0])
    guadagno = -2.0 - mx
    # prima si normalizza, poi si tolgono i silenzi (così anche i campioni piani restano interi)
    filtro = (f'volume={guadagno:.1f}dB,silenceremove=start_periods=1:start_threshold=-45dB,'
              f'silenceremove=stop_periods=-1:stop_duration=0.4:stop_threshold=-65dB,'
              f'atrim=0:{durata},afade=t=out:st={max(0.1, durata - 0.4)}:d=0.4')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', entrata, '-af', filtro, '-ac', '1', '-ar', '44100',
                    '-b:a', '96k', uscita], check=True)


def rendi_sf2(sf2, programma, nota, wav):
    mid = mido.MidiFile(ticks_per_beat=480)
    t = mido.MidiTrack()
    mid.tracks.append(t)
    t.append(mido.Message('program_change', channel=9, program=programma, time=0))
    t.append(mido.Message('note_on', channel=9, note=nota, velocity=100, time=0))
    t.append(mido.Message('note_off', channel=9, note=nota, velocity=0, time=480 * 12))
    fmid = wav[:-4] + '.mid'
    mid.save(fmid)
    subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.9', '-R', '0', '-C', '0', '-r', '44100', '-F', wav, sf2, fmid],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def main():
    sf2, vcsl_dir = sys.argv[1], sys.argv[2]
    vcsl = campioni_vcsl()
    os.makedirs(DEST, exist_ok=True)
    tmp = tempfile.mkdtemp()
    fatti = []
    usati_orch = sorted({int(c['s'][2:]) for s in STRUMENTI for p in s['pezzi'] for c in p['colpi'] if c['s'].startswith('o:')})
    for n in range(27, 88):
        w = os.path.join(tmp, f'k{n}.wav')
        rendi_sf2(sf2, 0, n, w)
        converti(w, os.path.join(DEST, f'{n}.mp3'), 4.5)
        fatti.append(n)
    for n in usati_orch:
        w = os.path.join(tmp, f'o{n}.wav')
        rendi_sf2(sf2, 48, n, w)
        converti(w, os.path.join(DEST, f'{100 + n}.mp3'), 4.5)
        fatti.append(100 + n)
    for rif, num in vcsl.items():
        orig = os.path.join(vcsl_dir, rif[2:])
        lungo = any(x in rif for x in LUNGHI)
        durata = 9.0 if 'Gong' in rif else (7.0 if lungo else 3.5)
        converti(orig, os.path.join(DEST, f'{num}.mp3'), durata)
        fatti.append(num)
    with open(os.path.join(DEST, 'indice.json'), 'w') as f:
        json.dump(sorted(fatti), f)
    with open(os.path.join(DEST, 'fonti.json'), 'w') as f:
        json.dump({str(v): k[2:] for k, v in vcsl.items()}, f, indent=1, ensure_ascii=False)

    # voci di strumenti.json
    p = os.path.join(RADICE, 'assets', 'dati', 'strumenti.json')
    dati = json.load(open(p, encoding='utf-8'))
    ids = {s['id'] for s in STRUMENTI}
    dati['strumenti'] = [s for s in dati['strumenti'] if s['id'] not in ids]
    for s in STRUMENTI:
        voce = {'id': s['id'], 'nome': s['nome'], 'classe': s['classe'], 'famiglia': s['famiglia'],
                'suono': 'percussioni', 'min': 0, 'max': 0, 'percussione': True}
        if s.get('senza_suono'):
            voce['senzaSuono'] = True
        if s.get('batteria'):
            voce['batteria'] = True
        voce['pezzi'] = [{k: v for k, v in pz.items() if k != 'colpi'} | {'colpi': [
            {k: (numero(v, vcsl) if k == 's' else v) for k, v in c.items()} for c in pz['colpi']]} for pz in s['pezzi']]
        if s.get('ritmo'):
            voce['ritmo'] = s['ritmo']
        dati['strumenti'].append(voce)
    with open(p, 'w', encoding='utf-8') as f:
        json.dump(dati, f, ensure_ascii=False, indent=1)
    print(len(fatti), 'campioni,', len(STRUMENTI), 'strumenti')


if __name__ == '__main__':
    main()
