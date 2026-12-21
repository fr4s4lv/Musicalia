// Musicalia — esercitazione di lettura delle note
'use strict';

const $ = (id) => document.getElementById(id);
const P = window.Partitura;
const NOMI = P.NOMI_PASSI;
const SEGNI = { '-2': '𝄫', '-1': '♭', 0: '', 1: '♯', 2: '𝄪' };
const TONICHE_DIESIS = ['c', 'g', 'd', 'a', 'e', 'b', 'f', 'c'];
const TONICHE_BEMOLLI = ['c', 'f', 'b', 'e', 'a', 'd', 'g', 'c'];
const TONALITA = {
  0: 'Do maggiore (note naturali)', 1: 'Sol maggiore (1♯)', 2: 'Re maggiore (2♯)', 3: 'La maggiore (3♯)',
  4: 'Mi maggiore (4♯)', 5: 'Si maggiore (5♯)', 6: 'Fa♯ maggiore (6♯)', 7: 'Do♯ maggiore (7♯)',
  '-1': 'Fa maggiore (1♭)', '-2': 'Si♭ maggiore (2♭)', '-3': 'Mi♭ maggiore (3♭)', '-4': 'La♭ maggiore (4♭)',
  '-5': 'Re♭ maggiore (5♭)', '-6': 'Sol♭ maggiore (6♭)', '-7': 'Do♭ maggiore (7♭)',
};

const S = window.S = { tk: null, strumenti: [], es: null, record: {}, suonoPiano: 'pianoforte' };

// ---------------------------------------------------------------- insiemi di note
const alta = (c) => P.CHIAVI[c].alta;
const righe = (c) => [0, 2, 4, 6, 8].map((k) => alta(c) - k);
const spazi = (c) => [1, 3, 5, 7].map((k) => alta(c) - k);
function intervallo(c, tagli) {
  const out = [];
  for (let i = alta(c) - 8 - 2 * tagli - 1; i <= alta(c) + 2 * tagli + 1; i++) out.push(i);
  return out;
}
const conRigo = (lista, r) => lista.map((idx) => ({ idx, r }));

const LIVELLI = [
  { id: 'v-righe', nome: 'Le righe', desc: 'Chiave di violino: Mi, Sol, Si, Re, Fa', chiave: 'G2', note: () => conRigo(righe('G2'), 0) },
  { id: 'v-spazi', nome: 'Gli spazi', desc: 'Chiave di violino: Fa, La, Do, Mi', chiave: 'G2', note: () => conRigo(spazi('G2'), 0) },
  { id: 'v-tutto', nome: 'Tutto il pentagramma', desc: 'Chiave di violino, da Re a Sol', chiave: 'G2', note: () => conRigo(intervallo('G2', 0), 0) },
  { id: 'v-tagli', nome: 'I tagli addizionali', desc: 'Chiave di violino, da La sotto a Do sopra', chiave: 'G2', note: () => conRigo(intervallo('G2', 2), 0) },
  { id: 'b-righe', nome: 'Le righe in chiave di basso', desc: 'Sol, Si, Re, Fa, La', chiave: 'F4', note: () => conRigo(righe('F4'), 0) },
  { id: 'b-spazi', nome: 'Gli spazi in chiave di basso', desc: 'La, Do, Mi, Sol', chiave: 'F4', note: () => conRigo(spazi('F4'), 0) },
  { id: 'b-tutto', nome: 'La chiave di basso', desc: 'Tutto il pentagramma', chiave: 'F4', note: () => conRigo(intervallo('F4', 0), 0) },
  { id: 'b-tagli', nome: 'Basso con tagli addizionali', desc: 'Dalle note gravi al Do centrale e oltre', chiave: 'F4', note: () => conRigo(intervallo('F4', 2), 0) },
  { id: 'piano', nome: 'Le due chiavi del pianoforte', desc: 'Violino e basso insieme', chiave: 'piano', note: () => conRigo(intervallo('G2', 1), 0).concat(conRigo(intervallo('F4', 1), 1)) },
  { id: 'sol', nome: 'Scala di Sol maggiore', desc: 'Un diesis in chiave: il Fa♯', chiave: 'G2', armatura: 1, note: () => conRigo(intervallo('G2', 1), 0) },
  { id: 'fa', nome: 'Scala di Fa maggiore', desc: 'Un bemolle in chiave: il Si♭', chiave: 'G2', armatura: -1, note: () => conRigo(intervallo('G2', 1), 0) },
  { id: 'scale3', nome: 'Scale fino a tre alterazioni', desc: 'Re, La, Si♭, Mi♭ maggiore', chiave: 'G2', armature: [2, 3, -2, -3], note: () => conRigo(intervallo('G2', 1), 0) },
  { id: 'scale7', nome: 'Tutte le tonalità', desc: 'Da sette bemolli a sette diesis', chiave: 'piano', armature: [4, 5, 6, 7, -4, -5, -6, -7], note: () => conRigo(intervallo('G2', 1), 0).concat(conRigo(intervallo('F4', 1), 1)) },
  { id: 'contralto', nome: 'La chiave di contralto', desc: 'La chiave della viola', chiave: 'C3', note: () => conRigo(intervallo('C3', 1), 0) },
  { id: 'tenore', nome: 'La chiave di tenore', desc: 'Violoncello, fagotto, trombone', chiave: 'C4', note: () => conRigo(intervallo('C4', 1), 0) },
  { id: 'orecchio', nome: 'Allenare l\'orecchio', desc: 'Riconoscere le note della scala di Do ascoltandole', chiave: 'G2', modo: 'ascolta', note: () => conRigo(intervallo('G2', 0), 0) },
];

