"""Confronto fra due motori di riconoscimento: homr e Audiveris.

I due motori lavorano in modo molto diverso (rete neurale il primo, regole e modelli
di simboli il secondo) e quindi sbagliano in punti diversi. La lettura di homr fa da
riferimento (porta i testi e le correzioni di Musicalia); per ogni battuta si tiene la
versione che torna con il tempo e somiglia di più al resto, con la stessa scelta usata
per la doppia lettura (rilettura.scegli). Se le due letture non hanno la stessa
struttura (parti o righi diversi) si tiene per intero quella più coerente.
"""
import copy
import os
import sys
import tempfile
from collections import Counter
import xml.etree.ElementTree as ET
import zipfile
from math import gcd

import rilettura


def _parser():
    return ET.XMLParser(target=ET.TreeBuilder(insert_comments=True))


def leggi_mxl(percorso, uscita):
    """Estrae il MusicXML da un file .mxl (compresso) o lo copia se è già XML."""
    if zipfile.is_zipfile(percorso):
        with zipfile.ZipFile(percorso) as z:
            radice = None
            if 'META-INF/container.xml' in z.namelist():
                c = ET.fromstring(z.read('META-INF/container.xml'))
                for rf in c.iter():
                    if rf.tag.endswith('rootfile') and rf.get('full-path'):
                        radice = rf.get('full-path')
                        break
            if radice is None:
                radice = next(n for n in z.namelist() if n.lower().endswith(('.xml', '.musicxml')) and not n.startswith('META-INF'))
            dati = z.read(radice)
    else:
        with open(percorso, 'rb') as f:
            dati = f.read()
    with open(uscita, 'wb') as f:
        f.write(dati)
    return uscita


def unisci_movimenti(percorsi, uscita):
    """Audiveris divide il libro in «movimenti» quando cambia l'impaginazione: si rimettono
    in fila le battute nello stesso file (se le parti coincidono)."""
    alberi = [ET.parse(p, parser=_parser()) for p in percorsi]
    primo = alberi[0].getroot()
    parti = primo.findall('part')
    for a in alberi[1:]:
        altre = a.getroot().findall('part')
        if len(altre) != len(parti):
            continue
        for p, q in zip(parti, altre):
            n = len(p.findall('measure'))
            for k, m in enumerate(q.findall('measure')):
                m.set('number', str(n + k + 1))
                p.append(m)
    pulisci_travi(primo)
    alberi[0].write(uscita, encoding='UTF-8', xml_declaration=True)
    return uscita


def normalizza_divisioni(radice):
    """Porta tutte le durate a un'unica unità (minimo comune multiplo delle divisioni)."""
    valori = {rilettura._int_testo(d.text, 1) or 1 for d in radice.iter('divisions')} or {1}
    comune = 1
    for v in valori:
        comune = comune * v // gcd(comune, v)
    for parte in radice.findall('part'):
        div = 1
        for mis in parte.findall('measure'):
            for el in mis:
                if el.tag == 'attributes':
                    d = el.find('divisions')
                    if d is not None and d.text:
                        div = rilettura._int_testo(d.text, 1) or 1
                        d.text = str(comune)
                elif el.tag in ('note', 'backup', 'forward'):
                    d = el.find('duration')
                    if d is not None and d.text:
                        d.text = str(int(round(float(d.text) * comune / div)))
    return comune


def pulisci_travi(radice):
    """Le travi vanno sulla prima nota di un accordo: ripetute sulle note «chord» Verovio
    apre travi dentro l'accordo e perde le note (Audiveris le ripete)."""
    for n in radice.iter('note'):
        if n.find('chord') is not None:
            for b in n.findall('beam'):
                n.remove(b)


def qualita(radice):
    """Quota di battute che tornano con il tempo, meno le battute lette due volte."""
    c = rilettura.coerenza(radice)
    if not c:
        return 0.0
    doppie = len(rilettura._doppioni(rilettura.note(radice)))
    return (sum(c) - doppie) / len(c)


