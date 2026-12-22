// Musicalia — leggio: visualizzazione (Verovio) ed esecuzione
'use strict';

const $ = (id) => document.getElementById(id);
const parametri = new URLSearchParams(location.search);

const stato = {
  tk: null,
  scala: 42,
  eventi: [],        // {t, d, p, id, staff}
  timemap: [],
  battiti: [],       // {t, accento}
  durata: 0,
  numeroStaff: 1,
  staffDi: new Map(),
  mani: 'ds',
  strumenti: [],
  suono: 'acoustic_grand_piano',
  inEsecuzione: false,
  metronomo: false,
  fattore: 1,
  da: 0,             // ms di partitura da cui si è partiti
  t0: 0,             // tempo AudioContext corrispondente a "da"
  prossimo: 0,
  prossimoBattito: 0,
  timer: null,
  posizione: 0,
  attive: new Set(),
  battutaAttiva: null,
  indiceTm: 0,
  // aspetto, ricordato per ogni brano
  modo: 'scorrimento',     // oppure 'pagine'
  righi: 'normale',
  note: 'normale',
  pagina: 0,               // prima pagina visibile (a pagine)
  perVista: 1,             // pagine affiancate
};
const SPAZIO_RIGHI = { stretto: [8, 8], normale: [14, 12], ampio: [24, 18] };          // spacingSystem, spacingStaff
const SPAZIO_NOTE = { stretto: [0.2, 0.55], normale: [0.25, 0.6], ampio: [0.33, 0.66] };  // spacingLinear, spacingNonLinear
try {
  const v = JSON.parse(parametri.get('vista') || '{}');
  if (v.scala >= 26 && v.scala <= 80) stato.scala = v.scala;
  if (v.modo === 'pagine' || v.modo === 'scorrimento') stato.modo = v.modo;
  if (SPAZIO_RIGHI[v.righi]) stato.righi = v.righi;
  if (SPAZIO_NOTE[v.note]) stato.note = v.note;
} catch (e) { /* aspetto predefinito */ }
function salvaVista() {
  try { window.flutter_inappwebview?.callHandler('vista', JSON.stringify({ scala: stato.scala, modo: stato.modo, righi: stato.righi, note: stato.note })); } catch (e) { /* fuori dall'app */ }
}

function attesa(testo, frazione) {
  if (testo) $('attesa-testo').textContent = testo;
  if (frazione != null) $('barretta').style.width = `${Math.round(frazione * 100)}%`;
}
function fineAttesa() { $('attesa').classList.add('via'); }
function errore(msg) {
  $('attesa').classList.remove('via');
  $('attesa').querySelector('.attesa-box').innerHTML =
    `<img class="chiave" src="chiave.svg" alt=""><div class="errore">${msg}</div>`;
}

function aBase64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

// ---------- caricamento ----------
/** Le correzioni salvate dalle versioni precedenti ripetevano la trave su ogni nota degli accordi:
 *  Verovio ne perdeva le note. Qui si tolgono le travi dalle note «chord» prima di caricare. */
function riparaTravi(xml) {
  const accordo = /<chord\s*\/>|<chord\s*>\s*<\/chord>/;
  if (!accordo.test(xml)) return xml;
  // ogni nota (con o senza attributi): se è una nota «chord», via le travi
  return xml.replace(/<note\b[^>]*>[\s\S]*?<\/note>/g, (n) => (accordo.test(n) ? n.replace(/<beam\b[^>]*>[^<]*<\/beam>\s*/g, '') : n));
}

async function carica() {
  const brano = parametri.get('brano');
  if (!brano) { errore('Nessuno spartito indicato.'); return; }
  attesa('Lettura del brano…', 0.15);
  const risposta = await fetch(brano);
  if (!risposta.ok) throw new Error('File non trovato');
  const nome = brano.toLowerCase();
  let ok;
  if (nome.endsWith('.mxl')) {
    ok = stato.tk.loadZipDataBase64(aBase64(await risposta.arrayBuffer()));
  } else {
    ok = stato.tk.loadData(riparaTravi(await risposta.text()));
  }
  if (!ok) throw new Error('Formato non riconosciuto');
  attesa('Impaginazione…', 0.35);
  disegna();
  preparaEsecuzione();
}

