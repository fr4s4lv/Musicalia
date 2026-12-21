/* Musicalia — esecuzione degli abbellimenti (trillo, mordente, gruppetto).
   Verovio suona solo la nota principale: qui la nota viene sostituita dalle note
   dell'abbellimento, secondo la prassi classica (trillo dalla nota superiore). */
'use strict';
(function (radice) {
  const PASSI = ['c', 'd', 'e', 'f', 'g', 'a', 'b'];
  const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  const ORDINE_DIESIS = ['f', 'c', 'g', 'd', 'a', 'e', 'b'];
  const ALTER = { s: 1, f: -1, ss: 2, x: 2, ff: -2, n: 0, sf: 0, ns: 1, nf: -1 };

  function armatura(sig) {
    const m = /^(\d+)([sf])$/.exec(sig || '');
    const out = {};
    if (!m) return out;
    const n = +m[1];
    const lista = m[2] === 's' ? ORDINE_DIESIS : [...ORDINE_DIESIS].reverse();
    for (let i = 0; i < n; i++) out[lista[i]] = m[2] === 's' ? 1 : -1;
    return out;
  }
  const midi = (passo, ott, alt) => 12 * (ott + 1) + SEMI[passo] + alt;

  /** Analizza il MEI: per ogni nota con abbellimento, le note vicine e il tipo. */
  function leggiAbbellimenti(mei) {
    const doc = new DOMParser().parseFromString(mei, 'application/xml');
    const tutti = doc.getElementsByTagName('*');
    const abbell = new Map(); // id nota/accordo -> {tipo, forma, sopra, sotto}
    for (const el of tutti) {
      const n = el.localName;
      if (n !== 'trill' && n !== 'mordent' && n !== 'turn') continue;
      const s = (el.getAttribute('startid') || '').replace(/^#/, '');
      if (!s) continue;
      abbell.set(s, {
        tipo: n,
        forma: el.getAttribute('form') || '',
        accSopra: el.getAttribute('accidupper'),
        accSotto: el.getAttribute('accidlower'),
      });
    }
    if (!abbell.size) return new Map();
    // seconda passata: armatura e alterazioni in battuta, per trovare le note vicine
    const risultato = new Map();
    let sig = {};
    let inBattuta = {};
    const ultimaNota = (el) => {
      if (el.localName === 'note') return el;
      const note = [...el.getElementsByTagName('*')].filter((x) => x.localName === 'note');
      // in un accordo l'abbellimento va sulla nota più acuta
      return note.sort((a, b) => midi(b.getAttribute('pname'), +b.getAttribute('oct'), 0) - midi(a.getAttribute('pname'), +a.getAttribute('oct'), 0))[0];
    };
    const alterazione = (passo, ott) => {
      const k = passo + ott;
      if (k in inBattuta) return inBattuta[k];
      return sig[passo] || 0;
    };
    const vicina = (passo, ott, dir, acc) => {
      let i = PASSI.indexOf(passo) + dir, o = ott;
      if (i > 6) { i = 0; o++; } else if (i < 0) { i = 6; o--; }
      const p = PASSI[i];
      const alt = acc != null && acc in ALTER ? ALTER[acc] : alterazione(p, o);
      return midi(p, o, alt);
    };
    for (const el of tutti) {
      const n = el.localName;
      if (n === 'scoreDef' || n === 'staffDef' || n === 'keySig') {
        const k = el.getAttribute('key.sig') || el.getAttribute('keysig') || (n === 'keySig' ? el.getAttribute('sig') : null);
        if (k) sig = armatura(k);
      } else if (n === 'measure') {
        inBattuta = {};
      } else if (n === 'note') {
        const passo = el.getAttribute('pname'), ott = +el.getAttribute('oct');
        let acc = el.getAttribute('accid') || el.getAttribute('accid.ges');
        for (const c of el.children) if (c.localName === 'accid') acc = c.getAttribute('accid') || c.getAttribute('accid.ges') || acc;
        if (acc && acc in ALTER) inBattuta[passo + ott] = ALTER[acc];
      }
      const id = el.getAttribute('xml:id') || el.getAttribute('id');
      if (id && abbell.has(id)) {
        const nota = ultimaNota(el);
        if (!nota) continue;
        const a = abbell.get(id);
        const passo = nota.getAttribute('pname'), ott = +nota.getAttribute('oct');
        // chiusa del trillo scritta con notine subito dopo la nota: diventa la fine del trillo
        const chiusa = [];
        if (a.tipo === 'trill') {
          const seguente = (n) => { let y = n.nextSibling; while (y && y.nodeType !== 1) y = y.nextSibling; return y; };
          let x = seguente(el);
          while (x && (x.localName === 'note' || x.localName === 'chord') && x.getAttribute('grace')) {
            const nx = ultimaNota(x);
            if (nx) chiusa.push(nx.getAttribute('xml:id') || nx.getAttribute('id'));
            x = seguente(x);
          }
          if (chiusa.length > 3) chiusa.length = 0; // più di tre notine: non è una chiusa
        }
        risultato.set(nota.getAttribute('xml:id') || nota.getAttribute('id'), {
          ...a,
          chiusa,
          sopra: vicina(passo, ott, 1, a.accSopra),
          sotto: vicina(passo, ott, -1, a.accSotto),
        });
      }
    }
    return risultato;
  }

  /** Sostituisce gli eventi delle note con abbellimento con le note che lo realizzano. */
  function realizza(eventi, abbell) {
    if (!abbell.size) return eventi;
    const perId = new Map(eventi.map((e) => [e.id, e]));
    const assorbite = new Set();
    for (const a of abbell.values()) for (const id of a.chiusa || []) assorbite.add(id);
    const out = [];
    for (const e of eventi) {
      if (assorbite.has(e.id)) continue;
      const a = abbell.get(e.id);
      if (!a) { out.push(e); continue; }
      const note = []; // [altezza, durata]
      const p = e.p, su = a.sopra, giu = a.sotto;
      if (a.tipo === 'trill') {
        const chiusa = (a.chiusa || []).map((id) => perId.get(id)).filter(Boolean).map((x) => x.p);
        // note di circa 1/14 di secondo; con la chiusa il trillo arriva fino in fondo
        const passo = Math.max(55, Math.min(85, e.d / 6));
        const spazio = e.d - chiusa.length * passo;
        let n = Math.floor((chiusa.length ? spazio : e.d * 0.85) / passo);
        if (n < 4) { // nota breve: trillo corto (superiore, principale, superiore, principale)
          const q = Math.min(passo, e.d / (5 + chiusa.length));
          note.push([su, q], [p, q], [su, q]);
          chiusa.forEach((x) => note.push([x, q]));
          const usato = (3 + chiusa.length) * q;
          if (chiusa.length) note.splice(3, 0, [p, e.d - usato]); else note.push([p, e.d - usato]);
        } else {
          if (n % 2) n--;
          for (let i = 0; i < n; i++) note.push([i % 2 ? p : su, passo]);
          if (chiusa.length) chiusa.forEach((x, i) => note.push([x, i === chiusa.length - 1 ? e.d - (n + i) * passo : passo]));
          else note.push([p, e.d - n * passo]);
        }
      } else if (a.tipo === 'mordent') {
        const vicina = a.forma === 'upper' ? su : giu;
        const q = Math.min(70, e.d / 4);
        note.push([p, q], [vicina, q], [p, e.d - 2 * q]);
      } else { // gruppetto
        const ordine = a.forma === 'lower' ? [giu, p, su, p] : [su, p, giu, p];
        const q = Math.min(90, e.d / 4);
        ordine.forEach((x, i) => note.push([x, i === 3 ? e.d - 3 * q : q]));
      }
      let t = e.t;
      for (const [altezza, d] of note) {
        if (d <= 0) continue;
        out.push({ ...e, t, d, p: altezza });
        t += d;
      }
    }
    return out.sort((x, y) => x.t - y.t);
  }

  function espandiAbbellimenti(tk, eventi) {
    try {
      return realizza(eventi, leggiAbbellimenti(tk.getMEI()));
    } catch (err) {
      console.warn('Abbellimenti non eseguiti:', err);
      return eventi;
    }
  }
  // ------------------------------------------------------------ pedale e tremoli in riproduzione
  // Verovio non li fa sentire: si leggono dal MEI del brano caricato.
  //  - pedale di risonanza: le note suonate a pedale abbassato durano finché lo si alza;
  //  - tremolo (barrette sul gambo): la nota viene ribattuta con il valore indicato.
  function pedaleETremoli(tk, eventi, timemap) {
    let mei;
    try { mei = new DOMParser().parseFromString(tk.getMEI(), 'application/xml'); } catch (e) { return eventi; }
    const perId = new Map();
    for (const e of eventi) if (!perId.has(e.id)) perId.set(e.id, e);
    const tutti = (tag) => [...mei.getElementsByTagName(tag)];
    const idDi = (el) => el.getAttribute('xml:id') || el.getAttributeNS('http://www.w3.org/XML/1998/namespace', 'id');

    // istanti delle battute, per i segni posti con tstamp
    const battute = (timemap || []).filter((x) => x.measureOn);
    const inizioBattuta = new Map();
    battute.forEach((x, k) => inizioBattuta.set(x.measureOn, { ms: x.tstamp, q: x.qstamp, msDopo: battute[k + 1] ? battute[k + 1].tstamp : null, qDopo: battute[k + 1] ? battute[k + 1].qstamp : null }));
    let unita = 4;
    const istante = (el) => {
      const start = (el.getAttribute('startid') || '').replace(/^#/, '');
      if (start) {
        const e = perId.get(start) || eventi.find((q) => q.id.startsWith(start));
        if (e) return e.t;
        // un accordo: si cerca la prima nota dentro l'accordo
        const acc = mei.querySelector(`[*|id="${start}"]`);
        const nota = acc && acc.getElementsByTagName('note')[0];
        if (nota && perId.has(idDi(nota))) return perId.get(idDi(nota)).t;
      }
      const ts = parseFloat(el.getAttribute('tstamp'));
      let m = el.parentNode;
      while (m && m.localName !== 'measure') m = m.parentNode;
      const info = m && inizioBattuta.get(idDi(m));
      if (!info || Number.isNaN(ts)) return null;
      const quarti = (ts - 1) * (4 / unita);
      if (info.msDopo == null || info.qDopo == null || info.qDopo === info.q) return info.ms + quarti * 500;
      return info.ms + (quarti / (info.qDopo - info.q)) * (info.msDopo - info.ms);
    };
    const ms = mei.getElementsByTagName('meterSig')[0] || mei.querySelector('[meter\\.unit]');
    if (ms) unita = parseInt(ms.getAttribute('unit') || ms.getAttribute('meter.unit') || '4', 10) || 4;

    // tremoli
    const tremoli = new Map();
    for (const n of tutti('note').concat(tutti('chord'))) {
      const k = parseInt(n.getAttribute('stem.mod') || '', 10);
      if (!(k > 0) || n.getAttribute('grace')) continue;
      if (n.localName === 'chord') [...n.getElementsByTagName('note')].forEach((x) => tremoli.set(idDi(x), { k, dur: parseFloat(n.getAttribute('dur')) }));
      else tremoli.set(idDi(n), { k, dur: parseFloat(n.getAttribute('dur')) });
    }
    let risultato = eventi;
    if (tremoli.size) {
    const out = [];
    for (const e of eventi) {
      const tr = tremoli.get(e.id);
      if (!tr) { out.push(e); continue; }
      // 1 barretta = crome, 2 = semicrome, 3 = biscrome (in proporzione alla semiminima del brano)
      const quarto = tr.dur ? e.d / (4 / tr.dur) : e.d;
      const passo = quarto / Math.pow(2, tr.k);
      const quante = Math.max(1, Math.round(e.d / passo));
      for (let i = 0; i < quante; i++) out.push({ ...e, t: e.t + i * passo, d: passo * 0.95, id: i ? `${e.id}~t${i}` : e.id });
    }
    out.sort((a, b) => a.t - b.t);
    risultato = out;
    }
    // pedale
    const pedali = tutti('pedal').map((p) => ({ t: istante(p), dir: p.getAttribute('dir') })).filter((p) => p.t != null);
    if (pedali.length) {
      pedali.sort((a, b) => a.t - b.t);
      const fine = eventi.reduce((m, e) => Math.max(m, e.t + e.d), 0);
      const tratti = [];
      let giu = null;
      for (const p of pedali) {
        if ((p.dir === 'up' || p.dir === 'bounce') && giu != null) { tratti.push([giu, p.t]); giu = null; }
        if (p.dir === 'down' || p.dir === 'bounce') giu = p.t;
      }
      if (giu != null) tratti.push([giu, fine]);
      for (const e of risultato) {
        const tr = tratti.find(([a, z]) => e.t >= a - 2 && e.t < z - 2);
        if (tr) e.d = Math.max(e.d, tr[1] - e.t);
      }
    }

    return risultato;
  }

  // ---------------------------------------------------------------- legature di valore
  // Nei ritornelli Verovio dà alle note e alle battute ripetute un nome con «-rend2», «-rend3»…
  // che nel disegno non esiste: per evidenziarle si torna al nome della nota disegnata.
  function base(id) { return id ? String(id).replace(/-rend\d+$/, '') : id; }

  /** Legature di valore dello spartito disegnato: ritorna
   *  { fineDi: Map(nota d'arrivo -> nota di partenza), archiDi: Map(nota -> [id degli archi]) }. */
  function leggiLegature(tk, radiceDom) {
    const fineDi = new Map();
    const archiDi = new Map();
    const visti = new Set();
    const dom = radiceDom || (typeof document !== 'undefined' ? document : null);
    if (!dom) return { fineDi, archiDi };
    dom.querySelectorAll('g.tie').forEach((g) => {
      if (!g.id || visti.has(g.id)) return;
      visti.add(g.id);
      let a;
      try { a = tk.getElementAttr(g.id) || {}; } catch (e) { return; }
      const inizio = (a.startid || '').replace(/^#/, ''), fine = (a.endid || '').replace(/^#/, '');
      if (!inizio || !fine) return;
      fineDi.set(fine, inizio);
      for (const n of [inizio, fine]) { if (!archiDi.has(n)) archiDi.set(n, []); archiDi.get(n).push(g.id); }
    });
    return { fineDi, archiDi };
  }

  /** La nota d'arrivo di una legatura di valore non si ribatte: allunga quella di partenza.
   *  Le note d'arrivo restano nell'elenco con «muta: true» (si evidenziano ma non suonano)
   *  e «radice» = la nota che suona davvero. Va chiamata prima degli abbellimenti. */
  function unisciLegature(eventi, fineDi) {
    if (!fineDi || !fineDi.size) return eventi;
    const ordinati = eventi.slice().sort((a, b) => a.t - b.t);
    const ultimo = new Map(); // nota disegnata -> ultimo evento (nella ripetizione in corso)
    for (const e of ordinati) {
      const b = base(e.id);
      const da = fineDi.get(b);
      if (da != null) {
        const prima = ultimo.get(da);
        const radice = prima && (prima.radice || prima);
        if (radice && radice.p === e.p && Math.abs(radice.t + radice.d - e.t) < 60) {
          if (radice.dVista == null) radice.dVista = radice.d; // evidenziata solo per il suo valore
          radice.d = e.t + e.d - radice.t;
          e.muta = true;
          e.radice = radice;
        }
      }
      ultimo.set(b, e);
    }
    return ordinati;
  }

  // ---------------------------------------------------------------- percussioni senza altezza
  /** Note delle parti di percussione: quelle scritte «senza altezza» (MEI @pnum senza @pname) e
   *  tutte le note dei righi assegnati al canale MIDI 10 (indice 9). Per queste Verovio dà come
   *  altezza il numero del colpo nella mappa General MIDI (36 cassa, 38 rullante, 42 charleston…). */
  function notePercussione(tk) {
    const ids = new Set();
    let mei;
    try { mei = new DOMParser().parseFromString(tk.getMEI(), 'application/xml'); } catch (e) { return ids; }
    const idDi = (el) => el.getAttribute('xml:id') || el.getAttributeNS('http://www.w3.org/XML/1998/namespace', 'id');
    const righiPerc = new Set();
    for (const sd of mei.getElementsByTagName('staffDef')) {
      const instr = sd.getElementsByTagName('instrDef')[0];
      const clef = sd.getElementsByTagName('clef')[0];
      if ((instr && instr.getAttribute('midi.channel') === '9') || (clef && clef.getAttribute('shape') === 'perc') || sd.getAttribute('clef.shape') === 'perc') {
        righiPerc.add(sd.getAttribute('n'));
      }
    }
    for (const st of mei.getElementsByTagName('staff')) {
      const tutto = righiPerc.has(st.getAttribute('n'));
      for (const n of st.getElementsByTagName('note')) {
        if (tutto || (n.hasAttribute('pnum') && !n.hasAttribute('pname'))) ids.add(idDi(n));
      }
    }
    return ids;
  }

  const api = { espandiAbbellimenti, leggiAbbellimenti, realizza, pedaleETremoli, base, leggiLegature, unisciLegature, notePercussione };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else radice.Ornamenti = api;
})(typeof window !== 'undefined' ? window : globalThis);