// ---------------------------------------------------------------- utilità
function tonica(arm) { return arm >= 0 ? TONICHE_DIESIS[arm] : TONICHE_BEMOLLI[-arm]; }
function scala(arm) {
  const t = P.PASSI.indexOf(tonica(arm));
  return [0, 1, 2, 3, 4, 5, 6].map((k) => { const passo = P.PASSI[(t + k) % 7]; return { passo, alt: P.altDaArmatura(passo, arm) }; });
}
const nomeConAlt = (passo, alt) => `${NOMI[passo]}${SEGNI[alt || 0]}`;
function caricaRecord() { try { S.record = JSON.parse(localStorage.getItem('musicalia-lettura') || '{}'); } catch (e) { S.record = {}; } }
function salvaRecord() {
  try { localStorage.setItem('musicalia-lettura', JSON.stringify(S.record)); } catch (e) { /* niente */ }
  if (window.flutter_inappwebview) window.flutter_inappwebview.callHandler('record', JSON.stringify(S.record));
}
function stelle(n, classe = '') { return `<span class="${classe}">${'★'.repeat(n)}<span class="vuota">${'★'.repeat(3 - n)}</span></span>`; }
function mostra(vista) {
  const prima = ['ritmo', 'pv', 'int'].find((v) => !$(`vista-${v}`).hidden);
  if (prima && prima !== vista) { if (window.Ritmo) Ritmo.ferma(); if (window.PrimaVista) PrimaVista.ferma(); }
  ['scelta', 'esercizio', 'fine', 'ritmo', 'pv', 'int'].forEach((v) => { $(`vista-${v}`).hidden = v !== vista; });
  window.scrollTo(0, 0);
}
window.mostra = mostra;
// ritorno alla scelta, sulla scheda da cui si era partiti
function esci() {
  window.sessione = null;
  costruisciScelta();
  mostra('scelta');
}
window.esci = esci;
function schedaAttiva(nome) {
  document.querySelectorAll('#schede button').forEach((b) => b.classList.toggle('attiva', b.dataset.scheda === nome));
  document.querySelectorAll('.pannello-scheda').forEach((p) => { p.hidden = p.dataset.pannello !== nome; });
  try { localStorage.setItem('musicalia-scheda', nome); } catch (e) { /* niente */ }
  if (nome === 'progressi') Progressi.costruisci();
  if (nome === 'pv') PrimaVista.costruisciBiblioteca();
}
// fine comune degli esercizi di ritmo e prima vista
function fineGenerica(o) {
  $('progresso').style.width = '100%';
  $('stelle').innerHTML = stelle(o.stelle);
  $('fine-titolo').textContent = o.titolo;
  $('fine-dettaglio').textContent = o.dettaglio;
  $('sbagliate').innerHTML = '';
  $('fine-consigli').innerHTML = '';
  const sess = window.sessione;
  const pross = $('prossimo-esercizio');
  if (sess && sess.i < sess.passi.length - 1) {
    pross.hidden = false;
    pross.textContent = `Continua l'allenamento (${sess.i + 2} di ${sess.passi.length})`;
    pross.onclick = () => Progressi.prossimoPasso();
  } else if (o.prossimo) {
    pross.hidden = false;
    pross.textContent = 'Livello successivo';
    pross.onclick = o.prossimo;
  } else pross.hidden = true;
  if (sess && sess.i >= sess.passi.length - 1) {
    window.sessione = null;
    $('fine-consigli').innerHTML = '<li class="importante">Allenamento di oggi completato. A domani!</li>';
  }
  S.ripeti = o.ripeti;
  mostra('fine');
}
window.fineGenerica = fineGenerica;

