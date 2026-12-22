// Musicalia — modello di partitura, conversione in MEI e MusicXML
'use strict';
(function (radice) {

  const TPQ = 96; // tick per semiminima
  const PASSI = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
  const SEMITONI = [0, 2, 4, 5, 7, 9, 11];
  const ORDINE_DIESIS = ['f', 'c', 'g', 'd', 'a', 'e', 'b'];
  const ORDINE_BEMOLLI = ['b', 'e', 'a', 'd', 'g', 'c', 'f'];

  const CHIAVI = {
    G2: { nome: 'Violino', segno: 'G', riga: 2, alta: 38 },   // riga superiore = Fa5
    F4: { nome: 'Basso', segno: 'F', riga: 4, alta: 26 },     // La3
    C3: { nome: 'Contralto', segno: 'C', riga: 3, alta: 32 }, // Sol4
    C4: { nome: 'Tenore', segno: 'C', riga: 4, alta: 30 },    // Mi4
    C1: { nome: 'Soprano', segno: 'C', riga: 1, alta: 36 },   // Re5
    G2_8: { nome: 'Violino ottava bassa', segno: 'G', riga: 2, alta: 31, dis: 8 },
    // percussioni: le posizioni sul rigo sono quelle della chiave di violino, ma indicano un colpo, non una nota
    PERC: { nome: 'Percussioni', segno: 'percussion', riga: 3, alta: 38, perc: true },
  };

  // Colpi delle percussioni: [gruppo, numero General MIDI, nome, posizione sul rigo (passo, ottava), testa della nota].
  // Le posizioni seguono l'uso più comune per la batteria (cassa nel primo spazio, rullante nel terzo,
  // piatti sopra il rigo con la testa a croce).
  const COLPI = [
    ['Batteria', 36, 'Cassa', 'f', 4, null],
    ['Batteria', 38, 'Rullante', 'c', 5, null],
    ['Batteria', 37, 'Side stick', 'c', 5, 'x'],
    ['Batteria', 50, 'Tom alto', 'e', 5, null],
    ['Batteria', 47, 'Tom medio', 'd', 5, null],
    ['Batteria', 43, 'Timpano (tom basso)', 'a', 4, null],
    ['Batteria', 41, 'Tom basso grave', 'g', 4, null],
    ['Piatti', 42, 'Charleston chiuso', 'g', 5, 'x'],
    ['Piatti', 46, 'Charleston aperto', 'g', 5, 'circle'],
    ['Piatti', 44, 'Charleston col pedale', 'd', 4, 'x'],
    ['Piatti', 49, 'Crash', 'a', 5, 'x'],
    ['Piatti', 51, 'Ride', 'f', 5, 'x'],
    ['Piatti', 53, 'Campana del ride', 'f', 5, 'diamond'],
    ['Piatti', 55, 'Splash', 'b', 5, 'x'],
    ['Piatti', 52, 'China', 'c', 6, 'x'],
    ['Percussioni', 54, 'Tamburello', 'b', 4, 'x'],
    ['Percussioni', 56, 'Campanaccio', 'e', 5, 'diamond'],
    ['Percussioni', 81, 'Triangolo', 'a', 5, 'isotriangle'],
    ['Percussioni', 75, 'Legnetti', 'g', 4, 'x'],
    ['Percussioni', 76, 'Wood-block', 'b', 4, 'diamond'],
    ['Percussioni', 70, 'Maracas', 'a', 4, 'x'],
    ['Percussioni', 85, 'Nacchere', 'e', 4, 'x'],
    ['Percussioni', 39, 'Battimani', 'e', 4, 'diamond'],
    ['Latinoamericane', 60, 'Bongo acuto', 'e', 5, 'x'],
    ['Latinoamericane', 61, 'Bongo grave', 'd', 5, 'x'],
    ['Latinoamericane', 63, 'Conga aperta', 'c', 5, 'diamond'],
    ['Latinoamericane', 64, 'Conga grave', 'a', 4, 'diamond'],
    ['Latinoamericane', 65, 'Timbal alto', 'g', 4, 'diamond'],
    ['Latinoamericane', 66, 'Timbal basso', 'f', 4, 'x'],
    ['Latinoamericane', 73, 'Güiro', 'd', 4, 'diamond'],
    ['Latinoamericane', 69, 'Cabasa', 'e', 4, 'circle'],
  ].map(([gruppo, colpo, nome, passo, ott, testa]) => ({ gruppo, colpo, nome, passo, ott, testa }));
  const colpoDi = (gm) => COLPI.find((c) => c.colpo === gm) || null;
  /** Nota di percussione per un colpo (posizione e testa standard). */
  function notaColpo(gm) {
    const c = colpoDi(gm);
    return c ? { passo: c.passo, ott: c.ott, alt: 0, colpo: gm, ...(c.testa ? { testa: c.testa } : {}) }
      : { passo: 'c', ott: 5, alt: 0, colpo: gm };
  }
  /** Il colpo più adatto a una posizione del rigo (per le note scritte toccando il rigo o con le lettere). */
  function colpoDaPosizione(passo, ott, testa) {
    const idx = ott * 7 + PASSI.indexOf(passo);
    let migliore = null, dist = 1e9;
    for (const c of COLPI) {
      const d = Math.abs(c.ott * 7 + PASSI.indexOf(c.passo) - idx) * 2 + ((c.testa || null) === (testa || null) ? 0 : 1);
      if (d < dist) { dist = d; migliore = c; }
    }
    return migliore.colpo;
  }
  const ePerc = (comp, r) => !!(CHIAVI[(comp.righi[r] || {}).chiave] || {}).perc;

  const DICITURE_TEMPO = [
    ['Larghissimo', 20], ['Grave', 35], ['Largo', 50], ['Lento', 55], ['Larghetto', 63],
    ['Adagio', 70], ['Adagietto', 75], ['Andante', 88], ['Andantino', 96], ['Moderato', 108],
    ['Allegretto', 116], ['Allegro moderato', 120], ['Allegro', 132], ['Vivace', 150],
    ['Vivacissimo', 168], ['Allegrissimo', 172], ['Presto', 180], ['Prestissimo', 200],
  ];

  const ESPRESSIONI = [
    'dolce', 'cantabile', 'espressivo', 'legato', 'staccato', 'leggiero', 'marcato', 'tenuto',
    'con brio', 'con moto', 'con fuoco', 'con anima', 'maestoso', 'grazioso', 'scherzando',
    'sostenuto', 'agitato', 'animato', 'appassionato', 'sotto voce', 'mezza voce', 'semplice',
    'rit.', 'rall.', 'accel.', 'a tempo', 'tempo primo', 'allargando', 'morendo', 'smorzando',
    'calando', 'stringendo', 'poco a poco', 'sempre', 'subito', 'tutti', 'solo', 'Fine',
    'D.C. al Fine', 'D.S. al Fine', 'D.C. al Coda', 'Coda', 'arco', 'pizz.', 'con sord.', 'senza sord.',
    'Ped.', 'una corda', 'tre corde', '8va', '8vb',
  ];

  const DINAMICHE = ['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sfz', 'sf', 'fp', 'rfz'];
  const INTENSITA = { ppp: 0.22, pp: 0.32, p: 0.44, mp: 0.56, mf: 0.68, f: 0.8, ff: 0.9, fff: 1, sfz: 0.95, sf: 0.92, fp: 0.85, rfz: 0.9 };

  const ARTICOLAZIONI = {
    stacc: 'Staccato', stacciss: 'Staccatissimo', acc: 'Accento', ten: 'Tenuto',
    marc: 'Marcato', 'ten-stacc': 'Portato', spicc: 'Spiccato',
  };
  const ORNAMENTI = {
    corona: 'Corona', trillo: 'Trillo', mordente: 'Mordente inferiore', mordenteSup: 'Mordente superiore',
    gruppetto: 'Gruppetto', gruppettoInv: 'Gruppetto rovesciato', arpeggio: 'Arpeggio', respiro: 'Respiro', cesura: 'Cesura',
  };
  const PEDALI = { giu: 'Ped. (abbassare il pedale)', su: '✱ (alzare il pedale)', cambio: 'Cambio di pedale' };

  const NOMI_DURATE = { 1: 'Semibreve', 2: 'Minima', 4: 'Semiminima', 8: 'Croma', 16: 'Semicroma', 32: 'Biscroma', 64: 'Semibiscroma' };
  const NOMI_PASSI = { c: 'Do', d: 'Re', e: 'Mi', f: 'Fa', g: 'Sol', a: 'La', b: 'Si' };

  let contatore = 0;
  const nuovoId = () => `e${Date.now().toString(36)}${(contatore++).toString(36)}`;

  function nuova(opz = {}) {
    const piano = opz.pianoforte ?? true;
    return {
      versione: 1,
      titolo: opz.titolo || 'Senza titolo',
      sottotitolo: '',
      autore: opz.autore || '',
      strumento: opz.strumento || 'pianoforte',
      righi: piano ? [{ chiave: 'G2' }, { chiave: 'F4' }] : [{ chiave: opz.chiave || 'G2' }],
      armatura: opz.armatura || 0,
      metro: opz.metro || { n: 4, d: 4, simbolo: null },
      tempo: opz.tempo || { bpm: 108, dicitura: 'Moderato' },
      battute: [nuovaBattuta(piano ? 2 : 1)],
      legature: [],   // {da, a}
      forcelle: [],   // {da, a, tipo: 'cres'|'dim'}
      ottave: [],     // {da, a, tipo: '8va'|'8vb'|'15ma'|'15mb'}
      linee: [],      // {da, a}: linea che unisce due note (anche di voci o righi diversi)
    };
  }
  function nuovaBattuta(nRighi) {
    return { id: nuovoId(), righi: Array.from({ length: nRighi }, () => []), fine: 'single' };
  }
  // eventi di una voce di un rigo (v = 0 prima voce, gambi in su; v = 1 seconda voce, gambi in giù)
  function voce(bat, r, v = 0) {
    if (!v) return bat.righi[r];
    if (!bat.v2) bat.v2 = [];
    while (bat.v2.length < bat.righi.length) bat.v2.push([]);
    return bat.v2[r];
  }
  function haVoce2(bat, r) { return !!(bat.v2 && bat.v2[r] && bat.v2[r].length); }
  // [r, v, eventi] per tutte le voci non vuote (la prima voce c'è sempre)
  function vociDi(bat) {
    const out = [];
    bat.righi.forEach((ev, r) => {
      out.push([r, 0, ev]);
      if (haVoce2(bat, r)) out.push([r, 1, bat.v2[r]]);
    });
    return out;
  }

  // ---------- durate ----------
  function ticks(ev) {
    let t = (4 / ev.d) * TPQ;
    if (ev.p === 1) t *= 1.5; else if (ev.p === 2) t *= 1.75;
    if (ev.terzina) t = t * 2 / 3;
    if (ev.grazia) t = 0;
    return Math.round(t);
  }
  function capacita(metro) { return Math.round(metro.n * (4 / metro.d) * TPQ); }
  function metroDi(comp, iBattuta) {
    let m = comp.metro;
    for (let i = 0; i <= iBattuta; i++) if (comp.battute[i].cambio && comp.battute[i].cambio.metro) m = comp.battute[i].cambio.metro;
    return m;
  }
  function armaturaDi(comp, iBattuta) {
    let a = comp.armatura;
    for (let i = 0; i <= iBattuta; i++) if (comp.battute[i].cambio && comp.battute[i].cambio.armatura != null) a = comp.battute[i].cambio.armatura;
    return a;
  }
  function occupato(eventi) { return eventi.reduce((s, e) => s + ticks(e), 0); }

  // ---------- altezze ----------
  function altDaArmatura(passo, armatura) {
    if (armatura > 0 && ORDINE_DIESIS.slice(0, armatura).includes(passo)) return 1;
    if (armatura < 0 && ORDINE_BEMOLLI.slice(0, -armatura).includes(passo)) return -1;
    return 0;
  }
  function midiDi(n) { return 12 * (n.ott + 1) + SEMITONI[PASSI.indexOf(n.passo)] + (n.alt || 0); }
  function daIndiceDiatonico(idx, armatura) {
    const passo = PASSI[((idx % 7) + 7) % 7];
    return { passo, ott: Math.floor(idx / 7), alt: altDaArmatura(passo, armatura) };
  }
  function indiceDiatonico(n) { return n.ott * 7 + PASSI.indexOf(n.passo); }
  // da numero MIDI a nota, con grafia secondo la tonalità
  function daMidi(m, armatura) {
    const pc = ((m % 12) + 12) % 12;
    const ott = Math.floor(m / 12) - 1;
    const usaBemolli = armatura < 0;
    const naturali = { 0: 'c', 2: 'd', 4: 'e', 5: 'f', 7: 'g', 9: 'a', 11: 'b' };
    if (naturali[pc] != null) {
      const passo = naturali[pc];
      // nella tonalità può essere un'alterazione (es. Si# in Do# magg.) — si tiene la grafia semplice
      return { passo, ott, alt: 0 };
    }
    if (usaBemolli) {
      const sopra = naturali[pc + 1];
      return { passo: sopra, ott: pc + 1 === 12 ? ott + 1 : ott, alt: -1 };
    }
    return { passo: naturali[pc - 1], ott, alt: 1 };
  }
  function enarmonia(n) {
    const m = midiDi(n);
    const idx = indiceDiatonico(n);
    // prova il passo sopra e sotto
    for (const d of [1, -1, 2, -2]) {
      const c = daIndiceDiatonico(idx + d, 0);
      const alt = m - midiDi({ ...c, alt: 0 });
      if (Math.abs(alt) <= 2 && !(c.passo === n.passo)) return { ...n, passo: c.passo, ott: c.ott, alt };
    }
    return n;
  }
  function nomeNota(n) {
    const a = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' }[n.alt || 0];
    return `${NOMI_PASSI[n.passo]}${a}${n.ott}`;
  }

  // ---------- ricerca ----------
  function trova(comp, id) {
    for (let b = 0; b < comp.battute.length; b++) {
      const bat = comp.battute[b];
      for (let r = 0; r < bat.righi.length; r++) {
        for (const v of [0, 1]) {
          if (v && !haVoce2(bat, r)) continue;
          const lista = voce(bat, r, v);
          const i = lista.findIndex((e) => e.id === id);
          if (i >= 0) return { b, r, v, i, ev: lista[i] };
        }
      }
    }
    return null;
  }
  function sequenza(comp, r, v = 0) {
    const out = [];
    comp.battute.forEach((bat, b) => {
      if (v && !haVoce2(bat, r)) return;
      voce(bat, r, v).forEach((ev, i) => out.push({ b, r, v, i, ev }));
    });
    return out;
  }

  // ---------- inserimento ----------
  // cursore: {b, r, i}. Ritorna il nuovo cursore.
  // libero: la nota resta nella battuta scelta anche se la riempie troppo (correzione)
  function inserisci(comp, cursore, ev, libero = false) {
    let { b, r, i } = cursore;
    const v = cursore.v || 0;
    const durata = ticks(ev);
    let cap = capacita(metroDi(comp, b));
    let occ = occupato(voce(comp.battute[b], r, v));
    if (libero) {
      voce(comp.battute[b], r, v).splice(i, 0, ev);
      return { b, r, v, i: i + 1 };
    }
    if (occ + durata > cap && occ > 0) {
      // nella battuta non c'è più posto: si passa alla successiva
      b += 1;
      if (b >= comp.battute.length) comp.battute.push(nuovaBattuta(comp.righi.length));
      i = 0;
    }
    voce(comp.battute[b], r, v).splice(i, 0, ev);
    i += 1;
    occ = occupato(voce(comp.battute[b], r, v));
    cap = capacita(metroDi(comp, b));
    if (occ >= cap && i >= voce(comp.battute[b], r, v).length) {
      if (b + 1 >= comp.battute.length) comp.battute.push(nuovaBattuta(comp.righi.length));
    }
    return { b, r, v, i };
  }
  function elimina(comp, id) {
    const t = trova(comp, id);
    if (!t) return null;
    voce(comp.battute[t.b], t.r, t.v).splice(t.i, 1);
    comp.legature = comp.legature.filter((l) => l.da !== id && l.a !== id);
    comp.forcelle = comp.forcelle.filter((l) => l.da !== id && l.a !== id);
    if (comp.ottave) comp.ottave = comp.ottave.filter((l) => l.da !== id && l.a !== id);
    if (comp.linee) comp.linee = comp.linee.filter((l) => l.da !== id && l.a !== id);
    return { b: t.b, r: t.r, v: t.v, i: t.i };
  }
  // toglie battute vuote in coda (ne lascia una)
  function pulisciCoda(comp) {
    while (comp.battute.length > 1) {
      const u = comp.battute[comp.battute.length - 1];
      if (u.righi.every((x) => x.length === 0) && !(u.v2 || []).some((x) => x.length) && !u.cambio && u.fine === 'single') comp.battute.pop();
      else break;
    }
  }

  // alterazioni da scrivere: Map idNota -> alterazione, secondo armatura e alterazioni precedenti nella battuta
  function alterazioniVisibili(comp) {
    const vis = new Map();
    comp.battute.forEach((bat, b) => {
      const arm = armaturaDi(comp, b);
      bat.righi.forEach((eventi1, r) => {
        const viste = {};
        const eventi = haVoce2(bat, r) ? eventi1.concat(bat.v2[r]) : eventi1;
        eventi.forEach((ev) => {
          if (ev.pausa) return;
          ev.note.forEach((n, j) => {
            const k = `${n.passo}${n.ott}`;
            const atteso = viste[k] != null ? viste[k] : altDaArmatura(n.passo, arm);
            const alt = n.alt || 0;
            if (alt !== atteso || n.cortesia) { vis.set(`${ev.id}-${j}`, alt); viste[k] = alt; }
          });
        });
      });
    });
    return vis;
  }

  // ---------- MEI ----------
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ACC = { '-2': 'ff', '-1': 'f', 0: 'n', 1: 's', 2: 'x' };
  const ACC_GES = { '-2': 'ff', '-1': 'f', 0: 'n', 1: 's', 2: 'ss' };
  function sigArmatura(a) { return a === 0 ? '0' : a > 0 ? `${a}s` : `${-a}f`; }
  function meterSig(m) {
    if (m.simbolo === 'C') return `<meterSig count="${m.n}" unit="${m.d}" sym="common"/>`;
    if (m.simbolo === 'C|') return `<meterSig count="${m.n}" unit="${m.d}" sym="cut"/>`;
    return `<meterSig count="${m.n}" unit="${m.d}"/>`;
  }
  function clefXml(c) {
    const k = CHIAVI[c] || CHIAVI.G2;
    if (k.perc) return '<clef shape="perc"/>';
    return `<clef shape="${k.segno}" line="${k.riga}"${k.dis ? ` dis="${k.dis}" dis.place="below"` : ''}/>`;
  }

  // travature automatiche: per ogni evento 'begin' | 'continue' | 'end' | null.
  // Crome e valori più brevi dello stesso movimento vengono unite.
  function travi(comp, b, eventi) {
    const metro = metroDi(comp, b);
    const composto = metro.d === 8 && metro.n % 3 === 0;
    const movimento = composto ? TPQ * 1.5 : metro.d === 2 ? TPQ * 2 : TPQ;
    const inizi = [];
    let pos = 0;
    eventi.forEach((ev) => { inizi.push(pos); pos += ticks(ev); });
    const unibile = (k) => {
      const ev = eventi[k];
      return !!ev && !ev.pausa && !ev.grazia && !ev.terzina && ev.d >= 8 && !ev.noTrave;
    };
    const mov = (t) => Math.floor((t + 0.001) / movimento);
    // ev.trave sulla nota successiva decide a mano: 'spezza' separa dalla precedente, 'unisci' la lega
    // anche oltre il movimento; senza indicazione si raggruppa per movimento
    const lega = (k) => {
      if (!unibile(k) || !unibile(k + 1)) return false;
      const scelta = eventi[k + 1].trave;
      if (scelta === 'spezza') return false;
      if (scelta === 'unisci') return true;
      return mov(inizi[k]) === mov(inizi[k + 1]) && mov(inizi[k] + ticks(eventi[k]) - 0.002) === mov(inizi[k]);
    };
    return eventi.map((_, k) => {
      const prima = k > 0 && lega(k - 1);
      const dopo = lega(k);
      if (prima && dopo) return 'continue';
      if (dopo) return 'begin';
      if (prima) return 'end';
      return null;
    });
  }

  const OTTAVE = { '8va': { dis: 8, posto: 'above', sposta: -1 }, '8vb': { dis: 8, posto: 'below', sposta: 1 }, '15ma': { dis: 15, posto: 'above', sposta: -2 }, '15mb': { dis: 15, posto: 'below', sposta: 2 } };
  // per ogni evento sotto una linea d'ottava: di quante ottave va spostata la nota scritta
  function spostamentiOttava(comp) {
    const out = new Map();
    for (const o of comp.ottave || []) {
      const d = trova(comp, o.da), a = trova(comp, o.a);
      if (!d || !a) continue;
      const seq = sequenza(comp, d.r, d.v || 0);
      const i0 = seq.findIndex((x) => x.ev.id === o.da), i1 = seq.findIndex((x) => x.ev.id === o.a);
      if (i0 < 0 || i1 < i0) continue;
      for (let k = i0; k <= i1; k++) out.set(seq[k].ev.id, OTTAVE[o.tipo].sposta);
    }
    return out;
  }
  const TREMOLI = { 1: '1slash', 2: '2slash', 3: '3slash' };

  function aMei(comp, opz = {}) {
    const programma = opz.programma ?? 0;
    // legature di valore: dalla nota con leg alla stessa altezza nell'evento successivo
    const ties = [];
    comp.righi.forEach((_, r) => [0, 1].forEach((v) => {
      const seq = sequenza(comp, r, v);
      seq.forEach((x, k) => {
        if (x.ev.pausa) return;
        x.ev.note.forEach((n, j) => {
          if (!n.leg) return;
          const succ = seq[k + 1];
          if (!succ || succ.ev.pausa) return;
          const j2 = succ.ev.note.findIndex((m) => midiDi(m) === midiDi(n));
          if (j2 >= 0) ties.push({ b: x.b, da: `${x.ev.id}-${j}`, a: `${succ.ev.id}-${j2}` });
        });
      });
    }));

    const visibili = alterazioniVisibili(comp);
    const spostOtt = spostamentiOttava(comp);
    const righe = [];
    righe.push('<?xml version="1.0" encoding="UTF-8"?>');
    righe.push('<mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0">');
    righe.push('<meiHead><fileDesc><titleStmt>');
    righe.push(`<title>${esc(comp.titolo)}</title>`);
    if (comp.sottotitolo) righe.push(`<title type="subordinate">${esc(comp.sottotitolo)}</title>`);
    if (comp.autore) righe.push(`<respStmt><persName role="composer">${esc(comp.autore)}</persName></respStmt>`);
    righe.push('</titleStmt><pubStmt/></fileDesc></meiHead>');
    righe.push('<music><body><mdiv><score>');
    righe.push(`<scoreDef>${''}<keySig sig="${sigArmatura(comp.armatura)}"/>${meterSig(comp.metro)}`);
    const nomeStr = opz.nomeStrumento ? `<label>${esc(opz.nomeStrumento)}</label>` : '';
    if (comp.righi.length > 1) {
      righe.push(`<staffGrp symbol="brace" bar.thru="true">${nomeStr}`);
      comp.righi.forEach((rg, k) => righe.push(`<staffDef n="${k + 1}" lines="5">${clefXml(rg.chiave)}${ePerc(comp, k) ? '<instrDef midi.channel="9"/>' : `<instrDef midi.instrnum="${programma}" midi.channel="0"/>`}</staffDef>`));
      righe.push('</staffGrp>');
    } else {
      righe.push('<staffGrp>');
      righe.push(`<staffDef n="1" lines="5">${nomeStr}${clefXml(comp.righi[0].chiave)}${ePerc(comp, 0) ? '<instrDef midi.channel="9"/>' : `<instrDef midi.instrnum="${programma}" midi.channel="0"/>`}</staffDef>`);
      righe.push('</staffGrp>');
    }
    righe.push('</scoreDef><section>');

    comp.battute.forEach((bat, b) => {
      const prec = comp.battute[b - 1];
      if (bat.volta && (!prec || prec.volta !== bat.volta)) righe.push(`<ending n="${esc(String(bat.volta))}" xml:id="${bat.id}-volta">`);
      if (b > 0 && bat.cambio && (bat.cambio.armatura != null || bat.cambio.metro)) {
        let s = '<scoreDef>';
        if (bat.cambio.armatura != null) s += `<keySig sig="${sigArmatura(bat.cambio.armatura)}"/>`;
        if (bat.cambio.metro) s += meterSig(bat.cambio.metro);
        righe.push(s + '</scoreDef>');
      }
      const arm = armaturaDi(comp, b);
      let attr = ` xml:id="${bat.id}" n="${b + 1}"`;
      const fine = bat.fine || 'single';
      if (fine === 'rptstart') attr += ' left="rptstart"';
      else if (fine === 'rptboth') attr += ' left="rptstart" right="rptend"';
      else if (fine !== 'single') attr += ` right="${fine}"`;
      if (bat.inizioRitornello && fine !== 'rptstart' && fine !== 'rptboth') attr += ' left="rptstart"';
      righe.push(`<measure${attr}>`);
      const controlli = [];
      const scriviLivello = (eventi, r, nLivello) => {
        righe.push(`<layer n="${nLivello}">`);
        if (eventi.length === 0) {
          righe.push(nLivello === 1 ? `<mRest xml:id="${bat.id}-vuoto${r}"/>` : '');
        }
        let inTerzina = false;
        const tr = travi(comp, b, eventi);
        let inTrave = false;
        eventi.forEach((ev, k) => {
          if (ev.terzina && !inTerzina) { righe.push('<tuplet num="3" numbase="2" bracket.visible="true" num.visible="true">'); inTerzina = true; }
          if (!inTrave && !inTerzina && tr[k] === 'begin') { righe.push('<beam>'); inTrave = true; }
          let x = eventoMei(ev, arm, visibili, ePerc(comp, r));
          const so = spostOtt.get(ev.id);
          if (so && !ev.pausa) x = x.replace(/ oct="(-?\d+)"/g, (_, o) => ` oct="${+o + so}" oct.ges="${o}"`);
          if (ev.trem && !ev.pausa && TREMOLI[ev.trem]) {
            x = x.replace(/^<(note|chord)( xml:id="[^"]*")/, `<$1$2 stem.mod="${TREMOLI[ev.trem]}"`);
            x = `<bTrem>${x}</bTrem>`;
          }
          righe.push(x);
          if (inTrave && tr[k] === 'end') { righe.push('</beam>'); inTrave = false; }
          if (inTerzina && (ev.fineTerzina || !ev.terzina)) { righe.push('</tuplet>'); inTerzina = false; }
          // segni di controllo
          const dove = ev.pausa ? ev.id : (ev.note.length > 1 ? ev.id : `${ev.id}-0`);
          if (ev.din) controlli.push(`<dynam startid="#${dove}" staff="${r + 1}" place="below">${esc(ev.din)}</dynam>`);
          if (ev.esp) controlli.push(`<dir startid="#${dove}" staff="${r + 1}" place="above"><rend fontstyle="italic">${esc(ev.esp)}</rend></dir>`);
          if (ev.diciTempo) controlli.push(`<tempo startid="#${dove}" staff="${r + 1}" place="above" midi.bpm="${ev.diciTempo.bpm}" mm="${ev.diciTempo.bpm}" mm.unit="4"><rend fontweight="bold">${esc(ev.diciTempo.dicitura || '')}</rend></tempo>`);
          if (ev.ped) {
            const dir = { giu: 'down', su: 'up', cambio: 'bounce' }[ev.ped];
            if (dir) controlli.push(`<pedal startid="#${dove}" staff="${r + 1}" dir="${dir}" form="pedstar" place="below"/>`);
          }
          if (ev.dita && !ev.pausa) controlli.push(`<fing startid="#${dove}" staff="${r + 1}" place="${r === 0 ? 'above' : 'below'}">${esc(ev.dita)}</fing>`);
          if (ev.rip === 'segno' || ev.rip === 'coda') controlli.push(`<repeatMark startid="#${dove}" staff="1" place="above" func="${ev.rip}"/>`);
          if (ev.orn) {
            for (const o of ev.orn) {
              if (o === 'corona') controlli.push(`<fermata startid="#${dove}" place="${r === 1 ? 'below' : 'above'}"/>`);
              if (o === 'trillo') controlli.push(`<trill startid="#${dove}" place="above"/>`);
              if (o === 'mordente') controlli.push(`<mordent startid="#${dove}" place="above"/>`);
              if (o === 'gruppetto') controlli.push(`<turn startid="#${dove}" place="above"/>`);
              if (o === 'mordenteSup') controlli.push(`<mordent startid="#${dove}" place="above" form="upper"/>`);
              if (o === 'gruppettoInv') controlli.push(`<turn startid="#${dove}" place="above" form="lower"/>`);
              if (o === 'respiro') controlli.push(`<breath tstamp="${'0'}" startid="#${dove}" staff="${r + 1}"/>`.replace(' tstamp="0"', ''));
              if (o === 'cesura') controlli.push(`<caesura startid="#${dove}" staff="${r + 1}"/>`);
              if (o === 'arpeggio' && !ev.pausa) controlli.push(`<arpeg plist="${ev.note.map((_, j) => `#${ev.id}-${j}`).join(' ')}"/>`);
            }
          }
        });
        if (inTrave) righe.push('</beam>');
        if (inTerzina) righe.push('</tuplet>');
        righe.push('</layer>');
      };
      bat.righi.forEach((eventi, r) => {
        righe.push(`<staff n="${r + 1}">`);
        scriviLivello(eventi, r, 1);
        if (haVoce2(bat, r)) scriviLivello(bat.v2[r], r, 2);
        righe.push('</staff>');
      });
      // tempo iniziale
      if (b === 0 && comp.tempo && comp.tempo.dicitura !== undefined) {
        const giaInizio = bat.righi[0][0] && bat.righi[0][0].diciTempo;
        if (!giaInizio) controlli.push(`<tempo tstamp="1" staff="1" place="above" midi.bpm="${comp.tempo.bpm}" mm="${comp.tempo.bpm}" mm.unit="4"><rend fontweight="bold">${esc(comp.tempo.dicitura || '')}</rend></tempo>`);
      }
      ties.filter((t) => t.b === b).forEach((t) => controlli.push(`<tie startid="#${t.da}" endid="#${t.a}"/>`));
      const inBattuta = (id) => { const x = trova(comp, id); return x && x.b === b; };
      comp.legature.filter((l) => inBattuta(l.da)).forEach((l) => {
        const a = trova(comp, l.a), d = trova(comp, l.da);
        if (!a || !d) return;
        controlli.push(`<slur startid="#${puntoDi(d.ev)}" endid="#${puntoDi(a.ev)}"/>`);
      });
      comp.forcelle.filter((l) => inBattuta(l.da)).forEach((l) => {
        const a = trova(comp, l.a), d = trova(comp, l.da);
        if (!a || !d) return;
        controlli.push(`<hairpin form="${l.tipo === 'dim' ? 'dim' : 'cres'}" startid="#${puntoDi(d.ev)}" endid="#${puntoDi(a.ev)}" staff="${d.r + 1}" place="below"/>`);
      });
      (comp.linee || []).filter((l) => inBattuta(l.da)).forEach((l) => {
        const a = trova(comp, l.a), d = trova(comp, l.da);
        if (!a || !d || d.ev.pausa || a.ev.pausa) return;
        // si unisce la nota più bassa dell'uno alla più alta dell'altro (o la nota scelta)
        controlli.push(`<gliss startid="#${d.ev.id}-${l.jda ?? 0}" endid="#${a.ev.id}-${l.ja ?? 0}" lform="solid"/>`);
      });
      (comp.ottave || []).filter((l) => inBattuta(l.da)).forEach((l) => {
        const a = trova(comp, l.a), d = trova(comp, l.da);
        if (!a || !d || !OTTAVE[l.tipo]) return;
        controlli.push(`<octave startid="#${puntoDi(d.ev)}" endid="#${puntoDi(a.ev)}" staff="${d.r + 1}" dis="${OTTAVE[l.tipo].dis}" dis.place="${OTTAVE[l.tipo].posto}"/>`);
      });
      righe.push(...controlli);
      righe.push('</measure>');
      const succ = comp.battute[b + 1];
      if (bat.volta && (!succ || succ.volta !== bat.volta)) righe.push('</ending>');
    });
    righe.push('</section></score></mdiv></body></music></mei>');
    return righe.join('\n');
  }
  function puntoDi(ev) { return ev.pausa || ev.note.length > 1 ? ev.id : `${ev.id}-0`; }

  const ARTIC_MEI = { stacc: 'stacc', stacciss: 'stacciss', acc: 'acc', ten: 'ten', marc: 'marc', 'ten-stacc': 'ten stacc', spicc: 'spicc' };

  function eventoMei(ev, arm, altBattuta, perc) {
    const dur = ` dur="${ev.d}"${ev.p ? ` dots="${ev.p}"` : ''}`;
    if (ev.pausa) return `<rest xml:id="${ev.id}"${dur}/>`;
    const artic = (ev.art || []).map((a) => ARTIC_MEI[a]).filter(Boolean).join(' ');
    const grazia = ev.grazia ? ` grace="${ev.grazia === 'acc' ? 'acc' : 'unacc'}"${ev.grazia === 'unacc' ? ' stem.mod="1slash"' : ''}` : '';
    const nota = (n, j, conDur) => {
      const alt = n.alt || 0;
      let acc = '';
      if (altBattuta.has(`${ev.id}-${j}`)) acc = ` accid="${ACC[alt]}"`;
      else if (alt !== 0) acc = ` accid.ges="${ACC_GES[alt]}"`;
      const sill = ev.testo && j === 0 ? `<verse n="1"><syl>${esc(ev.testo)}</syl></verse>` : '';
      const a = conDur && artic ? ` artic="${artic}"` : '';
      if (perc) {
        // percussione: posizione sul rigo (loc, 0 = prima riga) e numero del colpo (pnum), nessuna altezza
        const gm = n.colpo ?? colpoDaPosizione(n.passo, n.ott, n.testa);
        const loc = n.ott * 7 + PASSI.indexOf(n.passo) - (4 * 7 + 2);
        return `<note xml:id="${ev.id}-${j}" loc="${loc}" pnum="${gm}"${n.testa ? ` head.shape="${n.testa}"` : ''}${conDur ? dur + grazia : ''}${a}>${sill}</note>`;
      }
      return `<note xml:id="${ev.id}-${j}" pname="${n.passo}" oct="${n.ott}"${conDur ? dur + grazia : ''}${acc}${a}>${sill}</note>`;
    };
    if (ev.note.length === 1) return nota(ev.note[0], 0, true);
    const ordinate = ev.note.map((n, j) => ({ n, j })).sort((x, y) => midiDi(x.n) - midiDi(y.n));
    return `<chord xml:id="${ev.id}"${dur}${grazia}${artic ? ` artic="${artic}"` : ''}>${ordinate.map(({ n, j }) => nota(n, j, false)).join('')}</chord>`;
  }

  // ---------- intensità per l'esecuzione ----------
  function intensita(comp) {
    const mappa = new Map();
    comp.righi.forEach((_, r) => [0, 1].forEach((v) => {
      let liv = 0.68;
      sequenza(comp, r, v).forEach(({ ev }) => {
        if (ev.din && INTENSITA[ev.din]) liv = INTENSITA[ev.din];
        const accento = (ev.art || []).some((a) => a === 'acc' || a === 'marc') ? 1.18 : 1;
        if (!ev.pausa) ev.note.forEach((_, j) => mappa.set(`${ev.id}-${j}`, Math.min(1, liv * accento)));
      });
    }));
    return mappa;
  }

  // ---------- MusicXML ----------
  const TIPI_XML = { 1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth', 16: '16th', 32: '32nd', 64: '64th' };
  const ARTIC_XML = { stacc: 'staccato', stacciss: 'staccatissimo', acc: 'accent', ten: 'tenuto', marc: 'strong-accent', 'ten-stacc': 'detached-legato', spicc: 'spiccato' };
  const DIN_XML = new Set(['ppp', 'pp', 'p', 'mp', 'mf', 'f', 'ff', 'fff', 'sfz', 'sf', 'fp', 'rfz']);

  function aMusicXml(comp, opz = {}) {
    const div = TPQ;
    const visibili = alterazioniVisibili(comp);
    const out = [];
    out.push('<?xml version="1.0" encoding="UTF-8" standalone="no"?>');
    out.push('<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">');
    out.push('<score-partwise version="4.0">');
    out.push(`<work><work-title>${esc(comp.titolo)}</work-title></work>`);
    out.push(`<identification>${comp.autore ? `<creator type="composer">${esc(comp.autore)}</creator>` : ''}<encoding><software>Musicalia</software></encoding></identification>`);
    const usati = new Set();
    comp.righi.forEach((_, r) => { if (ePerc(comp, r)) comp.battute.forEach((bat) => [bat.righi[r], (bat.v2 || [])[r] || []].forEach((lv) => lv.forEach((ev) => (ev.note || []).forEach((n) => usati.add(n.colpo ?? colpoDaPosizione(n.passo, n.ott, n.testa)))))); });
    const strumentiPerc = [...usati].sort((a, b) => a - b).map((gm) => {
      const c = colpoDi(gm);
      return { si: `<score-instrument id="P1-X${gm}"><instrument-name>${esc(c ? c.nome : `Percussione ${gm}`)}</instrument-name></score-instrument>`,
        mi: `<midi-instrument id="P1-X${gm}"><midi-channel>10</midi-channel><midi-unpitched>${gm + 1}</midi-unpitched></midi-instrument>` };
    });
    const tuttoPerc = comp.righi.every((_, r) => ePerc(comp, r));
    const midiMel = opz.programma != null && !tuttoPerc ? `<score-instrument id="P1-I1"><instrument-name>${esc(opz.nomeStrumento || 'Strumento')}</instrument-name></score-instrument>` : '';
    const midiMelI = opz.programma != null && !tuttoPerc ? `<midi-instrument id="P1-I1"><midi-program>${opz.programma + 1}</midi-program></midi-instrument>` : '';
    out.push(`<part-list><score-part id="P1"><part-name>${esc(tuttoPerc ? 'Percussioni' : (opz.nomeStrumento || 'Strumento'))}</part-name>${midiMel}${strumentiPerc.map((x) => x.si).join('')}${midiMelI}${strumentiPerc.map((x) => x.mi).join('')}</score-part></part-list>`);
    out.push('<part id="P1">');
    // legature di valore
    const tieStart = new Set(), tieStop = new Set();
    comp.righi.forEach((_, r) => [0, 1].forEach((v) => {
      const seq = sequenza(comp, r, v);
      seq.forEach((x, k) => {
        if (x.ev.pausa) return;
        x.ev.note.forEach((n, j) => {
          if (!n.leg) return;
          const s = seq[k + 1];
          if (!s || s.ev.pausa) return;
          const j2 = s.ev.note.findIndex((m) => midiDi(m) === midiDi(n));
          if (j2 >= 0) { tieStart.add(`${x.ev.id}-${j}`); tieStop.add(`${s.ev.id}-${j2}`); }
        });
      });
    }));
    const slurInizio = new Map(), slurFine = new Map();
    comp.legature.forEach((l, k) => { slurInizio.set(l.da, k + 1); slurFine.set(l.a, k + 1); });
    const fInizio = new Map(), fFine = new Map();
    comp.forcelle.forEach((l) => { fInizio.set(l.da, l.tipo); fFine.set(l.a, true); });
    const lineaDa = new Map(), lineaA = new Map();
    (comp.linee || []).forEach((l, k) => { lineaDa.set(`${l.da}-${l.jda ?? 0}`, k + 1); lineaA.set(`${l.a}-${l.ja ?? 0}`, k + 1); });
    const ottInizio = new Map(), ottFine = new Map();
    (comp.ottave || []).forEach((l) => { if (OTTAVE[l.tipo]) { ottInizio.set(l.da, l.tipo); ottFine.set(l.a, l.tipo); } });

    comp.battute.forEach((bat, b) => {
      // la posizione nel PDF resta anche dopo le correzioni (serve per rileggere e per l'originale accanto)
      const pp = bat.pos;
      out.push(`<measure number="${b + 1}"${pp ? ` musicalia-pos="${pp.p},${pp.x0.toFixed(4)},${pp.y0.toFixed(4)},${pp.x1.toFixed(4)},${pp.y1.toFixed(4)}"` : ''}>`);
      const precV = comp.battute[b - 1], succV = comp.battute[b + 1];
      const inizioVolta = bat.volta && (!precV || precV.volta !== bat.volta);
      const fineVolta = bat.volta && (!succV || succV.volta !== bat.volta);
      const ripInizio = bat.inizioRitornello || bat.fine === 'rptstart' || bat.fine === 'rptboth';
      if (ripInizio || inizioVolta) {
        out.push(`<barline location="left">${ripInizio ? '<bar-style>heavy-light</bar-style>' : ''}${inizioVolta ? `<ending number="${esc(String(bat.volta))}" type="start">${esc(String(bat.volta))}.</ending>` : ''}${ripInizio ? '<repeat direction="forward"/>' : ''}</barline>`);
      }
      if (b === 0 || (bat.cambio && (bat.cambio.armatura != null || bat.cambio.metro))) {
        out.push('<attributes>');
        if (b === 0) out.push(`<divisions>${div}</divisions>`);
        const arm = b === 0 ? comp.armatura : bat.cambio.armatura;
        if (arm != null) out.push(`<key><fifths>${arm}</fifths></key>`);
        const m = b === 0 ? comp.metro : bat.cambio.metro;
        if (m) out.push(`<time${m.simbolo === 'C' ? ' symbol="common"' : m.simbolo === 'C|' ? ' symbol="cut"' : ''}><beats>${m.n}</beats><beat-type>${m.d}</beat-type></time>`);
        if (b === 0) {
          if (comp.righi.length > 1) out.push(`<staves>${comp.righi.length}</staves>`);
          comp.righi.forEach((rg, k) => {
            const c = CHIAVI[rg.chiave] || CHIAVI.G2;
            if (c.perc) out.push(`<clef number="${k + 1}"><sign>percussion</sign></clef>`);
            else out.push(`<clef number="${k + 1}"><sign>${c.segno}</sign><line>${c.riga}</line>${c.dis ? '<clef-octave-change>-1</clef-octave-change>' : ''}</clef>`);
          });
        }
        out.push('</attributes>');
      }
      if (b === 0 && comp.tempo) {
        out.push(`<direction placement="above"><direction-type><words font-weight="bold">${esc(comp.tempo.dicitura || '')}</words></direction-type><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${comp.tempo.bpm}</per-minute></metronome></direction-type><sound tempo="${comp.tempo.bpm}"/></direction>`);
      }
      const cap = capacita(metroDi(comp, b));
      let posizione = 0;
      vociDi(bat).forEach(([r, v, eventi]) => {
        const numVoce = r * 2 + v + 1;
        if (posizione > 0) out.push(`<backup><duration>${posizione}</duration></backup>`);
        posizione = 0;
        if (eventi.length === 0) {
          out.push(`<note><rest measure="yes"/><duration>${cap}</duration><voice>${numVoce}</voice>${comp.righi.length > 1 ? `<staff>${r + 1}</staff>` : ''}</note>`);
          posizione = cap;
          return;
        }
        posizione = occupato(eventi);
        let terz = 0;
        const tr = travi(comp, b, eventi);
        eventi.forEach((ev, kEv) => {
          const dirs = [];
          if (ev.diciTempo) dirs.push(`<direction placement="above"><direction-type><words font-weight="bold">${esc(ev.diciTempo.dicitura || '')}</words></direction-type><sound tempo="${ev.diciTempo.bpm}"/></direction>`);
          if (ev.din) dirs.push(`<direction placement="below"><direction-type><dynamics>${DIN_XML.has(ev.din) ? `<${ev.din}/>` : `<other-dynamics>${esc(ev.din)}</other-dynamics>`}</dynamics></direction-type></direction>`);
          if (ev.esp) dirs.push(`<direction placement="above"><direction-type><words font-style="italic">${esc(ev.esp)}</words></direction-type></direction>`);
          if (ev.ped) dirs.push(`<direction placement="below"><direction-type><pedal type="${{ giu: 'start', su: 'stop', cambio: 'change' }[ev.ped]}" line="no"/></direction-type></direction>`);
          if (ev.rip === 'segno') dirs.push('<direction placement="above"><direction-type><segno/></direction-type></direction>');
          if (ev.rip === 'coda') dirs.push('<direction placement="above"><direction-type><coda/></direction-type></direction>');
          if (ottInizio.has(ev.id)) {
            const o = OTTAVE[ottInizio.get(ev.id)];
            dirs.push(`<direction placement="${o.posto}"><direction-type><octave-shift type="${o.posto === 'above' ? 'down' : 'up'}" size="${o.dis}"/></direction-type></direction>`);
          }
          if (fInizio.has(ev.id)) dirs.push(`<direction placement="below"><direction-type><wedge type="${fInizio.get(ev.id) === 'dim' ? 'diminuendo' : 'crescendo'}"/></direction-type></direction>`);
          const staffTag = comp.righi.length > 1 ? `<staff>${r + 1}</staff>` : '';
          dirs.forEach((d) => out.push(d.replace('</direction>', `${staffTag}</direction>`)));
          const dur = ticks(ev);
          const tipo = `<type>${TIPI_XML[ev.d]}</type>${'<dot/>'.repeat(ev.p || 0)}`;
          let tm = '';
          if (ev.terzina) { tm = '<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>'; }
          const note = ev.pausa ? [null] : ev.note;
          note.forEach((n, j) => {
            const parti = ['<note>'];
            if (ev.grazia) parti.push(ev.grazia === 'unacc' ? '<grace slash="yes"/>' : '<grace/>');
            if (j > 0) parti.push('<chord/>');
            const perc = n !== null && ePerc(comp, r);
            if (n === null) parti.push('<rest/>');
            else if (perc) parti.push(`<unpitched><display-step>${n.passo.toUpperCase()}</display-step><display-octave>${n.ott}</display-octave></unpitched>`);
            else parti.push(`<pitch><step>${n.passo.toUpperCase()}</step>${n.alt ? `<alter>${n.alt}</alter>` : ''}<octave>${n.ott}</octave></pitch>`);
            if (!ev.grazia) parti.push(`<duration>${dur}</duration>`);
            const idn = `${ev.id}-${j}`;
            if (tieStop.has(idn)) parti.push('<tie type="stop"/>');
            if (tieStart.has(idn)) parti.push('<tie type="start"/>');
            if (perc) parti.push(`<instrument id="P1-X${n.colpo ?? colpoDaPosizione(n.passo, n.ott, n.testa)}"/>`);
            parti.push(`<voice>${numVoce}</voice>`, tipo);
            if (n && !perc && visibili.has(idn)) parti.push(`<accidental>${{ '-2': 'flat-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp' }[n.alt || 0]}</accidental>`);
            parti.push(tm);
            if (perc && n.testa) parti.push(`<notehead>${{ x: 'x', circle: 'circle-x', diamond: 'diamond', isotriangle: 'triangle' }[n.testa] || 'normal'}</notehead>`);
            parti.push(staffTag);
            // la trave va solo sulla prima nota dell'accordo: ripetuta sulle altre, Verovio apre una trave
            // dentro l'accordo e scarta buona parte delle note della battuta
            if (tr[kEv] && j === 0) parti.push(`<beam number="1">${tr[kEv]}</beam>`);
            const nots = [];
            if (tieStop.has(idn)) nots.push('<tied type="stop"/>');
            if (tieStart.has(idn)) nots.push('<tied type="start"/>');
            if (lineaA.has(idn)) nots.push(`<glissando type="stop" number="${lineaA.get(idn) % 6 + 1}"/>`);
            if (lineaDa.has(idn)) nots.push(`<glissando type="start" line-type="solid" number="${lineaDa.get(idn) % 6 + 1}"/>`);
            if (j === 0) {
              if (slurFine.has(ev.id)) nots.push(`<slur type="stop" number="${slurFine.get(ev.id) % 6 + 1}"/>`);
              if (slurInizio.has(ev.id)) nots.push(`<slur type="start" number="${slurInizio.get(ev.id) % 6 + 1}"/>`);
              if (ev.terzina && terz === 0) nots.push('<tuplet type="start" bracket="yes"/>');
              if (ev.terzina && (ev.fineTerzina || terz === 2)) nots.push('<tuplet type="stop"/>');
              const ar = (ev.art || []).map((a) => ARTIC_XML[a]).filter(Boolean);
              if (ar.length) nots.push(`<articulations>${ar.map((a) => `<${a}/>`).join('')}</articulations>`);
              const o = ev.orn || [];
              if (o.includes('corona')) nots.push('<fermata type="upright"/>');
              const orn = [];
              if (o.includes('trillo')) orn.push('<trill-mark/>');
              if (o.includes('mordente')) orn.push('<mordent/>');
              if (o.includes('gruppetto')) orn.push('<turn/>');
              if (o.includes('mordenteSup')) orn.push('<inverted-mordent/>');
              if (ev.trem) orn.push(`<tremolo type="single">${ev.trem}</tremolo>`);
              if (o.includes('gruppettoInv')) orn.push('<inverted-turn/>');
              if (o.includes('respiro')) nots.push('<articulations><breath-mark/></articulations>');
              if (o.includes('cesura')) nots.push('<articulations><caesura/></articulations>');
              if (ev.dita) nots.push(`<technical><fingering>${esc(ev.dita)}</fingering></technical>`);
              if (orn.length) nots.push(`<ornaments>${orn.join('')}</ornaments>`);
            }
            if (o2(ev) && n) nots.push('<arpeggiate/>');
            if (nots.length) parti.push(`<notations>${nots.join('')}</notations>`);
            if (j === 0 && ev.testo) parti.push(`<lyric number="1"><syllabic>single</syllabic><text>${esc(ev.testo)}</text></lyric>`);
            parti.push('</note>');
            out.push(parti.join(''));
          });
          if (ev.terzina) terz = (terz + 1) % 3; else terz = 0;
          if (fFine.has(ev.id)) out.push(`<direction><direction-type><wedge type="stop"/></direction-type>${staffTag}</direction>`);
          if (ottFine.has(ev.id)) out.push(`<direction><direction-type><octave-shift type="stop" size="${OTTAVE[ottFine.get(ev.id)].dis}"/></direction-type>${staffTag}</direction>`);
        });
      });
      const fine = bat.fine || 'single';
      const bl = { dbl: '<bar-style>light-light</bar-style>', end: '<bar-style>light-heavy</bar-style>', rptend: '<bar-style>light-heavy</bar-style><repeat direction="backward"/>', rptboth: '<bar-style>light-heavy</bar-style><repeat direction="backward"/>' }[fine];
      const finV = fineVolta ? `<ending number="${esc(String(bat.volta))}" type="${String(bat.volta).startsWith('1') ? 'stop' : 'discontinue'}"/>` : '';
      if (bl || finV) {
        const stile = bl ? bl.replace(/<repeat[^>]*\/>/, '') : '';
        const rip = bl && bl.includes('<repeat') ? '<repeat direction="backward"/>' : '';
        out.push(`<barline location="right">${stile}${finV}${rip}</barline>`);
      }
      out.push('</measure>');
    });
    out.push('</part></score-partwise>');
    return out.join('\n');
  }
  const o2 = (ev) => (ev.orn || []).includes('arpeggio');


  // ---------- importazione da MusicXML ----------
  const TIPI_D = { breve: 1, whole: 1, half: 2, quarter: 4, eighth: 8, '16th': 16, '32nd': 32, '64th': 64, '128th': 64 };
  const ARTIC_DA_XML = { staccato: 'stacc', accent: 'acc', tenuto: 'ten', 'strong-accent': 'marc', staccatissimo: 'stacciss', 'detached-legato': 'ten-stacc', spiccato: 'spicc' };
  const PASSI_XML = { C: 'c', D: 'd', E: 'e', F: 'f', G: 'g', A: 'a', B: 'b' };

  function figli(el, tag) {
    const out = [];
    if (!el) return out;
    for (let n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 1 && (!tag || n.nodeName === tag)) out.push(n);
    return out;
  }
  const figlio = (el, tag) => figli(el, tag)[0] || null;
  const testo = (el, tag) => { const x = tag ? figlio(el, tag) : el; return x ? (x.textContent || '').trim() : ''; };
  const numero = (el, tag, pred = null) => { const t = testo(el, tag); return t === '' ? pred : Number(t); };

  // scompone una durata (in tick) in valori regolari, per riempire i vuoti con pause
  function scomponi(t) {
    const out = [];
    const valori = [];
    for (const d of [1, 2, 4, 8, 16, 32, 64]) for (const p of [1, 0]) valori.push({ d, p, t: Math.round((4 / d) * TPQ * (p ? 1.5 : 1)) });
    let resto = Math.round(t);
    while (resto >= 6) {
      const v = valori.find((x) => x.t <= resto);
      if (!v) break;
      out.push({ d: v.d, p: v.p });
      resto -= v.t;
    }
    return out;
  }
  function chiaveDa(clef) {
    const segno = testo(clef, 'sign'), riga = numero(clef, 'line', segno === 'F' ? 4 : 2);
    const ott = numero(clef, 'clef-octave-change', 0);
    if (segno === 'percussion') return 'PERC';
    if (segno === 'G') return ott === -1 ? 'G2_8' : 'G2';
    if (segno === 'F') return 'F4';
    if (segno === 'C') return { 1: 'C1', 3: 'C3', 4: 'C4' }[riga] || 'C3';
    return 'G2';
  }

  /**
   * Converte un MusicXML (score-partwise) nel modello dell'editor.
   * Restituisce { comp, rapporto } dove rapporto conta note importate e note non importabili.
   */
  function daMusicXml(xml, ParserDOM) {
    const P = ParserDOM || (typeof DOMParser !== 'undefined' ? DOMParser : null);
    const doc = new P().parseFromString(xml, 'application/xml');
    const radice = doc.documentElement;
    if (!radice || radice.nodeName !== 'score-partwise') throw new Error('Serve un MusicXML «score-partwise»');
    // strumenti di percussione dichiarati nell'elenco delle parti: id -> numero General MIDI
    const colpiPerc = new Map();
    for (const mi of doc.getElementsByTagName('midi-instrument')) {
      const u = mi.getElementsByTagName('midi-unpitched')[0];
      if (u) colpiPerc.set(mi.getAttribute('id'), parseInt(u.textContent, 10) - 1);
    }
    const rapporto = { note: 0, perse: 0, voci_unite: 0 };
    const parti = figli(radice, 'part');
    // pentagrammi per parte
    const nRighiParte = parti.map((p) => {
      let n = 1;
      for (const m of figli(p, 'measure')) for (const a of figli(m, 'attributes')) n = Math.max(n, numero(a, 'staves', 1));
      return n;
    });
    const inizioParte = [];
    let totRighi = 0;
    nRighiParte.forEach((n) => { inizioParte.push(totRighi); totRighi += n; });
    const titolo = testo(figlio(radice, 'work'), 'work-title') || testo(radice, 'movement-title') || 'Spartito importato';
    let autore = '';
    for (const c of figli(figlio(radice, 'identification'), 'creator')) if (c.getAttribute('type') === 'composer') autore = testo(c);
    const comp = nuova({ titolo, autore, pianoforte: totRighi === 2 });
    comp.righi = Array.from({ length: totRighi }, () => ({ chiave: 'G2' }));
    comp.battute = [];
    comp.tempo = { bpm: 100, dicitura: '' };
    const nMis = Math.max(...parti.map((p) => figli(p, 'measure').length));
    const legAperte = {};
    let metroCorr = null, armCorr = null;

    for (let k = 0; k < nMis; k++) {
      const bat = nuovaBattuta(totRighi);
      comp.battute.push(bat);
      // per rigo: mappa voce -> lista di {t, ev}
      const vociRigo = Array.from({ length: totRighi }, () => new Map());
      let lunghezza = null;
      parti.forEach((parte, ip) => {
        const mis = figli(parte, 'measure')[k];
        if (!mis) return;
        parte._div = parte._div || 1;
        // dal riconoscimento: dove sta la battuta nel PDF, e se una verifica l'ha segnalata
        const posPdf = mis.getAttribute('musicalia-pos');
        if (posPdf && !bat.pos) {
          const [pg, x0, y0, x1, y1] = posPdf.split(',').map(Number);
          if (pg > 0 && [x0, y0, x1, y1].every((v) => v >= 0 && v <= 1)) bat.pos = { p: pg, x0, y0, x1, y1 };
        }
        const dubbio = mis.getAttribute('musicalia-dubbio');
        if (dubbio) { bat.sospetta = true; bat.motivo = bat.motivo || dubbio; }
        if (mis.getAttribute('musicalia-memoria') === '1') { bat.sospetta = true; bat.motivo = 'memoria'; }
        let pos = 0, ultimo = null;
        const pendenti = {};
        for (const el of figli(mis)) {
          const tag = el.nodeName;
          if (tag === 'attributes') {
            if (figlio(el, 'divisions')) parte._div = numero(el, 'divisions', 1);
            const key = figlio(el, 'key');
            if (key && ip === 0) {
              const a = numero(key, 'fifths', 0);
              if (k === 0) { comp.armatura = a; armCorr = a; } else if (a !== armCorr) { bat.cambio = { ...(bat.cambio || {}), armatura: a }; armCorr = a; }
            }
            const time = figlio(el, 'time');
            if (time && ip === 0) {
              const sym = time.getAttribute('symbol');
              const m = { n: numero(time, 'beats', 4), d: numero(time, 'beat-type', 4), simbolo: sym === 'common' ? 'C' : sym === 'cut' ? 'C|' : null };
              if (k === 0) { comp.metro = m; metroCorr = m; } else if (!metroCorr || m.n !== metroCorr.n || m.d !== metroCorr.d) { bat.cambio = { ...(bat.cambio || {}), metro: m }; metroCorr = m; }
            }
            for (const c of figli(el, 'clef')) {
              const r = inizioParte[ip] + (Number(c.getAttribute('number') || 1) - 1);
              if (k === 0 && comp.righi[r]) comp.righi[r].chiave = chiaveDa(c);
            }
          } else if (tag === 'direction') {
            const r = inizioParte[ip] + (numero(el, 'staff', 1) - 1);
            const p = pendenti[r] = pendenti[r] || {};
            const suono = figlio(el, 'sound');
            for (const dt of figli(el, 'direction-type')) {
              const din = figlio(dt, 'dynamics');
              if (din) { const x = figli(din)[0]; if (x) p.din = x.nodeName === 'other-dynamics' ? testo(x) : x.nodeName; }
              const w = figlio(dt, 'words');
              if (w && testo(w)) p.esp = testo(w);
              const mm = figlio(dt, 'metronome');
              if (mm && figlio(mm, 'per-minute')) p.bpm = numero(mm, 'per-minute', null);
            }
            if (suono && suono.getAttribute('tempo')) p.bpm = Math.round(Number(suono.getAttribute('tempo')));
            if (p.bpm || (p.esp && /^(grave|largo|lento|adagio|andante|moderato|allegr|vivace|presto|larghetto|andantino|allegretto)/i.test(p.esp))) {
              const dt = { dicitura: p.esp || '', bpm: p.bpm || (DICITURE_TEMPO.find(([n]) => (p.esp || '').toLowerCase().startsWith(n.toLowerCase())) || [0, 100])[1] };
              if (k === 0 && pos === 0) comp.tempo = dt; else p.diciTempo = dt;
              delete p.esp; delete p.bpm;
            }
          } else if (tag === 'backup') {
            pos -= numero(el, 'duration', 0) / parte._div;
          } else if (tag === 'forward') {
            pos += numero(el, 'duration', 0) / parte._div;
          } else if (tag === 'barline') {
            const rip = figlio(el, 'repeat');
            const stile = testo(el, 'bar-style');
            if (el.getAttribute('location') === 'left') { if (rip) bat.inizioRitornello = true; }
            else if (rip && rip.getAttribute('direction') === 'backward') bat.fine = bat.inizioRitornello ? 'rptboth' : 'rptend';
            else if (stile === 'light-heavy') bat.fine = 'end';
            else if (stile === 'light-light') bat.fine = 'dbl';
          } else if (tag === 'note') {
            const r = inizioParte[ip] + (numero(el, 'staff', 1) - 1);
            if (r >= totRighi) continue;
            const idVoce = `${ip}-${testo(el, 'voice') || '1'}`;
            const pitch = figlio(el, 'pitch');
            const unp = figlio(el, 'unpitched');
            let nota = pitch ? { passo: PASSI_XML[testo(pitch, 'step')] || 'c', ott: numero(pitch, 'octave', 4), alt: Math.round(numero(pitch, 'alter', 0)) } : null;
            if (unp) {
              // nota di percussione: posizione sul rigo, colpo dallo strumento indicato (o dalla posizione)
              nota = { passo: PASSI_XML[testo(unp, 'display-step')] || 'c', ott: numero(unp, 'display-octave', 5), alt: 0 };
              const testa = { x: 'x', 'circle-x': 'circle', diamond: 'diamond', triangle: 'isotriangle', cross: 'x' }[testo(el, 'notehead')];
              if (testa) nota.testa = testa;
              const strum = figlio(el, 'instrument');
              const gm = strum ? colpiPerc.get(strum.getAttribute('id')) : null;
              nota.colpo = gm != null ? gm : colpoDaPosizione(nota.passo, nota.ott, nota.testa);
            }
            const accordo = !!figlio(el, 'chord');
            const grazia = figlio(el, 'grace');
            if (nota) {
              for (const t of figli(el, 'tie')) if (t.getAttribute('type') === 'start') nota.leg = true;
              const nots = figlio(el, 'notations');
              for (const t of figli(nots, 'tied')) if (t.getAttribute('type') === 'start') nota.leg = true;
            }
            if (accordo && ultimo) {
              if (nota && !ultimo.ev.pausa) ultimo.ev.note.push(nota);
              if (nota) rapporto.note++;
              continue;
            }
            const durTick = numero(el, 'duration', 0) / parte._div * TPQ;
            let d = TIPI_D[testo(el, 'type')];
            let punti = figli(el, 'dot').length;
            const tm = figlio(el, 'time-modification');
            const terzina = !!(tm && numero(tm, 'actual-notes', 0) === 3 && numero(tm, 'normal-notes', 0) === 2);
            if (!d) {
              // senza <type>: si ricava dalla durata
              const base = terzina ? durTick * 1.5 : durTick;
              const cand = [];
              for (const dd of [1, 2, 4, 8, 16, 32, 64]) for (const pp of [0, 1, 2]) cand.push({ dd, pp, t: (4 / dd) * TPQ * [1, 1.5, 1.75][pp] });
              const best = cand.reduce((a, b) => (Math.abs(b.t - base) < Math.abs(a.t - base) ? b : a));
              d = best.dd; punti = best.pp;
            }
            const ev = { id: nuovoId(), d, p: Math.min(punti, 2) };
            if (terzina) ev.terzina = true;
            const fascio = figli(el, 'beam').find((x) => (x.getAttribute('number') || '1') === '1');
            ev._fascio = fascio ? fascio.textContent.trim() : '';
            if (grazia) ev.grazia = grazia.getAttribute('slash') === 'yes' ? 'unacc' : 'acc';
            if (nota) { ev.note = [nota]; rapporto.note++; } else { ev.pausa = true; if (figlio(figlio(el, 'rest'), 'x') || (figlio(el, 'rest') && figlio(el, 'rest').getAttribute('measure') === 'yes')) ev.misura = true; }
            const nots = figlio(el, 'notations');
            if (nots) {
              for (const a of figli(figlio(nots, 'articulations'))) if (ARTIC_DA_XML[a.nodeName]) (ev.art = ev.art || []).push(ARTIC_DA_XML[a.nodeName]);
              if (figlio(nots, 'fermata')) (ev.orn = ev.orn || []).push('corona');
              for (const o of figli(figlio(nots, 'ornaments'))) {
                const mappa = { 'trill-mark': 'trillo', mordent: 'mordente', 'inverted-mordent': 'mordente', turn: 'gruppetto', 'inverted-turn': 'gruppetto' };
                if (mappa[o.nodeName]) (ev.orn = ev.orn || []).push(mappa[o.nodeName]);
              }
              if (figlio(nots, 'arpeggiate')) (ev.orn = ev.orn || []).push('arpeggio');
              for (const sl of figli(nots, 'slur')) {
                const nr = `${ip}-${sl.getAttribute('number') || '1'}`;
                if (sl.getAttribute('type') === 'start') legAperte[nr] = ev.id;
                else if (sl.getAttribute('type') === 'stop' && legAperte[nr]) { comp.legature.push({ da: legAperte[nr], a: ev.id }); delete legAperte[nr]; }
              }
            }
            const lir = figlio(el, 'lyric');
            if (lir && testo(lir, 'text')) ev.testo = testo(lir, 'text') + (['begin', 'middle'].includes(testo(lir, 'syllabic')) ? '-' : '');
            const p = pendenti[r];
            if (p) {
              if (p.din) ev.din = p.din;
              if (p.esp) ev.esp = p.esp;
              if (p.diciTempo) ev.diciTempo = p.diciTempo;
              delete pendenti[r];
            }
            if (!vociRigo[r].has(idVoce)) vociRigo[r].set(idVoce, []);
            const inizio = pos;
            const durata = grazia ? 0 : (durTick || ticks(ev)) / TPQ;
            vociRigo[r].get(idVoce).push({ t: inizio, dur: durata, ev });
            ultimo = { ev };
            if (!grazia) pos += numero(el, 'duration', 0) / parte._div;
          }
        }
      });
      const metro = metroCorr || comp.metro;
      lunghezza = metro.n * (4 / metro.d);

      // battute sospette: una voce che sfora o non riempie la battuta (tranne anacrusi e chiusa finale)
      const perseprima = rapporto.perse;
      for (const mappa of vociRigo) for (const v of mappa.values()) {
        const fine = v.reduce((m, x) => Math.max(m, x.t + x.dur), 0);
        if (fine > lunghezza + 1e-3 || (fine < lunghezza - 1e-3 && k > 0 && k < nMis - 1 && v.some((x) => !x.ev.pausa))) { bat.sospetta = true; bat.motivo = 'ritmo'; }
      }
      // assegnazione alle due voci del modello
      for (let r = 0; r < totRighi; r++) {
        const voci = [...vociRigo[r].values()].filter((v) => v.length);
        // la prima voce è quella con più note vere
        voci.sort((a, b) => b.filter((x) => !x.ev.pausa).length - a.filter((x) => !x.ev.pausa).length);
        const dest = [[], []];
        voci.forEach((v, iv) => {
          if (iv < 2) { dest[iv].push(...v); return; }
          // voci in più: si uniscono dove non si sovrappongono, altrimenti come accordo, altrimenti si perdono
          for (const x of v) {
            if (x.ev.pausa) continue;
            let messa = false;
            for (const dv of dest) {
              const stesso = dv.find((y) => Math.abs(y.t - x.t) < 1e-6 && Math.abs(y.dur - x.dur) < 1e-6 && !y.ev.pausa);
              if (stesso) { stesso.ev.note.push(...x.ev.note); messa = true; rapporto.voci_unite++; break; }
              const libera = !dv.some((y) => x.t < y.t + y.dur - 1e-6 && y.t < x.t + x.dur - 1e-6 && !(y.ev.pausa));
              if (libera) { dv.push(x); dv.sort((a, b) => a.t - b.t); messa = true; rapporto.voci_unite++; break; }
            }
            if (!messa) rapporto.perse += x.ev.note.length;
          }
        });
        dest.forEach((lista, v) => {
          lista.sort((a, b) => a.t - b.t);
          // togli le pause che si sovrappongono a note (rimaste dalle unioni)
          const finale = [];
          let t = 0;
          for (const x of lista) {
            if (x.t < t - 1e-6) { if (!x.ev.pausa) rapporto.perse += x.ev.note.length; continue; }
            if (x.t > t + 1e-6) scomponi((x.t - t) * TPQ).forEach((q) => finale.push({ id: nuovoId(), d: q.d, p: q.p, pausa: true }));
            finale.push(x.ev);
            t = x.t + x.dur;
          }
          // terzine: chiusura ogni tre
          let n3 = 0;
          finale.forEach((e) => { if (e.terzina) { n3++; if (n3 % 3 === 0) e.fineTerzina = true; } else n3 = 0; });
          if (v === 0) bat.righi[r] = finale.filter((e) => !(e.misura && finale.length === 1));
          else if (finale.some((e) => !e.pausa)) voce(bat, r, 1).push(...finale);
        });
      }
      if (rapporto.perse > perseprima) { bat.sospetta = true; bat.motivo = bat.motivo || 'note perse'; }
    }
    // travi dello spartito letto: dove differiscono dal raggruppamento automatico si annota la scelta
    comp.battute.forEach((bat, b) => {
      const liste = [...bat.righi, ...(bat.v2 || [])].filter(Array.isArray);
      for (const eventi of liste) {
        const conInfo = eventi.some((e) => e._fascio);
        if (conInfo) {
          const auto = travi(comp, b, eventi);
          for (let k = 1; k < eventi.length; k++) {
            const letto = ['begin', 'continue'].includes(eventi[k - 1]._fascio) && ['continue', 'end'].includes(eventi[k]._fascio);
            const automatico = ['begin', 'continue'].includes(auto[k - 1]) && ['continue', 'end'].includes(auto[k]);
            if (letto !== automatico) eventi[k].trave = letto ? 'unisci' : 'spezza';
          }
        }
        eventi.forEach((e) => { delete e._fascio; });
      }
    });
    if (!comp.battute.length) comp.battute.push(nuovaBattuta(totRighi));
    rapporto.sospette = comp.battute.filter((x) => x.sospetta).length;
    return { comp, rapporto };
  }

  const api = {
    TPQ, PASSI, CHIAVI, DICITURE_TEMPO, ESPRESSIONI, DINAMICHE, ARTICOLAZIONI, ORNAMENTI, NOMI_DURATE, NOMI_PASSI,
    PEDALI, COLPI, notaColpo, colpoDaPosizione, ePerc, spostamentiOttava, nuova, nuovaBattuta, nuovoId, ticks, capacita, metroDi, armaturaDi, occupato,
    altDaArmatura, midiDi, daIndiceDiatonico, indiceDiatonico, daMidi, enarmonia, nomeNota,
    alterazioniVisibili, voce, haVoce2, vociDi, trova, sequenza, inserisci, elimina, pulisciCoda, aMei, aMusicXml, daMusicXml, intensita, puntoDi,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else radice.Partitura = api;
})(typeof window !== 'undefined' ? window : globalThis);
