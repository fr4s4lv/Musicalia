#!/usr/bin/env python3
"""Genera assets/dati/archivio.json: catalogo dei brani di KernScores (formato Humdrum)
scaricabili gratuitamente da GitHub. L'app scarica ogni brano solo quando lo si apre.

Uso: python tools/catalogo_archivi.py
"""
import json, os, re, subprocess, tempfile, shutil

RADICE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

RACCOLTE = [
    # (proprietario/repository, nome della raccolta, genere)
    ('humdrum-tools/bach-wtc', 'Bach · Il clavicembalo ben temperato', 'Tastiera'),
    ('humdrum-tools/inventions', 'Bach · Invenzioni e sinfonie', 'Tastiera'),
    ('craigsapp/art-of-the-fugue', 'Bach · L\'arte della fuga', 'Tastiera'),
    ('craigsapp/bach-musical-offering', 'Bach · L\'offerta musicale', 'Musica da camera'),
    ('craigsapp/bach-370-chorales', 'Bach · 370 corali', 'Coro'),
    ('musedata/humdrum-bach-brandenburg', 'Bach · Concerti brandeburghesi', 'Orchestra'),
    ('craigsapp/scarlatti-keyboard-sonatas', 'Scarlatti · Sonate per tastiera', 'Tastiera'),
    ('musedata/humdrum-corelli', 'Corelli · Sonate a tre', 'Musica da camera'),
    ('musedata/vivaldi', 'Vivaldi · Sonate op. 1', 'Musica da camera'),
    ('craigsapp/haydn-piano-sonatas', 'Haydn · Sonate per pianoforte', 'Pianoforte'),
    ('musedata/humdrum-haydn-quartets', 'Haydn · Quartetti per archi', 'Archi'),
    ('craigsapp/mozart-piano-sonatas', 'Mozart · Sonate per pianoforte', 'Pianoforte'),
    ('musedata/humdrum-mozart-quartets', 'Mozart · Quartetti per archi', 'Archi'),
    ('craigsapp/beethoven-piano-sonatas', 'Beethoven · Sonate per pianoforte', 'Pianoforte'),
    ('craigsapp/beethoven-string-quartets', 'Beethoven · Quartetti per archi', 'Archi'),
    ('craigsapp/hummel-preludes', 'Hummel · Preludi', 'Pianoforte'),
    ('humdrum-tools/schubert-songs', 'Schubert · Lieder', 'Canto e pianoforte'),
    ('craigsapp/chopin-preludes', 'Chopin · Preludi op. 28', 'Pianoforte'),
    ('craigsapp/chopin-mazurkas', 'Chopin · Mazurche', 'Pianoforte'),
    ('humdrum-tools/foster-songs', 'Foster · Canzoni', 'Canto e pianoforte'),
    ('craigsapp/joplin', 'Joplin · Ragtime', 'Pianoforte'),
]


def campo(testo, chiave):
    m = re.search(rf'^!!!{chiave}[^:\n]*:[ \t]*(.*)$', testo, re.M)
    return re.sub(r'<[^>]+>', '', m.group(1)).strip() if m else ''


def nome_autore(s):
    s = re.sub(r'\s*\(.*?\)', '', s).strip()
    if ',' in s:
        cognome, nome = [x.strip() for x in s.split(',', 1)]
        return f'{nome} {cognome}'.strip()
    return s


def licenza(cartella):
    for f in ('LICENSE.txt', 'LICENSE', 'LICENSE.md', 'README.md'):
        p = os.path.join(cartella, f)
        if os.path.exists(p):
            t = open(p, encoding='utf-8', errors='ignore').read()
            m = re.search(r'(CC[ -]BY[A-Z\- ]*\d\.\d|Creative Commons[^\n.]*|Public Domain|CC0)', t, re.I)
            if m: return m.group(1).strip()
    return ''


def main():
    tmp = tempfile.mkdtemp()
    raccolte, brani = [], []
    try:
        for k, (repo, nome, genere) in enumerate(RACCOLTE):
            dest = os.path.join(tmp, str(k))
            r = subprocess.run(['git', 'clone', '-q', '--depth', '1', f'https://github.com/{repo}', dest])
            if r.returncode != 0:
                print('saltata', repo); continue
            ramo = subprocess.check_output(['git', '-C', dest, 'rev-parse', '--abbrev-ref', 'HEAD'], text=True).strip()
            lic = licenza(dest)
            n = 0
            for base, _, files in os.walk(dest):
                if '/.git' in base or 'reference-edition' in base: continue
                for f in sorted(files):
                    if not f.endswith('.krn'): continue
                    p = os.path.join(base, f)
                    testo = open(p, encoding='utf-8', errors='ignore').read()
                    titolo = campo(testo, 'OTL') or campo(testo, 'ONM') or campo(testo, 'OPS') or os.path.splitext(f)[0]
                    mov = campo(testo, 'OMV')
                    if re.fullmatch(r'\d+', mov): mov = f'mov. {mov}'
                    dett = [x for x in (campo(testo, 'OPS'), campo(testo, 'SCT'), mov, campo(testo, 'OMD')) if x]
                    if campo(testo, 'ONM') and not dett: dett.append(campo(testo, 'ONM'))
                    righi = testo.count('**kern')
                    lic_file = campo(testo, 'YEM')
                    brani.append({
                        'r': len(raccolte), 'f': os.path.relpath(p, dest).replace(os.sep, '/'),
                        't': titolo, 'a': nome_autore(campo(testo, 'COM')), 'd': ' · '.join(dett[:2]), 'p': righi,
                    })
                    n += 1
            raccolte.append({'repo': repo, 'ramo': ramo, 'nome': nome, 'genere': genere,
                             'licenza': lic or 'uso non commerciale con citazione della fonte', 'brani': n})
            print(f'{nome}: {n} brani ({lic or "licenza da verificare"})')
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    out = os.path.join(RADICE, 'assets', 'dati', 'archivio.json')
    json.dump({'fonte': 'KernScores (Craig Stuart Sapp, CCARH Stanford)', 'raccolte': raccolte, 'brani': brani},
              open(out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('Totale', len(brani), 'brani,', os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    main()