// ---------------------------------------------------------------- scelta
function costruisciScelta() {
  Ritmo.costruisci();
  PrimaVista.costruisci();
  Progressi.costruisciOggi();
  const cont = $('livelli');
  cont.innerHTML = '';
  LIVELLI.forEach((l, k) => {
    const b = document.createElement('button');
    b.className = 'livello';
    const r = S.record[l.id];
    b.innerHTML = `<span class="num">Tappa ${k + 1}</span><span class="nome">${l.nome}</span><span class="desc">${l.desc}</span><span class="stelline">${stelle(r ? r.stelle : 0)}</span>`;
    b.onclick = () => avviaLivello(l);
    cont.appendChild(b);
  });
  const f = $('libero');
  f.armatura.innerHTML = Object.keys(TONALITA).map(Number).sort((a, b) => (a < 0) - (b < 0) || Math.abs(a) - Math.abs(b)).map((k) => `<option value="${k}">${TONALITA[k]}</option>`).join('');
  f.strumento.innerHTML = S.strumenti.map((s) => `<option value="${s.id}">${s.nome}</option>`).join('');
  f.onsubmit = (e) => {
    e.preventDefault();
    const chiave = f.chiave.value, tagli = +f.estensione.value;
    const note = chiave === 'piano' ? conRigo(intervallo('G2', tagli), 0).concat(conRigo(intervallo('F4', tagli), 1)) : conRigo(intervallo(chiave, tagli), 0);
    const arm = +f.armatura.value;
    avvia({
      id: null, titolo: `${chiave === 'piano' ? 'Pianoforte' : P.CHIAVI[chiave].nome} · ${TONALITA[arm].split(' (')[0]}`,
      chiave, armature: [arm], note, modo: f.modo.value, risposta: f.risposta.value, quante: +f.quante.value, strumento: f.strumento.value,
    });
  };
}
function avviaLivello(l) {
  avvia({
    id: l.id, titolo: l.nome, chiave: l.chiave, armature: l.armature || [l.armatura || 0], note: l.note(),
    modo: l.modo || 'vedi', risposta: 'nomi', quante: 20, strumento: $('libero').strumento.value || 'pianoforte',
  });
}

