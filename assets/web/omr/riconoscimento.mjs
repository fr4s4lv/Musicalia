// Musicalia — riconoscimento degli spartiti sul dispositivo:
// homr (Python, in Pyodide) + modelli ONNX in onnxruntime-web.
import * as ort from './ort/ort.wasm.min.mjs';
import { creaPonte, creaPonteNativo } from './ponte.mjs';

const BASE = new URL('.', import.meta.url);
let pronto = null;

async function carica(url) {
  const r = await fetch(new URL(url, BASE));
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return new Uint8Array(await r.arrayBuffer());
}

export function prepara(avvisa = () => {}, nativo = false) {
  if (pronto) return pronto;
  pronto = (async () => {
    ort.env.wasm.wasmPaths = new URL('ort/', BASE).href;
    ort.env.wasm.numThreads = globalThis.MUSICALIA_FILI ?? (self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 2) : 1);
    globalThis.ponteOnnx = nativo ? creaPonteNativo(new URL('/onnx/esegui', location.href).href) : creaPonte(ort, (nome) => carica(`modelli/${nome}`), ['wasm']);
    avvisa('Avvio del motore di lettura…');
    const { loadPyodide } = await import(new URL('pyodide/pyodide.mjs', BASE).href);
    const py = await loadPyodide({ indexURL: new URL('pyodide/', BASE).href });
    await py.loadPackage(['numpy', 'opencv-python', 'pillow'], { messageCallback: () => {} });
    py.unpackArchive((await carica('omr.zip')).buffer, 'zip', { extractDir: '/omr' });
    py.runPython("import sys; sys.path.insert(0, '/omr')");
    return py;
  })();
  pronto.catch(() => { pronto = null; });
  return pronto;
}

/** pagine: immagini PNG (Uint8Array) a 300 dpi. Restituisce il MusicXML. */
export async function riconosci(pagine, avanzamento = () => {}, { nativo = false, testi = [], letture = 1, memoria = '' } = {}) {
  const py = await prepara((m) => avanzamento({ fatte: 0, totali: pagine.length, messaggio: m }), nativo);
  let fatte = 0;
  const totali = pagine.length;
  let rilettura = '';
  py.setStderr({ batched: (riga) => {
    // le riletture (immagini _spesso/_sottile) non sono pagine nuove
    const variante = /_(spesso|sottile)\./.test(riga);
    if ((riga.startsWith('Finished /lavoro') && !variante) || riga.startsWith('Skipping empty page')) { fatte = Math.min(fatte + 1, totali); rilettura = ''; }
    if (riga.startsWith('Rilettura della pagina')) {
      rilettura = riga.includes('sottile') ? ' (terza lettura)' : ' (seconda lettura)';
      avanzamento({ fatte, totali, messaggio: `Pagina ${fatte + 1} di ${totali}: ci sono battute dubbie, nuova lettura` });
    } else if (/^Processing /.test(riga) && !rilettura) avanzamento({ fatte, totali, messaggio: `Lettura della pagina ${fatte + 1} di ${totali}` });
    else if (/^Running TrOmr inference on staff image (\d+)/.test(riga)) {
      const n = +RegExp.$1 + 1;
      avanzamento({ fatte, totali, messaggio: `Pagina ${fatte + 1} di ${totali}${rilettura}: rigo ${n}` });
    }
  } });
  py.setStdout({ batched: () => {} });
  py.FS.mkdirTree('/lavoro');
  for (const f of py.FS.readdir('/lavoro')) if (f !== '.' && f !== '..') py.FS.unlink(`/lavoro/${f}`);
  // memoria delle correzioni: battute lette male in passato e corrette a mano
  if (memoria) py.FS.writeFile('/lavoro/memoria.json', memoria);
  const percorsi = pagine.map((png, i) => {
    const p = `/lavoro/spartito${i ? '_' + i : ''}.png`;
    py.FS.writeFile(p, png);
    if (testi[i]) py.FS.writeFile(p.replace(/\.png$/, '.ocr.json'), JSON.stringify(testi[i]));
    return p;
  });
  py.globals.set('percorsi', py.toPy(percorsi));
  py.globals.set('letture', Math.max(1, Math.min(3, letture | 0)));
  await py.runPythonAsync("import musicalia_omr\nawait musicalia_omr.riconosci(percorsi, '/lavoro/uscita.musicxml', letture)");
  globalThis.__memoria = { pyodide: py._module.HEAPU8.length };
  if (nativo) fetch(new URL('/onnx/libera', location.href).href, { method: 'POST' }).catch(() => {});
  avanzamento({ fatte: totali, totali, messaggio: 'Fatto' });
  return py.FS.readFile('/lavoro/uscita.musicxml', { encoding: 'utf8' });
}