def _struttura(radice):
    parti = radice.findall('part')
    return [max([rilettura._int_testo(s.text, 1) or 1 for s in p.iter('staves')] or [1]) for p in parti]


def _sostituisci(vecchia, nuova):
    tieni = [el for el in vecchia if el.tag in ('attributes', 'print')]
    for el in list(vecchia):
        vecchia.remove(el)
    for el in tieni:
        vecchia.append(el)
    for el in nuova:
        if el.tag not in ('attributes', 'print'):
            vecchia.append(copy.deepcopy(el))


def unisci(rh, ra):
    """Unisce nella lettura di homr (rh) le battute migliori di Audiveris (ra), già con le
    stesse divisioni. Restituisce (sostituite, aggiunte)."""
    nh, na = rilettura.note(rh), rilettura.note(ra)
    ch, ca = rilettura.coerenza(rh), rilettura.coerenza(ra)
    dh, da = rilettura._doppioni(nh), rilettura._doppioni(na)
    armh, arma = rilettura.armature(rh), rilettura.armature(ra)
    dominante = Counter(armh).most_common(1)[0][0] if armh else 0
    mappa = rilettura.allinea(nh, na)
    alt = lambda x: [h for _, h in sorted(x)]  # noqa: E731

    def eco(note, k):
        """Quanto la battuta k somiglia a una vicina della stessa lettura (battuta letta due volte)."""
        return max([rilettura._uguali_in_ordine(alt(note[k]), alt(note[q])) for q in (k - 1, k + 1) if 0 <= q < len(note)] or [0])

    parti_h, parti_a = rh.findall('part'), ra.findall('part')
    mis_h = [p.findall('measure') for p in parti_h]
    mis_a = [p.findall('measure') for p in parti_a]
    sostituite = unite = dubbie = 0
    for k, j in sorted(mappa.items()):
        if rilettura._f1(nh[k], na[j]) == 1:
            continue
        # tonalità: la battuta di Audiveris vale se ha la stessa armatura, o se homr qui ha
        # un'armatura diversa da quella del brano (letta male)
        if k < len(armh) and j < len(arma) and arma[j] != armh[k] and not (armh[k] != dominante and arma[j] == dominante):
            continue

        def valore(note, coer, doppie, arm, i, altra_note, altra_i):
            v = 4.0 * (coer[i] if i < len(coer) else 0)
            if i in doppie:
                v -= 4.0
            # quasi uguale alla battuta accanto mentre l'altra lettura qui ha altro: ripetizione sbagliata
            e, e2 = eco(note, i), eco(altra_note, altra_i)
            if e >= 0.85 and e - e2 >= 0.25:
                v -= 3.0
            if i < len(arm) and arm[i] != dominante:
                v -= 1.0
            return v

        vh = valore(nh, ch, dh, armh, k, na, j)
        va = valore(na, ca, da, arma, j, nh, k)
        if va > vh:
            for ip in range(len(parti_h)):
                if k < len(mis_h[ip]) and j < len(mis_a[ip]):
                    _sostituisci(mis_h[ip][k], mis_a[ip][j])
            sostituite += 1
    # nota per nota: dove le due letture tornano entrambe con il tempo ma non hanno le stesse note
    #  - se una contiene tutte le note dell'altra (accordi a cui il primo motore ha perso una nota)
    #    si tiene quella più completa;
    #  - altrimenti non si può sapere quale sia giusta: la battuta viene segnalata da controllare.
    nh2 = rilettura.note(rh)
    ch2 = rilettura.coerenza(rh)
    for k, j in sorted(mappa.items()):
        if k >= len(nh2) or j >= len(na):
            continue
        if not (k < len(ch2) and ch2[k] == 1 and j < len(ca) and ca[j] == 1):
            continue
        a, b = Counter(nh2[k]), Counter(na[j])
        if a == b:
            continue
        istanti_a, istanti_b = {t for t, _ in a}, {t for t, _ in b}
        if istanti_a == istanti_b and not (a - b) and (b - a):
            for ip in range(len(parti_h)):
                if k < len(mis_h[ip]) and j < len(mis_a[ip]):
                    _sostituisci(mis_h[ip][k], mis_a[ip][j])
            unite += 1
            continue
        if istanti_a == istanti_b and not (b - a):
            continue   # homr ha già tutte le note di Audiveris (e qualcuna in più)
        for ip in range(len(parti_h)):
            if k < len(mis_h[ip]):
                mis_h[ip][k].set('musicalia-dubbio', 'confronto')
        dubbie += 1
    # battute che homr ha perso: in Audiveris non hanno corrispondenza, fra due battute accoppiate
    inversa = {j: k for k, j in mappa.items()}
    aggiunte = 0
    for j in sorted(set(range(len(na))) - set(inversa), reverse=True):
        if j - 1 not in inversa or (j + 1 < len(na) and j + 1 not in inversa and j + 2 < len(na)):
            continue
        if (ca[j] if j < len(ca) else 0) < 1 or j in da or not na[j]:
            continue
        if eco(na, j) >= 0.95:
            continue
        k = inversa[j - 1]
        for ip in range(len(parti_h)):
            if k >= len(mis_h[ip]) or j >= len(mis_a[ip]):
                continue
            nuova = ET.Element('measure', dict(mis_a[ip][j].attrib))
            for el in mis_a[ip][j]:
                if el.tag not in ('attributes', 'print'):
                    nuova.append(copy.deepcopy(el))
            figli = list(parti_h[ip])
            parti_h[ip].insert(figli.index(mis_h[ip][k]) + 1, nuova)
        aggiunte += 1
    if aggiunte:
        for p in parti_h:
            for n, m in enumerate(p.findall('measure'), 1):
                m.set('number', str(n))
    return sostituite + unite, aggiunte, dubbie


