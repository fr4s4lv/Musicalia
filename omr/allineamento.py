"""Correzione del ritmo con l'allineamento verticale.

Su una pagina di spartito, le note che stanno una sopra l'altra (mano destra e mano sinistra,
oppure due voci) suonano nello stesso istante. homr scrive la posizione di ogni nota
(commenti «imgpos» nel MusicXML della pagina). Quando in una battuta una voce ha la somma
delle durate sbagliata e un'altra voce invece torna, gli istanti della voce sbagliata si
ricostruiscono dalla posizione delle sue note rispetto alla voce giusta; da lì le durate.

Interviene solo se il risultato è pulito: istanti crescenti, durate scrivibili (con punto
o in terzina) e poche durate cambiate (oppure tutte uguali, come in un gruppo irregolare).
"""
import re
import xml.etree.ElementTree as ET
from fractions import Fraction
from collections import Counter

MOTIVI = Counter()  # perché una voce non è stata corretta (per le prove)

_IMGPOS = re.compile(r'imgpos:\s*(-?\d+),\s*(-?\d+)')
ORDINE_NOTA = ['grace', 'cue', 'chord', 'pitch', 'unpitched', 'rest', 'duration', 'tie', 'instrument',
               'footnote', 'level', 'voice', 'type', 'dot', 'accidental', 'time-modification', 'stem',
               'notehead', 'notehead-text', 'staff', 'beam', 'notations', 'lyric', 'play', 'listen']
TIPI = [('breve', Fraction(8)), ('whole', Fraction(4)), ('half', Fraction(2)), ('quarter', Fraction(1)),
        ('eighth', Fraction(1, 2)), ('16th', Fraction(1, 4)), ('32nd', Fraction(1, 8)), ('64th', Fraction(1, 16))]


def figura(q):
    """(tipo, punti, terzina) per una durata in semiminime, oppure None."""
    for terzina in (False, True):
        for tipo, base in TIPI:
            for punti, f in ((0, Fraction(1)), (1, Fraction(3, 2)), (2, Fraction(7, 4))):
                v = base * f * (Fraction(2, 3) if terzina else 1)
                if v == q:
                    return tipo, punti, terzina
    return None


def _posizione(nota):
    for c in nota:
        if c.tag is ET.Comment:
            m = _IMGPOS.search(c.text or '')
            if m:
                return int(m.group(1))
    return None


def _int(el, tag, pred=None):
    x = el.find(tag)
    try:
        return int(float(x.text)) if x is not None and x.text else pred
    except ValueError:
        return pred


def _inserisci_ordinato(nota, figlio):
    i_n = ORDINE_NOTA.index(figlio.tag)
    pos = len(nota)
    for i, f in enumerate(list(nota)):
        if isinstance(f.tag, str) and f.tag in ORDINE_NOTA and ORDINE_NOTA.index(f.tag) > i_n:
            pos = i
            break
    nota.insert(pos, figlio)


def _imposta(nota, durata_div, q):
    nota.find('duration').text = str(int(durata_div))
    f = figura(q)
    if not f:
        return
    tipo, punti, terzina = f
    t = nota.find('type')
    if t is None:
        t = ET.Element('type')
        _inserisci_ordinato(nota, t)
    t.text = tipo
    for d in nota.findall('dot'):
        nota.remove(d)
    for _ in range(punti):
        _inserisci_ordinato(nota, ET.Element('dot'))
    tm = nota.find('time-modification')
    if terzina and tm is None:
        tm = ET.Element('time-modification')
        ET.SubElement(tm, 'actual-notes').text = '3'
        ET.SubElement(tm, 'normal-notes').text = '2'
        _inserisci_ordinato(nota, tm)
    elif not terzina and tm is not None:
        nota.remove(tm)
        nots = nota.find('notations')
        if nots is not None:
            for tp in nots.findall('tuplet'):
                nots.remove(tp)


def _griglia(t, q):
    """Istante più vicino fra sedicesimi, terzine di crome e di semicrome, trentaduesimi."""
    migliori = []
    for passo, peso in ((Fraction(q, 4), 0), (Fraction(q, 3), 0.02), (Fraction(q, 6), 0.04), (Fraction(q, 8), 0.05)):
        k = round(t / passo)
        v = k * passo
        migliori.append((abs(float(v) - t) / q + peso, v))
    return min(migliori)[1]


