// Musicalia — da dove arrivano le note negli esercizi: tastiera sullo schermo (anche con la
// tastiera del computer), microfono (riconoscimento dell'altezza) o tastiera MIDI.
'use strict';
(function (radice) {
  const NERI = new Set([1, 3, 6, 8, 10]);
  const NOMI = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
  const nomeMidi = (m) => `${NOMI[m % 12]}${Math.floor(m / 12) - 1}`;

  // tasti del computer → note (due file, come una tastiera di pianoforte)
  const TASTI = { z: 0, s: 1, x: 2, d: 3, c: 4, v: 5, g: 6, b: 7, h: 8, n: 9, j: 10, m: 11, ',': 12, l: 13, '.': 14, q: 12, 2: 13, w: 14, 3: 15, e: 16, r: 17, 5: 18, t: 19, 6: 20, y: 21, 7: 22, u: 23, i: 24, 9: 25, o: 26, 0: 27, p: 28 };

  class Ingressi {
    constructor() {
      this.tipo = 'tastiera';
      this.suNota = null;      // ({midi, on, t, vel}) → void
      this.suStato = null;     // (testo) → void
      this.premuti = new Set();
      this.silenzi = [];       // istanti (performance.now) in cui il microfono va ignorato (click del metronomo)
      this._mic = null;
      this._midi = null;
      this._tastiBase = 48;
      this._tastiera = null;
      this._suono = null;      // suono per l'eco della tastiera sullo schermo
      document.addEventListener('keydown', (e) => this._tastoGiu(e));
      document.addEventListener('keyup', (e) => this._tastoSu(e));
      radice.midiIngresso = (on, midi, vel) => this._emetti(midi, on && vel > 0, performance.now(), vel / 127);
    }

    async avvia(tipo, opz = {}) {
      await this.ferma();
      this.tipo = tipo;
      this._suono = opz.suono || null;
      if (tipo === 'microfono') return this._avviaMic();
      if (tipo === 'midi') return this._avviaMidi();
      return true;
    }

    async ferma() {
      if (this._mic) {
        clearInterval(this._mic.timer);
        try { this._mic.flusso.getTracks().forEach((t) => t.stop()); } catch (e) { /* niente */ }
        try { this._mic.sorgente.disconnect(); } catch (e) { /* niente */ }
        this._mic = null;
        try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (e) { /* niente */ }
      }
      if (this._midi && this._midi.web) this._midi.web.inputs.forEach((i) => { i.onmidimessage = null; });
      this._midi = null;
      this.premuti.clear();
    }

    _emetti(midi, on, t, vel = 0.8) {
      if (on) this.premuti.add(midi); else this.premuti.delete(midi);
      if (this.suNota) this.suNota({ midi, on, t, vel });
      if (this._tastiera) {
        const el = this._tastiera.querySelector(`[data-m="${midi}"]`);
        if (el) el.classList.toggle('premuto', on);
      }
    }

    // ---------------------------------------------------------- tastiera sullo schermo
    // «da», «a»: estensione in midi
    tastiera(cont, da, a) {
      cont.innerHTML = '';
      const t = document.createElement('div');
      t.className = 'tastiera';
      let x = 0;
      for (let m = da; m <= a; m++) {
        const el = document.createElement('div');
        if (NERI.has(m % 12)) { el.className = 'nero'; el.style.left = `${x - 14}px`; }
        else { el.className = 'bianco'; if (m % 12 === 0) el.textContent = nomeMidi(m); x += 40; }
        el.dataset.m = m;
        t.appendChild(el);
      }
      t.style.width = `${x}px`;
      cont.appendChild(t);
      this._tastiera = t;
      this._tastiBase = da % 12 === 0 ? da : da + (12 - (da % 12));
      const attivi = new Map();
      t.onpointerdown = (e) => {
        const el = e.target.closest('[data-m]');
        if (!el) return;
        e.preventDefault();
        try { t.setPointerCapture(e.pointerId); } catch (x) { /* niente */ }
        const m = +el.dataset.m;
        attivi.set(e.pointerId, m);
        this._eco(m);
        this._emetti(m, true, e.timeStamp || performance.now());
      };
      const su = (e) => {
        const m = attivi.get(e.pointerId);
        if (m == null) return;
        attivi.delete(e.pointerId);
        this._emetti(m, false, e.timeStamp || performance.now());
      };
      t.onpointerup = su; t.onpointercancel = su;
      requestAnimationFrame(() => {
        const c = cont, centro = t.querySelector(`[data-m="${Math.round((da + a) / 24) * 12}"]`);
        if (centro) c.scrollLeft = centro.offsetLeft - c.clientWidth / 2;
      });
      return t;
    }
    _eco(m) {
      if (!this._suono || !radice.motore.ctx) return;
      radice.motore.nota(this._suono, m, radice.motore.ctx.currentTime + 0.005, 0.5, 0.65);
    }
    _tastoGiu(e) {
      if (this.tipo !== 'tastiera' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target && /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      const k = TASTI[e.key.toLowerCase()];
      if (k == null || !this.suNota) return;
      e.preventDefault();
      const m = this._tastiBase + k;
      this._eco(m);
      this._emetti(m, true, e.timeStamp || performance.now());
    }
    _tastoSu(e) {
      if (this.tipo !== 'tastiera') return;
      const k = TASTI[(e.key || '').toLowerCase()];
      if (k == null) return;
      this._emetti(this._tastiBase + k, false, e.timeStamp || performance.now());
    }

    // ---------------------------------------------------------- microfono
    async _avviaMic() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        if (this.suStato) this.suStato('Il microfono non è disponibile su questo dispositivo.');
        return false;
      }
      const m = radice.motore;
      m.avvia();
      let flusso;
      try {
        flusso = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      } catch (e) {
        if (this.suStato) this.suStato('Accesso al microfono negato: consentirlo nelle impostazioni del sistema e riprovare.');
        return false;
      }
      // iPhone e iPad: con il microfono la sessione audio deve registrare e suonare insieme
      try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch (e) { /* niente */ }
      const ctx = m.ctx;
      const sorgente = ctx.createMediaStreamSource(flusso);
      const an = ctx.createAnalyser();
      an.fftSize = 4096;
      sorgente.connect(an);
      const buf = new Float32Array(an.fftSize);
      const stato = { flusso, sorgente, an, buf, prec: 0, nota: null, stabile: 0, candidata: null, ultima: 0, livello: 0, rumore: 0.004 };
      const ritardo = (an.fftSize / ctx.sampleRate) * 500; // metà finestra, in ms
      stato.timer = setInterval(() => this._ascolta(stato, ctx.sampleRate, ritardo), 16);
      this._mic = stato;
      if (this.suStato) this.suStato('Microfono attivo: suonare una nota alla volta. Con le cuffie il metronomo non disturba.');
      return true;
    }

    _ascolta(s, sr, ritardo) {
      s.an.getFloatTimeDomainData(s.buf);
      let somma = 0;
      for (let i = 0; i < s.buf.length; i++) somma += s.buf[i] * s.buf[i];
      const rms = Math.sqrt(somma / s.buf.length);
      s.livello = rms;
      // rumore di fondo stimato lentamente quando c'è silenzio
      if (rms < s.rumore * 3) s.rumore = s.rumore * 0.98 + rms * 0.02;
      const ora = performance.now();
      const soglia = Math.max(0.01, s.rumore * 4);
      const attacco = rms > soglia && rms > s.prec * 1.5 + 0.004;
      s.prec = rms * 0.6 + s.prec * 0.4;
      if (rms < soglia * 0.6) {
        if (s.nota != null) { this._emetti(s.nota, false, ora); s.nota = null; }
        s.candidata = null;
        return;
      }
      const f = altezza(s.buf, sr);
      if (!f) return;
      const midi = Math.round(69 + 12 * Math.log2(f / 440));
      if (midi < 21 || midi > 108) return;
      // il click del metronomo non è una nota
      if (this.silenzi.some((t) => Math.abs(ora - ritardo - t) < 70)) return;
      if (attacco || (s.nota != null && midi !== s.nota)) {
        if (s.candidata === midi) s.stabile += 1; else { s.candidata = midi; s.stabile = 1; s.inizio = ora - ritardo; }
      } else if (s.candidata === midi) s.stabile += 1;
      // nota confermata da due letture consecutive (≈ 30 ms)
      if (s.candidata != null && s.stabile >= 2 && (s.candidata !== s.nota || ora - s.ultima > 120 && attacco)) {
        if (s.nota != null) this._emetti(s.nota, false, s.inizio);
        s.nota = s.candidata;
        s.ultima = ora;
        this._emetti(s.nota, true, s.inizio, Math.min(1, rms * 10));
        s.candidata = null;
      }
    }

    // ---------------------------------------------------------- MIDI
    async _avviaMidi() {
      // Mac, iPhone e iPad: CoreMIDI tramite l'app
      if (radice.flutter_inappwebview) {
        try {
          const r = await radice.flutter_inappwebview.callHandler('midiAvvia');
          if (r && r.supportato) {
            this._midi = { nativo: true };
            if (this.suStato) this.suStato(r.dispositivi && r.dispositivi.length ? `MIDI: ${r.dispositivi.join(', ')}` : 'Nessuna tastiera MIDI trovata: collegarla (anche via Bluetooth o con un adattatore USB).');
            return true;
          }
        } catch (e) { /* si prova con il MIDI del browser */ }
      }
      // Windows e browser: Web MIDI
      if (!navigator.requestMIDIAccess) {
        if (this.suStato) this.suStato('Il MIDI non è disponibile su questo dispositivo.');
        return false;
      }
      try {
        const acc = await navigator.requestMIDIAccess();
        const collega = () => {
          const nomi = [];
          acc.inputs.forEach((i) => {
            nomi.push(i.name);
            i.onmidimessage = (ev) => {
              const [st, n, v] = ev.data;
              const tipo = st & 0xf0;
              if (tipo === 0x90 || tipo === 0x80) this._emetti(n, tipo === 0x90 && v > 0, ev.timeStamp || performance.now(), (v || 0) / 127);
            };
          });
          if (this.suStato) this.suStato(nomi.length ? `MIDI: ${nomi.join(', ')}` : 'Nessuna tastiera MIDI trovata: collegarla e riprovare.');
        };
        acc.onstatechange = collega;
        collega();
        this._midi = { web: acc };
        return true;
      } catch (e) {
        if (this.suStato) this.suStato('Accesso al MIDI non consentito.');
        return false;
      }
    }
  }

  // altezza fondamentale con il metodo di McLeod (funzione di differenza quadratica normalizzata)
  function altezza(buf, sr) {
    // finestra di circa 45 ms, ricampionata a metà frequenza per alleggerire il calcolo
    const passo = sr > 30000 ? 2 : 1;
    const srx = sr / passo;
    const N = Math.min(1024, Math.floor(buf.length / passo));
    const x = new Float32Array(N);
    const base = buf.length - N * passo;
    for (let i = 0; i < N; i++) { let v = 0; for (let k = 0; k < passo; k++) v += buf[base + i * passo + k]; x[i] = v / passo; }
    const minT = Math.max(2, Math.floor(srx / 2100)), maxT = Math.min(N - 2, Math.floor(srx / 40));
    const nsdf = new Float32Array(maxT + 2);
    for (let tau = minT; tau <= maxT + 1; tau++) {
      let acf = 0, m = 0;
      for (let i = 0; i < N - tau; i++) { acf += x[i] * x[i + tau]; m += x[i] * x[i] + x[i + tau] * x[i + tau]; }
      nsdf[tau] = m > 0 ? (2 * acf) / m : 0;
    }
    // primo massimo sopra l'85% del massimo assoluto
    let massimo = 0;
    for (let t = minT; t <= maxT; t++) massimo = Math.max(massimo, nsdf[t]);
    if (massimo < 0.55) return 0;
    const soglia = massimo * 0.86;
    let t = minT + 1;
    while (t < maxT && nsdf[t] > 0) t++; // si salta il lobo iniziale
    for (; t < maxT; t++) {
      if (nsdf[t] >= soglia && nsdf[t] >= nsdf[t - 1] && nsdf[t] >= nsdf[t + 1]) {
        const a = nsdf[t - 1], b = nsdf[t], c = nsdf[t + 1];
        const d = a - 2 * b + c;
        const fine = d ? t + (a - c) / (2 * d) : t;
        return srx / fine;
      }
    }
    return 0;
  }

  radice.Ingressi = new Ingressi();
  radice.Ingressi.nomeMidi = nomeMidi;
  radice.Ingressi.altezza = altezza;
})(window);
