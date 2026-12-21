// Musicalia — scheda suonabile delle percussioni senza altezza determinata.
// Lo strumento è disegnato: un tamburo visto dall'alto (centro, bordo, cerchio), un piatto
// (campana, corpo, bordo) o un oggetto con un pulsante per ogni colpo. Toccando punti diversi
// cambia il colpo. La batteria è disegnata intera, con i pezzi al loro posto.
'use strict';

(function () {
  const NS = 'http://www.w3.org/2000/svg';
  const S = { str: null, pronto: false, timer: [] };

  function el(tag, attr, padre) {
    const e = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attr || {})) e.setAttribute(k, v);
    if (padre) padre.appendChild(e);
    return e;
  }

  // ------------------------------------------------------------------ suono
  function colpisci(c, quando = 0, forza = 0.85) {
    if (!S.pronto || !c) return;
    motore.avvia();
    const t = motore.ctx.currentTime + quando;
    if (c.rullo) {
      // rullo: colpi ravvicinati, con un crescendo e una chiusa
      const n = 22;
      for (let i = 0; i < n; i++) {
        const f = 0.35 + 0.55 * Math.sin(Math.PI * Math.min(1, (i + 2) / n));
        motore.nota('percussioni', c.s, t + i * 0.068, 0.2, forza * f);
      }
    } else {
      motore.nota('percussioni', c.s, t, 0.5, forza);
    }
    S.timer.push(setTimeout(() => { $('nota').textContent = c.nome; }, quando * 1000));
  }
  const $ = (id) => document.getElementById(id);

  // zona toccata in un cerchio (r = distanza dal centro / raggio)
  const ORDINI = {
    pelle: [[0.5, ['centro', 'bordo', 'cerchio']], [0.88, ['bordo', 'centro', 'cerchio']], [9, ['cerchio', 'bordo', 'centro']]],
    piatto: [[0.28, ['campana', 'corpo', 'bordo']], [0.8, ['corpo', 'bordo', 'campana']], [9, ['bordo', 'corpo', 'campana']]],
  };
  function colpoInZona(pezzo, r) {
    const ord = ORDINI[pezzo.forma];
    if (!ord) return null;
    const pref = ord.find(([lim]) => r <= lim)[1];
    for (const z of pref) {
      const c = pezzo.colpi.find((x) => x.zona === z);
      if (c) return c;
    }
    return null;
  }

  function onda(svg, x, y, r) {
    const o = el('circle', { cx: x, cy: y, r: 4, class: 'onda' }, svg);
    o.animate([{ r: 4, opacity: 0.85 }, { r: r * 0.5, opacity: 0 }], { duration: 420, easing: 'ease-out' }).onfinish = () => o.remove();
  }

  // ------------------------------------------------------------------ disegno dei pezzi
  function pelle(g, x, y, r, pezzo) {
    el('circle', { cx: x, cy: y, r: r, class: 'cerchio-tamburo' }, g);
    el('circle', { cx: x, cy: y, r: r * 0.9, class: 'pelle' }, g);
    if (pezzo.colpi.some((c) => c.zona === 'bordo') && pezzo.colpi.some((c) => c.zona === 'centro')) {
      el('circle', { cx: x, cy: y, r: r * 0.5, class: 'zona' }, g);
    }
    // tiranti
    const n = Math.max(6, Math.round(r / 9));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI;
      el('circle', { cx: x + r * 0.95 * Math.cos(a), cy: y + r * 0.95 * Math.sin(a), r: Math.max(1.6, r * 0.03), class: 'tirante' }, g);
    }
  }
  function piatto(g, x, y, r) {
    el('circle', { cx: x, cy: y, r: r, class: 'piatto' }, g);
    for (let k = 1; k <= 6; k++) el('circle', { cx: x, cy: y, r: r * (0.32 + k * 0.105), class: 'solco' }, g);
    el('circle', { cx: x, cy: y, r: r * 0.28, class: 'campana' }, g);
    el('circle', { cx: x, cy: y, r: r * 0.05, class: 'foro' }, g);
  }

  function pezzoSuonabile(svg, pezzo, x, y, r, conNome) {
    const g = el('g', { class: 'pezzo' }, svg);
    if (pezzo.forma === 'piatto') piatto(g, x, y, r); else pelle(g, x, y, r, pezzo);
    if (conNome) {
      const t = el('text', { x: x, y: y + r + 20, class: 'nome-pezzo', 'text-anchor': 'middle' }, svg);
      t.textContent = pezzo.nome;
    }
    const zone = pezzo.colpi.filter((c) => c.zona !== 'pulsante');
    if (!zone.length) return g;
    g.style.cursor = 'pointer';
    g.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const pt = svg.createSVGPoint();
      pt.x = e.clientX; pt.y = e.clientY;
      const p = pt.matrixTransform(svg.getScreenCTM().inverse());
      const d = Math.hypot(p.x - x, p.y - y) / r;
      colpisci(colpoInZona(pezzo, d));
      onda(svg, p.x, p.y, r);
      g.classList.add('colpito');
      setTimeout(() => g.classList.remove('colpito'), 140);
    });
    return g;
  }

  function pulsante(contenitore, c) {
    const b = document.createElement('button');
    b.className = 'pillola colpo';
    b.textContent = c.nome;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); colpisci(c); b.classList.add('premuto'); setTimeout(() => b.classList.remove('premuto'), 160); });
    contenitore.appendChild(b);
  }

  // ------------------------------------------------------------------ pagina
  function costruisci() {
    const s = S.str;
    const area = $('perc');
    area.innerHTML = '';
    if (s.senzaSuono) {
      area.innerHTML = '<div class="senza-suono">Per questo strumento non ho ancora trovato registrazioni libere di buona qualità: '
        + 'meglio nessun suono che un suono falso. La descrizione e il disegno sono qui sotto.</div>';
      $('carico').textContent = '';
      document.querySelector('.azioni').style.display = 'none';
      return;
    }
    const svg = el('svg', { class: 'perc-svg' }, area);
    const pulsanti = document.createElement('div');
    pulsanti.className = 'colpi';
    area.appendChild(pulsanti);
    if (s.batteria) {
      svg.setAttribute('viewBox', '0 0 600 340');
      // aste dei piatti
      for (const p of s.pezzi) if (p.forma === 'piatto') el('line', { x1: p.x, y1: p.y, x2: p.x, y2: Math.min(330, p.y + p.r + 40), class: 'asta' }, svg);
      for (const p of s.pezzi) {
        if (p.forma === 'oggetto') {
          const g = el('g', { class: 'pezzo pedale' }, svg);
          el('rect', { x: p.x - 18, y: p.y - 26, width: 36, height: 52, rx: 8, class: 'pedale-corpo' }, g);
          const t = el('text', { x: p.x, y: p.y + 44, class: 'nome-pezzo', 'text-anchor': 'middle' }, svg);
          t.textContent = 'Pedale';
          g.style.cursor = 'pointer';
          g.addEventListener('pointerdown', (e) => { e.preventDefault(); colpisci(p.colpi[0]); onda(svg, p.x, p.y, 40); });
          continue;
        }
        pezzoSuonabile(svg, p, p.x, p.y, p.r, false);
        const t = el('text', { x: p.x, y: p.y + 4, class: 'nome-pezzo dentro', 'text-anchor': 'middle' }, svg);
        t.textContent = p.nome;
      }
      return;
    }
    const tondi = s.pezzi.filter((p) => p.forma !== 'oggetto');
    const oggetti = s.pezzi.filter((p) => p.forma === 'oggetto');
    if (tondi.length) {
      const n = tondi.length;
      const W = Math.max(320, n * 230), H = 260;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const r = Math.min(100, (W / n) * 0.4);
      tondi.forEach((p, i) => {
        const x = (W / n) * (i + 0.5);
        pezzoSuonabile(svg, p, x, 118, r, n > 1);
        for (const c of p.colpi.filter((c) => c.zona === 'pulsante')) pulsante(pulsanti, Object.assign({}, c, { nome: n > 1 ? `${c.nome} · ${p.nome}` : c.nome }));
      });
      const z = new Set(tondi.flatMap((p) => p.colpi.map((c) => c.zona)));
      const aiuto = document.createElement('div');
      aiuto.className = 'aiuto';
      const forma = tondi[0].forma;
      const nomi = forma === 'piatto'
        ? [['campana', 'la campana al centro'], ['corpo', 'il corpo'], ['bordo', 'il bordo']]
        : [['centro', 'al centro'], ['bordo', 'vicino al bordo'], ['cerchio', 'sul cerchio']];
      const presenti = nomi.filter(([k]) => z.has(k)).map(([, t]) => t);
      aiuto.textContent = presenti.length > 1
        ? `Toccare ${presenti.slice(0, -1).join(', ')} o ${presenti[presenti.length - 1]}: il suono cambia.`
        : (forma === 'piatto' ? 'Toccare il piatto per suonare.' : 'Toccare la pelle per suonare.');
      area.insertBefore(aiuto, pulsanti);
    } else {
      svg.remove();
    }
    for (const p of oggetti) {
      const scheda = document.createElement('div');
      scheda.className = 'oggetto';
      scheda.innerHTML = `<div class="nome-oggetto"></div><div class="colpi"></div>`;
      scheda.querySelector('.nome-oggetto').textContent = p.nome;
      for (const c of p.colpi) pulsante(scheda.querySelector('.colpi'), c);
      area.appendChild(scheda);
    }
  }

  function ferma() { S.timer.forEach(clearTimeout); S.timer = []; motore.silenzio(); }

  function ritmo() {
    ferma();
    const r = S.str.ritmo;
    const passo = 60 / r.bpm / (S.str.batteria ? 2 : 1);   // la batteria è scritta a ottavi
    for (let giro = 0; giro < 2; giro++) {
      const off = giro * r.battiti * passo;
      for (const [t, p, k] of r.colpi) {
        if (giro === 0 && t >= r.battiti) continue;   // la chiusa solo alla fine
        colpisci(S.str.pezzi[p].colpi[k], off + t * passo + 0.05, 0.8);
      }
    }
  }

  function tutti() {
    ferma();
    let t = 0.05;
    for (const p of S.str.pezzi) {
      const visti = new Set();
      for (const c of p.colpi) {
        if (visti.has(c.s + (c.rullo ? 'r' : ''))) continue;
        visti.add(c.s + (c.rullo ? 'r' : ''));
        colpisci(c, t);
        t += c.rullo ? 1.9 : 0.75;
      }
    }
  }

  window.Percussioni = {
    async avvia(id) {
      const dati = await (await fetch('/dati/strumenti.json')).json();
      S.str = dati.strumenti.find((x) => x.id === id);
      if (!S.str) { $('carico').textContent = 'Strumento non trovato.'; return; }
      document.body.classList.add('modo-perc');
      costruisci();
      if (S.str.senzaSuono) return;
      const az = document.querySelector('.azioni');
      az.innerHTML = '';
      if (S.str.ritmo) { const b = document.createElement('button'); b.className = 'pillola'; b.textContent = 'Un ritmo'; b.onclick = ritmo; az.appendChild(b); }
      const b2 = document.createElement('button'); b2.className = 'pillola'; b2.textContent = 'Ascoltare tutti i colpi'; b2.onclick = tutti; az.appendChild(b2);
      const b3 = document.createElement('button'); b3.className = 'pillola'; b3.textContent = 'Fermare'; b3.onclick = ferma; az.appendChild(b3);
      const campioni = [...new Set(S.str.pezzi.flatMap((p) => p.colpi.map((c) => c.s)))];
      try {
        await motore.carica('percussioni', null, campioni);
        S.pronto = true;
        $('carico').textContent = 'Senza altezza determinata';
      } catch (e) {
        $('carico').textContent = 'Suono non disponibile.';
      }
    },
  };
})();