def allinea_parte(parte):
    divisioni = None
    battiti, unita = _metro_presunto(parte)
    corrette = 0
    for mis in parte.findall('measure'):
        a = mis.find('attributes')
        if a is not None:
            divisioni = _int(a, 'divisions', divisioni)
            tm = a.find('time')
            if tm is not None:
                battiti = _int(tm, 'beats', battiti)
                unita = _int(tm, 'beat-type', unita)
        if not divisioni or not battiti or not unita:
            continue
        L = Fraction(battiti * 4 * divisioni, unita)
        q = divisioni

        # eventi per voce: [elemento principale, accordi, inizio, durata, x, pausa]
        voci = {}
        pos = 0
        ultimo = None
        abbellimenti = []  # note di grazia in attesa della nota a cui appartengono
        dopo = {}  # note di grazia in fondo alla battuta, dopo l'ultimo evento
        for el in list(mis):
            if el.tag == 'backup':
                pos -= _int(el, 'duration', 0)
            elif el.tag == 'forward':
                pos += _int(el, 'duration', 0)
            elif el.tag == 'note':
                if el.find('grace') is not None:
                    abbellimenti.append(el)
                    continue
                if el.find('chord') is not None and ultimo is not None:
                    ultimo[1].append(el)
                    if ultimo[4] is None:
                        ultimo[4] = _posizione(el)
                    continue
                d = _int(el, 'duration', 0)
                ev = [el, [], pos, d, _posizione(el), el.find('rest') is not None, abbellimenti]
                abbellimenti = []
                voci.setdefault((el.findtext('staff') or '1', el.findtext('voice') or '1'), []).append(ev)
                ultimo = ev
                pos += d
        if abbellimenti and ultimo is not None:
            dopo[id(ultimo)] = abbellimenti
        # --- voci sbagliate: per ciascuna, le correzioni tipiche; si sceglie la combinazione
        #     in cui le note che stanno sulla stessa verticale cadono nello stesso istante
        if any(e[4] is None for ev in voci.values() for e in ev if not e[5]):
            continue
        fini = {k: max(e[2] + e[3] for e in ev) for k, ev in voci.items()}
        if all(f == L for f in fini.values()):
            continue
        if len(set(fini.values())) == 1 and next(iter(fini.values())) < L:
            continue  # tutte le voci corte allo stesso modo: battuta incompleta (in levare o finale)
        tol = 14
        ordinate = {k: sorted(ev, key=lambda e: e[2]) for k, ev in voci.items()}
        cambiate_qui = False
        scelte = {}  # voce -> lista di (inizi, indice cambiato, nuova durata)
        x_fine = max(e[4] for ev in ordinate.values() for e in ev if e[4] is not None)
        for k, ev in ordinate.items():
            originali = [e[2] for e in ev]
            parziale = fini[k] < L and ev[-1][4] is not None and ev[-1][4] < x_fine - 3 * tol
            if fini[k] == L or parziale:
                scelte[k] = [(originali, None, None)]
                continue
            delta = L - fini[k]
            cand = []
            vuoti = [(i, originali[i] - (originali[i - 1] + ev[i - 1][3])) for i in range(1, len(ev))]
            vuoti = [(i, g) for i, g in vuoti if g > 0]
            if delta < 0:
                for i, g in vuoti:
                    if g == -delta:
                        cand.append((originali[:i] + [t - g for t in originali[i:]], None, 'tolto'))
                if len(vuoti) > 1 and sum(g for _, g in vuoti) == -delta:
                    inizi, spost, gmap = [], 0, dict(vuoti)
                    for i, t in enumerate(originali):
                        spost += gmap.get(i, 0)
                        inizi.append(t - spost)
                    cand.append((inizi, None, 'tolto'))
            elif delta > 0 and ev[-1][2] + ev[-1][3] == fini[k]:
                for i in range(1, len(ev)):
                    cand.append((originali[:i] + [t + delta for t in originali[i:]], None, 'aggiunto'))
            for i, e in enumerate(ev):
                nuova = e[3] + delta
                if nuova <= 0 or e[5] and False or figura(Fraction(nuova, q)) is None:
                    continue
                if Fraction(nuova, e[3]) not in (Fraction(3, 2), Fraction(2, 3), Fraction(2), Fraction(1, 2),
                                                 Fraction(4, 3), Fraction(3, 4), Fraction(3), Fraction(1, 3)):
                    continue
                cand.append((originali[:i + 1] + [t + delta for t in originali[i + 1:]], i, nuova))
            def valido(c):
                inizi, i, nuova = c
                durate = [nuova if (i is not None and j == i) else e[3] for j, e in enumerate(ev)]
                return (inizi[0] >= 0 and all(b > a for a, b in zip(inizi, inizi[1:]))
                        and all(t + d <= L for t, d in zip(inizi, durate)))
            cand = [c for c in cand if valido(c)]
            if not cand:
                MOTIVI['nessuna correzione possibile'] += 1
                break
            scelte[k] = cand
        else:
            def punteggio(combo):
                p = 0.0
                chiavi = list(combo)
                for a_i, a in enumerate(chiavi):
                    ev_a, inizi_a = ordinate[a], combo[a][0]
                    for b in chiavi[a_i + 1:]:
                        ev_b, inizi_b = ordinate[b], combo[b][0]
                        for e1, t1 in zip(ev_a, inizi_a):
                            if e1[5]:
                                continue
                            for e2, t2 in zip(ev_b, inizi_b):
                                if not e2[5] and abs(e1[4] - e2[4]) <= tol:
                                    p += 1 if t1 == t2 else -0.5
                return p

            import itertools
            chiavi = list(scelte)
            combinazioni = 1
            for k in chiavi:
                combinazioni *= len(scelte[k])
            if combinazioni > 4000:
                MOTIVI['troppe combinazioni'] += 1
                continue
            base = punteggio({k: ([e[2] for e in ordinate[k]], None, None) for k in chiavi})
            migliore = max((punteggio(dict(zip(chiavi, c))), c) for c in itertools.product(*[range(len(scelte[k])) for k in chiavi])
                           ) if False else None
            migliore = None
            for idx in itertools.product(*[range(len(scelte[k])) for k in chiavi]):
                combo = {k: scelte[k][i] for k, i in zip(chiavi, idx)}
                p = punteggio(combo)
                if migliore is None or p > migliore[0]:
                    migliore = (p, combo)
            sicura = all(c[2] in (None, 'tolto') and c[1] is None for c in migliore[1].values()) if migliore else False
            if migliore is None or migliore[0] < base or (migliore[0] == base and not sicura and base <= 0):
                MOTIVI['nessuna correzione convincente'] += 1
                continue
            cambiate_qui = False
            for k, (inizi, i, nuova) in migliore[1].items():
                ev = ordinate[k]
                if inizi == [e[2] for e in ev] and i is None:
                    continue
                for j, (e, t) in enumerate(zip(ev, inizi)):
                    e[2] = t
                    if i is not None and j == i:
                        e[3] = nuova
                        e.append(True)  # segno: durata cambiata
                voci[k] = ev
                MOTIVI['corretta'] += 1
                cambiate_qui = True
            if not cambiate_qui:
                continue
        if not cambiate_qui:
            continue
        corrette += 1
        # ricostruzione della battuta con i nuovi istanti
        testa = [el for el in mis if el.tag not in ('note', 'backup', 'forward', 'barline')]
        stanghette = [el for el in mis if el.tag == 'barline']
        grazie = {}
        for el in list(mis):
            mis.remove(el)
        for el in testa:
            mis.append(el)
        for b in stanghette:
            if b.get('location') == 'left':
                mis.append(b)
        pos = 0
        for chiave, ev in voci.items():
            if pos:
                bk = ET.SubElement(mis, 'backup')
                ET.SubElement(bk, 'duration').text = str(int(pos))
                pos = 0
            for e in ev:
                el, accordi, inizio, d = e[0], e[1], e[2], e[3]
                if inizio > pos:
                    fw = ET.SubElement(mis, 'forward')
                    ET.SubElement(fw, 'duration').text = str(int(inizio - pos))
                    pos = inizio
                for g in e[6]:
                    mis.append(g)
                if len(e) > 7:  # cambiata
                    for n in [el] + accordi:
                        _imposta(n, d, Fraction(d, q))
                mis.append(el)
                for c in accordi:
                    mis.append(c)
                for g in dopo.get(id(e), []):
                    mis.append(g)
                pos = inizio + d
        for b in stanghette:
            if b.get('location') != 'left':
                mis.append(b)
    return corrette


