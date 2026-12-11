// Ponte fra Python (Pyodide) e ONNX Runtime: crea sessioni, esegue, converte tensori.
export function creaPonte(ort, caricaModello, fornitori = ['wasm']) {
  const sessioni = [];
  const TIPI = { float32: Float32Array, float16: Uint16Array, int64: BigInt64Array, int32: Int32Array, bool: Uint8Array, uint8: Uint8Array, int8: Int8Array };
  return {
    async crea(nome) {
      const dati = await caricaModello(nome);
      const s = await ort.InferenceSession.create(dati, { executionProviders: fornitori, graphOptimizationLevel: 'all' });
      sessioni.push(s);
      return sessioni.length - 1;
    },
    nomiUscite(id) { return sessioni[id].outputNames; },
    tensore(tipo, byte, forma) {
      const T = TIPI[tipo];
      const copia = byte.slice().buffer;
      return new ort.Tensor(tipo, new T(copia), Array.from(forma, Number));
    },
    byte(t) { const d = t.data; return new Uint8Array(d.buffer, d.byteOffset, d.byteLength); },
    async esegui(id, ingressi, nomi) {
      const s = sessioni[id];
      return s.run(ingressi, nomi && nomi.length ? Array.from(nomi) : undefined);
    },
  };
}