function disegna() {
  const tk = stato.tk;
  const aPagine = stato.modo === 'pagine';
  // a pagine: pagine alte quanto lo schermo (sopra la barra), due affiancate se lo schermo è largo
  const altezzaUtile = window.innerHeight - 58 - ($('barra').offsetHeight || 80) - 56;
  stato.perVista = aPagine && window.innerWidth > 1.25 * altezzaUtile * 1.35 && window.innerWidth >= 900 ? 2 : 1;
  const larghezza = aPagine
    ? Math.min((window.innerWidth - 56 - (stato.perVista - 1) * 18) / stato.perVista - 20, 1100)
    : Math.min(window.innerWidth - 56, 1100);
  const [sSys, sStaff] = SPAZIO_RIGHI[stato.righi];
  const [sLin, sNonLin] = SPAZIO_NOTE[stato.note];
  tk.setOptions({
    scale: stato.scala,
    pageWidth: Math.round(larghezza * 100 / stato.scala),
    pageHeight: aPagine ? Math.max(400, Math.round((altezzaUtile - 28) * 100 / stato.scala)) : 60000,
    adjustPageHeight: !aPagine,
    breaks: 'auto',
    pageMarginTop: 40, pageMarginBottom: 40, pageMarginLeft: 30, pageMarginRight: 30,
    footer: 'none',
    header: 'auto',
    font: 'Leipzig',
    spacingSystem: sSys, spacingStaff: sStaff, spacingLinear: sLin, spacingNonLinear: sNonLin,
    // archi più marcati: le legature si distinguono meglio
    slurMidpointThickness: 0.95, slurEndpointThickness: 0.15,
    tieMidpointThickness: 0.85, tieEndpointThickness: 0.15,
  });
  tk.redoLayout();
  const cont = $('spartito');
  cont.innerHTML = '';
  const pagine = tk.getPageCount();
  for (let i = 1; i <= pagine; i++) {
    const div = document.createElement('div');
    div.className = 'pagina';
    div.innerHTML = tk.renderToSVG(i);
    const luce = document.createElement('div');
    luce.className = 'battuta-luce';
    div.appendChild(luce);
    cont.appendChild(div);
  }
  // staff di ogni nota (per separare le mani)
  stato.staffDi.clear();
  let massimo = 1;
  cont.querySelectorAll('g.measure').forEach((m) => {
    const staves = m.querySelectorAll(':scope > g.staff');
    massimo = Math.max(massimo, staves.length);
    staves.forEach((s, i) => s.querySelectorAll('g.note').forEach((n) => stato.staffDi.set(n.id, i)));
  });
  stato.numeroStaff = massimo;
  $('gruppo-mani').style.display = massimo === 2 ? '' : 'none';
  applicaMani();
  stato.attive.clear();
  stato.battutaAttiva = null;
  cont.classList.toggle('a-pagine', aPagine);
  $('voltapagina').hidden = !aPagine;
  if (aPagine) mostraPagina(Math.min(stato.pagina, pagine - 1));
}

// ---------- leggio a pagine ----------
function pagineDom() { return [...document.querySelectorAll('#spartito .pagina')]; }
function mostraPagina(i) {
  const tutte = pagineDom();
  if (!tutte.length) return;
  const passo = stato.perVista;
  i = Math.max(0, Math.min(i, tutte.length - 1));
  i -= i % passo;   // con due pagine affiancate si parte sempre da una dispari
  stato.pagina = i;
  tutte.forEach((p, k) => p.classList.toggle('vista', k >= i && k < i + passo));
  const fine = Math.min(tutte.length, i + passo);
  $('pagina-numero').textContent = passo > 1 && fine - i > 1 ? `${i + 1}–${fine} / ${tutte.length}` : `${i + 1} / ${tutte.length}`;
  window.scrollTo({ top: 0 });
  // la luce della battuta va ridisegnata sulla pagina visibile
  if (stato.battutaAttiva) requestAnimationFrame(() => posizionaLuce(stato.battutaAttiva));
}
function voltaPagina(dir) {
  if (stato.modo !== 'pagine') return false;
  const prima = stato.pagina;
  mostraPagina(stato.pagina + dir * stato.perVista);
  return stato.pagina !== prima;
}

