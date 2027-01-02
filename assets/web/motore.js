// Musicalia — motore audio a campioni (Web Audio)
'use strict';

const SOSTENUTI = new Set([
  'violin', 'viola', 'cello', 'contrabass', 'flute', 'piccolo', 'recorder', 'oboe',
  'english_horn', 'clarinet', 'bassoon', 'soprano_sax', 'alto_sax', 'tenor_sax',
  'baritone_sax', 'trumpet', 'french_horn', 'trombone', 'tuba', 'church_organ',
  'accordion', 'harmonica', 'pan_flute', 'ocarina', 'bagpipe', 'shanai',
  'drawbar_organ', 'pad_2_warm'
]);

class Motore {
  constructor() {
    this.ctx = null;
    this.buffer = {};      // suono -> Map(midi -> AudioBuffer)
    this.voci = new Set();
  }

  avvia() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); }
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    this.ctx = new AC({ latencyHint: 'interactive' });
    this.uscita = this.ctx.createDynamicsCompressor();
    this.uscita.threshold.value = -14;
    this.uscita.ratio.value = 3;
    this.uscita.connect(this.ctx.destination);
    this.secco = this.ctx.createGain();
    this.secco.gain.value = 0.85;
    this.secco.connect(this.uscita);
    // riverbero di sala, generato
    this.riverbero = this.ctx.createConvolver();
    this.riverbero.buffer = this._impulso(2.4, 2.8);
    this.umido = this.ctx.createGain();
    this.umido.gain.value = 0.22;
    this.riverbero.connect(this.umido).connect(this.uscita);
    this.ingresso = this.ctx.createGain();
    this.ingresso.connect(this.secco);
    this.ingresso.connect(this.riverbero);
  }

  _impulso(durata, decadimento) {
    const sr = this.ctx.sampleRate, n = Math.floor(sr * durata);
    const b = this.ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decadimento);
    }
    return b;
  }

  // «solo»: elenco dei campioni da caricare (le percussioni ne hanno molti: si prendono quelli che servono)
  async carica(suono, avanzamento, solo) {
    this.avvia();
    this._suoni = this._suoni || new Set();
    this._suoni.add(suono);
    if (this.buffer[suono] && !solo) return;
    const base = `/suoni/${suono}/`;
    this._indici = this._indici || {};
    const indice = this._indici[suono] || (this._indici[suono] = await (await fetch(base + 'indice.json')).json());
    const mappa = this.buffer[suono] || new Map();
    const voluti = solo ? indice.filter((m) => solo.includes(m) && !mappa.has(m)) : indice;
    if (!voluti.length) { this.buffer[suono] = mappa; return; }
    let fatti = 0;
    await Promise.all(voluti.map(async (m) => {
      const dati = await (await fetch(`${base}${m}.mp3`)).arrayBuffer();
      const buf = await new Promise((ok, ko) => this.ctx.decodeAudioData(dati, ok, ko));
      mappa.set(m, buf);
      fatti++;
      if (avanzamento) avanzamento(fatti / voluti.length);
    }));
    this.buffer[suono] = mappa;
  }

  _piuVicino(mappa, midi) {
    let migliore = null, dist = 1e9;
    for (const m of mappa.keys()) {
      const d = Math.abs(m - midi);
      if (d < dist) { dist = d; migliore = m; }
    }
    return migliore;
  }

  // suona una nota: quando = tempo AudioContext, durata in secondi
  nota(suono, midi, quando, durata, intensita = 0.8) {
    const mappa = this.buffer[suono];
    if (!mappa || !mappa.size) return null;
    if (this.ctx.state !== 'running') { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); }
    const perc = suono === 'percussioni';
    if (perc && !mappa.has(midi)) return null;
    const base = perc ? midi : this._piuVicino(mappa, midi);
    const src = this.ctx.createBufferSource();
    src.buffer = mappa.get(base);
    src.playbackRate.value = Math.pow(2, (midi - base) / 12);
    const sost = SOSTENUTI.has(suono);
    if (sost && durata > 2.2) {
      src.loop = true;
      src.loopStart = 0.9;
      src.loopEnd = 2.4;
    }
    const g = this.ctx.createGain();
    const t0 = Math.max(quando, this.ctx.currentTime);
    const rilascio = sost ? 0.12 : 0.35;
    // le percussioni risuonano per conto loro: la durata scritta non le tronca
    const fine = t0 + (perc ? Math.max(durata, src.buffer.duration) : Math.max(durata, 0.05));
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(intensita, t0 + (sost ? 0.03 : 0.004));
    g.gain.setValueAtTime(intensita, fine);
    g.gain.exponentialRampToValueAtTime(0.0008, fine + rilascio);
    src.connect(g).connect(this.ingresso);
    src.start(t0);
    src.stop(fine + rilascio + 0.05);
    const voce = { src, g };
    this.voci.add(voce);
    src.onended = () => this.voci.delete(voce);
    return voce;
  }

  // colpo di metronomo sintetizzato
  click(quando, accento, volume = 1) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.value = accento ? 1760 : 1175;
    g.gain.setValueAtTime(0, quando);
    g.gain.linearRampToValueAtTime(Math.max(0.0012, (accento ? 0.5 : 0.3) * volume), quando + 0.002);
    g.gain.exponentialRampToValueAtTime(0.001, quando + 0.06);
    o.connect(g).connect(this.secco);
    o.start(quando);
    o.stop(quando + 0.08);
    // anche i click programmati si fermano con «silenzio»
    const voce = { g, src: o };
    this.voci.add(voce);
    o.onended = () => this.voci.delete(voce);
  }

  // ricrea il contesto audio da capo (quando il sistema lo ha congelato) e ricarica i suoni
  ricrea() {
    const gia = {};
    for (const [k, m] of Object.entries(this.buffer || {})) gia[k] = [...m.keys()];
    this._chiudiContesto();
    this.ctx = null;
    this.buffer = {};
    this.voci.clear();
    this._sbloccato = false;
    this.avvia();
    const suoni = [...(this._suoni || [])];
    this.ricarica = Promise.all(suoni.map((s) => this.carica(s, null, s === 'percussioni' ? gia[s] : undefined).catch(() => {})));
    return this.ricarica;
  }

  _chiudiContesto() {
    try {
      if (this.ctx && this.ctx.state !== 'closed') { const p = this.ctx.close(); if (p && p.catch) p.catch(() => {}); }
    } catch (e) { /* già chiuso */ }
  }

  chiudi() {
    this._chiudiContesto();
    this.ctx = null;
    this.buffer = {};
  }

  // sblocca l'audio: va chiamato dentro un gesto dell'utente (tocco, clic, tasto)
  sblocca() {
    if (this.ctx && this.ctx.state === 'closed') this.ricrea();
    this.avvia();
    // se dopo un attimo il sistema lo tiene ancora fermo, lo si ricrea
    if (this.ctx.state !== 'running') {
      clearTimeout(this._controllo);
      this._controllo = setTimeout(() => {
        if (this.ctx && this.ctx.state !== 'running') this.ricrea();
      }, 500);
    }
    if (this.ctx.state !== 'running') { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); }
    if (!this._sbloccato) {
      this._sbloccato = true;
      const b = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = b;
      src.connect(this.ctx.destination);
      src.start(0);
    }
  }

  silenzio() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    for (const v of this.voci) {
      try {
        v.g.gain.cancelScheduledValues(t);
        v.g.gain.setValueAtTime(v.g.gain.value, t);
        v.g.gain.linearRampToValueAtTime(0, t + 0.06);
        v.src.stop(t + 0.08);
      } catch (e) { /* già fermata */ }
    }
    this.voci.clear();
  }
}

// iPhone e iPad: senza questa impostazione l'audio web tace con l'interruttore silenzioso
try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* non supportato */ }

window.motore = new Motore();
['pointerdown', 'touchend', 'mousedown', 'keydown'].forEach((tipo) =>
  document.addEventListener(tipo, () => window.motore.sblocca(), { capture: true, passive: true }));
// uscendo dalla pagina si libera il canale audio (iOS ne tiene aperti pochi)
window.addEventListener('pagehide', () => window.motore.chiudi());
window.addEventListener('beforeunload', () => window.motore.chiudi());
// tornando visibile si riattiva
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && window.motore.ctx && window.motore.ctx.state !== 'running') {
    const p = window.motore.ctx.resume(); if (p && p.catch) p.catch(() => {});
  }
});

// Nomi italiani delle note
const NOMI_NOTE = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
window.nomeNota = (m) => `${NOMI_NOTE[m % 12]}${Math.floor(m / 12) - 1}`;

// Tema chiaro/scuro da parametro
(function () {
  const p = new URLSearchParams(location.search);
  document.documentElement.dataset.tema = p.get('tema') === 'scuro' ? 'scuro' : 'chiaro';
})();
