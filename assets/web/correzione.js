/* Musicalia — correzione di uno spartito riconosciuto da PDF:
   importazione del MusicXML nell'editor, battute da controllare, PDF originale accanto. */
'use strict';

// ---------- lettura di un .mxl (zip) senza librerie ----------
async function decomprimi(dati, metodo) {
  if (metodo === 0) return dati;
  if (typeof DecompressionStream === 'undefined') throw new Error('Questo dispositivo non sa aprire i file .mxl');
  const flusso = new Blob([dati]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(flusso).arrayBuffer());
}
async function testoDaMxl(buffer) {
  const u = new Uint8Array(buffer), dv = new DataView(buffer);
  let fine = -1;
  for (let i = u.length - 22; i >= Math.max(0, u.length - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50) { fine = i; break; }
  if (fine < 0) throw new Error('File .mxl danneggiato');
  const n = dv.getUint16(fine + 10, true);
  let pos = dv.getUint32(fine + 16, true);
  const voci = {};
  const dec = new TextDecoder();
  for (let k = 0; k < n; k++) {
    const metodo = dv.getUint16(pos + 10, true), compr = dv.getUint32(pos + 20, true);
    const ln = dv.getUint16(pos + 28, true), le = dv.getUint16(pos + 30, true), lc = dv.getUint16(pos + 32, true);
    const loc = dv.getUint32(pos + 42, true);
    const nome = dec.decode(u.subarray(pos + 46, pos + 46 + ln));
    voci[nome] = { metodo, compr, loc };
    pos += 46 + ln + le + lc;
  }
  const leggi = async (nome) => {
    const v = voci[nome];
    const inizio = v.loc + 30 + dv.getUint16(v.loc + 26, true) + dv.getUint16(v.loc + 28, true);
    return dec.decode(await decomprimi(u.slice(inizio, inizio + v.compr), v.metodo));
  };
  let radice = null;
  if (voci['META-INF/container.xml']) {
    const m = (await leggi('META-INF/container.xml')).match(/full-path="([^"]+)"/);
    if (m && voci[m[1]]) radice = m[1];
  }
  if (!radice) radice = Object.keys(voci).find((x) => !x.startsWith('META-INF') && /\.(xml|musicxml)$/i.test(x));
  if (!radice) throw new Error('Nel file .mxl non c\'è uno spartito');
  return leggi(radice);
}

/** Crea una composizione dal brano indicato (MusicXML o .mxl). */
async function importaBrano(indirizzo, originale) {
  const r = await fetch(indirizzo);
  if (!r.ok) throw new Error('Spartito non trovato');
  const xml = /\.mxl$/i.test(indirizzo) ? await testoDaMxl(await r.arrayBuffer()) : await r.text();
  const { comp, rapporto } = P.daMusicXml(xml);
  if (originale) comp.originale = originale;
  comp.fonte = indirizzo;   // spartito della biblioteca da cui viene: le correzioni vi vengono scritte
  comp.fonte = indirizzo;
  return { comp, rapporto };
}