// ---------------------------------------------------------------- esercizio
async function avvia(conf) {
  const st = S.strumenti.find((s) => s.id === conf.strumento) || S.strumenti[0];
  motore.avvia();
  motore.carica(st.suono);
  S.es = { ...conf, suono: st.suono, k: 0, giuste: 0, serie: 0, tempi: [], errori: [], attuale: null, attesa: false, prec: null };
  $('titolo-esercizio').textContent = conf.titolo;
  $('ascolta-segno').hidden = conf.modo !== 'ascolta';
  $('foglio').hidden = conf.modo === 'ascolta';
  $('tastiera-cornice').hidden = conf.risposta !== 'tastiera';
  $('risposte').hidden = conf.risposta === 'tastiera';
  if (conf.risposta === 'tastiera') costruisciTastiera();
  mostra('esercizio');
  aggiornaContatori();
  prossima();
}
function scegliNota() {
  const es = S.es;
  const arm = es.armature[Math.floor(Math.random() * es.armature.length)];
  let scelta;
  do { scelta = es.note[Math.floor(Math.random() * es.note.length)]; }
  while (es.prec && es.note.length > 2 && scelta.idx === es.prec.idx && scelta.r === es.prec.r);
  const n = P.daIndiceDiatonico(scelta.idx, arm);
  // ascolto: si resta in un'ottava centrale
  return { ...n, r: scelta.r, idx: scelta.idx, arm };
}
function prossima() {
  const es = S.es;
  if (es.k >= es.quante) { fine(); return; }
  const n = scegliNota();
  es.attuale = n; es.prec = n; es.inizio = performance.now(); es.attesa = false;
  $('foglio').classList.remove('giusta', 'sbagliata');
  $('esito').className = 'esito';
  $('esito').innerHTML = '&nbsp;';
  if (es.modo !== 'ascolta') disegnaNota(n);
  costruisciRisposte(n.arm);
  if (es.modo !== 'vedi') setTimeout(() => suona(n), 150);
  $('progresso').style.width = `${(es.k / es.quante) * 100}%`;
}
function suona(n) { motore.avvia(); motore.nota(S.es.suono, P.midiDi(n), motore.ctx.currentTime + 0.02, 0.9, 0.8); }

function disegnaNota(n) {
  const es = S.es;
  const piano = es.chiave === 'piano';
  const sig = n.arm === 0 ? '0' : n.arm > 0 ? `${n.arm}s` : `${-n.arm}f`;
  const clef = (c) => { const k = P.CHIAVI[c]; return `<clef shape="${k.segno}" line="${k.riga}"/>`; };
  const ges = n.alt ? ` accid.ges="${{ 1: 's', '-1': 'f' }[n.alt]}"` : '';
  const nota = `<note xml:id="nota" pname="${n.passo}" oct="${n.ott}" dur="1"${ges}/>`;
  const vuoto = '<space dur="1"/>';
  const staffDefs = piano
    ? `<staffGrp symbol="brace" bar.thru="true"><staffDef n="1" lines="5">${clef('G2')}</staffDef><staffDef n="2" lines="5">${clef('F4')}</staffDef></staffGrp>`
    : `<staffGrp><staffDef n="1" lines="5">${clef(es.chiave)}</staffDef></staffGrp>`;
  const staves = piano
    ? `<staff n="1"><layer n="1">${n.r === 0 ? nota : vuoto}</layer></staff><staff n="2"><layer n="1">${n.r === 1 ? nota : vuoto}</layer></staff>`
    : `<staff n="1"><layer n="1">${nota}</layer></staff>`;
  const mei = `<?xml version="1.0" encoding="UTF-8"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><meiHead><fileDesc><titleStmt><title/></titleStmt><pubStmt/></fileDesc></meiHead><music><body><mdiv><score><scoreDef><keySig sig="${sig}"/>${staffDefs}</scoreDef><section><measure n="1" right="invis">${staves}</measure></section></score></mdiv></body></music></mei>`;
  const larghezza = Math.min(560, $('foglio').clientWidth - 20);
  S.tk.setOptions({ scale: 90, pageWidth: Math.round(larghezza * 100 / 90), adjustPageHeight: true, header: 'none', footer: 'none', breaks: 'none', pageMarginTop: 60, pageMarginBottom: 60, pageMarginLeft: 30, pageMarginRight: 30, noJustification: false, font: 'Leipzig' });
  S.tk.loadData(mei);
  $('foglio').innerHTML = S.tk.renderToSVG(1);
}

