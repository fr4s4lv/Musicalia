"""Correzione del ritmo sulle uscite di homr (MusicXML).

Quando una voce «trabocca» dalla battuta di un rapporto tipico dei gruppi irregolari
(3/2: terzine; 2 e 3: durate raddoppiate o triplicate), la si riporta alla durata giusta.
La correzione interviene solo nei casi chiari (almeno tre note e rapporto netto), così
non tocca le battute già giuste.
"""
import sys
import xml.etree.ElementTree as ET

RAPPORTI = (1.5, 2.0, 3.0)
TOLLERANZA = 0.06
MOLTIPLICATORE = 6  # rende intere le durate dopo divisioni per 1,5, 2 e 3

ORDINE_NOTA = ['grace', 'cue', 'chord', 'pitch', 'unpitched', 'rest', 'duration', 'tie', 'instrument',
               'footnote', 'level', 'voice', 'type', 'dot', 'accidental', 'time-modification', 'stem',
               'notehead', 'notehead-text', 'staff', 'beam', 'notations', 'lyric', 'play', 'listen']


def _intero(el, tag, predefinito=None):
    x = el.find(tag)
    try:
        return int(float(x.text)) if x is not None and x.text else predefinito
    except ValueError:
        return predefinito


def _metti_durata(el, valore):
    d = el.find('duration')
    if d is not None:
        d.text = str(int(round(valore)))


def _aggiungi_terzina(nota):
    if nota.find('time-modification') is not None:
        return
    tm = ET.Element('time-modification')
    ET.SubElement(tm, 'actual-notes').text = '3'
    ET.SubElement(tm, 'normal-notes').text = '2'
    figli = list(nota)
    pos = len(figli)
    dopo = ORDINE_NOTA.index('time-modification')
    for i, f in enumerate(figli):
        if f.tag in ORDINE_NOTA and ORDINE_NOTA.index(f.tag) > dopo:
            pos = i
            break
    nota.insert(pos, tm)


def correggi_parte(parte):
    # 1) durate intere moltiplicate, così le divisioni per 1,5, 2 e 3 restano intere
    for el in parte.iter():
        if el.tag in ('note', 'backup', 'forward'):
            d = el.find('duration')
            if d is not None and d.text:
                d.text = str(int(round(float(d.text) * MOLTIPLICATORE)))
        if el.tag == 'divisions' and el.text:
            el.text = str(int(round(float(el.text) * MOLTIPLICATORE)))

    divisioni, battiti, unita = None, None, None
    corrette = 0
    for mis in parte.findall('measure'):
        a = mis.find('attributes')
        if a is not None:
            divisioni = _intero(a, 'divisions', divisioni)
            t = a.find('time')
            if t is not None:
                battiti = _intero(t, 'beats', battiti)
                unita = _intero(t, 'beat-type', unita)
        if not divisioni or not battiti or not unita:
            continue
        L = battiti * 4 / unita * divisioni

        # 2) posizione di ogni nota, voce per voce
        eventi = []  # (elemento, voce, inizio, durata, accordo)
        pos = 0
        ultimo_inizio = 0
        for el in list(mis):
            if el.tag == 'backup':
                pos -= _intero(el, 'duration', 0)
            elif el.tag == 'forward':
                pos += _intero(el, 'duration', 0)
            elif el.tag == 'note':
                if el.find('grace') is not None:
                    eventi.append((el, el.findtext('voice') or '1', pos, 0, False, True))
                    continue
                d = _intero(el, 'duration', 0)
                accordo = el.find('chord') is not None
                inizio = ultimo_inizio if accordo else pos
                eventi.append((el, el.findtext('voice') or '1', inizio, d, accordo, False))
                if not accordo:
                    ultimo_inizio = pos
                    pos += d
        voci = {}
        for e in eventi:
            voci.setdefault(e[1], []).append(e)

        # 3) fattore di correzione per voce
        fattori = {}
        for v, ev in voci.items():
            principali = [e for e in ev if not e[4] and not e[5]]
            if len(principali) < 3:
                continue
            fine = max(e[2] + e[3] for e in principali)
            if fine <= L * 1.03:
                continue
            r = fine / L
            x = min(RAPPORTI, key=lambda a: abs(a - r))
            if abs(x - r) < TOLLERANZA:
                fattori[v] = x
        if not fattori:
            continue
        corrette += 1

        # 4) ricostruzione della battuta: prima gli elementi non musicali, poi le voci
        testa = [el for el in mis if el.tag not in ('note', 'backup', 'forward', 'barline')]
        stanghette = [el for el in mis if el.tag == 'barline']
        for el in list(mis):
            mis.remove(el)
        for el in testa:
            mis.append(el)
        for b in stanghette:
            if b.get('location') == 'left':
                mis.append(b)
        pos = 0
        for v, ev in voci.items():
            f = fattori.get(v, 1.0)
            if pos != 0:
                bk = ET.SubElement(mis, 'backup')
                ET.SubElement(bk, 'duration').text = str(int(round(pos)))
                pos = 0
            for el, _, inizio, d, accordo, grazia in ev:
                inizio_n = inizio / f
                if not accordo and not grazia and inizio_n > pos + 0.5:
                    fw = ET.SubElement(mis, 'forward')
                    ET.SubElement(fw, 'duration').text = str(int(round(inizio_n - pos)))
                    pos = inizio_n
                if not grazia:
                    _metti_durata(el, d / f)
                    if f == 1.5:
                        _aggiungi_terzina(el)
                mis.append(el)
                if not accordo and not grazia:
                    pos = inizio_n + d / f
        for b in stanghette:
            if b.get('location') != 'left':
                mis.append(b)
    return corrette


def correggi_file(entrata, uscita):
    albero = ET.parse(entrata)
    radice = albero.getroot()
    totale = 0
    for parte in radice.findall('part'):
        totale += correggi_parte(parte)
    albero.write(uscita, encoding='UTF-8', xml_declaration=True)
    return totale


if __name__ == '__main__':
    n = correggi_file(sys.argv[1], sys.argv[2])
    print(f'battute corrette: {n}')
