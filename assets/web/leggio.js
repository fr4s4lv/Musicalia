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
  // studio, ricordato per ogni brano
  studio: {
    ripeti: 'no', da: 1, a: 4,
    crescente: 'no', cresceDa: 60, cresceA: 100, passo: 5,
    attacco: '0',
    tua: 'nessuna', sente: 'piano',
    aspetta: 'no',
    nomi: 'no',
    trasporto: 0,
    volMusica: 100, volMetronomo: 100,
  },
  misure: [],              // battute scritte, in ordine: {id, inizio, fine, dubbio}
  cancello: null,          // «l'app aspetta»: istante in cui la musica si ferma finché non si suona
  cancelli: [],
  indiceCancello: 0,
  suonate: [],             // note suonate di recente: {midi, t}
};
const SPAZIO_RIGHI = { stretto: [8, 8], normale: [14, 12], ampio: [24, 18] };          // spacingSystem, spacingStaff
const SPAZIO_NOTE = { stretto: [0.2, 0.55], normale: [0.25, 0.6], ampio: [0.33, 0.66] };  // spacingLinear, spacingNonLinear
try {
  const v = JSON.parse(parametri.get('vista') || '{}');
  if (v.scala >= 26 && v.scala <= 80) stato.scala = v.scala;
  if (v.modo === 'pagine' || v.modo === 'scorrimento') stato.modo = v.modo;
  if (SPAZIO_RIGHI[v.righi]) stato.righi = v.righi;
  if (SPAZIO_NOTE[v.note]) stato.note = v.note;
  if (v.studio && typeof v.studio === 'object') Object.assign(stato.studio, v.studio);
  stato.studio.trasporto = Math.max(-12, Math.min(12, parseInt(stato.studio.trasporto, 10) || 0));
} catch (e) { /* aspetto predefinito */ }
function salvaVista() {
  try { window.flutter_inappwebview?.callHandler('vista', JSON.stringify({ scala: stato.scala, modo: stato.modo, righi: stato.righi, note: stato.note, studio: stato.studio })); } catch (e) { /* fuori dall'app */ }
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
  if (nome.endsWith('.mxl')) {
    stato.dati = { zip: aBase64(await risposta.arrayBuffer()) };
  } else {
    const testo = riparaTravi(await risposta.text());
    stato.dati = { testo };
    leggiSegnalazioni(testo);
  }
  attesa('Impaginazione…', 0.35);
  ricarica();
}

/** Carica (di nuovo) il brano nel motore di notazione: all'apertura e quando cambia il trasporto. */
function ricarica() {
  const tk = stato.tk;
  tk.setOptions({ transpose: stato.studio.trasporto ? String(stato.studio.trasporto) : '' });
  const ok = stato.dati.zip != null ? tk.loadZipDataBase64(stato.dati.zip) : tk.loadData(stato.dati.testo);
  if (!ok) throw new Error('Formato non riconosciuto');
  disegna();
  preparaEsecuzione();
}

/** Battute che il riconoscimento ha segnalato da controllare (MusicXML letto da PDF). */
function leggiSegnalazioni(testo) {
  stato.dubbie = [];
  try {
    const doc = new DOMParser().parseFromString(testo, 'application/xml');
    const parte = doc.getElementsByTagName('part')[0];
    if (!parte) return;
    [...parte.children].filter((x) => x.tagName === 'measure').forEach((m, k) => {
      if (m.getAttribute('musicalia-dubbio') || m.getAttribute('musicalia-memoria') === '1') stato.dubbie.push(k);
    });
  } catch (e) { /* nessuna segnalazione */ }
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
  // con un rigo solo non ci sono mani da scegliere: la parte è tutta o niente
  const due = massimo === 2;
  $('scelta-tua').querySelectorAll('button').forEach((b) => { b.hidden = due ? b.dataset.v === 'tutto' : (b.dataset.v === 'd' || b.dataset.v === 's'); });
  $('etichetta-tua').textContent = due ? 'La tua mano' : 'La tua parte';
  if (!due && (stato.studio.tua === 'd' || stato.studio.tua === 's')) stato.studio.tua = 'tutto';
  if (due && stato.studio.tua === 'tutto') stato.studio.tua = 'nessuna';
  if (stato.segnaPannello) stato.segnaPannello();
  applicaMani();
  stato.attive.clear();
  stato.battutaAttiva = null;
  cont.classList.toggle('a-pagine', aPagine);
  $('voltapagina').hidden = !aPagine;
  if (aPagine) mostraPagina(Math.min(stato.pagina, pagine - 1));
  if (stato.eventi.length) { preparaMisure(); requestAnimationFrame(disegnaNomi); }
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
  preparaMisure();
  preparaCancelli();
  requestAnimationFrame(disegnaNomi);
  aggiornaPosizione(0);
}