function costruisciRisposte(arm) {
  const cont = $('risposte');
  cont.innerHTML = '';
  if (S.es.risposta === 'tastiera') return;
  const gradi = arm === 0 ? 'cdefgab'.split('').map((passo) => ({ passo, alt: 0 })) : scala(arm);
  gradi.forEach((g, k) => {
    const b = document.createElement('button');
    b.innerHTML = `${nomeConAlt(g.passo, g.alt)}<small>${k + 1}</small>`;
    b.dataset.passo = g.passo;
    b.onclick = () => rispondi(g.passo === S.es.attuale.passo, b);
    cont.appendChild(b);
  });
}
function costruisciTastiera() {
  const t = $('tastiera');
  t.innerHTML = '';
  const midi = S.es.note.map((x) => P.midiDi(P.daIndiceDiatonico(x.idx, 0)));
  const da = Math.floor((Math.min(...midi) - 1) / 12) * 12, a = Math.ceil((Math.max(...midi) + 2) / 12) * 12 - 1;
  const NERI = new Set([1, 3, 6, 8, 10]);
  let x = 0;
  for (let m = da; m <= a; m++) {
    const el = document.createElement('div');
    if (NERI.has(m % 12)) { el.className = 'nero'; el.style.left = `${x - 14}px`; }
    else { el.className = 'bianco'; if (m % 12 === 0) el.textContent = nomeNota(m); x += 40; }
    el.dataset.m = m;
    t.appendChild(el);
  }
  t.style.width = `${x}px`;
  requestAnimationFrame(() => {
    const c = $('tastiera-cornice'), centro = t.querySelector(`[data-m="${Math.round((da + a) / 24) * 12}"]`);
    if (centro) c.scrollLeft = centro.offsetLeft - c.clientWidth / 2;
  });
  t.onpointerdown = (e) => {
    const el = e.target.closest('[data-m]');
    if (!el) return;
    rispondi(+el.dataset.m === P.midiDi(S.es.attuale), el);
  };
}

function rispondi(giusta, el) {
  const es = S.es;
  if (es.attesa) return;
  es.attesa = true;
  const n = es.attuale;
  const tempo = (performance.now() - es.inizio) / 1000;
  const nome = `${nomeConAlt(n.passo, n.alt)}${es.risposta === 'tastiera' ? n.ott : ''}`;
  es.k += 1;
  if (giusta) {
    es.giuste += 1; es.serie += 1; es.tempi.push(tempo);
    el.classList.add(el.classList.contains('bianco') || el.classList.contains('nero') ? 'premuto' : 'ok');
    $('foglio').classList.add('giusta');
    $('esito').className = 'esito ok';
    $('esito').textContent = `${nome} ✓`;
    if (es.modo === 'vedi') suona(n);
  } else {
    es.serie = 0;
    es.errori.push(`${nomeConAlt(n.passo, n.alt)}${n.ott}`);
    if (!(el.classList.contains('bianco') || el.classList.contains('nero'))) el.classList.add('no');
    const giustaEl = [...$('risposte').children].find((b) => b.dataset.passo === n.passo);
    if (giustaEl) giustaEl.classList.add('ok');
    $('foglio').classList.add('sbagliata');
    $('esito').className = 'esito no';
    $('esito').textContent = `Era ${nome}`;
    suona(n);
  }
  aggiornaContatori();
  setTimeout(() => {
    if (el.classList.contains('premuto')) el.classList.remove('premuto');
    prossima();
  }, giusta ? 650 : 1500);
}
function aggiornaContatori() {
  const es = S.es;
  $('giuste').textContent = `${es.giuste}/${es.k}`;
  $('serie').textContent = es.serie;
  $('tempo-medio').textContent = es.tempi.length ? (es.tempi.reduce((a, b) => a + b, 0) / es.tempi.length).toFixed(1) : '—';
}
function fine() {
  const es = S.es;
  S.ripeti = null;
  $('prossimo-esercizio').hidden = true;
  $('fine-consigli').innerHTML = '';
  const perc = es.giuste / es.quante;
  const medio = es.tempi.length ? es.tempi.reduce((a, b) => a + b, 0) / es.tempi.length : 0;
  const n = perc >= 0.95 ? 3 : perc >= 0.8 ? 2 : perc >= 0.6 ? 1 : 0;
  $('progresso').style.width = '100%';
  $('stelle').innerHTML = stelle(n);
  $('fine-titolo').textContent = ['Ancora un po\' di esercizio', 'Buon inizio', 'Molto bene', 'Eccellente'][n];
  $('fine-dettaglio').textContent = `${es.giuste} risposte giuste su ${es.quante} (${Math.round(perc * 100)}%), in media ${medio.toFixed(1)} secondi per nota.`;
  const conteggio = {};
  es.errori.forEach((x) => { conteggio[x] = (conteggio[x] || 0) + 1; });
  $('sbagliate').innerHTML = Object.keys(conteggio).length
    ? '<div class="sotto" style="width:100%;margin:0">Note da ripassare</div>' + Object.entries(conteggio).map(([k, v]) => `<span>${k}${v > 1 ? ` ×${v}` : ''}</span>`).join('')
    : '';
  if (es.id) {
    const prima = S.record[es.id];
    if (!prima || n > prima.stelle || (n === prima.stelle && perc > prima.perc)) {
      S.record[es.id] = { stelle: n, perc, data: new Date().toISOString() };
      salvaRecord();
    }
  }
  mostra('fine');
}

