// Ponte fra Python (Pyodide) e ONNX Runtime: crea sessioni, esegue, converte tensori.
// Per stare nella memoria di iPhone e iPad si tiene caricato un solo gruppo di modelli
// alla volta (segmentazione, oppure codificatore e decodificatore…): gli altri si
// liberano e si ricaricano quando servono di nuovo. Il risultato non cambia.
export function creaPonte(ort, caricaModello, fornitori = ['wasm']) {
  const modelli = []; // { nome, gruppo, sessione }
  const TIPI = { float32: Float32Array, float16: Uint16Array, int64: BigInt64Array, int32: Int32Array, bool: Uint8Array, uint8: Uint8Array, int8: Int8Array };
  const gruppo = (nome) => (/^segnet/.test(nome) ? 'segmentazione' : /^(encoder|decoder)/.test(nome) ? 'trascrizione' : /^numbers/.test(nome) ? 'numeri' : 'piccoli');
  const opzioni = { executionProviders: fornitori, graphOptimizationLevel: 'all', enableCpuMemArena: false, enableMemPattern: false };

  async function pronta(id) {
    const m = modelli[id];
    if (m.gruppo !== 'piccoli') {
      for (const altro of modelli) {
        if (altro.sessione && altro.gruppo !== m.gruppo && altro.gruppo !== 'piccoli') {
          const s = altro.sessione;
          altro.sessione = null;
          try { await s.release(); } catch (e) { /* già liberata */ }
        }
      }
    }
    if (!m.sessione) m.sessione = await ort.InferenceSession.create(await caricaModello(m.nome), opzioni);
    return m.sessione;
  }

  return {
    async crea(nome) {
      modelli.push({ nome, gruppo: gruppo(nome), sessione: null });
      return modelli.length - 1;
    },
    async nomiUscite(id) { return (await pronta(id)).outputNames; },
    tensore(tipo, byte, forma) {
      const T = TIPI[tipo];
      const copia = byte.slice().buffer;
      return new ort.Tensor(tipo, new T(copia), Array.from(forma, Number));
    },
    byte(t) { const d = t.data; return new Uint8Array(d.buffer, d.byteOffset, d.byteLength); },
    async esegui(id, ingressi, nomi) {
      const s = await pronta(id);
      return s.run(ingressi, nomi && nomi.length ? Array.from(nomi) : undefined);
    },
  };
}

// Variante per iPhone e iPad: i modelli girano nell'app (ONNX Runtime nativo), fuori dal
// motore web che su iOS ha poca memoria. I dati viaggiano in binario attraverso il server interno.
export function creaPonteNativo(indirizzo = '/onnx/esegui') {
  const modelli = [];
  return {
    async crea(nome) { modelli.push(nome); return modelli.length - 1; },
    tensore(tipo, byte, forma) { return { type: tipo, dims: Array.from(forma, Number), dati: byte.slice() }; },
    byte(t) { return t.dati; },
    async esegui(id, ingressi, nomi) {
      const descr = [];
      const parti = [];
      let pos = 0;
      for (const [nome, t] of Object.entries(ingressi)) {
        if (t.maniglia != null) { descr.push({ nome, maniglia: t.maniglia }); continue; }
        // dati allineati a 8 byte (int64)
        const pad = (8 - (pos % 8)) % 8;
        if (pad) { parti.push(new Uint8Array(pad)); pos += pad; }
        descr.push({ nome, tipo: t.type, forma: t.dims, inizio: pos, lunghezza: t.dati.byteLength });
        parti.push(t.dati);
        pos += t.dati.byteLength;
      }
      const testa = new TextEncoder().encode(JSON.stringify({ modello: modelli[id], ingressi: descr, uscite: nomi && nomi.length ? Array.from(nomi) : null }));
      const lung = new Uint8Array(4);
      new DataView(lung.buffer).setUint32(0, testa.length, true);
      const r = await fetch(indirizzo, { method: 'POST', body: new Blob([lung, testa, ...parti]) });
      if (!r.ok) throw new Error(await r.text());
      const buf = new Uint8Array(await r.arrayBuffer());
      const lt = new DataView(buf.buffer).getUint32(0, true);
      const risp = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + lt)));
      const base = 4 + lt;
      const out = {};
      for (const u of risp.uscite) {
        if (u.maniglia != null) out[u.nome] = { type: u.tipo, dims: u.forma, maniglia: u.maniglia };
        else out[u.nome] = { type: u.tipo, dims: u.forma, dati: buf.slice(base + u.inizio, base + u.inizio + u.lunghezza) };
      }
      return out;
    },
  };
}