// ---------- battute scritte e mappa del brano ----------
function preparaMisure() {
  const dom = [...document.querySelectorAll('#spartito g.measure')];
  const inizio = new Map();
  for (const x of stato.timemap) {
    if (!x.measureOn) continue;
    const b = Ornamenti.base(x.measureOn);
    if (!inizio.has(b)) inizio.set(b, x.tstamp);
  }
  const dubbie = new Set(stato.dubbie || []);
  stato.misure = dom.map((g, k) => ({ id: g.id, inizio: inizio.get(g.id) ?? 0, dubbio: dubbie.has(k) }));
  stato.misure.forEach((m, k) => { m.fine = k + 1 < stato.misure.length ? stato.misure[k + 1].inizio : stato.durata; });
  const mappa = $('mappa');
  mappa.innerHTML = '';
  // con moltissime battute i trattini diventerebbero invisibili: si raggruppano
  const max = 160;
  const per = Math.max(1, Math.ceil(stato.misure.length / max));
  for (let k = 0; k < stato.misure.length; k += per) {
    const d = document.createElement('span');
    d.dataset.k = k;
    d.dataset.fino = Math.min(stato.misure.length, k + per) - 1;
    if (stato.misure.slice(k, k + per).some((m) => m.dubbio)) d.classList.add('dubbia');
    mappa.appendChild(d);
  }
  $('ripeti-da').max = $('ripeti-a').max = stato.misure.length;
  aggiornaMappa(0);
}
function indiceMisura(t) {
  let k = 0;
  for (let i = 0; i < stato.misure.length; i++) { if (stato.misure[i].inizio <= t + 1) k = i; else break; }
  return k;
}
function aggiornaMappa(t) {
  const n = stato.misure.length;
  if (!n) return;
  const k = indiceMisura(t);
  if (k === stato._ultimaMappa && t !== 0) return;
  stato._ultimaMappa = k;
  $('battuta-num').textContent = `${k + 1} / ${n}`;
  const r = stato.studio.ripeti === 'si' ? [stato.studio.da - 1, stato.studio.a - 1] : null;
  $('mappa').querySelectorAll('span').forEach((d) => {
    const a = +d.dataset.k, b = +d.dataset.fino;
    d.classList.toggle('fatta', b < k);
    d.classList.toggle('qui', a <= k && k <= b);
    d.classList.toggle('giro', !!r && b >= r[0] && a <= r[1]);
  });
  // tempo in battiti al minuto, nel punto in cui si è
  let tempo = null;
  for (const x of stato.timemap) { if (x.tstamp > t) break; if (x.tempo) tempo = x.tempo; }
  $('bpm').textContent = `♩ ${Math.round((tempo || 120) * stato.fattore)}`;
  if (stato.studio.nomi === 'battuta') nomiBattuta(stato.misure[k] && stato.misure[k].id);
}

