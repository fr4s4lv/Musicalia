"""Scelta delle pagine da unire.

homr legge ogni pagina del PDF e poi le unisce, prendendo la prima pagina come modello
(numero di pentagrammi, strumenti). Copertine con un pentagramma disegnato, pagine di
presentazione o di indice producono «pagine» di poche note con una struttura diversa,
che rovinano tutto lo spartito. Qui si tengono solo le pagine di musica vera:
  - almeno 2 battute e 12 note;
  - lo stesso numero di pentagrammi per sistema della maggioranza delle note del brano.
"""
import sys
import xml.etree.ElementTree as ET
from collections import Counter


def _descrivi(percorso):
    radice = ET.parse(percorso).getroot()
    righi = 0
    battute = 0
    note = 0
    for parte in radice.iter('part'):
        n = 1
        for s in parte.iter('staves'):
            n = max(n, int(s.text or 1))
        righi += n
        battute = max(battute, len(parte.findall('measure')))
        note += sum(1 for x in parte.iter('note') if x.find('pitch') is not None)
    return righi, battute, note


def filtra(percorsi):
    info = {}
    for p in percorsi:
        try:
            info[p] = _descrivi(p)
        except Exception:  # noqa: BLE001
            info[p] = (0, 0, 0)
    musica = [p for p in percorsi if info[p][1] >= 2 and info[p][2] >= 12]
    if not musica:
        return list(percorsi)
    peso = Counter()
    for p in musica:
        peso[info[p][0]] += info[p][2]
    righi = peso.most_common(1)[0][0]
    scelte = [p for p in musica if info[p][0] == righi]
    for p in percorsi:
        if p not in scelte:
            r, b, n = info[p]
            print(f'Pagina esclusa (non sembra musica del brano: {r} righi, {b} battute, {n} note): {p}', file=sys.stderr, flush=True)
    return scelte or list(percorsi)


annotato = False


def allinea(percorsi):
    """Correzione del ritmo con le posizioni delle note, pagina per pagina (prima dell'unione)."""
    try:
        import allineamento
        n = sum(allineamento.allinea_file(p) for p in percorsi)
        print(f'Battute riallineate: {n}', file=sys.stderr, flush=True)
    except Exception as e:  # noqa: BLE001
        print('Allineamento non riuscito:', e, file=sys.stderr, flush=True)


def installa(homr_main):
    """Fa passare le pagine dal filtro prima che homr le unisca."""
    if getattr(homr_main, '_musicalia_pagine', False):
        return
    unisci = homr_main.process_concat

    def process_concat(percorsi, *a, **k):
        scelte = filtra(list(percorsi))
        allinea(scelte)
        try:
            import posizioni
            posizioni.annota(scelte)
        except Exception as e:  # noqa: BLE001
            print('Posizioni non registrate:', e, file=sys.stderr, flush=True)
        risultato = unisci(scelte, *a, **k)
        try:
            import testi
            from homr.relieur import get_file_list
            global annotato
            testi.annota(risultato[0], get_file_list(scelte))
            annotato = True
        except Exception as e:  # noqa: BLE001
            print('Testi non aggiunti:', e, file=sys.stderr, flush=True)
        return risultato

    homr_main.process_concat = process_concat
    homr_main._musicalia_pagine = True


def annota_pagina_singola(percorso_xml):
    """Con una sola pagina homr non unisce nulla: i testi si aggiungono qui."""
    global annotato
    if annotato or not percorso_xml:
        return
    allinea([percorso_xml])
    try:
        import posizioni
        posizioni.annota([percorso_xml])
    except Exception as e:  # noqa: BLE001
        print('Posizioni non registrate:', e, file=sys.stderr, flush=True)
    try:
        import testi
        import xml.etree.ElementTree as ET
        albero = ET.parse(percorso_xml, parser=ET.XMLParser(target=ET.TreeBuilder(insert_comments=True)))
        testi.annota(albero.getroot(), [percorso_xml])
        albero.write(percorso_xml, encoding='UTF-8', xml_declaration=True)
        annotato = True
    except Exception as e:  # noqa: BLE001
        print('Testi non aggiunti:', e, file=sys.stderr, flush=True)