// ---------------------------------------------------------------- avvio
function collega() {
  $('esci').onclick = esci;
  $('altra-scelta').onclick = esci;
  $('ritmo-esci').onclick = esci;
  $('pv-esci').onclick = esci;
  $('int-esci').onclick = esci;
  document.querySelectorAll('#schede button').forEach((b) => { b.onclick = () => schedaAttiva(b.dataset.scheda); });
  Ritmo.collega();
  PrimaVista.collega();
  $('ripeti-esercizio').onclick = () => { if (S.ripeti) { const r = S.ripeti; r(); return; } const c = S.es; avvia({ id: c.id, titolo: c.titolo, chiave: c.chiave, armature: c.armature, note: c.note, modo: c.modo, risposta: c.risposta, quante: c.quante, strumento: c.strumento }); };
  $('riascolta').onclick = () => S.es && S.es.attuale && suona(S.es.attuale);
  document.addEventListener('keydown', (e) => {
    if ($('vista-esercizio').hidden || !S.es || S.es.risposta !== 'nomi') return;
    const b = $('risposte').children[+e.key - 1];
    if (b) b.click();
    const lettera = e.key.toLowerCase();
    if (/^[a-g]$/.test(lettera)) { const x = [...$('risposte').children].find((y) => y.dataset.passo === lettera); if (x) x.click(); }
    if (e.key === ' ' && S.es.attuale) { e.preventDefault(); suona(S.es.attuale); }
  });
}
async function avvioVerovio() {
  S.tk = new verovio.toolkit();
  S.strumenti = (await (await fetch('/dati/strumenti.json')).json()).strumenti.filter((s) => !s.percussione);
  caricaRecord();
  if (window.flutter_inappwebview) {
    try {
      const r = await Promise.race([window.flutter_inappwebview.callHandler('leggiRecord'), new Promise((ok) => setTimeout(() => ok(null), 1500))]);
      if (r) S.record = { ...JSON.parse(r), ...S.record };
    } catch (e) { /* niente */ }
  }
  const piano = S.strumenti.find((x) => x.id === 'pianoforte') || S.strumenti[0];
  S.suonoPiano = piano.suono;
  S.suonoRitmo = piano.suono;
  motore.avvia();
  motore.carica(S.suonoPiano);
  costruisciScelta();
  collega();
  let scheda = 'note';
  try { scheda = localStorage.getItem('musicalia-scheda') || 'note'; } catch (e) { /* niente */ }
  schedaAttiva(scheda);
  $('attesa').classList.add('via');
}
if (window.verovioPronto) avvioVerovio();
else window.suVerovioPronto = avvioVerovio;