// ---------- battute da controllare ----------
function sospette() { return S.comp.battute.map((b, k) => (b.sospetta ? k : -1)).filter((k) => k >= 0); }
function segnaSospette() {
  document.body.style.setProperty('--alto-testata', `${document.querySelector('.testata').offsetHeight}px`);
  document.querySelectorAll('.battuta-sospetta').forEach((e) => e.remove());
  for (const k of sospette()) {
    const m = document.getElementById(S.comp.battute[k].id);
    if (!m) continue;
    const pagina = m.closest('.pagina'), pr = pagina.getBoundingClientRect(), r = m.getBoundingClientRect();
    const d = document.createElement('div');
    d.className = `battuta-sospetta${S.comp.battute[k].motivo === 'memoria' ? ' da-memoria' : ''}`;
    Object.assign(d.style, { left: `${r.left - pr.left - 3}px`, top: `${r.top - pr.top - 3}px`, width: `${r.width + 6}px`, height: `${r.height + 6}px` });
    pagina.appendChild(d);
  }
  aggiornaControllo();
}
function aggiornaControllo() {
  const barra = $('controllo');
  if (!barra) return;
  const lista = sospette();
  barra.hidden = !lista.length;
  if (!lista.length) return;
  const bat = S.comp.battute[S.cursore.b];
  const qui = bat && bat.sospetta;
  const totale = lista.length === 1 ? '1 battuta da controllare' : `${lista.length} battute da controllare`;
  $('controllo-testo').textContent = qui ? `Battuta ${S.cursore.b + 1}: ${MOTIVI[bat.motivo] || MOTIVI.ritmo} · ${totale}` : totale;
  $('controllo-ok').disabled = !qui;
  const rl = $('controllo-rileggi');
  if (rl) rl.hidden = !puoRileggere(S.cursore.b);
}
const MOTIVI = {
  ritmo: 'il ritmo non torna con il tempo',
  'note perse': 'alcune note non sono state lette',
  confronto: 'homr e Audiveris non concordano',
  memoria: 'corretta con la memoria delle correzioni, da verificare',
  riletta: 'riletta dal PDF, da verificare',
};
function vaiASospetta(dir) {
  const lista = sospette();
  if (!lista.length) return;
  const b = S.cursore.b;
  let k = dir > 0 ? lista.find((x) => x > b) : [...lista].reverse().find((x) => x < b);
  if (k === undefined) k = dir > 0 ? lista[0] : lista[lista.length - 1];
  S.cursore = { b: k, r: 0, v: 0, i: 0 };
  S.sel = [];
  evidenzia();
  const m = document.getElementById(S.comp.battute[k].id);
  if (m) {
    const r = m.getBoundingClientRect();
    window.scrollBy({ top: r.top - window.innerHeight * 0.3, behavior: 'smooth' });
  }
  mostraPaginaOriginale(k);
}
function battutaControllata() {
  const bat = S.comp.battute[S.cursore.b];
  if (!bat || !bat.sospetta) return;
  modifica(() => { delete bat.sospetta; delete bat.motivo; });
  vaiASospetta(1);
}

// ---------- PDF originale accanto ----------
const ORIG = { doc: null, caricamento: null, scala: 1 };
async function pdfjs() {
  const m = await import('./pdfjs/pdf.min.mjs');
  m.GlobalWorkerOptions.workerSrc = new URL('./pdfjs/pdf.worker.min.mjs', location.href).href;
  return m;
}
async function apriOriginale() {
  if (!S.comp.originale) return;
  document.body.classList.add('con-originale');
  $('mostra-originale').classList.add('on');
  disegna();
  if (ORIG.doc || ORIG.caricamento) return;
  const cont = $('originale-pagine');
  cont.innerHTML = '<p class="originale-attesa">Apertura del PDF…</p>';
  ORIG.caricamento = (async () => {
    try {
      const lib = await pdfjs();
      ORIG.doc = await lib.getDocument({ url: S.comp.originale, isEvalSupported: false }).promise;
      cont.innerHTML = '';
      for (let i = 1; i <= ORIG.doc.numPages; i++) {
        const c = document.createElement('canvas');
        c.className = 'originale-pagina'; c.dataset.n = i;
        cont.appendChild(c);
      }
      await disegnaOriginale();
      mostraPaginaOriginale(S.cursore.b);
    } catch (e) {
      cont.innerHTML = `<p class="originale-attesa">Non è stato possibile aprire il PDF originale (${e.message || e}).</p>`;
    } finally { ORIG.caricamento = null; }
  })();
}
function chiudiOriginale() {
  document.body.classList.remove('con-originale');
  $('mostra-originale').classList.remove('on');
  disegna();
}
async function disegnaOriginale() {
  if (!ORIG.doc) return;
  const larg = $('originale-pagine').clientWidth - 16;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  for (const c of document.querySelectorAll('.originale-pagina')) {
    const pag = await ORIG.doc.getPage(+c.dataset.n);
    const base = pag.getViewport({ scale: 1 });
    const vp = pag.getViewport({ scale: (larg / base.width) * ORIG.scala * dpr });
    c.width = vp.width; c.height = vp.height;
    c.style.width = `${vp.width / dpr}px`;
    await pag.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  }
}
// porta il PDF alla battuta: con la sua posizione nella pagina (letta dal riconoscimento) la si
// incornicia esattamente; altrimenti si va più o meno alla stessa altezza del brano
function mostraPaginaOriginale(b) {
  if (!ORIG.doc || !document.body.classList.contains('con-originale')) return;
  const cont = $('originale-pagine');
  const bat = S.comp.battute[b];
  cont.querySelectorAll('.originale-riquadro').forEach((e) => e.remove());
  const tela = bat && bat.pos && cont.querySelector(`.originale-pagina[data-n="${bat.pos.p}"]`);
  if (tela && tela.offsetHeight) {
    const r = document.createElement('div');
    r.className = 'originale-riquadro';
    const { x0, y0, x1, y1 } = bat.pos;
    Object.assign(r.style, {
      left: `${tela.offsetLeft + x0 * tela.offsetWidth}px`, top: `${tela.offsetTop + y0 * tela.offsetHeight}px`,
      width: `${(x1 - x0) * tela.offsetWidth}px`, height: `${(y1 - y0) * tela.offsetHeight}px`,
    });
    cont.appendChild(r);
    const centro = tela.offsetTop + ((y0 + y1) / 2) * tela.offsetHeight;
    cont.scrollTo({ top: centro - cont.clientHeight * 0.4, left: Math.max(0, tela.offsetLeft + x0 * tela.offsetWidth - 20), behavior: 'smooth' });
    return;
  }
  const quota = b / Math.max(1, S.comp.battute.length);
  cont.scrollTo({ top: quota * (cont.scrollHeight - cont.clientHeight * 0.5), behavior: 'smooth' });
}

