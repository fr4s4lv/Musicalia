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
    d.className = 'battuta-sospetta';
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
  const qui = S.comp.battute[S.cursore.b] && S.comp.battute[S.cursore.b].sospetta;
  $('controllo-testo').textContent = lista.length === 1 ? '1 battuta da controllare' : `${lista.length} battute da controllare`;
  $('controllo-ok').disabled = !qui;
}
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
  modifica(() => { delete bat.sospetta; });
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
      disegnaOriginale();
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
// porta il PDF più o meno alla stessa altezza del brano (proporzione delle battute)
function mostraPaginaOriginale(b) {
  if (!ORIG.doc || !document.body.classList.contains('con-originale')) return;
  const cont = $('originale-pagine');
  const quota = b / Math.max(1, S.comp.battute.length);
  cont.scrollTo({ top: quota * (cont.scrollHeight - cont.clientHeight * 0.5), behavior: 'smooth' });
}

function preparaCorrezione() {
  const pulsante = $('mostra-originale');
  pulsante.hidden = !S.comp.originale;
  pulsante.onclick = () => (document.body.classList.contains('con-originale') ? chiudiOriginale() : apriOriginale());
  $('originale-chiudi').onclick = chiudiOriginale;
  $('originale-piu').onclick = () => { ORIG.scala = Math.min(3, ORIG.scala * 1.25); disegnaOriginale(); };
  $('originale-meno').onclick = () => { ORIG.scala = Math.max(0.5, ORIG.scala / 1.25); disegnaOriginale(); };
  $('controllo-prec').onclick = () => vaiASospetta(-1);
  $('controllo-succ').onclick = () => vaiASospetta(1);
  $('controllo-ok').onclick = battutaControllata;
  let t;
  window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(disegnaOriginale, 300); });
  // su schermi larghi l'originale si apre da solo, la prima volta
  if (S.comp.originale && parametri.get('da') && window.innerWidth >= 900) apriOriginale();
}
