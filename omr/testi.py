"""Testi dello spartito: titolo, autore, indicazione di tempo e diciture espressive.

homr riconosce solo i simboli musicali. Le scritte le legge il sistema (Vision su iPad,
iPhone e Mac): ogni pagina arriva con un elenco di righe di testo e la loro posizione
(file <pagina>.ocr.json: [{"testo", "x", "y", "w", "h"}] in pixel dell'immagine originale).

Le note dei file MusicXML di ogni pagina portano la loro posizione sull'immagine
(commenti «imgpos» scritti da homr): da lì si ricava dove sta ogni battuta, e ogni scritta
viene attaccata alla battuta sotto (o accanto) a cui si trova.
"""
import json
import os
import re
import sys
import xml.etree.ElementTree as ET

# ---------------------------------------------------------------- vocabolario

TEMPI = {
    'grave': 40, 'largo': 50, 'larghetto': 63, 'lento': 52, 'adagio': 66, 'adagietto': 72,
    'andante': 80, 'andantino': 88, 'moderato': 108, 'allegretto': 112, 'allegro': 132,
    'vivace': 152, 'vivo': 160, 'presto': 176, 'prestissimo': 200, 'maestoso': 84,
    'tempo di minuetto': 112, 'tempo di menuetto': 112, 'tempo di valzer': 160, 'tempo di marcia': 112,
}
# cambi di tempo durante il brano: rapporto rispetto al tempo iniziale (None: torna al tempo iniziale)
CAMBI = [
    (r'\btempo\s*(i|1|primo)\b', None), (r'\ba\s+tempo\b', None), (r'^tempo\W*$', None),
    (r'\bmeno\s+mosso\b', 0.85), (r'\bpi[uù]\s+mosso\b', 1.15), (r'\bpi[uù]\s+lento\b', 0.85),
    (r'\bpi[uù]\s+(vivo|allegro|presto)\b', 1.15),
]
ESPRESSIONI = [
    'cresc', 'crescendo', 'decresc', 'decrescendo', 'dim', 'diminuendo', 'rit', 'ritard', 'ritardando',
    'riten', 'ritenuto', 'rall', 'rallentando', 'accel', 'accelerando', 'allarg', 'allargando', 'morendo',
    'smorzando', 'calando', 'perdendosi', 'stringendo', 'espr', 'espress', 'espressivo', 'cantabile',
    'cantando', 'dolce', 'dolciss', 'dolcissimo', 'legato', 'staccato', 'marcato', 'sempre', 'poco',
    'molto', 'meno', 'mosso', 'sotto', 'voce', 'brio', 'fuoco', 'grazioso', 'grandioso', 'leggiero',
    'leggero', 'tranquillo', 'agitato', 'animato', 'appassionato', 'simile', 'rubato', 'sostenuto',
    'tenuto', 'pesante', 'scherzando', 'giocoso', 'misterioso', 'lusingando', 'con', 'moto', 'tempo',
    'corda', 'corde', 'fine', 'capo', 'coda', 'trio', 'menuetto', 'minuetto', 'tema', 'var', 'cresc.',
] + list(TEMPI)
_PAROLA = re.compile(r"[A-Za-zÀ-ÿ]+")
_ESCLUDI = re.compile(r'(copyright|©|rights|reserved|printed|unauthori[sz]ed|infringe|international|'
                      r'company|edition|edizioni|verlag|ltd|inc\b|www\.|http|duration|durata|^\d+$)', re.I)


def _parole(t):
    return [w.lower() for w in _PAROLA.findall(t)]


def _musicale(t):
    """Una riga di testo è musicale se le sue parole vere sono quasi tutte del vocabolario."""
    parole = [w for w in _parole(t) if len(w) > 1 or w in ('a',)]
    if not parole:
        return False
    note = sum(1 for w in parole if w in ESPRESSIONI or w.rstrip('.') in ESPRESSIONI or w in ('a', 'e', 'di', 'il', 'la', 'ma', 'non', 'troppo', 'assai', 'più', 'piu', 'i'))
    return note >= max(1, round(len(parole) * 0.6)) and any(w in ESPRESSIONI for w in parole)


_DINAMICHE = {'p', 'pp', 'ppp', 'mp', 'mf', 'f', 'ff', 'fff', 'sf', 'sfz', 'fz', 'rf', 'rfz', 'fp'}