// ---------- rilettura di un rigo dal PDF ----------
/** Le battute dello stesso sistema (rigo) della battuta b, dalla posizione nel PDF. */
function sistemaDi(b) {
  const bat = S.comp.battute[b];
  if (!bat || !bat.pos) return null;
  const stesso = (x) => x && x.pos && x.pos.p === bat.pos.p && Math.abs(x.pos.y0 - bat.pos.y0) < 0.02 && Math.abs(x.pos.y1 - bat.pos.y1) < 0.02;
  let da = b, a = b;
  while (da > 0 && stesso(S.comp.battute[da - 1]) && S.comp.battute[da - 1].pos.x0 < S.comp.battute[da].pos.x0) da--;
  while (a < S.comp.battute.length - 1 && stesso(S.comp.battute[a + 1]) && S.comp.battute[a + 1].pos.x0 > S.comp.battute[a].pos.x0) a++;
  const tutte = S.comp.battute.slice(da, a + 1);
  return {
    da, a, p: bat.pos.p,
    x0: Math.min(...tutte.map((x) => x.pos.x0)), x1: Math.max(...tutte.map((x) => x.pos.x1)),
    y0: Math.min(...tutte.map((x) => x.pos.y0)), y1: Math.max(...tutte.map((x) => x.pos.y1)),
  };
}
function puoRileggere(b) {
  return !!(S.comp.originale && window.flutter_inappwebview && sistemaDi(b));
}
function finestra(titolo, testo, scelte) {
  return new Promise((ok) => {
    const f = document.createElement('div');
    f.className = 'finestra-rilettura';
    f.innerHTML = '<div class="finestra-scheda"><b></b><p></p><div class="finestra-scelte"></div></div>';
    f.querySelector('b').textContent = titolo;
    f.querySelector('p').textContent = testo;
    for (const [etichetta, valore, principale] of scelte) {
      const bt = document.createElement('button');
      bt.className = principale ? 'pillola-chiara on' : 'pillola-chiara';
      bt.textContent = etichetta;
      bt.onclick = () => { f.remove(); ok(valore); };
      f.querySelector('.finestra-scelte').appendChild(bt);
    }
    document.body.appendChild(f);
  });
}
async function rileggiRigo() {
  const b = S.cursore.b;
  const sis = sistemaDi(b);
  if (!sis) return;
  const n = sis.a - sis.da + 1;
  const pulsante = $('controllo-rileggi');
  pulsante.disabled = true;
  const prima = pulsante.textContent;
  pulsante.textContent = 'Rilettura del rigo…';
  let xml = null;
  try {
    xml = await window.flutter_inappwebview.callHandler('rileggi', sis.p, sis.x0, sis.y0, sis.x1, sis.y1, S.comp.fonte || '', S.comp.originale || '');
  } catch (e) { xml = null; }
  pulsante.disabled = false;
  pulsante.textContent = prima;
  if (!xml || typeof xml !== 'string') {
    await finestra('Rilettura non riuscita', 'Non è stato possibile rileggere questo rigo del PDF.', [['Chiudere', null, true]]);
    return;
  }
  let letto;
  try { letto = P.daMusicXml(xml).comp; } catch (e) { letto = null; }
  if (!letto || letto.righi.length !== S.comp.righi.length) {
    await finestra('Rilettura non utilizzabile', `La rilettura ha trovato ${letto ? letto.righi.length : 0} righi invece di ${S.comp.righi.length}.`, [['Chiudere', null, true]]);
    return;
  }
  const m = letto.battute.length;
  const scelte = [];
  if (m === n) scelte.push([`Sostituire la battuta ${b + 1}`, 'una', true]);
  scelte.push([m === n ? `Sostituire tutto il rigo (battute ${sis.da + 1}–${sis.a + 1})` : `Sostituire il rigo con le ${m} battute rilette`, 'rigo', m !== n]);
  scelte.push(['Annullare', null, false]);
  const testo = m === n
    ? `Il rigo è stato riletto più da vicino (${m} battute). Le battute rilette restano segnate da controllare.`
    : `La rilettura ha trovato ${m} battute in questo rigo, mentre ora ce ne sono ${n}: si può sostituire solo il rigo intero.`;
  const scelta = await finestra('Rigo riletto', testo, scelte);
  if (!scelta) return;
  const copia = (da, verso) => {
    verso.righi = JSON.parse(JSON.stringify(da.righi));
    if (da.v2) verso.v2 = JSON.parse(JSON.stringify(da.v2)); else delete verso.v2;
    // nuovi identificatori: le note rilette non devono avere gli stessi di altre
    const rinomina = (lv) => lv.forEach((ev) => { ev.id = P.nuovoId(); });
    verso.righi.forEach(rinomina);
    (verso.v2 || []).forEach((v) => v && rinomina(v));
    verso.sospetta = true;
    verso.motivo = 'riletta';
  };
  modifica(() => {
    if (scelta === 'una') {
      copia(letto.battute[b - sis.da], S.comp.battute[b]);
    } else if (m === n) {
      for (let k = 0; k < n; k++) copia(letto.battute[k], S.comp.battute[sis.da + k]);
    } else {
      const pos = S.comp.battute[sis.da].pos;
      const nuove = letto.battute.map((x, k) => {
        const nb = P.nuovaBattuta(S.comp.righi.length);
        copia(x, nb);
        nb.pos = { ...pos, x0: sis.x0 + (sis.x1 - sis.x0) * (k / m), x1: sis.x0 + (sis.x1 - sis.x0) * ((k + 1) / m), y0: sis.y0, y1: sis.y1 };
        return nb;
      });
      S.comp.battute.splice(sis.da, n, ...nuove);
    }
  });
}

