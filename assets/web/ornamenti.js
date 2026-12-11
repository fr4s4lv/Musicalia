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
  const api = { espandiAbbellimenti, leggiAbbellimenti, realizza };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else radice.Ornamenti = api;
})(typeof window !== 'undefined' ? window : globalThis);