def _togli_spuri(t):
    """Toglie dinamiche e frammenti non musicali (segni letti come lettere) in testa e in coda."""
    parole = t.split()
    def spuria(w):
        nuda = re.sub(r'[^A-Za-zÀ-ÿ]', '', w).lower()
        return nuda in _DINAMICHE or (len(nuda) <= 3 and nuda not in ESPRESSIONI and nuda not in ('a', 'e', 'di', 'i', 'con', 'ma', 'non', 'più', 'piu') and not re.search(r'\d|°', w))
    while parole and spuria(parole[0]):
        parole.pop(0)
    while parole and spuria(parole[-1]) and not re.search(r'[.)°]$', parole[-1]):
        parole.pop()
    return ' '.join(parole)


def _pulisci(t):
    t = re.sub(r'\s+', ' ', t).strip()
    t = re.sub(r'^\s*[\[(|]?\s*\d{1,3}\s*[\])|]\s*', '', t)  # numeri di sezione nei riquadri
    t = re.sub(r'^[^A-Za-zÀ-ÿ(]+', '', t)
    t = re.sub(r'[^A-Za-zÀ-ÿ.)°º\d]+$', '', t)
    return t


def _metronomo(t):
    m = re.search(r'=\s*(\d{2,3})\b', t) or re.search(r'\b(\d{2,3})\s*\)', t) or re.search(r'M\.?\s*M\.?\s*(\d{2,3})', t)
    if m and 30 <= int(m.group(1)) <= 260:
        return int(m.group(1))
    return None


def _tempo_iniziale(t):
    """(dicitura, bpm) se la riga è un'indicazione di tempo."""
    basso = t.lower()
    nome = None
    for k in sorted(TEMPI, key=len, reverse=True):
        if re.search(r'\b' + re.escape(k) + r'\b', basso):
            nome = k
            break
    bpm = _metronomo(t)
    if nome is None and bpm is None:
        return None
    dicitura = _pulisci(re.split(r'[(\[]|[♩♪]|\s=\s*\d', t)[0]) if nome else ''
    return dicitura, bpm or (TEMPI[nome] if nome else None)


def _nome_proprio(t):
    t = _pulisci(t)
    if t.isupper():
        t = ' '.join(w.capitalize() if len(w) > 2 else w for w in t.split())
    return t


# ---------------------------------------------------------------- geometria delle battute

_IMGPOS = re.compile(r'imgpos:\s*(-?\d+),\s*(-?\d+)')


def battute_della_pagina(xml_path):
    """Per ogni battuta della pagina: i punti (x, y) delle sue note sull'immagine."""
    albero = ET.parse(xml_path, parser=ET.XMLParser(target=ET.TreeBuilder(insert_comments=True)))
    battute = []
    for parte in albero.getroot().iter('part'):
        for i, mis in enumerate(parte.findall('measure')):
            while len(battute) <= i:
                battute.append([])
            for nota in mis.iter('note'):
                for c in nota:
                    if c.tag is ET.Comment:
                        m = _IMGPOS.search(c.text or '')
                        if m:
                            battute[i].append((int(m.group(1)), int(m.group(2))))
    return battute


def sistemi(battute, larghezza):
    """Raggruppa le battute in sistemi (righe di musica) e calcola i confini di ciascuna."""
    righe = []
    prec_x = None
    for i, punti in enumerate(battute):
        if not punti:
            if righe:
                righe[-1]['battute'].append({'i': i, 'x0': None, 'x1': None})
            continue
        xs = [p[0] for p in punti]
        ys = [p[1] for p in punti]
        x0, x1 = min(xs), max(xs)
        if not righe or (prec_x is not None and x0 < prec_x - larghezza * 0.15):
            righe.append({'battute': [], 'y0': min(ys), 'y1': max(ys)})
        r = righe[-1]
        r['battute'].append({'i': i, 'x0': x0, 'x1': x1})
        r['y0'], r['y1'] = min(r['y0'], min(ys)), max(r['y1'], max(ys))
        prec_x = x1
    for r in righe:
        bb = [b for b in r['battute'] if b['x0'] is not None]
        for k, b in enumerate(bb):
            b['da'] = 0 if k == 0 else (bb[k - 1]['x1'] + b['x0']) / 2
            b['a'] = larghezza if k == len(bb) - 1 else (b['x1'] + bb[k + 1]['x0']) / 2
        r['battute'] = bb
    return [r for r in righe if r['battute']]