def confronta(homr_xml, audiveris, uscita):
    """Scrive in «uscita» la lettura unita. Restituisce (battute cambiate, descrizione)."""
    tmp = tempfile.mkdtemp(prefix='musicalia-confronto-')
    a_xml = leggi_mxl(audiveris, os.path.join(tmp, 'audiveris.xml'))
    alb_h = ET.parse(homr_xml, parser=_parser())
    alb_a = ET.parse(a_xml, parser=_parser())
    rh, ra = alb_h.getroot(), alb_a.getroot()
    dh, da = normalizza_divisioni(rh), normalizza_divisioni(ra)
    comune = dh * da // gcd(dh, da)
    rilettura._scala_durate(rh, comune // dh)
    rilettura._scala_durate(ra, comune // da)
    qh, qa = qualita(rh), qualita(ra)
    if _struttura(rh) != _struttura(ra) or not ra.findall('part'):
        # strutture diverse: niente scelta battuta per battuta
        if qa > qh + 0.05:
            alb_a.write(uscita, encoding='UTF-8', xml_declaration=True)
            return -1, f'tenuta la lettura di Audiveris (coerenza {qa:.0%} contro {qh:.0%})'
        alb_h.write(uscita, encoding='UTF-8', xml_declaration=True)
        return 0, f'tenuta la lettura di homr (coerenza {qh:.0%} contro {qa:.0%})'
    sostituite, aggiunte, dubbie = unisci(rh, ra)
    pulisci_travi(rh)
    alb_h.write(uscita, encoding='UTF-8', xml_declaration=True)
    return sostituite + aggiunte, f'{sostituite} battute corrette e {aggiunte} aggiunte da Audiveris, {dubbie} da controllare (le due letture non concordano)'


if __name__ == '__main__':
    n, d = confronta(sys.argv[1], sys.argv[2], sys.argv[3])
    print(d)
