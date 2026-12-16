// Musicalia — progressi dello studio e allenamento guidato di ogni giorno
'use strict';
(function (radice) {
  const ST = radice.Studio;
  const $ = (id) => document.getElementById(id);

  const giorno = (d) => new Date(d).toISOString().slice(0, 10);
  function serie(sessioni) {
    const giorni = new Set(sessioni.map((s) => giorno(s.data)));
    let n = 0;
    const d = new Date();
    if (!giorni.has(giorno(d))) d.setDate(d.getDate() - 1); // la serie vale anche se oggi non si è ancora studiato
    while (giorni.has(giorno(d))) { n += 1; d.setDate(d.getDate() - 1); }
    return n;
  }

  // l'allenamento di oggi: circa dodici minuti, dal punto in cui si è arrivati
  function piano() {
    const r = radice.Ritmo.livelloAttuale(), pv = radice.PrimaVista.livelloAttuale();
    return [
      { nome: 'Pulsazione interiore', avvia: () => radice.Ritmo.avvia({ modo: 'pulsazione', livello: ST.LIVELLI_RITMO[0] }) },
      { nome: `Ritmo: ${r.nome}`, avvia: () => radice.Ritmo.avvia({ modo: 'leggi', livello: r }) },
      { nome: 'Lettura per intervalli', avvia: () => radice.PrimaVista.avviaIntervalli ? radice.PrimaVista.avviaIntervalli(4) : $('int-5').click() },
      { nome: `Prima vista: ${pv.nome}`, avvia: () => radice.PrimaVista.avvia({ tipo: 'genera', livello: pv }) },
    ];
  }
  function costruisciOggi() {
    const p = piano();
    $('oggi-piano').innerHTML = p.map((x, k) => `${k + 1}. ${x.nome}`).join(' · ') + ' — circa 12 minuti';
    $('oggi-via').onclick = () => { radice.sessione = { passi: p, i: 0 }; p[0].avvia(); };
  }
  // chiamata alla fine di ogni esercizio della sessione
  function prossimoPasso() {
    const s = radice.sessione;
    if (!s) return false;
    s.i += 1;
    if (s.i >= s.passi.length) { radice.sessione = null; return false; }
    s.passi[s.i].avvia();
    return true;
  }

  function costruisci() {
    costruisciOggi();
    const st = ST.prog();
    const sess = st.sessioni;
    const oggi = giorno(new Date());
    const settimana = Date.now() - 7 * 86400000;
    const minutiOggi = Math.round(sess.filter((s) => giorno(s.data) === oggi).reduce((a, s) => a + s.secondi, 0) / 60);
    const minutiSett = Math.round(sess.filter((s) => new Date(s.data).getTime() > settimana).reduce((a, s) => a + s.secondi, 0) / 60);
    const deboliCelle = Object.entries(st.cellule).filter(([, x]) => x.n >= 3).sort((a, b) => a[1].v - b[1].v).slice(0, 6);
    const deboliNote = Object.entries(st.note).filter(([, x]) => x.n >= 3 && x.v < 0.85).sort((a, b) => a[1].v - b[1].v).slice(0, 10);
    const ultimi = sess.slice(-24);
    const w = 520, h = 90;
    const linea = ultimi.length > 1 ? ultimi.map((s, k) => `${(k / (ultimi.length - 1)) * (w - 20) + 10},${h - 10 - (s.esito / 100) * (h - 20)}`).join(' ') : '';
    const lvR = radice.Ritmo.livelloAttuale(), lvP = radice.PrimaVista.livelloAttuale();
    $('progressi').innerHTML = `
      <div class="riquadri">
        <div class="riquadro"><b>${serie(sess)}</b><span>giorni di fila</span></div>
        <div class="riquadro"><b>${minutiOggi}</b><span>minuti oggi</span></div>
        <div class="riquadro"><b>${minutiSett}</b><span>minuti in 7 giorni</span></div>
        <div class="riquadro"><b>${ST.LIVELLI_RITMO.indexOf(lvR) + 1}</b><span>livello di ritmo</span></div>
        <div class="riquadro"><b>${radice.PrimaVista.LIVELLI_PV.indexOf(lvP) + 1}</b><span>livello di prima vista</span></div>
      </div>
      <div class="colonne">
        <div class="colonna">
          <h2>Andamento</h2>
          ${linea ? `<svg viewBox="0 0 ${w} ${h}" class="grafico andamento"><line x1="0" x2="${w}" y1="${h - 10 - 0.75 * (h - 20)}" y2="${h - 10 - 0.75 * (h - 20)}" class="zero"/><polyline points="${linea}"/></svg><p class="sotto">Gli ultimi ${ultimi.length} esercizi; la linea tratteggiata è il 75%, la soglia per passare al livello successivo.</p>` : '<p class="sotto">Ancora nessun esercizio: si comincia dall\'allenamento di oggi.</p>'}
          <h2>Ultime sessioni</h2>
          <div class="elenco-sessioni">${sess.slice(-10).reverse().map((s) => `<div><span>${new Date(s.data).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}</span><span>${s.titolo}</span><b>${s.esito}%</b></div>`).join('') || '<p class="sotto">—</p>'}</div>
        </div>
        <div class="colonna">
          <h2>Da ripassare</h2>
          <p class="sotto">Le figure e le note che riescono peggio: gli esercizi le ripropongono più spesso.</p>
          <div class="note-sbagliate">${deboliCelle.map(([id, x]) => `<span title="${ST.CONSIGLI_CELLA[id] || ''}">${ST.CELLA[id] ? ST.CELLA[id].nome : id} · ${Math.round(x.v * 100)}%</span>`).join('') || '<span class="vuoto">Nessuna figura ritmica in difficoltà.</span>'}</div>
          <div class="note-sbagliate">${deboliNote.map(([id, x]) => `<span>${id.replace(/^d:/, '♪ destra ').replace(/^s:/, '♪ sinistra ')} · ${Math.round(x.v * 100)}%</span>`).join('') || '<span class="vuoto">Nessuna nota in difficoltà.</span>'}</div>
          <h2>Il dispositivo</h2>
          <p class="sotto">Ritardo misurato fra suono e tocco: ${Math.round(ST.latenza())} ms. Rifare la calibrazione quando si cambia dispositivo o si usano le cuffie Bluetooth (che aggiungono ritardo).</p>
          <button class="pillola" id="progressi-calibra">Calibrare</button>
        </div>
      </div>`;
    $('progressi-calibra').onclick = () => $('ritmo-calibra').click();
  }

  radice.Progressi = { costruisci, costruisciOggi, prossimoPasso };
})(window);