function preparaEsecuzione() {
  const tk = stato.tk;
  stato.timemap = tk.renderToTimemap({ includeMeasures: true, includeRests: false });
  const eventi = [];
  const visti = new Set();
  for (const voce of stato.timemap) {
    for (const id of voce.on || []) {
      if (visti.has(id)) continue;
      visti.add(id);
      const v = tk.getMIDIValuesForElement(id);
      if (!v || v.pitch == null || v.pitch <= 0) continue;
      eventi.push({ t: v.time, d: v.duration, p: v.pitch, id, staff: stato.staffDi.get(Ornamenti.base(id)) ?? 0 });
    }
  }
  eventi.sort((a, b) => a.t - b.t);
  // legature di valore: la nota d'arrivo allunga quella di partenza invece di ribatterla
  const leg = Ornamenti.leggiLegature(tk, $('spartito'));
  stato.archiDi = leg.archiDi;
  const uniti = Ornamenti.unisciLegature(eventi, leg.fineDi);
  const suonati = uniti.filter((e) => !e.muta), legati = uniti.filter((e) => e.muta);
  const abbelliti = Ornamenti.pedaleETremoli(tk, Ornamenti.espandiAbbellimenti(tk, suonati).slice(), stato.timemap);
  stato.eventi = abbelliti.concat(legati).sort((a, b) => a.t - b.t);
  // parti di percussione: suonano con i campioni della batteria, qualunque sia lo strumento scelto
  const perc = Ornamenti.notePercussione(tk);
  const colpi = new Set();
  if (perc.size) {
    for (const e of stato.eventi) if (perc.has(Ornamenti.base(e.id))) { e.perc = true; colpi.add(e.p); }
    stato.caricaPerc = motore.carica('percussioni', null, [...colpi]).catch(() => {});
  }
  stato.durata = stato.eventi.reduce((m, e) => Math.max(m, e.t + e.d), 0);
  // battiti del metronomo (a semiminime)
  const tm = stato.timemap;
  const inizioBattute = new Set(tm.filter((x) => x.measureOn).map((x) => x.qstamp));
  const battiti = [];
  for (let i = 0; i < tm.length; i++) {
    const a = tm[i], b = tm[i + 1];
    const q1 = b ? b.qstamp : a.qstamp + 1;
    const t1 = b ? b.tstamp : a.tstamp + 60000 / (a.tempo || 120);
    for (let q = Math.ceil(a.qstamp - 1e-6); q < q1 - 1e-6; q++) {
      const t = a.tstamp + (q - a.qstamp) * (t1 - a.tstamp) / (q1 - a.qstamp);
      battiti.push({ t, accento: inizioBattute.has(q) });
    }
  }
  stato.battiti = battiti;
  aggiornaPosizione(0);
}

// ---------- mani ----------
function suonaStaff(staff) {
  if (stato.numeroStaff !== 2 || stato.mani === 'ds') return true;
  return stato.mani === 'd' ? staff === 0 : staff === 1;
}
function applicaMani() {
  document.querySelectorAll('#spartito g.measure').forEach((m) => {
    m.querySelectorAll(':scope > g.staff').forEach((s, i) => s.classList.toggle('muta', !suonaStaff(i)));
  });
}

// ---------- esecuzione ----------
function adesso() {
  if (!stato.inEsecuzione) return stato.posizione;
  return stato.da + (motore.ctx.currentTime - stato.t0) * 1000 * stato.fattore;
}

