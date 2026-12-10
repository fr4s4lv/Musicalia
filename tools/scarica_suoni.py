#!/usr/bin/env python3
"""Scarica i campioni degli strumenti in assets/suoni.

Fonte: github.com/gleitz/midi-js-soundfonts (FluidR3_GM, licenza MIT).
Per contenere il peso dell'app tiene una nota ogni terza minore
(Do, Mi bemolle, Sol bemolle, La): il motore audio ricava le note
intermedie trasponendo il campione più vicino.

Uso: python tools/scarica_suoni.py   (dalla cartella del progetto)
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DEST = os.path.join(RADICE, "assets", "suoni")
REPO = "https://github.com/gleitz/midi-js-soundfonts.git"
NOMI = {"C": 0, "Eb": 3, "Gb": 6, "A": 9}


def midi(nome):
    lettere = nome.rstrip("-0123456789")
    ottava = int(nome[len(lettere):])
    return 12 * (ottava + 1) + NOMI[lettere]


def main():
    with open(os.path.join(RADICE, "assets", "dati", "strumenti.json"), encoding="utf-8") as f:
        dati = json.load(f)
    suoni = sorted({s["suono"] for s in dati["strumenti"]})
    mancanti = [s for s in suoni if not os.path.exists(os.path.join(DEST, s, "indice.json"))]
    if not mancanti:
        print("Suoni già presenti.")
        return
    tmp = tempfile.mkdtemp()
    try:
        subprocess.check_call(["git", "clone", "--depth", "1", "--filter=blob:none", "--sparse", REPO, tmp])
        subprocess.check_call(["git", "-C", tmp, "sparse-checkout", "set", "--no-cone"]
                              + [f"/FluidR3_GM/{s}-mp3/" for s in mancanti])
        for s in mancanti:
            orig = os.path.join(tmp, "FluidR3_GM", f"{s}-mp3")
            if not os.path.isdir(orig):
                print(f"ATTENZIONE: suono {s} non trovato", file=sys.stderr)
                continue
            out = os.path.join(DEST, s)
            os.makedirs(out, exist_ok=True)
            note = []
            for nome_file in os.listdir(orig):
                nome = nome_file[:-4]
                lettere = nome.rstrip("-0123456789")
                if lettere in NOMI:
                    m = midi(nome)
                    shutil.copy(os.path.join(orig, nome_file), os.path.join(out, f"{m}.mp3"))
                    note.append(m)
            note.sort()
            with open(os.path.join(out, "indice.json"), "w") as f:
                json.dump(note, f)
            print(f"{s}: {len(note)} campioni")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