def _battuta_per(testo, righe):
    """Indice (sulla pagina) della battuta a cui appartiene una scritta."""
    if not righe:
        return None
    cy = testo['y'] + testo['h'] / 2
    altezza = max(r['y1'] - r['y0'] for r in righe) or 1

    def distanza(r):
        if r['y0'] <= cy <= r['y1']:
            return 0
        d = r['y0'] - cy if cy < r['y0'] else cy - r['y1']
        return d * (0.8 if cy < r['y0'] else 1.0)  # le scritte stanno di solito sopra il sistema

    r = min(righe, key=distanza)
    if distanza(r) > altezza * 0.9:
        return None
    x = testo['x'] + min(testo['w'] * 0.25, 40)
    for b in r['battute']:
        if b['da'] <= x < b['a']:
            return b['i']
    return r['battute'][-1]['i'] if x >= r['battute'][-1]['a'] else r['battute'][0]['i']


# ---------------------------------------------------------------- scrittura nel MusicXML

def _direzione(parole=None, bpm=None, metronomo=False, sopra=True):
    d = ET.Element('direction', placement='above' if sopra else 'below')
    if parole:
        dt = ET.SubElement(d, 'direction-type')
        w = ET.SubElement(dt, 'words')
        w.text = parole
        w.set('font-style', 'italic')
        if metronomo:
            w.set('font-weight', 'bold')
    if bpm and metronomo:
        dt = ET.SubElement(d, 'direction-type')
        mt = ET.SubElement(dt, 'metronome', parentheses='yes')
        ET.SubElement(mt, 'beat-unit').text = 'quarter'
        ET.SubElement(mt, 'per-minute').text = str(int(bpm))
    if bpm:
        ET.SubElement(d, 'sound', tempo=str(int(bpm)))
    if len(d) == 0:
        return None
    return d


def _inserisci(misura, direzione):
    # dopo gli attributi iniziali, prima delle note
    pos = 0
    for k, el in enumerate(list(misura)):
        if el.tag in ('attributes', 'print'):
            pos = k + 1
        elif el.tag in ('note', 'backup', 'forward'):
            break
    misura.insert(pos, direzione)


def leggi_con_sistema(base, testi_file, uscita_log=sys.stderr):
    """Su Mac e Windows le scritte le legge un piccolo programma di sistema (Vision sul Mac,
    il riconoscimento del testo di Windows), indicato dall'app in MUSICALIA_OCR (elenco JSON
    con il comando: l'immagine della pagina si aggiunge in fondo)."""
    comando = os.environ.get('MUSICALIA_OCR')
    immagine = next((base + e for e in ('.png', '.jpg', '.jpeg') if os.path.exists(base + e)), None)
    if not comando or not immagine:
        return
    try:
        import subprocess
        args = json.loads(comando) + [immagine]
        opzioni = {'creationflags': 0x08000000} if os.name == 'nt' else {}  # senza finestra su Windows
        r = subprocess.run(args, capture_output=True, timeout=120, **opzioni)
        d = json.loads(r.stdout.decode('utf-8', 'replace').strip() or '{}')
        if d.get('errore'):
            print('Lettura delle scritte:', d['errore'], file=uscita_log)
        with open(testi_file, 'w', encoding='utf-8') as f:
            righe = d.get('righe') or []
            if isinstance(righe, dict):
                righe = [righe]
            json.dump({'larghezza': d.get('larghezza', 2000), 'righe': righe}, f, ensure_ascii=False)
        print(f'Scritte lette: {len(righe)}', file=uscita_log, flush=True)
    except Exception as e:  # noqa: BLE001
        print('Scritte non lette:', e, file=uscita_log)


