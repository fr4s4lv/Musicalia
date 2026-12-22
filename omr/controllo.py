"""Controllo finale delle battute: correzione dei ritmi che non tornano quando la spiegazione è una sola.

Per ogni voce di ogni battuta si confronta la durata con il tempo in chiave. Se manca o avanza
una quantità che si spiega cambiando UNA sola nota in un modo tipico degli errori di lettura,
la si corregge:
  - punto di valore perso   (manca metà del valore di una nota senza punto);
  - punto di valore in più  (avanza un terzo del valore di una nota puntata);
  - figura sbagliata        (manca o avanza esattamente il valore di una nota: la nota vale il doppio
                             o la metà).
Se le spiegazioni possibili sono più d'una, non si tocca nulla: la battuta resta segnalata
nell'editor. Prima e ultima battuta non si toccano (possono essere un'anacrusi).
"""
import sys
import xml.etree.ElementTree as ET
from fractions import Fraction

TIPI = [('whole', Fraction(4)), ('half', Fraction(2)), ('quarter', Fraction(1)), ('eighth', Fraction(1, 2)),
        ('16th', Fraction(1, 4)), ('32nd', Fraction(1, 8)), ('64th', Fraction(1, 16))]
ORDINE = ['grace', 'cue', 'chord', 'pitch', 'unpitched', 'rest', 'duration', 'tie', 'instrument', 'footnote', 'level',
          'voice', 'type', 'dot', 'accidental', 'time-modification', 'stem', 'notehead', 'notehead-text', 'staff',
          'beam', 'notations', 'lyric', 'play', 'listen']


def _int(el, tag, pred=None):
    x = el.find(tag)
    try:
        return int(float(x.text)) if x is not None and x.text else pred
    except ValueError:
        return pred


def _figura(q):
    """(tipo, punti) per una durata in quarti senza gruppi irregolari, o None."""
    for tipo, base in TIPI:
        for punti, f in ((0, Fraction(1)), (1, Fraction(3, 2)), (2, Fraction(7, 4))):
            if base * f == q:
                return tipo, punti
    return None


def _metti(nota, tag, testo=None):
    el = ET.Element(tag)
    if testo is not None:
        el.text = testo
    figli = list(nota)
    pos = ORDINE.index(tag) if tag in ORDINE else len(ORDINE)
    for i, f in enumerate(figli):
        if f.tag in ORDINE and ORDINE.index(f.tag) > pos:
            nota.insert(i, el)
            return el
    nota.append(el)
    return el


def _cambia(gruppo, nuova_div, div):
    """Nuova durata (in divisioni) a una nota e alle note del suo accordo."""
    q = Fraction(nuova_div, div)
    fig = _figura(q)
    if not fig:
        return False
    tipo, punti = fig
    for n in gruppo:
        n.find('duration').text = str(nuova_div)
        t = n.find('type')
        if t is None:
            t = _metti(n, 'type')
        t.text = tipo
        for d in n.findall('dot'):
            n.remove(d)
        for _ in range(punti):
            _metti(n, 'dot')
    return True


def _voci(mis):
    """Note di ogni voce, raggruppate per accordo, e gli spostamenti (backup/forward) incontrati."""
    voci = {}
    for el in mis:
        if el.tag != 'note' or el.find('grace') is not None:
            continue
        k = (el.findtext('staff') or '1', el.findtext('voice') or '1')
        if el.find('chord') is not None and voci.get(k):
            voci[k][-1].append(el)
        else:
            voci.setdefault(k, []).append([el])
    return voci


def _posizioni_backup(mis):
    """Per ogni «backup»: la sua durata e la posizione da cui parte."""
    out, pos = [], 0
    for el in mis:
        if el.tag == 'backup':
            out.append((el, _int(el, 'duration', 0), pos))
            pos -= _int(el, 'duration', 0)
        elif el.tag == 'forward':
            pos += _int(el, 'duration', 0)
        elif el.tag == 'note' and el.find('grace') is None and el.find('chord') is None:
            pos += _int(el, 'duration', 0)
    return out