// ---------- parte di chi suona: volume e attesa della nota giusta ----------
/** Il rigo (0 destra, 1 sinistra) o tutto il brano che suona chi studia; null se nessuno. */
function parteTua(e) {
  const tua = stato.studio.tua;
  if (tua === 'nessuna' || e.perc) return false;
  if (tua === 'tutto') return true;
  if (stato.numeroStaff !== 2) return true;
  return tua === 'd' ? e.staff === 0 : e.staff === 1;
}
function volumeDi(e) {
  let v = stato.studio.volMusica / 100;
  if (parteTua(e)) {
    if (stato.studio.aspetta !== 'no') return 0;          // la suoni tu, quando sei pronto
    v *= { normale: 1, piano: 0.25, muta: 0 }[stato.studio.sente] ?? 1;
  }
  return v;
}
function preparaCancelli() {
  stato.cancelli = [];
  if (stato.studio.aspetta === 'no') return;
  const tua = stato.studio.tua === 'nessuna' ? null : stato.studio.tua;
  const gruppi = [];
  for (const e of stato.eventi) {
    if (e.perc || e.muta) continue;
    if (tua && !parteTua(e)) continue;
    const g = gruppi[gruppi.length - 1];
    if (g && Math.abs(g.t - e.t) < 35) g.note.add(e.p);
    else gruppi.push({ t: e.t, note: new Set([e.p]) });
  }
  stato.cancelli = gruppi;
}
function prossimoCancello(da) {
  const c = stato.cancelli;
  let i = 0;
  while (i < c.length && c[i].t < da - 1) i++;
  stato.indiceCancello = i;
  stato.cancello = i < c.length ? c[i].t : null;
}
const NOMI_IT = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
function nomeMidi(m) { return NOMI_IT[m % 12]; }
/** Si è arrivati al punto in cui la musica aspetta: la nota (o l'accordo) giusta la fa ripartire. */
function controllaCancello(crudo) {
  if (stato.cancello == null || crudo < stato.cancello) { $('dock-attesa').hidden = true; return; }
  const c = stato.cancelli[stato.indiceCancello];
  const ora = performance.now();
  stato.suonate = stato.suonate.filter((x) => ora - x.t < 900);
  const suonate = new Set(stato.suonate.map((x) => x.midi));
  // col microfono si sente una nota alla volta (e a volte all'ottava): basta una nota dell'accordo, anche all'ottava
  const giusta = stato.studio.aspetta === 'microfono'
    ? [...c.note].some((n) => [...suonate].some((m) => m % 12 === n % 12))
    : [...c.note].every((n) => suonate.has(n));
  if (!giusta) {
    const d = $('dock-attesa');
    d.hidden = false;
    d.textContent = `Suona: ${[...c.note].sort((a, b) => a - b).map(nomeMidi).join(' · ')}`;
    return;
  }
  $('dock-attesa').hidden = true;
  stato.suonate = [];
  // si riparte esattamente da qui
  stato.da = stato.cancello;
  stato.t0 = motore.ctx.currentTime + 0.02;
  stato.indiceCancello++;
  const prossimo = stato.cancelli[stato.indiceCancello];
  stato.cancello = prossimo ? prossimo.t : null;
  pianifica();
}
async function avviaIngressi() {
  const tipo = stato.studio.aspetta;
  const I = window.Ingressi;
  if (!I) return;
  if (tipo === 'no') { await I.ferma(); I.suNota = null; return; }
  I.suNota = ({ midi, on }) => {
    if (!on) return;
    stato.suonate.push({ midi, t: performance.now() });
    if (stato.inEsecuzione) controllaCancello(crudo());
  };
  I.suStato = (testo) => { const d = $('nota-aspetta'); if (d && testo) d.textContent = testo; };
  await I.avvia(tipo, { suono: stato.suono });
}

