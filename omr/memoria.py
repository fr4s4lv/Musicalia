"""Memoria delle correzioni.

Quando si salva la correzione di uno spartito letto da PDF, l'app confronta la lettura originale
con la versione corretta e ricorda le battute cambiate: «letta così» -> «giusta così». Alle letture
successive una battuta letta esattamente in uno di quei modi viene sostituita con la correzione
(e segnata con musicalia-memoria="1", perché l'editor la mostri da controllare).

La chiave di una battuta è il suo contenuto musicale, indipendente da come il file lo scrive:
le note come (rigo, istante, altezza, durata), in ordine. Lo stesso calcolo è in
lib/servizi/memoria.dart (deve dare la stessa stringa).
"""
import json
import os
import sys
import xml.etree.ElementTree as ET
from fractions import Fraction

MINIMO_NOTE = 4    # battute più povere sono troppo comuni per essere riconosciute con sicurezza


def _int(el, tag, pred=0):
    x = el.find(tag)
    try:
        return int(float(x.text)) if x is not None and x.text else pred
    except ValueError:
        return pred


def _altezza(nota):
    p = nota.find('pitch')
    if p is not None:
        return f"{p.findtext('step') or 'C'}{_int(p, 'alter', 0)}{_int(p, 'octave', 4)}"
    u = nota.find('unpitched')
    if u is not None:
        return f"u{u.findtext('display-step') or 'C'}{_int(u, 'display-octave', 4)}"
    return 'r'


def _q(x):
    return str(Fraction(x))


def contenuto(mis, div):
    """Note della battuta come «rigo|istante|altezza|durata», ordinate. Le pause contano."""
    voci = []
    pos, inizio = 0, 0
    for el in mis:
        if el.tag == 'backup':
            pos -= _int(el, 'duration', 0)
        elif el.tag == 'forward':
            pos += _int(el, 'duration', 0)
        elif el.tag == 'note':
            if el.find('grace') is not None:
                continue
            d = _int(el, 'duration', 0)
            if el.find('chord') is None:
                inizio = pos
                pos += d
            voci.append(f"{el.findtext('staff') or '1'}|{_q(Fraction(inizio, div))}|{_altezza(el)}|{_q(Fraction(d, div))}")
    return ' '.join(sorted(voci))


def _conta_note(chiave):
    return sum(1 for t in chiave.split(' ') if t and '|r|' not in t)


def carica(percorso):
    try:
        with open(percorso, encoding='utf-8') as f:
            d = json.load(f)
        return {v['k']: v for v in d.get('voci', []) if v.get('k') and v.get('xml')}
    except (OSError, ValueError):
        return {}


def _scala(el, fattore):
    for tag in ('note', 'backup', 'forward'):
        for x in el.iter(tag):
            d = x.find('duration')
            if d is not None and d.text:
                v = Fraction(int(float(d.text))) * fattore
                if v.denominator != 1:
                    return False
                d.text = str(int(v))
    return True


def applica_radice(radice, memoria):
    if not memoria:
        return 0
    n = 0
    for parte in radice.findall('part'):
        div = 1
        for mis in parte.findall('measure'):
            for a in mis.findall('attributes'):
                div = _int(a, 'divisions', div) or div
            k = contenuto(mis, div)
            voce = memoria.get(k)
            if not voce or _conta_note(k) < MINIMO_NOTE:
                continue
            try:
                nuovi = ET.fromstring(f"<m>{voce['xml']}</m>")
            except ET.ParseError:
                continue
            if not _scala(nuovi, Fraction(div, int(voce.get('div') or div))):
                continue
            tieni = [el for el in mis if el.tag in ('attributes', 'print')]
            for el in list(mis):
                mis.remove(el)
            for el in tieni:
                mis.append(el)
            for el in nuovi:
                if el.tag not in ('attributes', 'print'):
                    mis.append(el)
            mis.set('musicalia-memoria', '1')
            n += 1
    return n


def applica_file(percorso, memoria_file=None):
    memoria_file = memoria_file or os.environ.get('MUSICALIA_MEMORIA')
    if not memoria_file or not os.path.exists(memoria_file):
        return 0
    memoria = carica(memoria_file)
    if not memoria:
        return 0
    albero = ET.parse(percorso)
    n = applica_radice(albero.getroot(), memoria)
    if n:
        albero.write(percorso, encoding='UTF-8', xml_declaration=True)
    print(f'Battute corrette con la memoria delle correzioni: {n}', file=sys.stderr, flush=True)
    return n
