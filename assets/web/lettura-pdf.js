// Musicalia — lettura di un PDF sul dispositivo: pdf.js disegna le pagine, homr (Pyodide) le legge.
import { riconosci } from './omr/riconoscimento.mjs';

const parametri = new URLSearchParams(location.search);
document.documentElement.dataset.tema = parametri.get('tema') === 'scuro' ? 'scuro' : 'chiaro';
const $ = (id) => document.getElementById(id);
const flutter = () => window.flutter_inappwebview;
const invia = (nome, ...arg) => { try { flutter()?.callHandler(nome, ...arg); } catch (e) { /* niente */ } };
$('titolo').textContent = parametri.get('titolo') || '';

// piccole note che compaiono sul pentagramma mentre si lavora
(() => {
  const p = $('pentagramma');
  for (let i = 0; i < 5; i++) { const r = document.createElement('i'); r.style.top = `${i * 8 + 1}px`; p.appendChild(r); }
  for (let i = 0; i < 9; i++) {
    const n = document.createElement('b');
    n.style.left = `${6 + i * 10.5}%`;
    n.style.top = `${[24, 20, 16, 12, 16, 8, 12, 20, 4][i]}px`;
    n.style.animationDelay = `${i * 0.22}s`;
    p.appendChild(n);
  }
})();

function stato(messaggio, frazione) {
  $('messaggio').textContent = messaggio;
  const barra = $('barra');
  if (frazione == null) barra.classList.add('indeterminata');
  else { barra.classList.remove('indeterminata'); barra.firstElementChild.style.width = `${Math.round(frazione * 100)}%`; }
  invia('avanzamento', messaggio, frazione ?? -1);
}

const datiPdf = { titolo: '', autore: '' };
const testi = [];

async function pagineDelPdf(url) {
  const pdfjs = await import('./pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('./pdfjs/pdf.worker.min.mjs', location.href).href;
  const doc = await pdfjs.getDocument({ url, isEvalSupported: false }).promise;
  try {
    const { info } = await doc.getMetadata();
    datiPdf.titolo = (info?.Title || '').trim();
    datiPdf.autore = (info?.Author || '').trim();
  } catch (e) { /* senza metadati */ }
  const pagine = [];
  for (let i = 1; i <= doc.numPages; i++) {
    stato(`Preparazione della pagina ${i} di ${doc.numPages}…`, null);
    const pag = await doc.getPage(i);
    // 300 dpi come il programma per computer, entro i limiti delle tele di iPhone e iPad
    // homr lavora con pagine larghe 1920 punti: disegnarle già a una larghezza vicina
    // risparmia molta memoria (su iPhone conta)
    let scala = (+parametri.get('dpi') || 300) / 72;
    const base = pag.getViewport({ scale: 1 });
    const massimo = 16e6;
    if (base.width * base.height * scala * scala > massimo) scala = Math.sqrt(massimo / (base.width * base.height));
    const vp = pag.getViewport({ scale: scala });
    const tela = document.createElement('canvas');
    tela.width = Math.floor(vp.width); tela.height = Math.floor(vp.height);
    const ctx = tela.getContext('2d', { alpha: false });
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, tela.width, tela.height);
    await pag.render({ canvasContext: ctx, viewport: vp }).promise;
    const blob = await new Promise((ok) => tela.toBlob(ok, 'image/png'));
    const png = new Uint8Array(await blob.arrayBuffer());
    pagine.push(png);
    // scritte della pagina (titolo, tempo, diciture), lette dal sistema
    let righe = [];
    try {
      stato(`Lettura dei testi della pagina ${i} di ${doc.numPages}…`, null);
      const r = await fetch('/ocr', { method: 'POST', body: png });
      if (r.ok) righe = (await r.json()).righe || [];
    } catch (e) { /* senza testi */ }
    testi.push({ larghezza: tela.width, altezza: tela.height, righe });
    tela.width = tela.height = 0;
    pag.cleanup();
  }
  await doc.destroy();
  return pagine;
}

async function avvia() {
  try {
    const pagine = await pagineDelPdf(parametri.get('pdf'));
    const xml = await riconosci(pagine, ({ fatte, totali, messaggio }) => {
      stato(messaggio, totali ? Math.min(0.98, (fatte + 0.15) / totali) : null);
    }, { nativo: parametri.get('motore') === 'nativo', testi, letture: +parametri.get('letture') || 1 });
    stato('Spartito pronto', 1);
    invia('fatto', xml, datiPdf.titolo, datiPdf.autore);
  } catch (e) {
    console.error(e);
    const testo = String(e && e.message || e).split('\n').filter((r) => r.trim()).pop() || 'errore sconosciuto';
    $('messaggio').innerHTML = '';
    const s = document.createElement('span'); s.className = 'errore'; s.textContent = `Lettura non riuscita: ${testo}`;
    $('messaggio').appendChild(s);
    $('barra').style.visibility = 'hidden';
    invia('errore', testo);
  }
}
avvia();