// ---------- nomi delle note ----------
const NOMI_PASSI = { c: 'Do', d: 'Re', e: 'Mi', f: 'Fa', g: 'Sol', a: 'La', b: 'Si' };
const PC_PASSI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
function nomeNota(id) {
  stato._nomi = stato._nomi || new Map();
  if (stato._nomi.has(id)) return stato._nomi.get(id);
  let nome = '';
  try {
    const a = stato.tk.getElementAttr(id) || {};
    const ev = stato._altezze && stato._altezze.get(id);
    if (a.pname && NOMI_PASSI[a.pname]) {
      nome = NOMI_PASSI[a.pname];
      if (ev && ev.size && a.oct != null) {
        const scritta = 12 * (+a.oct + 1) + PC_PASSI[a.pname];
        const diff = [...ev].map((p) => p - scritta).sort((x, y) => Math.abs(x) - Math.abs(y))[0];
        nome += { 1: '♯', 2: '𝄪', '-1': '♭', '-2': '𝄫' }[diff] || '';
      }
    }
  } catch (e) { /* nota senza nome */ }
  stato._nomi.set(id, nome);
  return nome;
}
function togliNomi() { document.querySelectorAll('#spartito .nome-leggio').forEach((x) => x.remove()); }
function metti(note) {
  for (const n of note) {
    const nome = nomeNota(n.id);
    if (!nome) continue;
    const pagina = n.closest('.pagina');
    const testa = n.querySelector('.notehead') || n;
    const r = testa.getBoundingClientRect(), p = pagina.getBoundingClientRect();
    if (!r.width) continue;
    const e = document.createElement('div');
    e.className = 'nome-leggio';
    e.textContent = nome;
    e.style.left = `${r.left - p.left + r.width / 2}px`;
    e.style.top = `${r.bottom - p.top + 1}px`;
    pagina.appendChild(e);
  }
}
function disegnaNomi() {
  togliNomi();
  stato._nomi = null;
  // per ogni nota, le altezze che suona (un trillo ne ha più d'una: conta la più vicina alla nota scritta)
  stato._altezze = new Map();
  for (const e of stato.eventi) {
    if (!stato._altezze.has(e.id)) stato._altezze.set(e.id, new Set());
    stato._altezze.get(e.id).add(e.p);
  }
  stato._nomiBattuta = null;
  if (stato.studio.nomi === 'sempre') metti([...document.querySelectorAll('#spartito g.note')].filter((n) => stato._altezze.has(n.id)));
  else if (stato.studio.nomi === 'battuta' && stato.battutaAttiva) nomiBattuta(stato.battutaAttiva);
}
function nomiBattuta(id) {
  if (!id || id === stato._nomiBattuta) return;
  stato._nomiBattuta = id;
  togliNomi();
  const m = document.getElementById(id);
  if (m) metti([...m.querySelectorAll('g.note')].filter((n) => stato._altezze && stato._altezze.has(n.id)));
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
function crudo() {
  return stato.da + (motore.ctx.currentTime - stato.t0) * 1000 * stato.fattore;
}
function adesso() {
  if (!stato.inEsecuzione) return stato.posizione;
  const t = crudo();
  // «l'app aspetta»: la musica resta ferma sulla nota da suonare
  return stato.cancello != null && t > stato.cancello ? stato.cancello : t;
}

/** Battiti di una battuta e durata di un battito nel punto da. */
function misuraDelTempo(da) {
  const b = stato.battiti;
  let k = b.findIndex((x) => x.t >= da - 1);
  if (k < 0) k = Math.max(0, b.length - 1);
  const passo = b[k + 1] ? b[k + 1].t - b[k].t : (b[k - 1] ? b[k].t - b[k - 1].t : 500);
  let i = k; while (i > 0 && !b[i].accento) i--;
  let j = k + 1; while (j < b.length && !b[j].accento) j++;
  const quanti = b[i] && b[i].accento && j < b.length ? j - i : 4;
  return { passo, quanti: Math.max(1, Math.min(12, quanti)) };
}

function avvia(da, { attacco = false } = {}) {
  motore.avvia();
  const giro = stato.studio.ripeti === 'si' ? stato.misure.slice(stato.studio.da - 1, stato.studio.a) : [];
  if (giro.length) {
    // ripetere un passaggio: si parte dal suo inizio se si è fuori
    const inizio = giro[0].inizio, fine = giro[giro.length - 1].fine;
    if (da < inizio - 1 || da >= fine - 1) da = inizio;
    if (attacco && stato.studio.crescente === 'si') impostaTempo(stato.studio.cresceDa);
  }
  stato.da = da;
  stato.t0 = motore.ctx.currentTime + 0.12;
  // battute di attacco: il metronomo conta prima di partire
  const nAttacco = attacco ? +stato.studio.attacco : 0;
  if (nAttacco > 0) {
    const { passo, quanti } = misuraDelTempo(da);
    const secondi = passo / 1000 / stato.fattore;
    for (let i = 0; i < nAttacco * quanti; i++) motore.click(stato.t0 + i * secondi, i % quanti === 0, stato.studio.volMetronomo / 100);
    stato.t0 += nAttacco * quanti * secondi;
  }
  prossimoCancello(da);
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
  $('dock-attesa').hidden = true;
  stato.posizione = adesso();
  inviaProgresso(stato.posizione);
  stato.inEsecuzione = false;
  clearInterval(stato.timer);
  motore.silenzio();
  iconaPlay();
}

/** Dice all'app dove si è arrivati (per «Riprendi» e lo stato del brano nella biblioteca). */
function inviaProgresso(ms) {
  if (!stato.misure.length) return;
  const battuta = ms >= stato.durata - 1 ? stato.misure.length : indiceMisura(ms) + 1;
  try {
    window.flutter_inappwebview?.callHandler('progresso', JSON.stringify({
      ms: Math.round(ms), battuta, battute: stato.misure.length, tempo: Math.round(stato.fattore * 100),
    }));
  } catch (e) { /* fuori dall'app */ }
}

function ferma() {
  if (stato.inEsecuzione) inviaProgresso(0);
  pausa();
  stato.posizione = 0;
  pulisciEvidenze();
  aggiornaPosizione(0);
  aggiornaMappa(0);
  $('dock-attesa').hidden = true;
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
  let finestra = ora + (document.hidden ? ANTICIPO_NASCOSTO : 450 * stato.fattore);
  if (stato.cancello != null) finestra = Math.min(finestra, stato.cancello);
  const ev = stato.eventi;
  while (stato.prossimo < ev.length && ev[stato.prossimo].t < finestra) {
    const e = ev[stato.prossimo++];
    if (!e.perc && !suonaStaff(e.staff)) continue;   // la scelta delle mani non tocca le percussioni
    const vol = volumeDi(e);
    if (vol <= 0) continue;
    const quando = stato.t0 + (e.t - stato.da) / 1000 / stato.fattore;
    if (e.muta) {
      // si riparte a metà di una nota legata: si fa sentire il resto, una volta sola
      const r = e.radice;
      if (r && r.t < stato.da - 1 && !stato.ripresi.has(r)) {
        stato.ripresi.add(r);
        motore.nota(e.perc ? 'percussioni' : stato.suono, e.p, quando, (r.t + r.d - e.t) / 1000 / stato.fattore, 0.72 * vol);
      }
      continue;
    }
    if (e.perc) { motore.nota('percussioni', e.p, quando, e.d / 1000 / stato.fattore, 0.55 * vol); continue; }
    motore.nota(stato.suono, e.p, quando, e.d / 1000 / stato.fattore, 0.72 * vol);
  }
  if (stato.metronomo) {
    const b = stato.battiti;
    while (stato.prossimoBattito < b.length && b[stato.prossimoBattito].t < finestra) {
      const x = b[stato.prossimoBattito++];
      motore.click(stato.t0 + (x.t - stato.da) / 1000 / stato.fattore, x.accento, stato.studio.volMetronomo / 100);
    }
  } else {
    while (stato.prossimoBattito < stato.battiti.length && stato.battiti[stato.prossimoBattito].t < finestra) stato.prossimoBattito++;
  }
  if (ora > stato.durata + 600) { inviaProgresso(stato.durata); ferma(); return; }
  if (!stato._ultimoInvio || performance.now() - stato._ultimoInvio > 5000) { stato._ultimoInvio = performance.now(); inviaProgresso(ora); }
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
  // ripetere un passaggio: alla fine si torna all'inizio (e il tempo sale, se richiesto)
  if (stato.studio.ripeti === 'si' && stato.misure.length) {
    const giro = stato.misure.slice(stato.studio.da - 1, stato.studio.a);
    if (giro.length && crudo() >= giro[giro.length - 1].fine - 2) {
      clearInterval(stato.timer);
      motore.silenzio();
      stato.inEsecuzione = false;
      if (stato.studio.crescente === 'si') impostaTempo(Math.min(stato.studio.cresceA, Math.round(stato.fattore * 100) + stato.studio.passo));
      pulisciEvidenze();
      avvia(giro[0].inizio);
      return;
    }
  }
  if (stato.cancello != null) controllaCancello(crudo());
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
  aggiornaMappa(ora);
  requestAnimationFrame(anima);
}

function evidenziaBattuta(id) {
  stato.battutaAttiva = id;
  const m = document.getElementById(id);
  document.querySelectorAll('.battuta-luce').forEach((l) => (l.style.display = 'none'));
  if (!m) return;
  if (stato.studio.nomi === 'battuta') nomiBattuta(id);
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

/** Tempo in percentuale del tempo scritto: cursore, etichetta e fattore insieme. */
function impostaTempo(v) {
  v = Math.max(25, Math.min(200, Math.round(v)));
  stato.fattore = v / 100;
  $('tempo').value = v;
  $('tempo-valore').textContent = `${v}%`;
  stato._ultimaMappa = null;
}

// ---------- comandi ----------
function collegaComandi() {
  $('suona').onclick = () => (stato.inEsecuzione ? pausa() : avvia(stato.posizione, { attacco: true }));
  $('ferma').onclick = ferma;
  $('tempo').oninput = (e) => {
    const era = stato.inEsecuzione;
    if (era) pausa();
    impostaTempo(+e.target.value);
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

  // pannello dei comandi: aspetto (lettura, spazi) e studio, ricordati per il brano
  const pannello = $('pannello');
  const apri = $('apri-pannello');
  const mostraVista = (studio) => { $('vista-principale').hidden = studio; $('vista-studio').hidden = !studio; };
  const segna = () => {
    pannello.querySelectorAll('.segmenti[data-chiave]').forEach((g) => g.querySelectorAll('button').forEach((b) => b.classList.toggle('on', stato[g.dataset.chiave] === b.dataset.v)));
    const st = stato.studio;
    pannello.querySelectorAll('.segmenti[data-studio]').forEach((g) => g.querySelectorAll('button').forEach((b) => b.classList.toggle('on', String(st[g.dataset.studio]) === b.dataset.v)));
    pannello.querySelectorAll('[data-se]').forEach((x) => {
      const v = st[x.dataset.se];
      x.hidden = v === 'no' || v === 'nessuna' || (x.dataset.se === 'crescente' && st.ripeti !== 'si');
    });
    $('ripeti-da').value = st.da; $('ripeti-a').value = st.a;
    $('cresce-da').value = st.cresceDa; $('cresce-a').value = st.cresceA; $('cresce-passo').value = st.passo;
    $('trasporto-valore').textContent = st.trasporto > 0 ? `+${st.trasporto}` : String(st.trasporto);
    $('volume-musica').value = st.volMusica; $('volume-metronomo').value = st.volMetronomo;
  };
  stato.segnaPannello = segna;
  segna();
  apri.onclick = (e) => { e.stopPropagation(); pannello.hidden = !pannello.hidden; apri.classList.toggle('on', !pannello.hidden); if (!pannello.hidden) mostraVista(false); };
  document.addEventListener('click', (e) => {
    if (!pannello.hidden && !pannello.contains(e.target) && !apri.contains(e.target) && !$('barra').contains(e.target)) { pannello.hidden = true; apri.classList.remove('on'); }
  });
  $('apri-studio').onclick = () => mostraVista(true);
  $('torna-principale').onclick = () => mostraVista(false);
  // ogni cambio di regola di studio: si ferma, si applica, si riparte
  const cambiaStudio = (f, { ridisegna = false } = {}) => {
    const era = stato.inEsecuzione;
    pausa();
    f(stato.studio);
    const st = stato.studio;
    st.da = Math.max(1, Math.min(stato.misure.length || 1, st.da | 0 || 1));
    st.a = Math.max(st.da, Math.min(stato.misure.length || 1, st.a | 0 || st.da));
    st.cresceDa = Math.max(25, Math.min(200, st.cresceDa | 0 || 60));
    st.cresceA = Math.max(st.cresceDa, Math.min(200, st.cresceA | 0 || 100));
    st.passo = Math.max(1, Math.min(50, st.passo | 0 || 5));
    if (ridisegna) disegnaNomi();
    preparaCancelli();
    segna();
    stato._ultimaMappa = null;
    aggiornaMappa(stato.posizione);
    salvaVista();
    if (era) avvia(stato.posizione);
  };
  pannello.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-v]');
    if (!b) return;
    const g = b.closest('.segmenti');
    if (g.dataset.studio) {
      const k = g.dataset.studio;
      if (String(stato.studio[k]) === b.dataset.v) return;
      cambiaStudio((st) => { st[k] = b.dataset.v; }, { ridisegna: k === 'nomi' });
      if (k === 'aspetta') avviaIngressi();
      return;
    }
    const chiave = g.dataset.chiave;
    if (stato[chiave] === b.dataset.v) return;
    const era = stato.inEsecuzione;
    pausa();
    stato[chiave] = b.dataset.v;
    segna();
    disegna();
    salvaVista();
    if (era) avvia(stato.posizione);
  });
  const numero = (id, k) => { $(id).onchange = (e) => cambiaStudio((st) => { st[k] = +e.target.value; }); };
  numero('ripeti-da', 'da'); numero('ripeti-a', 'a');
  numero('cresce-da', 'cresceDa'); numero('cresce-a', 'cresceA'); numero('cresce-passo', 'passo');
  $('ripeti-qui').onclick = () => cambiaStudio((st) => {
    const k = indiceMisura(stato.posizione) + 1;
    const lungo = Math.max(0, st.a - st.da);
    st.da = k; st.a = k + lungo;
  });
  const trasporta = (d) => {
    const era = stato.inEsecuzione;
    pausa();
    const n = Math.max(-12, Math.min(12, stato.studio.trasporto + d));
    if (n === stato.studio.trasporto) return;
    stato.studio.trasporto = n;
    const t = stato.posizione;
    ricarica();
    stato.posizione = t;
    aggiornaPosizione(t);
    segna();
    salvaVista();
    if (era) avvia(t);
  };
  $('trasporta-giu').onclick = () => trasporta(-1);
  $('trasporta-su').onclick = () => trasporta(1);
  const volume = (id, k) => {
    $(id).oninput = (e) => { stato.studio[k] = +e.target.value; };
    $(id).onchange = (e) => cambiaStudio((st) => { st[k] = +e.target.value; });
  };
  volume('volume-musica', 'volMusica');
  volume('volume-metronomo', 'volMetronomo');
  // mappa del brano: un tocco porta alla battuta
  $('mappa').addEventListener('click', (e) => {
    const d = e.target.closest('span[data-k]');
    if (!d) return;
    const m = stato.misure[+d.dataset.k];
    if (!m) return;
    const era = stato.inEsecuzione;
    pausa();
    pulisciEvidenze();
    stato.posizione = m.inizio;
    evidenziaBattuta(m.id);
    aggiornaPosizione(m.inizio);
    aggiornaMappa(m.inizio);
    if (era) avvia(m.inizio);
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
    if (e.target.closest && e.target.closest('input, select')) return;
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

/** Aperto da «Riprendi»: si torna alla battuta e al tempo dell'ultima volta, pronti a suonare. */
function riprendi() {
  const da = +parametri.get('da');
  const tempo = +parametri.get('tempo');
  if (tempo >= 25 && tempo <= 200) impostaTempo(tempo);
  if (!(da > 0) || !stato.misure.length) return;
  const m = stato.misure[indiceMisura(da)];
  stato.posizione = m.inizio;
  evidenziaBattuta(m.id);
  aggiornaPosizione(m.inizio);
  stato._ultimaMappa = null;
  aggiornaMappa(m.inizio);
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
    if (stato.studio.aspetta !== 'no') avviaIngressi();
    riprendi();
    // copertina per la biblioteca, con calma, quando lo spartito è già pronto
    setTimeout(() => {
      if (!window.Copertina || !window.flutter_inappwebview) return;
      Copertina.crea(stato.dati)
        .then((png) => window.flutter_inappwebview.callHandler('copertina', png))
        .catch(() => { /* resta il pentagramma decorativo */ });
    }, 2500);
  } catch (e) {
    console.error(e);
    errore(`Non è stato possibile aprire lo spartito.<br><small>${e.message || e}</small>`);
  }
}
// il modulo potrebbe essere già pronto quando questo script viene eseguito
if (window.verovioPronto) avvioVerovio();
else window.suVerovioPronto = avvioVerovio;
