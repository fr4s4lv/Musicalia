// Musicalia — esercizi di ritmo: leggere e battere, pulsazione interiore, dettato ritmico, calibrazione
'use strict';
(function (radice) {
  const ST = radice.Studio;
  const $ = (id) => document.getElementById(id);
  const R = { es: null };

  const VOLTE = 5; // esercizi per tappa

  // ------------------------------------------------------------ elenco
  function costruisci() {
    const cont = $('livelli-ritmo');
    cont.innerHTML = '';
    ST.LIVELLI_RITMO.forEach((l, k) => {
      const b = document.createElement('button');
      b.className = 'livello';
      const rec = ST.prog().livelli[l.id];
      b.innerHTML = `<span class="num">Livello ${k + 1}</span><span class="nome">${l.nome}</span><span class="desc">${l.desc}</span><span class="stelline">${ST.stelle(rec ? rec.stelle : 0)}</span>`;
      b.onclick = () => avvia({ modo: 'leggi', livello: l });
      cont.appendChild(b);
    });
    const sel = $('ritmo-livello-libero');
    sel.innerHTML = ST.LIVELLI_RITMO.map((l, k) => `<option value="${l.id}">${k + 1}. ${l.nome}</option>`).join('');
    sel.value = livelloAttuale().id;
    $('ritmo-calibrazione').textContent = `Ritardo del dispositivo: ${Math.round(ST.latenza())} ms`;
  }
  // il primo livello senza tre stelle
  function livelloAttuale() {
    return ST.LIVELLI_RITMO.find((l) => !(ST.prog().livelli[l.id] && ST.prog().livelli[l.id].stelle >= 2)) || ST.LIVELLI_RITMO[ST.LIVELLI_RITMO.length - 1];
  }

  // ------------------------------------------------------------ avvio di un esercizio
  function avvia(conf) {
    const lv = conf.livello || ST.LIVELLI_RITMO.find((l) => l.id === $('ritmo-livello-libero').value) || ST.LIVELLI_RITMO[0];
    const tempoBase = ST.impostazione(`tempo-${conf.modo}`, conf.modo === 'pulsazione' ? 80 : 72);
    R.es = { ...conf, livello: lv, tempo: conf.tempo || tempoBase, k: 0, risultati: [], inizio: performance.now(), ritmo: null, stato: 'pronto' };
    $('ritmo-titolo').textContent = conf.modo === 'pulsazione' ? 'Pulsazione interiore' : conf.modo === 'dettato' ? `Dettato · ${lv.nome}` : conf.modo === 'calibra' ? 'Calibrazione' : lv.nome;
    $('ritmo-tempo').value = R.es.tempo;
    $('ritmo-tempo-val').textContent = R.es.tempo;
    $('ritmo-conteggio').checked = ST.impostazione('conteggio', true);
    $('ritmo-metronomo').value = ST.impostazione('metronomo', 'sempre');
    $('ritmo-opzioni-leggi').hidden = conf.modo !== 'leggi';
    $('ritmo-palette-cornice').hidden = conf.modo !== 'dettato';
    $('ritmo-pad').hidden = conf.modo === 'dettato';
    radice.mostra('ritmo');
    nuovo();
  }

  function nuovo(stesso) {
    const es = R.es;
    es.stato = 'pronto';
    $('ritmo-esito').innerHTML = '';
    $('ritmo-consigli').innerHTML = '';
    $('ritmo-grafico').innerHTML = '';
    $('ritmo-avanti').hidden = true;
    $('ritmo-via').hidden = false;
    $('ritmo-via').textContent = es.modo === 'dettato' ? 'Ascolta' : 'Inizia';
    $('ritmo-ascolta').hidden = es.modo !== 'leggi';
    $('ritmo-progresso').style.width = `${(es.k / VOLTE) * 100}%`;
    if (es.modo === 'pulsazione' || es.modo === 'calibra') {
      es.ritmo = null;
      $('ritmo-foglio').innerHTML = es.modo === 'calibra'
        ? '<div class="spiega">Battere insieme ai click, per 12 battiti. Musicalia misura il ritardo fra il suono e il tocco su questo dispositivo e ne terrà conto in tutti gli esercizi.</div>'
        : `<div class="spiega">Il metronomo suona per due battute, poi tace per <b>${pausaPulsazione()}</b> battute e torna per le ultime due. Continuare a battere ogni battito anche nel silenzio, contando dentro di sé.</div>`;
      $('ritmo-stato').textContent = 'Toccare «Inizia» quando si è pronti.';
      return;
    }
    if (!stesso || !es.ritmo) {
      const battute = es.modo === 'dettato' ? (ST.LIVELLI_RITMO.indexOf(es.livello) < 4 ? 1 : 2) : (ST.LIVELLI_RITMO.indexOf(es.livello) < 3 ? 2 : 4);
      es.ritmo = ST.generaRitmo(es.livello, battute);
    }
    if (es.modo === 'dettato') {
      es.risposta = es.ritmo.battute.map(() => []);
      disegnaDettato();
      $('ritmo-stato').textContent = 'Ascoltare il ritmo, poi ricostruirlo scegliendo le figure. Si può riascoltare quante volte si vuole.';
      return;
    }
    disegna();
    $('ritmo-stato').textContent = `Prima di iniziare: guardare il tempo (${es.ritmo.metro}) e le figure più difficili. Dopo una battuta di attacco, battere ogni nota sul riquadro o con la barra spaziatrice.`;
  }
  const pausaPulsazione = () => Math.min(8, 2 + 2 * Math.floor((R.es.k || 0) / 2));

  function disegna(conteggio = $('ritmo-conteggio').checked) {
    const es = R.es;
    const tk = radice.S.tk;
    const larg = Math.min(1100, $('ritmo-foglio').clientWidth - 10);
    tk.setOptions({ scale: 70, pageWidth: Math.round(larg * 100 / 70), adjustPageHeight: true, header: 'none', footer: 'none', breaks: 'auto', pageMarginTop: 40, pageMarginBottom: 40, pageMarginLeft: 20, pageMarginRight: 20, font: 'Leipzig', spacingStaff: 6, lyricSize: 4.2 });
    tk.loadData(ST.meiRitmo(es.ritmo, { conteggio }));
    $('ritmo-foglio').innerHTML = tk.renderToSVG(1);
  }

  // ------------------------------------------------------------ esecuzione
  function tempi(es, battuteAttacco = 1) {
    const m = ST.METRI[es.ritmo ? es.ritmo.metro : '4/4'];
    // durata del battito «di conteggio»: semiminima, o croma nei tempi composti e irregolari (si conta in crome)
    const croma = m.composto || m.irregolare;
    const sTick = (60 / es.tempo) / (croma ? 6 : 12);
    return { m, croma, sTick, attaccoTick: battuteAttacco * ST.tickBattuta(es.ritmo ? es.ritmo.metro : '4/4') };
  }
  function battitiClick(m, croma, daTick, aTick, sTick, t0, muti = () => false) {
    const out = [];
    const passo = croma ? 6 : 12;
    let t = 0;
    const lung = m.battiti.reduce((a, b) => a + b, 0);
    for (let tick = daTick; tick < aTick; tick += passo) {
      const inBatt = (tick - daTick) % lung;
      // accento sull'inizio di ogni battito del metro (in 6/8 su 1 e 4)
      let acc = inBatt === 0, s = 0;
      const secondario = m.battiti.some((b) => { const ok = s === inBatt; s += b; return ok; });
      out.push({ t: t0 + tick * sTick, accento: acc, secondario, muto: muti(tick) });
      t += 1;
    }
    return out;
  }

  async function via() {
    const es = R.es;
    if (es.stato === 'suona') return;
    radice.motore.avvia();
    radice.motore.sblocca && radice.motore.sblocca();
    if (es.modo === 'dettato') { ascoltaRitmo(); return; }
    if (es.modo === 'calibra') return calibra();
    if (es.modo === 'pulsazione') return pulsazione();
    return leggi();
  }

  function preparaTocchi(es) {
    es.tocchi = [];
    const pad = $('ritmo-pad');
    const tocca = (t) => {
      if (es.stato !== 'suona') return;
      es.tocchi.push(t - ST.latenza());
      pad.classList.remove('colpo'); void pad.offsetWidth; pad.classList.add('colpo');
    };
    pad.onpointerdown = (e) => { e.preventDefault(); tocca(e.timeStamp || performance.now()); };
    R.tasto = (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || $('vista-ritmo').hidden) return;
      if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); tocca(e.timeStamp || performance.now()); }
    };
    // anche le note di una tastiera MIDI o del microfono valgono come colpi
    radice.Ingressi.suNota = (n) => { if (n.on) tocca(n.t + ST.latenza()); };
  }

  function leggi() {
    const es = R.es;
    const ctx = radice.motore.ctx;
    const { m, croma, sTick, attaccoTick } = tempi(es);
    const { eventi, totale } = ST.eventiRitmo(es.ritmo);
    const t0 = ctx.currentTime + 0.25;
    const perf = ST.orologio();
    const modoMet = $('ritmo-metronomo').value; // sempre, primo, attacco, nessuno
    const click = battitiClick(m, croma, 0, attaccoTick + totale, sTick, t0, (tick) => {
      if (tick < attaccoTick) return false;
      if (modoMet === 'attacco' || modoMet === 'nessuno') return true;
      if (modoMet === 'primo') return (tick - attaccoTick) % ST.tickBattuta(es.ritmo.metro) !== 0;
      return false;
    });
    ST.metronomo(click);
    radice.Ingressi.silenzi = click.filter((c) => !c.muto).map((c) => perf(c.t));
    es.attesi = eventi.filter((e) => !e.pausa).map((e) => ({ ...e, ms: perf(t0 + (attaccoTick + e.tick) * sTick) }));
    es.tuttiEventi = eventi;
    preparaTocchi(es);
    es.stato = 'suona';
    $('ritmo-via').hidden = true;
    $('ritmo-ascolta').hidden = true;
    animaCursore(es, eventi, t0, attaccoTick, sTick, perf);
    const fineMs = perf(t0 + (attaccoTick + totale) * sTick) + 700;
    $('ritmo-stato').textContent = 'Uno, due, tre… si parte dopo la battuta di attacco.';
    clearTimeout(R.timer);
    R.timer = setTimeout(() => valuta(), Math.max(0, fineMs - performance.now()));
  }

  function animaCursore(es, eventi, t0, attaccoTick, sTick, perf) {
    const ctx = radice.motore.ctx;
    let ultimo = null;
    const passo = () => {
      if (es.stato !== 'suona') { document.querySelectorAll('#ritmo-foglio .attiva').forEach((x) => x.classList.remove('attiva')); return; }
      const tick = (ctx.currentTime - t0) / sTick - attaccoTick;
      if (tick < 0) {
        const b = Math.floor((tick + attaccoTick) / (attaccoTick / ST.METRI[es.ritmo.metro].battiti.length));
        $('ritmo-stato').textContent = `Attacco: ${b + 1}…`;
      } else {
        $('ritmo-stato').textContent = 'Battere ogni nota.';
        let att = null;
        for (const e of eventi) { if (e.tick <= tick) att = e; else break; }
        const id = att ? `${att.pausa ? 'r' : 'n'}${eventi.indexOf(att)}` : null;
        if (id !== ultimo) {
          if (ultimo) { const x = document.getElementById(ultimo); if (x) x.classList.remove('attiva'); }
          if (id) { const x = document.getElementById(id); if (x) x.classList.add('attiva'); }
          ultimo = id;
        }
      }
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  function finestra(es) {
    // tolleranza: un terzo della nota più breve, fra 60 e 160 ms
    const sTick = tempi(es).sTick * 1000;
    return (a) => Math.max(60, Math.min(160, Math.min(a.durata, 12) * sTick * 0.45));
  }

  function valuta() {
    const es = R.es;
    es.stato = 'fatto';
    radice.Ingressi.silenzi = [];
    const { esito, extra } = ST.confronta(es.attesi, es.tocchi, finestra(es));
    const presi = esito.filter((x) => x.scarto != null);
    const buoniMs = 70;
    const precisi = presi.filter((x) => Math.abs(x.scarto) <= buoniMs).length;
    const medio = presi.length ? presi.reduce((a, x) => a + x.scarto, 0) / presi.length : 0;
    const varianza = presi.length ? Math.sqrt(presi.reduce((a, x) => a + (x.scarto - medio) ** 2, 0) / presi.length) : 0;
    // figure: riuscita se tutte le note della cellula sono state prese con buona precisione
    const perCella = {};
    esito.forEach((x) => {
      const ch = `${x.battuta}:${x.cella}:${Math.floor(x.tick / 12)}`;
      if (!perCella[ch]) perCella[ch] = { id: x.cella, ok: true };
      if (x.scarto == null || Math.abs(x.scarto) > 110) perCella[ch].ok = false;
    });
    const sbagliate = {};
    Object.values(perCella).forEach((c) => { ST.annota('cellule', c.id, c.ok); if (!c.ok) sbagliate[c.id] = (sbagliate[c.id] || 0) + 1; });
    // colore delle note sullo spartito
    esito.forEach((x) => {
      const el = document.getElementById(`n${es.tuttiEventi.indexOf(es.tuttiEventi.find((e) => e.tick === x.tick && !e.pausa))}`);
      if (!el) return;
      el.classList.add(x.scarto == null ? 'esito-mancata' : Math.abs(x.scarto) <= buoniMs ? 'esito-ok' : x.scarto < 0 ? 'esito-anticipo' : 'esito-ritardo');
    });
    const punteggio = esito.length ? (precisi + 0.5 * (presi.length - precisi) - 0.5 * extra.length) / esito.length : 0;
    const p = Math.max(0, Math.min(1, punteggio));
    es.risultati.push(p);
    es.k += 1;
    $('ritmo-progresso').style.width = `${(es.k / VOLTE) * 100}%`;
    $('ritmo-esito').innerHTML = `<b>${Math.round(p * 100)}%</b> · ${precisi} precise, ${presi.length - precisi} imprecise, ${esito.length - presi.length} mancate${extra.length ? `, ${extra.length} in più` : ''} · scarto medio ${medio >= 0 ? '+' : ''}${Math.round(medio)} ms`;
    grafico(esito, extra);
    const consigli = ST.consigliRitmo({ medio, varianza, extra: extra.length, mancate: esito.length - presi.length, sbagliateCellule: Object.keys(sbagliate).sort((a, b) => sbagliate[b] - sbagliate[a]) });
    $('ritmo-consigli').innerHTML = consigli.map((c) => `<li>${c}</li>`).join('');
    $('ritmo-stato').textContent = es.k >= VOLTE ? 'Tappa completata.' : 'Verde = a tempo, blu = in anticipo, arancio = in ritardo, rosso = mancata.';
    chiudiTurno();
  }

  function chiudiTurno() {
    const es = R.es;
    $('ritmo-avanti').hidden = false;
    $('ritmo-avanti').textContent = es.k >= VOLTE ? 'Risultato' : 'Avanti';
    $('ritmo-via').hidden = es.modo === 'pulsazione' || es.modo === 'calibra';
    $('ritmo-via').textContent = 'Ripeti';
    $('ritmo-ascolta').hidden = es.modo !== 'leggi';
    R.ripeti = true;
  }

  // scarti dei colpi nel tempo
  function grafico(esito, extra) {
    const w = 560, h = 110, mezzo = h / 2, scala = 0.25; // 4 ms per pixel
    const n = Math.max(1, esito.length - 1);
    const punti = esito.map((x, k) => {
      const cx = 20 + (k / n) * (w - 40);
      if (x.scarto == null) return `<circle cx="${cx}" cy="${mezzo}" r="5" class="mancata"/>`;
      const cy = Math.max(6, Math.min(h - 6, mezzo + x.scarto * scala));
      return `<circle cx="${cx}" cy="${cy}" r="5" class="${Math.abs(x.scarto) <= 70 ? 'ok' : x.scarto < 0 ? 'anticipo' : 'ritardo'}"/>`;
    }).join('');
    $('ritmo-grafico').innerHTML = `<svg viewBox="0 0 ${w} ${h}" class="grafico"><rect x="0" y="${mezzo - 70 * scala}" width="${w}" height="${140 * scala}" class="banda"/><line x1="0" x2="${w}" y1="${mezzo}" y2="${mezzo}" class="zero"/><text x="4" y="12">in anticipo</text><text x="4" y="${h - 4}">in ritardo</text>${punti}</svg>`;
  }

  // ------------------------------------------------------------ pulsazione interiore
  function pulsazione() {
    const es = R.es;
    const ctx = radice.motore.ctx;
    const perf = ST.orologio();
    const sB = 60 / es.tempo;
    const pausa = pausaPulsazione();
    const battiti = (2 + pausa + 2) * 4;
    const t0 = ctx.currentTime + 0.3;
    const click = [];
    for (let k = 0; k < battiti; k++) {
      const b = Math.floor(k / 4);
      click.push({ t: t0 + k * sB, accento: k % 4 === 0, muto: b >= 2 && b < 2 + pausa });
    }
    ST.metronomo(click);
    radice.Ingressi.silenzi = click.filter((c) => !c.muto).map((c) => perf(c.t));
    es.attesi = click.slice(4).map((c, k) => ({ ms: perf(c.t), durata: 12, tick: k * 12, muto: c.muto }));
    preparaTocchi(es);
    es.stato = 'suona';
    $('ritmo-via').hidden = true;
    const segna = () => {
      if (es.stato !== 'suona') return;
      const k = Math.floor((ctx.currentTime - t0) / sB);
      const b = Math.floor(k / 4);
      $('ritmo-stato').textContent = k < 4 ? 'Ascoltare il primo giro…' : b < 2 ? 'Battere insieme al click.' : b < 2 + pausa ? `Silenzio: continuare a battere (${b - 1} di ${pausa}).` : 'Il click torna: si è ancora insieme?';
      $('ritmo-foglio').querySelector('.spiega').classList.toggle('silenzio', b >= 2 && b < 2 + pausa);
      requestAnimationFrame(segna);
    };
    requestAnimationFrame(segna);
    clearTimeout(R.timer);
    R.timer = setTimeout(() => {
      es.stato = 'fatto';
      radice.Ingressi.silenzi = [];
      const { esito, extra } = ST.confronta(es.attesi, es.tocchi, () => sB * 450);
      const muti = esito.filter((x) => x.muto);
      const presi = muti.filter((x) => x.scarto != null);
      const precisi = presi.filter((x) => Math.abs(x.scarto) <= 80).length;
      const deriva = presi.length > 2 ? presi[presi.length - 1].scarto - presi[0].scarto : 0;
      const p = muti.length ? Math.max(0, (precisi + 0.5 * (presi.length - precisi) - 0.3 * extra.length) / muti.length) : 0;
      es.risultati.push(Math.min(1, p));
      es.k += 1;
      grafico(esito, extra);
      $('ritmo-esito').innerHTML = `<b>${Math.round(p * 100)}%</b> nel silenzio · ${precisi} battiti precisi su ${muti.length}`;
      const c = [];
      if (deriva < -60) c.push(`Nel silenzio si accelera (${Math.round(-deriva)} ms di anticipo alla fine): è il difetto più comune. Pensare la suddivisione «1 e 2 e» rallenta e stabilizza.`);
      else if (deriva > 60) c.push(`Nel silenzio si rallenta (${Math.round(deriva)} ms di ritardo alla fine): tenere il battito «in avanti», contando con decisione.`);
      if (p > 0.85) c.push(es.k < VOLTE ? 'Molto stabile: la prossima volta il silenzio sarà più lungo.' : 'Pulsazione solida: provare anche a tempi più lenti, che sono i più difficili da tenere.');
      if (!c.length) c.push('Contare a voce bassa nel silenzio e muovere leggermente il piede: il corpo aiuta a tenere il tempo.');
      $('ritmo-consigli').innerHTML = c.map((x) => `<li>${x}</li>`).join('');
      chiudiTurno();
    }, Math.max(0, perf(t0 + battiti * sB) - performance.now() + 600));
  }

  // ------------------------------------------------------------ calibrazione
  function calibra() {
    const es = R.es;
    const ctx = radice.motore.ctx;
    const perf = ST.orologio();
    const sB = 60 / 90;
    const t0 = ctx.currentTime + 0.3;
    const click = [];
    for (let k = 0; k < 16; k++) click.push({ t: t0 + k * sB, accento: k % 4 === 0 });
    ST.metronomo(click);
    const attesi = click.slice(4).map((c) => perf(c.t));
    const tocchi = [];
    es.stato = 'suona';
    const pad = $('ritmo-pad');
    pad.onpointerdown = (e) => { e.preventDefault(); tocchi.push(e.timeStamp || performance.now()); pad.classList.remove('colpo'); void pad.offsetWidth; pad.classList.add('colpo'); };
    R.tasto = (e) => { if (e.code === 'Space' && !e.repeat) { e.preventDefault(); tocchi.push(e.timeStamp || performance.now()); } };
    radice.Ingressi.suNota = (n) => { if (n.on) tocchi.push(n.t); };
    $('ritmo-via').hidden = true;
    $('ritmo-stato').textContent = 'Ascoltare quattro click, poi battere insieme ai successivi dodici.';
    clearTimeout(R.timer);
    R.timer = setTimeout(() => {
      es.stato = 'fatto';
      const scarti = attesi.map((a) => {
        const vicini = tocchi.map((t) => t - a).filter((d) => Math.abs(d) < sB * 500);
        return vicini.length ? vicini.reduce((x, y) => (Math.abs(y) < Math.abs(x) ? y : x)) : null;
      }).filter((x) => x != null).sort((a, b) => a - b);
      if (scarti.length < 8) {
        $('ritmo-esito').innerHTML = 'Troppi pochi colpi: riprovare battendo su ogni click.';
        $('ritmo-via').hidden = false; $('ritmo-via').textContent = 'Riprova';
        return;
      }
      const mediana = scarti[Math.floor(scarti.length / 2)];
      ST.imposta('latenza', Math.round(Math.max(-150, Math.min(300, mediana))));
      $('ritmo-esito').innerHTML = `Ritardo misurato: <b>${Math.round(mediana)} ms</b>. Ne terrò conto in tutti gli esercizi.`;
      $('ritmo-stato').textContent = 'Calibrazione fatta: si può ripetere quando si cambia dispositivo o cuffie.';
      $('ritmo-avanti').hidden = false; $('ritmo-avanti').textContent = 'Fatto';
      R.es.k = VOLTE;
    }, Math.max(0, perf(t0 + 16 * sB) - performance.now() + 500));
  }

  // ------------------------------------------------------------ ascolto (con il conteggio che si illumina)
  function ascoltaRitmo(conCursore = true) {
    const es = R.es;
    const ctx = radice.motore.ctx;
    radice.motore.avvia();
    const { m, croma, sTick, attaccoTick } = tempi(es);
    const { eventi, totale } = ST.eventiRitmo(es.ritmo);
    const t0 = ctx.currentTime + 0.2;
    ST.metronomo(battitiClick(m, croma, 0, attaccoTick + totale, sTick, t0, (tick) => tick >= attaccoTick && es.modo === 'dettato' && tick % ST.tickBattuta(es.ritmo.metro) !== 0));
    eventi.forEach((e) => { if (!e.pausa) radice.motore.nota(radice.S.suonoRitmo || 'pianoforte', 72, t0 + (attaccoTick + e.tick) * sTick, Math.max(0.08, e.durata * sTick * 0.9), 0.75); });
    if (conCursore && es.modo === 'leggi') {
      es.stato = 'suona';
      animaCursore(es, eventi, t0, attaccoTick, sTick, ST.orologio());
      clearTimeout(R.timer);
      R.timer = setTimeout(() => { es.stato = 'pronto'; }, ((attaccoTick + totale) * sTick + 0.4) * 1000);
    }
  }

  // ------------------------------------------------------------ dettato ritmico
  function disegnaDettato() {
    const es = R.es;
    const tk = radice.S.tk;
    const metro = es.ritmo.metro;
    const battiti = ST.METRI[metro].battiti;
    // la risposta finora, con pause «vuote» dove manca
    const risposta = { metro, battute: es.risposta.map((b) => b.map((id) => ST.CELLA[id])) };
    const tot = ST.tickBattuta(metro);
    const corpo = risposta.battute.map((bat, b) => {
      const pieno = bat.reduce((a, c) => a + c.durata, 0);
      const resto = [];
      let t = pieno, i = 0, s = 0;
      while (s < pieno && i < battiti.length) s += battiti[i++];
      for (; i < battiti.length; i++) resto.push(`<space dur="${battiti[i] === 18 ? 4 : 4}"${battiti[i] === 18 ? ' dots="1"' : ''}/>`);
      void t; void tot;
      return `<measure n="${b + 1}"><staff n="1"><layer n="1">${bat.map((c) => ST.cellaMei(c, { nota: (j, dm) => `<note${ST.attr({ ...dm, loc: 0, 'stem.dir': 'up' })}/>` })).join('')}${resto.join('')}</layer></staff></measure>`;
    }).join('');
    const mt = ST.METRI[metro];
    const larg = Math.min(1000, $('ritmo-foglio').clientWidth - 10);
    tk.setOptions({ scale: 70, pageWidth: Math.round(larg * 100 / 70), adjustPageHeight: true, header: 'none', footer: 'none', breaks: 'auto', pageMarginTop: 40, pageMarginBottom: 40, pageMarginLeft: 20, pageMarginRight: 20, font: 'Leipzig' });
    tk.loadData(`${ST.testa}<scoreDef meter.count="${mt.conta}" meter.unit="${mt.unita}"><staffGrp><staffDef n="1" lines="1"><clef shape="perc" line="1"/></staffDef></staffGrp></scoreDef><section>${corpo}</section>${ST.coda}`);
    $('ritmo-foglio').innerHTML = tk.renderToSVG(1);
    // tavolozza delle figure del livello adatte al metro
    const pal = $('ritmo-palette');
    pal.innerHTML = '';
    const adatte = es.livello.cellule.map((id) => ST.CELLA[id]).filter((c) => battiti.includes(c.battito) || (c.battito % 12 === 0 && battiti[0] === 12 && c.durata <= tot));
    adatte.forEach((c) => {
      const b = document.createElement('button');
      b.className = 'figura';
      b.title = c.nome;
      tk.setOptions({ scale: 45, pageWidth: 600, adjustPageHeight: true, header: 'none', footer: 'none', breaks: 'none', pageMarginTop: 10, pageMarginBottom: 0, pageMarginLeft: 0, pageMarginRight: 0, font: 'Leipzig' });
      tk.loadData(`${ST.testa}<scoreDef><staffGrp><staffDef n="1" lines="0"><clef shape="perc" line="1" visible="false"/></staffDef></staffGrp></scoreDef><section><measure right="invis"><staff n="1"><layer n="1">${ST.cellaMei(c, { nota: (j, dm) => `<note${ST.attr({ ...dm, loc: 0, 'stem.dir': 'up' })}/>` })}</layer></staff></measure></section>${ST.coda}`);
      b.innerHTML = tk.renderToSVG(1);
      b.onclick = () => aggiungiFigura(c);
      pal.appendChild(b);
    });
    const canc = document.createElement('button');
    canc.className = 'figura testo';
    canc.textContent = '⌫ Togli';
    canc.onclick = () => { for (let b = es.risposta.length - 1; b >= 0; b--) if (es.risposta[b].length) { es.risposta[b].pop(); break; } disegnaDettato(); };
    pal.appendChild(canc);
    const ok = document.createElement('button');
    ok.className = 'figura testo oro';
    ok.textContent = 'Controlla';
    ok.onclick = controllaDettato;
    pal.appendChild(ok);
  }
  function aggiungiFigura(c) {
    const es = R.es;
    const tot = ST.tickBattuta(es.ritmo.metro);
    const b = es.risposta.findIndex((bat) => bat.reduce((a, id) => a + ST.CELLA[id].durata, 0) < tot);
    if (b < 0) return;
    const pieno = es.risposta[b].reduce((a, id) => a + ST.CELLA[id].durata, 0);
    if (pieno + c.durata > tot) { $('ritmo-stato').textContent = 'Questa figura non entra nella battuta: ne resta meno spazio.'; return; }
    es.risposta[b].push(c.id);
    disegnaDettato();
  }
  function controllaDettato() {
    const es = R.es;
    // si confrontano le durate (figure diverse che suonano uguali valgono)
    const piatto = (battute) => battute.flatMap((bat) => bat.flatMap((c) => c.parti.map(([d, p]) => `${d}${p ? 'p' : ''}`))).join(',');
    const giusto = piatto(es.ritmo.battute) === piatto(es.risposta.map((b) => b.map((id) => ST.CELLA[id])));
    es.ritmo.battute.flat().forEach((c, k) => { void k; ST.annota('cellule', c.id, giusto); });
    es.risultati.push(giusto ? 1 : 0);
    es.k += 1;
    $('ritmo-progresso').style.width = `${(es.k / VOLTE) * 100}%`;
    $('ritmo-esito').innerHTML = giusto ? '<b>Giusto!</b>' : '<b>Non è così:</b> ecco il ritmo giusto, con il conteggio. Riascoltarlo seguendo le sillabe.';
    if (!giusto) { disegna(true); }
    $('ritmo-consigli').innerHTML = giusto ? '' : [...new Set(es.ritmo.battute.flat().map((c) => c.id))].map((id) => ST.CONSIGLI_CELLA[id]).filter(Boolean).slice(0, 2).map((x) => `<li>${x}</li>`).join('');
    $('ritmo-palette').innerHTML = '';
    $('ritmo-avanti').hidden = false;
    $('ritmo-avanti').textContent = es.k >= VOLTE ? 'Risultato' : 'Avanti';
    $('ritmo-via').hidden = false;
    $('ritmo-via').textContent = 'Riascolta';
  }

  // ------------------------------------------------------------ fine della tappa
  function avanti() {
    const es = R.es;
    if (es.modo === 'calibra') { radice.esci(); return; }
    if (es.k < VOLTE) { nuovo(); return; }
    const media = es.risultati.reduce((a, b) => a + b, 0) / es.risultati.length;
    const n = media >= 0.9 ? 3 : media >= 0.75 ? 2 : media >= 0.55 ? 1 : 0;
    ST.registraSessione(`ritmo-${es.modo}`, $('ritmo-titolo').textContent, media, (performance.now() - es.inizio) / 1000);
    if (es.modo === 'leggi') {
      const prima = ST.prog().livelli[es.livello.id];
      if (!prima || n > prima.stelle) { ST.prog().livelli[es.livello.id] = { stelle: n, perc: media, data: new Date().toISOString() }; radice.salvaRecord(); }
    }
    ST.imposta(`tempo-${es.modo}`, es.tempo);
    radice.fineGenerica({
      stelle: n,
      titolo: ['Ancora un po\' di esercizio', 'Buon inizio', 'Molto bene', 'Eccellente'][n],
      dettaglio: `Media ${Math.round(media * 100)}% su ${es.risultati.length} esercizi, a ${es.tempo} battiti al minuto.` +
        (n >= 2 && es.modo === 'leggi' ? ' Si può passare al livello successivo o aumentare il tempo.' : n < 2 ? ' Conviene ripetere più lentamente: la precisione viene prima della velocità.' : ''),
      ripeti: () => avvia({ modo: es.modo, livello: es.livello, tempo: es.tempo }),
      prossimo: radice.sessione ? null : (es.modo === 'leggi' && n >= 2 ? () => { const k = ST.LIVELLI_RITMO.indexOf(es.livello); avvia({ modo: 'leggi', livello: ST.LIVELLI_RITMO[Math.min(k + 1, ST.LIVELLI_RITMO.length - 1)] }); } : null),
    });
  }

  function collega() {
    $('ritmo-via').onclick = () => {
      const es = R.es;
      if (R.ripeti && es.modo === 'dettato') { ascoltaRitmo(); return; }
      if (R.ripeti) { R.ripeti = false; nuovo(true); if (es.modo !== 'dettato') via(); return; }
      via();
    };
    $('ritmo-ascolta').onclick = () => { radice.motore.avvia(); ascoltaRitmo(); };
    $('ritmo-avanti').onclick = () => { R.ripeti = false; avanti(); };
    $('ritmo-tempo').oninput = (e) => { R.es.tempo = +e.target.value; $('ritmo-tempo-val').textContent = e.target.value; };
    $('ritmo-conteggio').onchange = (e) => { ST.imposta('conteggio', e.target.checked); if (R.es && R.es.ritmo && R.es.modo === 'leggi' && R.es.stato !== 'suona') disegna(); };
    $('ritmo-metronomo').onchange = (e) => ST.imposta('metronomo', e.target.value);
    document.addEventListener('keydown', (e) => { if (R.tasto) R.tasto(e); });
    $('ritmo-libero-via').onclick = () => avvia({ modo: $('ritmo-modo-libero').value, livello: ST.LIVELLI_RITMO.find((l) => l.id === $('ritmo-livello-libero').value) });
    $('ritmo-pulsazione').onclick = () => avvia({ modo: 'pulsazione', livello: ST.LIVELLI_RITMO[0] });
    $('ritmo-calibra').onclick = () => avvia({ modo: 'calibra', livello: ST.LIVELLI_RITMO[0], tempo: 90 });
  }
  function ferma() {
    clearTimeout(R.timer);
    if (R.es) R.es.stato = 'fermo';
    radice.Ingressi.silenzi = [];
    if (radice.motore.silenzio) radice.motore.silenzio();
  }

  radice.Ritmo = { costruisci, collega, avvia, ferma, livelloAttuale, _es: () => R.es };
})(window);
