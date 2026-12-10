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
  };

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
  const ORNAMENTI = { corona: 'Corona', trillo: 'Trillo', mordente: 'Mordente', gruppetto: 'Gruppetto', arpeggio: 'Arpeggio' };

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
    };
  }
  function nuovaBattuta(nRighi) {
    return { id: nuovoId(), righi: Array.from({ length: nRighi }, () => []), fine: 'single' };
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
        const i = bat.righi[r].findIndex((e) => e.id === id);
        if (i >= 0) return { b, r, i, ev: bat.righi[r][i] };
      }
    }
    return null;
  }
  function sequenza(comp, r) {
    const out = [];
    comp.battute.forEach((bat, b) => bat.righi[r].forEach((ev, i) => out.push({ b, r, i, ev })));
    return out;
  }

  // ---------- inserimento ----------
  // cursore: {b, r, i}. Ritorna il nuovo cursore.
  function inserisci(comp, cursore, ev) {
    let { b, r, i } = cursore;
    const durata = ticks(ev);
    let cap = capacita(metroDi(comp, b));
    let occ = occupato(comp.battute[b].righi[r]);
    if (occ + durata > cap && occ > 0) {
      // nella battuta non c'è più posto: si passa alla successiva
      b += 1;
      if (b >= comp.battute.length) comp.battute.push(nuovaBattuta(comp.righi.length));
      i = 0;
    }
    comp.battute[b].righi[r].splice(i, 0, ev);
    i += 1;
    occ = occupato(comp.battute[b].righi[r]);
    cap = capacita(metroDi(comp, b));
    if (occ >= cap && i >= comp.battute[b].righi[r].length) {
      if (b + 1 >= comp.battute.length) comp.battute.push(nuovaBattuta(comp.righi.length));
    }
    return { b, r, i };
  }
  function elimina(comp, id) {
    const t = trova(comp, id);
    if (!t) return null;
    comp.battute[t.b].righi[t.r].splice(t.i, 1);
    comp.legature = comp.legature.filter((l) => l.da !== id && l.a !== id);
    comp.forcelle = comp.forcelle.filter((l) => l.da !== id && l.a !== id);
    return { b: t.b, r: t.r, i: t.i };
  }
  // toglie battute vuote in coda (ne lascia una)
  function pulisciCoda(comp) {
    while (comp.battute.length > 1) {
      const u = comp.battute[comp.battute.length - 1];
      if (u.righi.every((x) => x.length === 0) && !u.cambio && u.fine === 'single') comp.battute.pop();
      else break;
    }
  }

  // alterazioni da scrivere: Map idNota -> alterazione, secondo armatura e alterazioni precedenti nella battuta
  function alterazioniVisibili(comp) {
    const vis = new Map();
    comp.battute.forEach((bat, b) => {
      const arm = armaturaDi(comp, b);
      bat.righi.forEach((eventi) => {
        const viste = {};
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
    return `<clef shape="${k.segno}" line="${k.riga}"${k.dis ? ` dis="${k.dis}" dis.place="below"` : ''}/>`;
  }

  function aMei(comp, opz = {}) {
    const programma = opz.programma ?? 0;
    // legature di valore: dalla nota con leg alla stessa altezza nell'evento successivo
    const ties = [];
    comp.righi.forEach((_, r) => {
      const seq = sequenza(comp, r);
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
    });

    const visibili = alterazioniVisibili(comp);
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
      comp.righi.forEach((rg, k) => righe.push(`<staffDef n="${k + 1}" lines="5">${clefXml(rg.chiave)}<instrDef midi.instrnum="${programma}" midi.channel="0"/></staffDef>`));
      righe.push('</staffGrp>');
    } else {
      righe.push('<staffGrp>');
      righe.push(`<staffDef n="1" lines="5">${nomeStr}${clefXml(comp.righi[0].chiave)}<instrDef midi.instrnum="${programma}" midi.channel="0"/></staffDef>`);
      righe.push('</staffGrp>');
    }
    righe.push('</scoreDef><section>');

    comp.battute.forEach((bat, b) => {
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
      bat.righi.forEach((eventi, r) => {
        righe.push(`<staff n="${r + 1}"><layer n="1">`);
        if (eventi.length === 0) {
          righe.push(`<mRest xml:id="${bat.id}-vuoto${r}"/>`);
        }
        let inTerzina = false;
        eventi.forEach((ev) => {
          if (ev.terzina && !inTerzina) { righe.push('<tuplet num="3" numbase="2" bracket.visible="true" num.visible="true">'); inTerzina = true; }
          righe.push(eventoMei(ev, arm, visibili));
          if (inTerzina && (ev.fineTerzina || !ev.terzina)) { righe.push('</tuplet>'); inTerzina = false; }
          // segni di controllo
          const dove = ev.pausa ? ev.id : (ev.note.length > 1 ? ev.id : `${ev.id}-0`);
          if (ev.din) controlli.push(`<dynam startid="#${dove}" staff="${r + 1}" place="below">${esc(ev.din)}</dynam>`);
          if (ev.esp) controlli.push(`<dir startid="#${dove}" staff="${r + 1}" place="above"><rend fontstyle="italic">${esc(ev.esp)}</rend></dir>`);
          if (ev.diciTempo) controlli.push(`<tempo startid="#${dove}" staff="${r + 1}" place="above" midi.bpm="${ev.diciTempo.bpm}" mm="${ev.diciTempo.bpm}" mm.unit="4"><rend fontweight="bold">${esc(ev.diciTempo.dicitura || '')}</rend></tempo>`);
          if (ev.orn) {
            for (const o of ev.orn) {
              if (o === 'corona') controlli.push(`<fermata startid="#${dove}" place="${r === 1 ? 'below' : 'above'}"/>`);
              if (o === 'trillo') controlli.push(`<trill startid="#${dove}" place="above"/>`);
              if (o === 'mordente') controlli.push(`<mordent startid="#${dove}" place="above"/>`);
              if (o === 'gruppetto') controlli.push(`<turn startid="#${dove}" place="above"/>`);
              if (o === 'arpeggio' && !ev.pausa) controlli.push(`<arpeg plist="${ev.note.map((_, j) => `#${ev.id}-${j}`).join(' ')}"/>`);
            }
          }
        });
        if (inTerzina) righe.push('</tuplet>');
        righe.push('</layer></staff>');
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
      righe.push(...controlli);
      righe.push('</measure>');
    });
    righe.push('</section></score></mdiv></body></music></mei>');
    return righe.join('\n');
  }
  function puntoDi(ev) { return ev.pausa || ev.note.length > 1 ? ev.id : `${ev.id}-0`; }

  const ARTIC_MEI = { stacc: 'stacc', stacciss: 'stacciss', acc: 'acc', ten: 'ten', marc: 'marc', 'ten-stacc': 'ten stacc', spicc: 'spicc' };

  function eventoMei(ev, arm, altBattuta) {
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
      return `<note xml:id="${ev.id}-${j}" pname="${n.passo}" oct="${n.ott}"${conDur ? dur + grazia : ''}${acc}${a}>${sill}</note>`;
    };
    if (ev.note.length === 1) return nota(ev.note[0], 0, true);
    const ordinate = ev.note.map((n, j) => ({ n, j })).sort((x, y) => midiDi(x.n) - midiDi(y.n));
    return `<chord xml:id="${ev.id}"${dur}${grazia}${artic ? ` artic="${artic}"` : ''}>${ordinate.map(({ n, j }) => nota(n, j, false)).join('')}</chord>`;
  }

  // ---------- intensità per l'esecuzione ----------
  function intensita(comp) {
    const mappa = new Map();
    comp.righi.forEach((_, r) => {
      let liv = 0.68;
      sequenza(comp, r).forEach(({ ev }) => {
        if (ev.din && INTENSITA[ev.din]) liv = INTENSITA[ev.din];
        const accento = (ev.art || []).some((a) => a === 'acc' || a === 'marc') ? 1.18 : 1;
        if (!ev.pausa) ev.note.forEach((_, j) => mappa.set(`${ev.id}-${j}`, Math.min(1, liv * accento)));
      });
    });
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
    out.push(`<part-list><score-part id="P1"><part-name>${esc(opz.nomeStrumento || 'Strumento')}</part-name>${opz.programma != null ? `<midi-instrument id="P1-I1"><midi-program>${opz.programma + 1}</midi-program></midi-instrument>` : ''}</score-part></part-list>`);
    out.push('<part id="P1">');
    // legature di valore
    const tieStart = new Set(), tieStop = new Set();
    comp.righi.forEach((_, r) => {
      const seq = sequenza(comp, r);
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
    });
    const slurInizio = new Map(), slurFine = new Map();
    comp.legature.forEach((l, k) => { slurInizio.set(l.da, k + 1); slurFine.set(l.a, k + 1); });
    const fInizio = new Map(), fFine = new Map();
    comp.forcelle.forEach((l) => { fInizio.set(l.da, l.tipo); fFine.set(l.a, true); });

    comp.battute.forEach((bat, b) => {
      out.push(`<measure number="${b + 1}">`);
      if (bat.inizioRitornello || bat.fine === 'rptstart' || bat.fine === 'rptboth') out.push('<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline>');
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
            out.push(`<clef number="${k + 1}"><sign>${c.segno}</sign><line>${c.riga}</line>${c.dis ? '<clef-octave-change>-1</clef-octave-change>' : ''}</clef>`);
          });
        }
        out.push('</attributes>');
      }
      if (b === 0 && comp.tempo) {
        out.push(`<direction placement="above"><direction-type><words font-weight="bold">${esc(comp.tempo.dicitura || '')}</words></direction-type><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>${comp.tempo.bpm}</per-minute></metronome></direction-type><sound tempo="${comp.tempo.bpm}"/></direction>`);
      }
      const cap = capacita(metroDi(comp, b));
      bat.righi.forEach((eventi, r) => {
        if (r > 0) out.push(`<backup><duration>${Math.max(cap, occupato(bat.righi[r - 1]))}</duration></backup>`);
        if (eventi.length === 0) {
          out.push(`<note><rest measure="yes"/><duration>${cap}</duration><voice>${r + 1}</voice>${comp.righi.length > 1 ? `<staff>${r + 1}</staff>` : ''}</note>`);
          return;
        }
        let terz = 0;
        eventi.forEach((ev) => {
          const dirs = [];
          if (ev.diciTempo) dirs.push(`<direction placement="above"><direction-type><words font-weight="bold">${esc(ev.diciTempo.dicitura || '')}</words></direction-type><sound tempo="${ev.diciTempo.bpm}"/></direction>`);
          if (ev.din) dirs.push(`<direction placement="below"><direction-type><dynamics>${DIN_XML.has(ev.din) ? `<${ev.din}/>` : `<other-dynamics>${esc(ev.din)}</other-dynamics>`}</dynamics></direction-type></direction>`);
          if (ev.esp) dirs.push(`<direction placement="above"><direction-type><words font-style="italic">${esc(ev.esp)}</words></direction-type></direction>`);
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
            if (n === null) parti.push('<rest/>');
            else parti.push(`<pitch><step>${n.passo.toUpperCase()}</step>${n.alt ? `<alter>${n.alt}</alter>` : ''}<octave>${n.ott}</octave></pitch>`);
            if (!ev.grazia) parti.push(`<duration>${dur}</duration>`);
            const idn = `${ev.id}-${j}`;
            if (tieStop.has(idn)) parti.push('<tie type="stop"/>');
            if (tieStart.has(idn)) parti.push('<tie type="start"/>');
            parti.push(`<voice>${r + 1}</voice>`, tipo);
            if (n && visibili.has(idn)) parti.push(`<accidental>${{ '-2': 'flat-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp' }[n.alt || 0]}</accidental>`);
            parti.push(tm, staffTag);
            const nots = [];
            if (tieStop.has(idn)) nots.push('<tied type="stop"/>');
            if (tieStart.has(idn)) nots.push('<tied type="start"/>');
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
        });
      });
      const fine = bat.fine || 'single';
      const bl = { dbl: '<bar-style>light-light</bar-style>', end: '<bar-style>light-heavy</bar-style>', rptend: '<bar-style>light-heavy</bar-style><repeat direction="backward"/>', rptboth: '<bar-style>light-heavy</bar-style><repeat direction="backward"/>' }[fine];
      if (bl) out.push(`<barline location="right">${bl}</barline>`);
      out.push('</measure>');
    });
    out.push('</part></score-partwise>');
    return out.join('\n');
  }
  const o2 = (ev) => (ev.orn || []).includes('arpeggio');

  const api = {
    TPQ, PASSI, CHIAVI, DICITURE_TEMPO, ESPRESSIONI, DINAMICHE, ARTICOLAZIONI, ORNAMENTI, NOMI_DURATE, NOMI_PASSI,
    nuova, nuovaBattuta, nuovoId, ticks, capacita, metroDi, armaturaDi, occupato,
    altDaArmatura, midiDi, daIndiceDiatonico, indiceDiatonico, daMidi, enarmonia, nomeNota,
    alterazioniVisibili, trova, sequenza, inserisci, elimina, pulisciCoda, aMei, aMusicXml, intensita, puntoDi,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else radice.Partitura = api;
})(typeof window !== 'undefined' ? window : globalThis);