def annota(radice, pagine, uscita_log=sys.stderr):
    """Aggiunge i testi letti al MusicXML unito (radice) delle pagine scelte (file XML per pagina)."""
    parti = radice.findall('part')
    if not parti:
        return
    misure = parti[0].findall('measure')
    inizio = 0
    tempo = None  # bpm iniziale
    titolo = autore = None
    for n_pag, xml_path in enumerate(pagine):
        base = os.path.splitext(xml_path)[0]
        battute = battute_della_pagina(xml_path)
        testi_file = base + '.ocr.json'
        testi = []
        if not os.path.exists(testi_file):
            leggi_con_sistema(base, testi_file, uscita_log)
        if os.path.exists(testi_file):
            try:
                with open(testi_file, encoding='utf-8') as f:
                    d = json.load(f)
                ox, oy = d.get('scarto', [0, 0])
                larghezza = d.get('larghezza', 2000) - ox
                for t in d.get('righe', []):
                    if t.get('testo', '').strip():
                        testi.append({'testo': t['testo'].strip(), 'x': t['x'] - ox, 'y': t['y'] - oy, 'w': t['w'], 'h': t['h']})
            except Exception as e:  # noqa: BLE001
                print('Testi illeggibili:', e, file=uscita_log)
                larghezza = 2000
        else:
            larghezza = 2000
        righe = sistemi(battute, larghezza)
        if testi and righe:
            cima = righe[0]['y0']
            alt_sistema = max(r['y1'] - r['y0'] for r in righe)
            fondo = righe[-1]['y1'] + alt_sistema * 0.8
            usati = set()
            # intestazione: solo sulla prima pagina, sopra il primo sistema
            if n_pag == 0:
                sopra = [t for t in testi if t['y'] + t['h'] / 2 < cima and not _ESCLUDI.search(t['testo'])]
                testa = [t for t in sopra if t['y'] + t['h'] < cima - alt_sistema * 0.15]
                # tempo: la riga con dicitura di tempo più vicina al primo sistema
                for t in sorted(sopra, key=lambda t: -t['y']):
                    tt = _tempo_iniziale(t['testo'])
                    if tt and (tt[0] or tt[1]):
                        dicitura, bpm = tt
                        dicitura = _togli_spuri(dicitura) if dicitura else dicitura
                        tempo = bpm
                        d = _direzione(dicitura or None, bpm, metronomo=bool(_metronomo(t['testo'])))
                        if d is not None and misure:
                            _inserisci(misure[0], d)
                        usati.add(id(t))
                        print(f'Tempo: {dicitura} {bpm}', file=uscita_log)
                        break
                altri = [t for t in testa if id(t) not in usati and len(_parole(t['testo'])) > 0]
                centrali = [t for t in altri if abs(t['x'] + t['w'] / 2 - larghezza / 2) < larghezza * 0.22]
                if centrali:
                    tit = max(centrali, key=lambda t: t['h'])
                    titolo = _nome_proprio(tit['testo']) if tit['testo'].isupper() else _pulisci(tit['testo'])
                    usati.add(id(tit))
                destri = [t for t in altri if t['x'] > larghezza * 0.5 and id(t) not in usati]
                for t in sorted(destri, key=lambda t: t['y']):
                    testo = t['testo']
                    if re.search(r'\b(arr|arranged|arrangement|elab|trascr|transcr|rev|edited|ed\.|by)\b', testo, re.I):
                        continue
                    if re.fullmatch(r'[\s()\d\-–?.c]+', testo):
                        continue
                    if len(_parole(testo)) >= 1:
                        autore = _nome_proprio(testo)
                        break
            # diciture nel corso della pagina
            for t in testi:
                if id(t) in usati or _ESCLUDI.search(t['testo']):
                    continue
                if t['y'] < cima - alt_sistema * 0.9 or t['y'] > fondo:
                    continue
                testo = _togli_spuri(_pulisci(t['testo']))
                if not testo or not _musicale(testo):
                    continue
                i = _battuta_per(t, righe)
                if i is None or inizio + i >= len(misure):
                    continue
                bpm = None
                for regola, rapporto in CAMBI:
                    if re.search(regola, testo, re.I) and tempo:
                        bpm = tempo if rapporto is None else round(tempo * rapporto)
                        break
                nuovo = _tempo_iniziale(testo)
                if nuovo and nuovo[1] and _metronomo(testo):
                    bpm = nuovo[1]
                d = _direzione(testo, bpm)
                if d is not None:
                    _inserisci(misure[inizio + i], d)
                    print(f'Dicitura: «{testo}» battuta {inizio + i + 1}', file=uscita_log)
        inizio += len(battute)
    if titolo:
        w = radice.find('work')
        if w is None:
            w = ET.Element('work')
            radice.insert(0, w)
        wt = w.find('work-title')
        if wt is None:
            wt = ET.SubElement(w, 'work-title')
        wt.text = titolo
        print(f'Titolo: {titolo}', file=uscita_log)
    if autore:
        ide = radice.find('identification')
        if ide is None:
            ide = ET.Element('identification')
            radice.insert(1, ide)
        c = ET.Element('creator', type='composer')
        c.text = autore
        ide.insert(0, c)
        print(f'Autore: {autore}', file=uscita_log)