function avvia(da) {
  motore.avvia();
  stato.da = da;
  stato.t0 = motore.ctx.currentTime + 0.12;
  stato.prossimo = stato.eventi.findIndex((e) => e.t >= da - 1);
  if (stato.prossimo < 0) stato.prossimo = stato.eventi.length;
  stato.prossimoBattito = stato.battiti.findIndex((b) => b.t >= da - 1);
  if (stato.prossimoBattito < 0) stato.prossimoBattito = stato.battiti.length;
  stato.indiceTm = 0;
  stato.ripresi = new Set();
  stato.inEsecuzione = true;
  pianifica();
  stato.timer = setInterval(pianifica, 40);
  requestAnimationFrame(anima);
  iconaPlay();
}

function pausa() {
  if (!stato.inEsecuzione) return;
  stato.posizione = adesso();
  stato.inEsecuzione = false;
  clearInterval(stato.timer);
  motore.silenzio();
  iconaPlay();
}

function ferma() {
  pausa();
  stato.posizione = 0;
  pulisciEvidenze();
  aggiornaPosizione(0);
  const prima = document.querySelector('.pagina');
  if (stato.modo === 'pagine') mostraPagina(0);
  else if (prima) window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Con la finestra in primo piano si prepara mezzo secondo alla volta; se la finestra è nascosta,
// minimizzata o lo schermo è spento, il sistema rallenta i timer della pagina: si programma allora
// tutto il resto del brano nel motore audio, che non viene rallentato.
const ANTICIPO_NASCOSTO = 20 * 60 * 1000;
function pianifica() {
  const ora = adesso();
  const finestra = ora + (document.hidden ? ANTICIPO_NASCOSTO : 450 * stato.fattore);
  const ev = stato.eventi;
  while (stato.prossimo < ev.length && ev[stato.prossimo].t < finestra) {
    const e = ev[stato.prossimo++];
    if (!e.perc && !suonaStaff(e.staff)) continue;   // la scelta delle mani non tocca le percussioni
    const quando = stato.t0 + (e.t - stato.da) / 1000 / stato.fattore;
    if (e.muta) {
      // si riparte a metà di una nota legata: si fa sentire il resto, una volta sola
      const r = e.radice;
      if (r && r.t < stato.da - 1 && !stato.ripresi.has(r)) {
        stato.ripresi.add(r);
        motore.nota(e.perc ? 'percussioni' : stato.suono, e.p, quando, (r.t + r.d - e.t) / 1000 / stato.fattore, 0.72);
      }
      continue;
    }
    if (e.perc) { motore.nota('percussioni', e.p, quando, e.d / 1000 / stato.fattore, 0.55); continue; }
    motore.nota(stato.suono, e.p, quando, e.d / 1000 / stato.fattore, 0.72);
  }
  if (stato.metronomo) {
    const b = stato.battiti;
    while (stato.prossimoBattito < b.length && b[stato.prossimoBattito].t < finestra) {
      const x = b[stato.prossimoBattito++];
      motore.click(stato.t0 + (x.t - stato.da) / 1000 / stato.fattore, x.accento);
    }
  } else {
    while (stato.prossimoBattito < stato.battiti.length && stato.battiti[stato.prossimoBattito].t < finestra) stato.prossimoBattito++;
  }
  if (ora > stato.durata + 600) ferma();
}

document.addEventListener('visibilitychange', () => { if (stato.inEsecuzione) pianifica(); });

function pulisciEvidenze() {
  stato.attive.forEach((id) => { const el = document.getElementById(id); if (el) el.classList.remove('attiva'); });
  stato.attive.clear();
  document.querySelectorAll('.battuta-luce').forEach((l) => (l.style.display = 'none'));
  stato.battutaAttiva = null;
}

function anima() {
  if (!stato.inEsecuzione) return;
  const ora = adesso();
  // note attive in questo istante
  // (nei ritornelli si evidenziano le note disegnate; con loro gli archi delle legature di valore)
  const nuove = new Set();
  for (const e of stato.eventi) {
    if (e.t > ora) break;
    if (e.t + (e.muta ? e.d : (e.dVista ?? e.d)) > ora && suonaStaff(e.staff)) {
      const b = Ornamenti.base(e.id);
      nuove.add(b);
      const archi = stato.archiDi && stato.archiDi.get(b);
      if (archi) archi.forEach((a) => nuove.add(a));
    }
  }
  stato.attive.forEach((id) => { if (!nuove.has(id)) { const el = document.getElementById(id); if (el) el.classList.remove('attiva'); } });
  nuove.forEach((id) => { if (!stato.attive.has(id)) { const el = document.getElementById(id); if (el) el.classList.add('attiva'); } });
  stato.attive = nuove;
  // battuta corrente
  let battuta = null;
  for (const x of stato.timemap) {
    if (x.tstamp > ora) break;
    if (x.measureOn) battuta = Ornamenti.base(x.measureOn);
  }
  if (battuta && battuta !== stato.battutaAttiva) evidenziaBattuta(battuta);
  aggiornaPosizione(ora);
  requestAnimationFrame(anima);
}

function evidenziaBattuta(id) {
  stato.battutaAttiva = id;
  const m = document.getElementById(id);
  document.querySelectorAll('.battuta-luce').forEach((l) => (l.style.display = 'none'));
  if (!m) return;
  if (stato.modo === 'pagine') {
    // a pagine: si volta da soli quando la musica arriva a una pagina non visibile
    const k = pagineDom().indexOf(m.closest('.pagina'));
    if (k >= 0 && (k < stato.pagina || k >= stato.pagina + stato.perVista)) { mostraPagina(k); return; }
    posizionaLuce(id);
    return;
  }
  const pagina = m.closest('.pagina');
  const luce = pagina.querySelector('.battuta-luce');
  const r = m.getBoundingClientRect(), p = pagina.getBoundingClientRect();
  Object.assign(luce.style, {
    display: 'block', left: `${r.left - p.left - 4}px`, top: `${r.top - p.top - 6}px`,
    width: `${r.width + 8}px`, height: `${r.height + 12}px`,
  });
  // scorrimento morbido: tiene la battuta nel terzo alto dello schermo
  const alto = r.top, basso = r.bottom, h = window.innerHeight;
  if (alto < 70 || basso > h - 150) {
    window.scrollTo({ top: window.scrollY + alto - h * 0.22, behavior: 'smooth' });
  }
}

function posizionaLuce(id) {
  const m = document.getElementById(id);
  if (!m) return;
  document.querySelectorAll('.battuta-luce').forEach((l) => (l.style.display = 'none'));
  const pagina = m.closest('.pagina');
  const luce = pagina.querySelector('.battuta-luce');
  const r = m.getBoundingClientRect(), p = pagina.getBoundingClientRect();
  if (!r.width) return;
  Object.assign(luce.style, {
    display: 'block', left: `${r.left - p.left - 4}px`, top: `${r.top - p.top - 6}px`,
    width: `${r.width + 8}px`, height: `${r.height + 12}px`,
  });
}

function formatta(ms) {
  const s = Math.max(0, Math.floor(ms / 1000 / stato.fattore));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function aggiornaPosizione(ms) {
  $('posizione').textContent = `${formatta(ms)} / ${formatta(stato.durata)}`;
}
function iconaPlay() {
  $('ico-play').style.display = stato.inEsecuzione ? 'none' : '';
  $('ico-pausa').style.display = stato.inEsecuzione ? '' : 'none';
}

// ---------- strumenti ----------
async function caricaStrumenti() {
  const dati = await (await fetch('/dati/strumenti.json')).json();
  dati.strumenti = dati.strumenti.filter((s) => !s.percussione);   // le percussioni senza altezza non suonano melodie
  stato.strumenti = dati.strumenti;
  const sel = $('strumento');
  for (const classe of dati.classi) {
    const og = document.createElement('optgroup');
    og.label = classe.nome;
    dati.strumenti.filter((s) => s.classe === classe.id).forEach((s) => {
      const o = document.createElement('option');
      o.value = s.id; o.textContent = s.nome;
      og.appendChild(o);
    });
    sel.appendChild(og);
  }
  const scelto = dati.strumenti.find((s) => s.id === parametri.get('strumento')) || dati.strumenti[0];
  sel.value = scelto.id;
  stato.suono = scelto.suono;
}

async function cambiaStrumento(id) {
  const s = stato.strumenti.find((x) => x.id === id);
  if (!s) return;
  const eraInEsecuzione = stato.inEsecuzione;
  pausa();
  $('strumento').disabled = true;
  await motore.carica(s.suono);
  $('strumento').disabled = false;
  stato.suono = s.suono;
  if (window.flutter_inappwebview) window.flutter_inappwebview.callHandler('strumento', id);
  if (eraInEsecuzione) avvia(stato.posizione);
}

// ---------- comandi ----------
function collegaComandi() {
  $('suona').onclick = () => (stato.inEsecuzione ? pausa() : avvia(stato.posizione));
  $('ferma').onclick = ferma;
  $('tempo').oninput = (e) => {
    const v = +e.target.value;
    $('tempo-valore').textContent = `${v}%`;
    const era = stato.inEsecuzione;
    if (era) pausa();
    stato.fattore = v / 100;
    aggiornaPosizione(stato.posizione);
    if (era) avvia(stato.posizione);
  };
  $('strumento').onchange = (e) => cambiaStrumento(e.target.value);
  $('mani').onclick = (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    stato.mani = b.dataset.m;
    $('mani').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
    applicaMani();
    if (stato.inEsecuzione) { pausa(); avvia(stato.posizione); }
  };
  $('metronomo').onclick = () => {
    stato.metronomo = !stato.metronomo;
    $('metronomo').classList.toggle('on', stato.metronomo);
  };
  const zoom = (d) => {
    const era = stato.inEsecuzione;
    pausa();
    stato.scala = Math.max(26, Math.min(80, stato.scala + d));
    disegna();
    if (era) avvia(stato.posizione);
  };
  $('ingrandisci').onclick = () => { zoom(6); salvaVista(); };
  $('rimpicciolisci').onclick = () => { zoom(-6); salvaVista(); };

  // aspetto: lettura a pagine, spazio fra righi e note (ricordati per il brano)
  const pannello = $('pannello-aspetto');
  const segna = () => pannello.querySelectorAll('.segmenti').forEach((g) => g.querySelectorAll('button').forEach((b) => b.classList.toggle('on', stato[g.dataset.chiave] === b.dataset.v)));
  segna();
  $('aspetto').onclick = (e) => { e.stopPropagation(); pannello.hidden = !pannello.hidden; $('aspetto').classList.toggle('on', !pannello.hidden); };
  document.addEventListener('click', (e) => { if (!pannello.hidden && !pannello.contains(e.target) && e.target !== $('aspetto')) { pannello.hidden = true; $('aspetto').classList.remove('on'); } });
  pannello.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    const chiave = b.closest('.segmenti').dataset.chiave;
    if (stato[chiave] === b.dataset.v) return;
    const era = stato.inEsecuzione;
    pausa();
    stato[chiave] = b.dataset.v;
    segna();
    disegna();
    salvaVista();
    if (era) avvia(stato.posizione);
  });
  $('pagina-prec').onclick = () => voltaPagina(-1);
  $('pagina-succ').onclick = () => voltaPagina(1);
  // a pagine: un tocco sul bordo sinistro o destro volta pagina (prima di ogni altra cosa)
  $('spartito').addEventListener('click', (e) => {
    if (stato.modo !== 'pagine') return;
    const bordo = Math.min(140, window.innerWidth * 0.14);
    if (e.clientX < bordo || e.clientX > window.innerWidth - bordo) {
      e.stopImmediatePropagation();
      voltaPagina(e.clientX < bordo ? -1 : 1);
    }
  }, true);
  // e anche un trascinamento orizzontale del dito
  let tocco = null;
  $('spartito').addEventListener('touchstart', (e) => { if (e.touches.length === 1) tocco = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }, { passive: true });
  $('spartito').addEventListener('touchend', (e) => {
    if (!tocco || stato.modo !== 'pagine') { tocco = null; return; }
    const t = e.changedTouches[0], dx = t.clientX - tocco.x, dy = t.clientY - tocco.y;
    tocco = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 60) voltaPagina(dx < 0 ? 1 : -1);
  }, { passive: true });

  // tocco su una nota o su una battuta: si parte da lì
  $('spartito').addEventListener('click', (e) => {
    let nota = e.target.closest('g.note');
    let battuta = e.target.closest('g.measure');
    let t = null;
    if (!nota) {
      // tocco su uno spazio vuoto: la battuta sotto il dito e la nota più vicina in orizzontale
      if (!battuta) {
        battuta = [...document.querySelectorAll('#spartito g.measure')].find((g) => {
          const r = g.getBoundingClientRect();
          return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top - 40 && e.clientY <= r.bottom + 40;
        }) || null;
      }
      if (battuta) {
        let meglio = null, dist = Infinity;
        battuta.querySelectorAll('g.note').forEach((n) => {
          const r = n.getBoundingClientRect();
          const d = Math.abs(r.left + r.width / 2 - e.clientX);
          if (d < dist) { dist = d; meglio = n; }
        });
        if (meglio && dist < 60) nota = meglio;
      }
    }
    if (nota) {
      t = stato.tk.getTimeForElement(nota.id);
      const ev = stato.eventi.find((x) => x.id === nota.id);
      if (ev && !stato.inEsecuzione) { motore.avvia(); motore.nota(ev.perc ? 'percussioni' : stato.suono, ev.p, motore.ctx.currentTime, 0.6, ev.perc ? 0.6 : 0.75); }
    } else if (battuta) {
      const x = stato.timemap.find((v) => v.measureOn === battuta.id);
      if (x) t = x.tstamp;
    }
    if (t == null) return;
    pulisciEvidenze();
    if (stato.inEsecuzione) { pausa(); stato.posizione = t; avvia(t); }
    else {
      stato.posizione = t;
      aggiornaPosizione(t);
      if (battuta) evidenziaBattuta(battuta.id);
      // segno ben visibile del punto di partenza
      document.querySelectorAll('#spartito .partenza').forEach((x) => x.classList.remove('partenza'));
      if (nota) nota.classList.add('partenza');
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') { e.preventDefault(); $('suona').click(); return; }
    // pedali voltapagina Bluetooth: si comportano come una tastiera (frecce o pagina su/giù)
    const avanti = ['ArrowRight', 'ArrowDown', 'PageDown', 'Enter'].includes(e.key);
    const indietro = ['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(e.key);
    if (!avanti && !indietro) return;
    if (stato.modo === 'pagine') { e.preventDefault(); voltaPagina(avanti ? 1 : -1); return; }
    if (e.key === 'PageDown' || e.key === 'PageUp' || e.key === 'Enter' || e.key === 'Backspace') {
      // scorrendo: il pedale porta avanti o indietro di quasi uno schermo
      e.preventDefault();
      window.scrollBy({ top: (avanti ? 1 : -1) * (window.innerHeight - 180), behavior: 'smooth' });
    }
  });

  let attesaResize;
  window.addEventListener('resize', () => {
    clearTimeout(attesaResize);
    attesaResize = setTimeout(() => {
      const era = stato.inEsecuzione;
      pausa();
      disegna();
      if (era) avvia(stato.posizione);
    }, 300);
  });
}

// ---------- avvio ----------
async function avvioVerovio() {
  try {
    stato.tk = new verovio.toolkit();
    collegaComandi();
    await caricaStrumenti();
    await carica();
    attesa('Accordatura dello strumento…', 0.5);
    motore.avvia();
    await motore.carica(stato.suono, (f) => attesa(null, 0.5 + f * 0.5));
    fineAttesa();
  } catch (e) {
    console.error(e);
    errore(`Non è stato possibile aprire lo spartito.<br><small>${e.message || e}</small>`);
  }
}
// il modulo potrebbe essere già pronto quando questo script viene eseguito
if (window.verovioPronto) avvioVerovio();
else window.suVerovioPronto = avvioVerovio;