function preparaCorrezione() {
  const pulsante = $('mostra-originale');
  // il pulsante c'è sempre in correzione: se il PDF non è noto, lo si sceglie e resta collegato al brano
  const puoCollegare = parametri.get('puoCollegare') === '1' && !!window.flutter_inappwebview;
  pulsante.hidden = !S.comp.originale && !puoCollegare;
  pulsante.onclick = async () => {
    if (document.body.classList.contains('con-originale')) { chiudiOriginale(); return; }
    if (!S.comp.originale) {
      let server = null;
      try { server = await window.flutter_inappwebview.callHandler('scegliOriginale'); } catch (e) { /* annullato */ }
      if (!server) return;
      S.comp.originale = server;
      ORIG.doc = null;
      if (typeof salvaPresto === 'function') salvaPresto();
    }
    apriOriginale();
  };
  $('originale-chiudi').onclick = chiudiOriginale;
  $('originale-piu').onclick = () => { ORIG.scala = Math.min(3, ORIG.scala * 1.25); disegnaOriginale(); };
  $('originale-meno').onclick = () => { ORIG.scala = Math.max(0.5, ORIG.scala / 1.25); disegnaOriginale(); };
  $('controllo-prec').onclick = () => vaiASospetta(-1);
  $('controllo-succ').onclick = () => vaiASospetta(1);
  $('controllo-ok').onclick = battutaControllata;
  if ($('controllo-rileggi')) $('controllo-rileggi').onclick = rileggiRigo;
  // il PDF accanto segue la battuta su cui si lavora
  const evidenziaPrima = window.evidenzia;
  let ultimaVista = -1;
  window.evidenzia = function (...a) {
    const r = evidenziaPrima.apply(this, a);
    if (S.cursore && S.cursore.b !== ultimaVista) { ultimaVista = S.cursore.b; mostraPaginaOriginale(S.cursore.b); }
    aggiornaControllo();
    return r;
  };
  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(disegnaOriginale, 300); });
  // su schermi larghi l'originale si apre da solo, se scelto nelle impostazioni
  if (S.comp.originale && parametri.get('apriOriginale') === '1' && window.innerWidth >= 900) apriOriginale();
}