def _ricalcola_spostamenti(mis, prima):
    """Dopo aver cambiato una durata: i «backup» che tornavano a inizio battuta lo fanno ancora."""
    dopo = _posizioni_backup(mis)
    for (el, durata, pos), (_, _, pos_nuova) in zip(prima, dopo):
        if durata == pos and pos_nuova != pos:
            el.find('duration').text = str(pos_nuova)
            # la posizione dei backup seguenti dipende da questo: si ricalcola da capo
            return _ricalcola_spostamenti(mis, _posizioni_backup_con(mis, el, pos_nuova, prima))
    return None


def _posizioni_backup_con(mis, fatto, nuova, prima):
    vecchie = {id(el): (d, p) for el, d, p in prima}
    vecchie[id(fatto)] = (nuova, nuova)
    return [(el, vecchie.get(id(el), (d, p))[0], vecchie.get(id(el), (d, p))[1]) for el, d, p in _posizioni_backup(mis)]


def _candidati(gruppi, manca, div):
    """Modi di spiegare la differenza cambiando una sola nota. manca > 0: la voce è corta."""
    out = []
    for i, g in enumerate(gruppi):
        n = g[0]
        if n.find('time-modification') is not None:
            continue
        d = _int(n, 'duration', 0)
        if d <= 0:
            continue
        q = Fraction(d, div)
        punti = len(n.findall('dot'))
        if manca > 0:
            if punti == 0 and Fraction(manca, div) == q / 2:
                out.append((i, d + manca, 'punto perso'))
            if Fraction(manca, div) == q and _figura(q * 2):
                out.append((i, d * 2, 'figura doppia'))
        else:
            avanza = -manca
            if punti == 1 and Fraction(avanza, div) == q / 3:
                out.append((i, d - avanza, 'punto in più'))
            if Fraction(avanza, div) == q / 2 and _figura(q / 2):
                out.append((i, d // 2 if d % 2 == 0 else None, 'figura dimezzata'))
    return [c for c in out if c[1]]


def _scegli(gruppi, cand, div):
    """Una sola spiegazione, o una che il contesto rende chiara (ritmo puntato: lunga seguita da breve)."""
    if len(cand) == 1:
        return cand[0]
    perso = [c for c in cand if c[2] == 'punto perso']
    if perso:
        # croma + semicroma, semiminima + croma…: il punto va sulla nota seguita da una di metà valore
        buoni = []
        for c in perso:
            i = c[0]
            if i + 1 < len(gruppi):
                d, d2 = _int(gruppi[i][0], 'duration', 0), _int(gruppi[i + 1][0], 'duration', 0)
                if d2 * 2 == d:
                    buoni.append(c)
        if len(buoni) == 1:
            return buoni[0]
    return None


def correggi_radice(radice):
    corrette = 0
    for parte in radice.findall('part'):
        misure = parte.findall('measure')
        div, bt, un = 1, None, None
        for k, mis in enumerate(misure):
            for a in mis.findall('attributes'):
                div = _int(a, 'divisions', div) or div
                t = a.find('time')
                if t is not None:
                    bt, un = _int(t, 'beats', bt), _int(t, 'beat-type', un)
            if not (bt and un) or k == 0 or k == len(misure) - 1:
                continue
            attesa = Fraction(bt * 4 * div, un)
            if attesa.denominator != 1:
                continue
            attesa = int(attesa)
            voci = _voci(mis)
            if not voci:
                continue
            lunghezze = {kv: sum(_int(g[0], 'duration', 0) for g in gr) for kv, gr in voci.items()}
            # se nessuna voce è giusta, forse è il tempo (o la battuta) a essere sbagliato: non si tocca
            if not any(v == attesa for v in lunghezze.values()) and len(voci) > 1:
                continue
            cambiata = False
            prima = _posizioni_backup(mis)
            for kv, gruppi in voci.items():
                manca = attesa - lunghezze[kv]
                if manca == 0:
                    continue
                scelta = _scegli(gruppi, _candidati(gruppi, manca, div), div)
                if scelta and _cambia(gruppi[scelta[0]], scelta[1], div):
                    corrette += 1
                    cambiata = True
            if cambiata:
                _ricalcola_spostamenti(mis, prima)
    return corrette


def correggi_file(entrata, uscita=None):
    albero = ET.parse(entrata)
    n = correggi_radice(albero.getroot())
    if n:
        albero.write(uscita or entrata, encoding='UTF-8', xml_declaration=True)
    print(f'Ritmi corretti nel controllo finale: {n}', file=sys.stderr, flush=True)
    return n


if __name__ == '__main__':
    correggi_file(sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else None)