def _metro_presunto(parte):
    """Metro di una pagina senza indicazione di tempo (homr lo scrive solo dove è stampato):
    la lunghezza più frequente delle battute, in quarti, come (battiti, 4)."""
    divisioni, lunghezze = None, Counter()
    for mis in parte.findall('measure'):
        a = mis.find('attributes')
        if a is not None:
            divisioni = _int(a, 'divisions', divisioni)
        pos, fine = 0, 0
        for el in mis:
            if el.tag == 'backup':
                pos -= _int(el, 'duration', 0)
            elif el.tag == 'forward':
                pos += _int(el, 'duration', 0)
            elif el.tag == 'note' and el.find('chord') is None and el.find('grace') is None:
                pos += _int(el, 'duration', 0)
                fine = max(fine, pos)
        if divisioni and fine:
            lunghezze[Fraction(fine, divisioni)] += 1
    if not lunghezze:
        return None, None
    q, n = lunghezze.most_common(1)[0]
    if n * 2 < sum(lunghezze.values()) or q.denominator not in (1, 2):
        return None, None
    return (int(q), 4) if q.denominator == 1 else (int(q * 2), 8)


def dividi_battute(parte):
    """Divide le battute lunghe esattamente due o tre volte il metro: succede quando homr
    non vede una stanghetta, e le due battute ne diventano una sola (che poi suona sbagliata
    e sposta la numerazione). Si divide solo se tutte le voci hanno un attacco su ogni confine."""
    divisioni = None
    battiti, unita = _metro_presunto(parte)
    divise = 0
    for mis in list(parte.findall('measure')):
        a = mis.find('attributes')
        if a is not None:
            divisioni = _int(a, 'divisions', divisioni)
            tm = a.find('time')
            if tm is not None:
                battiti = _int(tm, 'beats', battiti)
                unita = _int(tm, 'beat-type', unita)
        if not divisioni or not battiti or not unita:
            continue
        L = Fraction(battiti * 4 * divisioni, unita)
        voci, ordine = {}, []
        pos, ultimo, grazie = 0, None, []
        altri_inizio, altri_fine = [], []
        visto_nota = False
        for el in list(mis):
            if el.tag == 'backup':
                pos -= _int(el, 'duration', 0)
            elif el.tag == 'forward':
                pos += _int(el, 'duration', 0)
            elif el.tag == 'note':
                visto_nota = True
                if el.find('grace') is not None:
                    grazie.append(el)
                    continue
                if el.find('chord') is not None and ultimo is not None:
                    ultimo[3].append(el)
                    continue
                k = (el.findtext('staff') or '1', el.findtext('voice') or '1')
                if k not in voci:
                    voci[k] = []
                    ordine.append(k)
                ev = [pos, _int(el, 'duration', 0), el, [], grazie]
                grazie = []
                voci[k].append(ev)
                ultimo = ev
                pos += ev[1]
            elif el.tag == 'barline' and el.get('location') != 'left':
                altri_fine.append(el)
            elif el.tag in ('attributes', 'print') or not visto_nota:
                altri_inizio.append(el)
            else:
                altri_inizio.append(el)  # indicazioni: restano all'inizio
        if not voci or grazie:
            continue
        fini = {e[0] + e[1] for ev in voci.values() for e in [ev[-1]]}
        if len(fini) != 1:
            continue
        fine = fini.pop()
        k_parti = fine / L if L else 0
        if k_parti not in (2, 3):
            continue
        confini = [L * j for j in range(1, int(k_parti))]
        if not all(all(any(e[0] == c for e in ev) for c in confini) for ev in voci.values()):
            continue
        # nuove battute
        nuove = []
        for j in range(int(k_parti)):
            m = ET.Element('measure', dict(mis.attrib))
            if j == 0:
                for el in altri_inizio:
                    m.append(el)
            inizio, fine_j = L * j, L * (j + 1)
            primo = True
            for k in ordine:
                evs = [e for e in voci[k] if inizio <= e[0] < fine_j]
                if not evs:
                    continue
                if not primo:
                    b = ET.SubElement(m, 'backup')
                    ET.SubElement(b, 'duration').text = str(int(L))
                primo = False
                t = inizio
                for e in evs:
                    if e[0] > t:
                        fw = ET.SubElement(m, 'forward')
                        ET.SubElement(fw, 'duration').text = str(int(e[0] - t))
                    for g in e[4]:
                        m.append(g)
                    m.append(e[2])
                    for c in e[3]:
                        m.append(c)
                    t = e[0] + e[1]
                if t < fine_j:
                    fw = ET.SubElement(m, 'forward')
                    ET.SubElement(fw, 'duration').text = str(int(fine_j - t))
            if j == int(k_parti) - 1:
                for el in altri_fine:
                    m.append(el)
            nuove.append(m)
        posto = list(parte).index(mis)
        parte.remove(mis)
        for j, m in enumerate(nuove):
            parte.insert(posto + j, m)
        divise += 1
    if divise:
        misure = parte.findall('measure')
        try:
            primo = int(misure[0].get('number', '1'))
        except ValueError:
            primo = 1
        for i, m in enumerate(misure):
            m.set('number', str(primo + i))
    return divise


def allinea_file(percorso, uscita=None):
    albero = ET.parse(percorso, parser=ET.XMLParser(target=ET.TreeBuilder(insert_comments=True)))
    for p in albero.getroot().findall('part'):
        n_div = dividi_battute(p)
        if n_div:
            MOTIVI['battute divise'] += n_div
    n = sum(allinea_parte(p) for p in albero.getroot().findall('part'))
    albero.write(uscita or percorso, encoding='UTF-8', xml_declaration=True)
    return n
