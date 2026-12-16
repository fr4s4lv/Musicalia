// Musicalia — lettura a prima vista al pianoforte: frammenti generati per livello, controllo
// prima di suonare, esecuzione «a tempo» o «in attesa», battuta coperta, lettura per
// intervalli e frammenti presi dagli spartiti della biblioteca.
'use strict';
(function (radice) {
  const ST = radice.Studio;
  const P = radice.Partitura;
  const $ = (id) => document.getElementById(id);
  const V = { es: null };
  const VOLTE = 4;

  const NOMI_TON = { 0: 'Do maggiore', 1: 'Sol maggiore', 2: 'Re maggiore', 3: 'La maggiore', 4: 'Mi maggiore', '-1': 'Fa maggiore', '-2': 'Si♭ maggiore', '-3': 'Mi♭ maggiore', '-4': 'La♭ maggiore' };
  const TONICA = { 0: 'c', 1: 'g', 2: 'd', 3: 'a', 4: 'e', '-1': 'f', '-2': 'b', '-3': 'e', '-4': 'a' };
  const idx = (passo, ott) => ott * 7 + P.PASSI.indexOf(passo);
  const nomeNota = (n) => n.midi != null ? radice.Ingressi.nomeMidi(n.midi) : `${P.NOMI_PASSI[n.passo]}${{ 1: '♯', '-1': '♭', 2: '𝄪', '-2': '𝄫' }[n.alt || 0] || ''}${n.ott}`;

  // posizione delle mani: indice diatonico della tonica nelle due chiavi
  const tonicaDestra = (arm) => idx(TONICA[arm], 4);
  // mano sinistra: un'ottava sotto (Do3, Re3…); l'accompagnamento delle tonalità alte parte dall'ottava 2
  const tonicaSinistra = (arm, accompagna) => idx(TONICA[arm], accompagna && ['g', 'a', 'b'].includes(TONICA[arm]) ? 2 : 3);

  const LIVELLI_PV = [
    { id: 'p1', nome: 'Mano destra, posizione di Do', desc: 'Cinque note, per gradi vicini', mani: 'd', arm: [0], ritmo: 'r1', salto: 1, estensione: 4 },
    { id: 'p2', nome: 'Mano destra, salti di terza', desc: 'Riga-riga e spazio-spazio', mani: 'd', arm: [0], ritmo: 'r1', salto: 2, estensione: 4 },
    { id: 'p3', nome: 'Mano sinistra, posizione di Do', desc: 'La chiave di basso', mani: 's', arm: [0], ritmo: 'r1', salto: 2, estensione: 4 },
    { id: 'p4', nome: 'Mani insieme, note lunghe', desc: 'La sinistra tiene la tonica', mani: 'ds', arm: [0], ritmo: 'r1', salto: 2, estensione: 4, sinistra: 'tonica' },
    { id: 'p5', nome: 'Le crome', desc: 'Melodia mossa, basso a minime', mani: 'ds', arm: [0], ritmo: 'r3', salto: 2, estensione: 4, sinistra: 'radice-quinta' },
    { id: 'p6', nome: 'Sol maggiore', desc: 'Un diesis: il Fa♯', mani: 'ds', arm: [1], ritmo: 'r3', salto: 2, estensione: 4, sinistra: 'radice-quinta' },
    { id: 'p7', nome: 'Fa maggiore', desc: 'Un bemolle: il Si♭', mani: 'ds', arm: [-1], ritmo: 'r3', salto: 2, estensione: 4, sinistra: 'radice-quinta' },
    { id: 'p8', nome: '3/4 e il punto', desc: 'Salti fino alla quinta', mani: 'ds', arm: [0, 1, -1], ritmo: 'r5', metro: '3/4', salto: 4, estensione: 5, sinistra: 'tonica' },
    { id: 'p9', nome: 'Fuori dalla posizione', desc: 'Un\'ottava intera, basso arpeggiato', mani: 'ds', arm: [0, 1, -1], ritmo: 'r3', salto: 4, estensione: 7, sinistra: 'arpeggio' },
    { id: 'p10', nome: 'Il basso albertino', desc: 'Accompagnamento in crome', mani: 'ds', arm: [0, 1, -1], ritmo: 'r5', metro: '4/4', salto: 3, estensione: 7, sinistra: 'alberti' },
    { id: 'p11', nome: 'I bicordi', desc: 'Due note insieme in ogni mano', mani: 'ds', arm: [0, 1, -1], ritmo: 'r1', salto: 3, estensione: 6, sinistra: 'bicordi', bicordi: true },
    { id: 'p12', nome: 'Fino a tre alterazioni', desc: 'Re, La, Si♭ e Mi♭ maggiore', mani: 'ds', arm: [2, 3, -2, -3], ritmo: 'r5', salto: 4, estensione: 7, sinistra: 'arpeggio' },
    { id: 'p13', nome: 'Semicrome e sincopi', desc: 'Ritmi più mossi', mani: 'ds', arm: [0, 1, -1, 2, -2], ritmo: 'r7', salto: 3, estensione: 7, sinistra: 'radice-quinta' },
  ];

  // ------------------------------------------------------------ generazione
  const casuale = (l) => l[Math.floor(Math.random() * l.length)];
  const semitoni = (a, b, arm) => Math.abs(P.midiDi(P.daIndiceDiatonico(a, arm)) - P.midiDi(P.daIndiceDiatonico(b, arm)));
  // gradi degli accordi: I, IV, V, vi (indice diatonico relativo alla tonica)
  const ACCORDI = { I: 0, IV: 3, V: 4, vi: 5, ii: 1 };
  function giro(battute) {
    const tipici = [['I', 'IV', 'V', 'I'], ['I', 'V', 'I', 'I'], ['I', 'vi', 'IV', 'V'], ['I', 'I', 'IV', 'I'], ['I', 'ii', 'V', 'I']];
    const out = [];
    while (out.length < battute) out.push(...casuale(tipici));
    out.length = battute;
    out[battute - 1] = 'I';
    if (battute > 2) out[battute - 2] = casuale(['V', 'IV', 'V']);
    return out;
  }

  function genera(conf) {
    const mano = Math.min(ST.impostazione('manoPiccola', 12), 14);
    const arm = casuale(conf.arm);
    const ritmoLv = ST.LIVELLI_RITMO.find((l) => l.id === conf.ritmo);
    const metro = conf.metro || (ritmoLv.metri.includes('4/4') ? '4/4' : ritmoLv.metri[0]);
    const battute = conf.battute || 4;
    const accordi = giro(battute);
    const tD = tonicaDestra(arm);
    const tS = tonicaSinistra(arm, conf.mani === 'ds');
    const tickB = ST.tickBattuta(metro);
    const voci = { d: [], s: [] };

    // mano destra: ritmo del livello e melodia per gradi o salti
    if (conf.mani.includes('d')) {
      const r = ST.generaRitmo(ritmoLv, battute, metro);
      const lo = tD, hi = tD + conf.estensione;
      let prec = tD + casuale([0, 2, 4].filter((x) => x <= conf.estensione));
      let tick = 0;
      r.battute.forEach((bat, b) => {
        const radiceAcc = ACCORDI[accordi[b]];
        bat.forEach((c) => c.parti.forEach(([d, pausa], k) => {
          if (pausa) { voci.d.push({ tick, d, pausa: true, cella: c, primo: k === 0, b }); tick += d; return; }
          const forte = (tick % tickB) === 0;
          const ultima = tick + d >= battute * tickB;
          let scelte = [];
          for (let x = Math.max(lo, prec - conf.salto); x <= Math.min(hi, prec + conf.salto); x++) scelte.push(x);
          if (forte) {
            // sui tempi forti, note dell'accordo
            const acc = scelte.filter((x) => [0, 2, 4].includes(((x - tD - radiceAcc) % 7 + 7) % 7));
            if (acc.length) scelte = acc;
          }
          if (ultima) {
            const ton = scelte.filter((x) => ((x - tD) % 7 + 7) % 7 === 0);
            if (ton.length) scelte = ton;
          }
          // preferenza per il moto per gradi e per non ripetere troppo
          const pesi = scelte.map((x) => (x === prec ? 0.5 : Math.abs(x - prec) === 1 ? 3 : 1.5 / Math.abs(x - prec)));
          let s = Math.random() * pesi.reduce((a, b) => a + b, 0), scelta = scelte[0];
          for (let q = 0; q < scelte.length; q++) { s -= pesi[q]; if (s <= 0) { scelta = scelte[q]; break; } }
          const note = [scelta];
          // bicordi: una terza o una sesta sotto sulle note lunghe, nell'ampiezza della mano
          if (conf.bicordi && d >= 12 && Math.random() < 0.6) {
            const sotto = casuale([2, 5].filter((x) => semitoni(scelta, scelta - x, arm) <= mano));
            if (sotto) note.unshift(scelta - sotto);
          }
          voci.d.push({ tick, d, note, cella: c, primo: k === 0, b });
          prec = scelta;
          tick += d;
        }));
      });
      voci.ritmoD = r;
    }

    // mano sinistra: da sola (come la destra, in chiave di basso) o accompagnamento
    if (conf.mani === 's') {
      const r = ST.generaRitmo(ritmoLv, battute, metro);
      const lo = tS, hi = tS + conf.estensione;
      let prec = tS;
      let tick = 0;
      r.battute.forEach((bat, b) => bat.forEach((c) => c.parti.forEach(([d, pausa], k) => {
        if (pausa) { voci.s.push({ tick, d, pausa: true, cella: c, primo: k === 0, b }); tick += d; return; }
        const ultima = tick + d >= battute * tickB;
        let scelte = [];
        for (let x = Math.max(lo, prec - conf.salto); x <= Math.min(hi, prec + conf.salto); x++) scelte.push(x);
        if (ultima) { const ton = scelte.filter((x) => ((x - tS) % 7 + 7) % 7 === 0); if (ton.length) scelte = ton; }
        const scelta = casuale(scelte.filter((x) => x !== prec).concat(scelte.length === 1 ? scelte : []));
        voci.s.push({ tick, d, note: [scelta], cella: c, primo: k === 0, b });
        prec = scelta;
        tick += d;
      })));
      voci.ritmoS = r;
    } else if (conf.mani === 'ds') {
      const battiti = ST.METRI[metro].battiti;
      accordi.forEach((a, b) => {
        const rad = tS + ACCORDI[a] - (ACCORDI[a] > 4 ? 7 : 0);
        const terza = rad + 2, quinta = rad + 4;
        const t0 = b * tickB;
        const tipo = conf.sinistra;
        const metti = (tick, d, note) => voci.s.push({ tick: t0 + tick, d, note, b });
        if (tipo === 'tonica') metti(0, tickB, [rad]);
        else if (tipo === 'radice-quinta') {
          if (battiti.length === 3) { metti(0, 24, [rad]); metti(24, 12, [quinta]); }
          else if (battiti.length === 2) { metti(0, 12, [rad]); metti(12, 12, [quinta]); }
          else { metti(0, 24, [rad]); metti(24, 24, [quinta]); }
        } else if (tipo === 'bicordi') {
          const due = semitoni(rad, quinta, 0) <= mano ? [rad, quinta] : [rad, terza];
          if (battiti.length === 4) { metti(0, 24, due); metti(24, 24, due); } else metti(0, tickB, due);
        } else if (tipo === 'arpeggio') {
          const giro4 = [rad, quinta, terza + 7 <= rad + 7 && semitoni(rad, terza + 7, 0) <= mano ? terza + 7 : terza, quinta];
          battiti.forEach((_, k) => metti(k * 12, 12, [giro4[k % 4]]));
        } else if (tipo === 'alberti') {
          const fig = [rad, quinta, terza, quinta];
          for (let k = 0; k < battiti.length * 2; k++) metti(k * 6, 6, [fig[k % 4]]);
        }
      });
    }
    // le due mani non si incrociano: via la nota inferiore del bicordo se tocca l'accompagnamento
    if (voci.d.length && voci.s.length) {
      voci.d.forEach((x) => {
        if (!x.note || x.note.length < 2) return;
        const sotto = voci.s.filter((y) => y.note && y.tick < x.tick + x.d && y.tick + y.d > x.tick).flatMap((y) => y.note);
        if (sotto.length && x.note[0] <= Math.max(...sotto)) x.note.shift();
      });
      // stessa nota nelle due mani nello stesso momento: la sinistra la lascia (o scende di un'ottava)
      voci.s.forEach((y) => {
        if (!y.note) return;
        const sopra = voci.d.filter((x) => x.note && x.tick < y.tick + y.d && x.tick + x.d > y.tick).flatMap((x) => x.note);
        y.note = y.note.map((i) => (sopra.includes(i) ? (y.note.length > 1 ? null : i - 7) : i)).filter((i) => i != null);
      });
    }
    return { conf, arm, metro, battute, accordi, voci, tickB };
  }

  // ------------------------------------------------------------ MEI dal frammento generato
  function meiFrammento(fr) {
    const { arm, metro, voci, battute, tickB } = fr;
    const sig = arm === 0 ? '0' : arm > 0 ? `${arm}s` : `${-arm}f`;
    const m = ST.METRI[metro];
    let cont = 0;
    fr.note = []; // {id, tick, d, midi, mano, idx, n}
    const notaMei = (x, mano, dm) => {
      const els = x.note.map((i) => {
        const n = P.daIndiceDiatonico(i, arm);
        const id = `v${cont++}`;
        fr.note.push({ id, tick: x.tick, d: x.d, midi: P.midiDi(n), mano, idx: i, n });
        const ges = n.alt ? ` accid.ges="${{ 1: 's', '-1': 'f' }[n.alt]}"` : '';
        return { id, xml: `<note xml:id="${id}" pname="${n.passo}" oct="${n.ott}"${x.note.length > 1 ? '' : ST.attr(dm)}${ges}/>` };
      });
      if (els.length === 1) return els[0].xml;
      return `<chord${ST.attr(dm)}>${els.map((e) => e.xml).join('')}</chord>`;
    };
    // una voce che segue le cellule ritmiche
    const conCellule = (lista, mano, b) => {
      const qui = lista.filter((x) => x.b === b);
      let out = '', k = 0;
      while (k < qui.length) {
        const c = qui[k].cella;
        const parti = qui.slice(k, k + c.parti.length);
        out += ST.cellaMei(c, { nota: (j, dm) => notaMei(parti[j], mano, dm) });
        k += c.parti.length;
      }
      return out;
    };
    // accompagnamento: durate semplici, crome a coppie sotto una trave
    const accomp = (lista, mano, b) => {
      const qui = lista.filter((x) => x.b === b);
      let out = '';
      for (let k = 0; k < qui.length; k++) {
        const x = qui[k];
        const dm = ST.durMei(x.d === tickB && tickB === 36 ? 36 : x.d);
        if (x.d === 6 && qui[k + 1] && qui[k + 1].d === 6) {
          out += `<beam>${notaMei(x, mano, dm)}${notaMei(qui[k + 1], mano, dm)}</beam>`;
          k++;
        } else out += notaMei(x, mano, dm);
      }
      return out;
    };
    const vuota = () => (tickB === 36 ? '<mRest/>' : '<mRest/>');
    const doppio = fr.conf.mani === 'ds';
    const misure = [];
    for (let b = 0; b < battute; b++) {
      const d = voci.d.length ? conCellule(voci.d, 'd', b) : vuota();
      const s = voci.s.length ? (fr.conf.mani === 's' ? conCellule(voci.s, 's', b) : accomp(voci.s, 's', b)) : vuota();
      misure.push(doppio
        ? `<measure n="${b + 1}" xml:id="mis${b}"${b === battute - 1 ? ' right="end"' : ''}><staff n="1"><layer n="1">${d}</layer></staff><staff n="2"><layer n="1">${s}</layer></staff></measure>`
        : `<measure n="${b + 1}" xml:id="mis${b}"${b === battute - 1 ? ' right="end"' : ''}><staff n="1"><layer n="1">${fr.conf.mani === 'd' ? d : s}</layer></staff></measure>`);
    }
    const chiaveD = '<clef shape="G" line="2"/>', chiaveS = '<clef shape="F" line="4"/>';
    const defs = doppio
      ? `<staffGrp symbol="brace" bar.thru="true"><staffDef n="1" lines="5">${chiaveD}</staffDef><staffDef n="2" lines="5">${chiaveS}</staffDef></staffGrp>`
      : `<staffGrp><staffDef n="1" lines="5">${fr.conf.mani === 'd' ? chiaveD : chiaveS}</staffDef></staffGrp>`;
    return `${ST.testa}<scoreDef${ST.attr({ 'meter.count': m.conta, 'meter.unit': m.unita })}><keySig sig="${sig}"/>${defs}</scoreDef><section>${misure.join('')}</section>${ST.coda}`;
  }

  // eventi attesi: note raggruppate per istante
  function eventiAttesi(note, mani) {
    const per = new Map();
    note.filter((n) => mani.includes(n.mano)).forEach((n) => {
      if (!per.has(n.tick)) per.set(n.tick, { tick: n.tick, d: n.d, note: [] });
      const e = per.get(n.tick);
      e.note.push(n);
      e.d = Math.min(e.d, n.d);
    });
    return [...per.values()].sort((a, b) => a.tick - b.tick);
  }

  // ------------------------------------------------------------ controllo prima di suonare
  function controllo(es) {
    const fr = es.fr;
    const righe = [];
    if (fr.biblioteca) {
      righe.push(`<li><b>Armatura e tempo:</b> guardarli in chiave prima di tutto, e dire a voce le alterazioni.</li>`);
    } else {
      const alt = fr.arm === 0 ? 'nessuna alterazione' : fr.arm > 0 ? `${'Fa Do Sol Re La'.split(' ').slice(0, fr.arm).join(', ')} diesis` : `${'Si Mi La Re Sol'.split(' ').slice(0, -fr.arm).join(', ')} bemolle`;
      righe.push(`<li><b>Tonalità:</b> ${NOMI_TON[fr.arm]} — ${alt}.</li>`);
      righe.push(`<li><b>Tempo:</b> ${fr.metro}, ${es.tempo} battiti al minuto. Contare una battuta prima di partire.</li>`);
    }
    ['d', 's'].forEach((mano) => {
      const qui = fr.note.filter((n) => n.mano === mano);
      if (!qui.length) return;
      const lo = qui.reduce((a, n) => (n.midi < a.midi ? n : a)), hi = qui.reduce((a, n) => (n.midi > a.midi ? n : a));
      let salto = 0, dove = null;
      for (let k = 1; k < qui.length; k++) { const s = Math.abs(qui[k].idx - qui[k - 1].idx); if (s > salto) { salto = s; dove = qui[k]; } }
      const nomeSalto = ['unisono', 'seconda', 'terza', 'quarta', 'quinta', 'sesta', 'settima', 'ottava'][Math.min(7, salto)];
      const articolo = nomeSalto === 'ottava' ? 'un\'' : 'una ';
      righe.push(`<li><b>Mano ${mano === 'd' ? 'destra' : 'sinistra'}:</b> da ${nomeNota(lo.n)} a ${nomeNota(hi.n)}${!fr.biblioteca ? ` — ${mano === 'd' ? 'pollice' : 'mignolo'} su ${nomeNota(lo.n)}` : ''}${salto >= 3 && dove ? `; salto più ampio: ${articolo}${nomeSalto} nella battuta ${Math.floor(dove.tick / fr.tickB) + 1}` : ''}.</li>`);
    });
    if (!fr.biblioteca && fr.voci.ritmoD) {
      const figure = [...new Set(fr.voci.d.map((x) => x.cella.id))].map((id) => ST.CELLA[id]).sort((a, b) => ST.peso('cellule', b.id) - ST.peso('cellule', a.id));
      const st = ST.prog().cellule;
      const dura = figure.find((c) => st[c.id] && st[c.id].n >= 3 && st[c.id].v < 0.7);
      if (dura) righe.push(`<li><b>Ritmo da tenere d'occhio:</b> ${dura.nome.toLowerCase()}. ${ST.CONSIGLI_CELLA[dura.id] || ''}</li>`);
    }
    righe.push('<li><b>Durante:</b> occhi sempre una battuta avanti; se si sbaglia, non fermarsi.</li>');
    return righe.join('');
  }

  // ------------------------------------------------------------ interfaccia
  function costruisci() {
    const cont = $('livelli-pv');
    cont.innerHTML = '';
    LIVELLI_PV.forEach((l, k) => {
      const b = document.createElement('button');
      b.className = 'livello';
      const rec = ST.prog().livelli[l.id];
      b.innerHTML = `<span class="num">Livello ${k + 1}</span><span class="nome">${l.nome}</span><span class="desc">${l.desc}</span><span class="stelline">${ST.stelle(rec ? rec.stelle : 0)}</span>`;
      b.onclick = () => avvia({ tipo: 'genera', livello: l });
      cont.appendChild(b);
    });
    const f = $('pv-impostazioni');
    f.ingresso.value = ST.impostazione('ingresso', 'tastiera');
    f.modo.value = ST.impostazione('modoPv', 'tempo');
    f.mano.value = String(ST.impostazione('manoPiccola', 12));
    f.coperta.checked = ST.impostazione('coperta', false);
    avvisoModo();
  }
  function livelloAttuale() {
    return LIVELLI_PV.find((l) => !(ST.prog().livelli[l.id] && ST.prog().livelli[l.id].stelle >= 2)) || LIVELLI_PV[LIVELLI_PV.length - 1];
  }
  function avvisoModo() {
    const f = $('pv-impostazioni');
    $('pv-avviso-modo').textContent = f.modo.value === 'attesa'
      ? 'In «Attesa» Musicalia aspetta la nota giusta prima di andare avanti: utile per i primi passi in un livello nuovo, ma non allena il tempo. Il riconoscimento ha dei limiti (soprattutto con il microfono): usarla solo all\'inizio e poi passare ad «A tempo».'
      : '«A tempo»: il cursore va avanti comunque, come quando si suona con altri. È il modo che allena davvero la lettura a prima vista: se si sbaglia, si va avanti.';
    $('pv-avviso-ingresso').textContent = f.ingresso.value === 'microfono'
      ? 'Con il microfono si riconosce bene una nota alla volta: per gli esercizi a due mani conviene studiare una mano per volta. Il metronomo si sente meglio in cuffia.'
      : f.ingresso.value === 'midi' ? 'Collegare la tastiera MIDI (USB, adattatore o Bluetooth) prima di iniziare: è il modo più preciso, anche per gli accordi.'
      : 'Toccare i tasti sullo schermo; sul computer si possono usare anche i tasti Z S X D C V… (ottava bassa) e Q 2 W 3 E R… (ottava alta).';
  }

  async function avvia(conf) {
    const f = $('pv-impostazioni');
    const lv = conf.livello;
    const tempoBase = ST.impostazione(`tempo-pv-${lv ? lv.id : 'bib'}`, lv ? (LIVELLI_PV.indexOf(lv) < 4 ? 60 : 66) : 56);
    V.es = { ...conf, tempo: conf.tempo || tempoBase, k: 0, risultati: [], inizio: performance.now(), stato: 'pronto',
      ingresso: f.ingresso.value, modo: f.modo.value, coperta: f.coperta.checked, mani: conf.mani || 'tutte' };
    $('pv-titolo').textContent = lv ? lv.nome : conf.tipo === 'biblioteca' ? conf.brano.titolo : 'Lettura';
    $('pv-tempo').value = V.es.tempo;
    $('pv-tempo-val').textContent = V.es.tempo;
    $('pv-mani').value = 'tutte';
    $('pv-mani-cornice').hidden = !(lv ? lv.mani === 'ds' : true);
    radice.mostra('pv');
    const ok = await radice.Ingressi.avvia(V.es.ingresso, { suono: radice.S.suonoPiano });
    radice.Ingressi.suStato = (t) => { $('pv-ingresso-stato').textContent = t; };
    if (!ok && V.es.ingresso !== 'tastiera') { await radice.Ingressi.avvia('tastiera', { suono: radice.S.suonoPiano }); V.es.ingresso = 'tastiera'; }
    $('pv-tastiera-cornice').hidden = V.es.ingresso !== 'tastiera';
    if (V.es.ingresso === 'tastiera') $('pv-ingresso-stato').textContent = '';
    await nuovo();
  }

  async function nuovo(stesso) {
    const es = V.es;
    es.stato = 'pronto';
    $('pv-esito').innerHTML = '';
    $('pv-consigli').innerHTML = '';
    $('pv-avanti').hidden = true;
    $('pv-progresso').style.width = `${(es.k / VOLTE) * 100}%`;
    if (!stesso || !es.fr) {
      if (es.tipo === 'biblioteca') es.fr = await frammentoBiblioteca(es);
      else es.fr = genera({ ...es.livello, battute: LIVELLI_PV.indexOf(es.livello) < 3 ? 4 : LIVELLI_PV.indexOf(es.livello) < 8 ? 6 : 8 });
      if (!es.fr) return;
    }
    if (!es.fr.biblioteca) disegna(es.fr); else mostraBiblioteca(es.fr);
    tastieraPer(es);
    // controllo prima di suonare: dieci secondi
    $('pv-controllo').hidden = false;
    $('pv-controllo-lista').innerHTML = controllo(es);
    $('pv-via').hidden = false;
    $('pv-via').textContent = 'Pronto';
    let s = 10;
    clearInterval(V.conto);
    $('pv-controllo-conto').textContent = s;
    V.conto = setInterval(() => {
      s -= 1;
      $('pv-controllo-conto').textContent = Math.max(0, s);
      if (s <= 0) clearInterval(V.conto);
    }, 1000);
    $('pv-stato').textContent = 'Dieci secondi per guardare il brano: tonalità, tempo, estensione, passaggi difficili. Poi «Pronto».';
  }

  function tastieraPer(es) {
    if (es.ingresso !== 'tastiera') return;
    const midi = es.fr.note.map((n) => n.midi);
    let da = Math.max(21, Math.floor((Math.min(...midi) - 2) / 12) * 12);
    let a = Math.min(108, Math.ceil((Math.max(...midi) + 3) / 12) * 12 - 1);
    // almeno due ottave, per orientarsi
    while (a - da < 35) { if (da > 24) da -= 12; else a += 12; }
    radice.Ingressi.tastiera($('pv-tastiera-cornice'), da, a);
  }

  function disegna(fr) {
    const tk = radice.S.tk;
    const larg = Math.min(1150, $('pv-foglio').clientWidth - 10);
    tk.setOptions({ scale: 62, pageWidth: Math.round(larg * 100 / 62), adjustPageHeight: true, header: 'none', footer: 'none', breaks: 'auto', pageMarginTop: 50, pageMarginBottom: 50, pageMarginLeft: 30, pageMarginRight: 30, font: 'Leipzig', spacingSystem: 14 });
    tk.loadData(meiFrammento(fr));
    $('pv-foglio').innerHTML = `<div class="pv-pagina">${tk.renderToSVG(1)}</div>`;
  }

  // ------------------------------------------------------------ esecuzione
  function maniAttive(es) {
    const m = $('pv-mani').value;
    if (m === 'destra') return ['d'];
    if (m === 'sinistra') return ['s'];
    return ['d', 's'];
  }

  function via() {
    const es = V.es;
    if (es.stato === 'suona') return;
    clearInterval(V.conto);
    $('pv-controllo').hidden = true;
    radice.motore.avvia();
    if (radice.motore.sblocca) radice.motore.sblocca();
    document.querySelectorAll('#pv-foglio .esito-ok, #pv-foglio .esito-anticipo, #pv-foglio .esito-ritardo, #pv-foglio .esito-mancata, #pv-foglio .esito-sbagliata').forEach((x) => x.classList.remove('esito-ok', 'esito-anticipo', 'esito-ritardo', 'esito-mancata', 'esito-sbagliata'));
    document.querySelectorAll('#pv-foglio .coperta').forEach((x) => x.remove());
    es.mani = maniAttive(es);
    es.eventi = eventiAttesi(es.fr.note, es.mani);
    es.ingressi = [];
    es.sbagli = [];
    radice.Ingressi.suNota = (n) => { if (n.on && es.stato === 'suona') ricevi(n); };
    if (es.modo === 'attesa') return attesa();
    return aTempo();
  }

  function aTempo() {
    const es = V.es;
    const ctx = radice.motore.ctx;
    const perf = ST.orologio();
    const sTick = (60 / es.tempo) / 12;
    const tickB = es.fr.tickB;
    const attacco = tickB;
    const totale = es.fr.battute * tickB;
    const t0 = ctx.currentTime + 0.3;
    const click = [];
    const metro = ST.METRI[es.fr.metro];
    for (let t = 0; t < attacco + totale; t += 12) click.push({ t: t0 + t * sTick, accento: (t % tickB) === 0 });
    const conMetronomo = $('pv-metronomo').checked;
    ST.metronomo(click.filter((c, k) => conMetronomo || c.t < t0 + attacco * sTick || k < 0));
    void metro;
    radice.Ingressi.silenzi = click.map((c) => perf(c.t));
    es.eventi.forEach((e) => { e.ms = perf(t0 + (attacco + e.tick) * sTick); });
    // l'altra mano, se si studia a mani separate, la suona l'app (non con il microfono: la sentirebbe)
    if (es.mani.length === 1 && es.fr.conf && es.fr.conf.mani === 'ds' && $('pv-altra').checked && es.ingresso !== 'microfono') {
      const altra = es.mani[0] === 'd' ? 's' : 'd';
      es.fr.note.filter((n) => n.mano === altra).forEach((n) => radice.motore.nota(radice.S.suonoPiano, n.midi, t0 + (attacco + n.tick) * sTick, n.d * sTick * 0.95, 0.5));
    }
    es.stato = 'suona';
    es.t0 = t0; es.sTick = sTick; es.attacco = attacco;
    $('pv-via').hidden = true;
    const misure = [...document.querySelectorAll('#pv-foglio g.measure')];
    let ultimo = -1, coperte = 0;
    const passo = () => {
      if (es.stato !== 'suona') { document.querySelectorAll('#pv-foglio g.attiva').forEach((x) => x.classList.remove('attiva')); return; }
      const tick = (ctx.currentTime - t0) / sTick - attacco;
      if (tick < 0) {
        $('pv-stato').textContent = `Attacco: ${Math.floor((tick + attacco) / 12) + 1}…`;
      } else {
        $('pv-stato').textContent = es.coperta ? 'Suonare: la battuta in corso si copre, gli occhi devono già essere avanti.' : 'Suonare a tempo, senza fermarsi.';
        let k = -1;
        es.eventi.forEach((e, i) => { if (e.tick <= tick) k = i; });
        if (k !== ultimo) {
          if (ultimo >= 0) es.eventi[ultimo].note.forEach((n) => { const x = document.getElementById(n.id); if (x) x.classList.remove('attiva'); });
          if (k >= 0) es.eventi[k].note.forEach((n) => { const x = document.getElementById(n.id); if (x) x.classList.add('attiva'); });
          ultimo = k;
        }
        const b = Math.floor(tick / tickB);
        if (es.coperta && b >= coperte && b < misure.length) { copri(misure[b]); coperte = b + 1; }
      }
      requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
    clearTimeout(V.timer);
    V.timer = setTimeout(valutaTempo, Math.max(0, perf(t0 + (attacco + totale) * sTick) - performance.now() + 800));
  }

  function copri(misura) {
    const pag = $('pv-foglio').querySelector('.pv-pagina');
    if (!misura || !pag) return;
    const r = misura.getBoundingClientRect(), p = pag.getBoundingClientRect();
    const d = document.createElement('div');
    d.className = 'coperta';
    Object.assign(d.style, { left: `${r.left - p.left + 6}px`, top: `${r.top - p.top - 4}px`, width: `${r.width - 4}px`, height: `${r.height + 8}px` });
    pag.appendChild(d);
  }

  function ricevi(n) {
    const es = V.es;
    es.ingressi.push({ midi: n.midi, t: n.t - ST.latenza() });
    if (es.modo === 'attesa') controllaAttesa(n.midi);
  }

  const uguale = (es, atteso, suonato) => atteso === suonato || (es.ingresso === 'microfono' && atteso % 12 === suonato % 12);

  function valutaTempo() {
    const es = V.es;
    es.stato = 'fatto';
    radice.Ingressi.silenzi = [];
    const sMs = es.sTick * 1000;
    const finestra = (e) => Math.max(90, Math.min(220, e.d * sMs * 0.5));
    const usati = new Set();
    const perNota = new Map(); // id → {stato, scarto}
    es.eventi.forEach((e) => {
      e.note.forEach((n) => {
        let migliore = -1, dist = Infinity;
        es.ingressi.forEach((x, k) => {
          if (usati.has(k) || !uguale(es, n.midi, x.midi)) return;
          const d = x.t - e.ms;
          if (Math.abs(d) <= finestra(e) && Math.abs(d) < Math.abs(dist)) { migliore = k; dist = d; }
        });
        if (migliore >= 0) { usati.add(migliore); perNota.set(n.id, { scarto: dist }); }
      });
      // con il microfono basta una nota per evento (accordi)
      if (es.ingresso === 'microfono' && e.note.some((n) => perNota.has(n.id))) {
        const s = e.note.map((n) => perNota.get(n.id)).find(Boolean);
        e.note.forEach((n) => { if (!perNota.has(n.id)) perNota.set(n.id, { ...s, implicita: true }); });
      }
    });
    // note sbagliate: ingressi non usati vicini a un evento
    const sbagli = [];
    es.ingressi.forEach((x, k) => {
      if (usati.has(k)) return;
      let vicino = null, dist = Infinity;
      es.eventi.forEach((e) => { const d = Math.abs(x.t - e.ms); if (d <= finestra(e) * 1.3 && d < dist) { dist = d; vicino = e; } });
      if (!vicino) { sbagli.push({ extra: true, suonato: x.midi }); return; }
      const atteso = vicino.note.filter((n) => !perNota.has(n.id)).sort((a, b) => Math.abs(a.midi - x.midi) - Math.abs(b.midi - x.midi))[0] || vicino.note[0];
      sbagli.push({ atteso, suonato: x.midi });
    });
    const tot = es.eventi.reduce((a, e) => a + e.note.length, 0);
    let giuste = 0, puntuali = 0;
    es.eventi.forEach((e) => e.note.forEach((n) => {
      const r = perNota.get(n.id);
      const el = document.getElementById(n.id);
      const sb = sbagli.find((s) => s.atteso === n);
      if (r) { giuste += 1; if (Math.abs(r.scarto) <= 90) puntuali += 1; }
      ST.annota('note', `${n.mano}:${nomeNota(n.n)}`, !!r);
      if (el) el.classList.add(!r ? (sb ? 'esito-sbagliata' : 'esito-mancata') : Math.abs(r.scarto) <= 90 ? 'esito-ok' : r.scarto < 0 ? 'esito-anticipo' : 'esito-ritardo');
    }));
    const pNote = tot ? giuste / tot : 0, pTempo = giuste ? puntuali / giuste : 0;
    const p = Math.max(0, pNote * 0.65 + pNote * pTempo * 0.35 - 0.02 * sbagli.filter((s) => s.extra).length);
    concludi(p, `<b>${Math.round(p * 100)}%</b> · note giuste ${giuste}/${tot} · a tempo ${puntuali}/${giuste || 0}${sbagli.length ? ` · ${sbagli.length} note sbagliate o in più` : ''}`, sbagli, perNota);
  }

  // ------------------------------------------------------------ modo «Attesa»
  function attesa() {
    const es = V.es;
    es.stato = 'suona';
    es.i = 0;
    es.presi = new Set();
    es.tempiEvento = [];
    es.errori = 0;
    $('pv-via').hidden = true;
    evidenziaAttesa();
    $('pv-stato').textContent = 'Suonare le note evidenziate: si va avanti solo con quelle giuste.';
  }
  function evidenziaAttesa() {
    const es = V.es;
    document.querySelectorAll('#pv-foglio g.attiva').forEach((x) => x.classList.remove('attiva'));
    const e = es.eventi[es.i];
    if (!e) return;
    e.note.forEach((n) => { const x = document.getElementById(n.id); if (x) x.classList.add('attiva'); });
    es.inizioEvento = performance.now();
    es.presi = new Set();
  }
  function controllaAttesa(midi) {
    const es = V.es;
    const e = es.eventi[es.i];
    if (!e) return;
    const giusta = e.note.find((n) => uguale(es, n.midi, midi));
    if (!giusta) {
      es.errori += 1;
      es.sbagli.push({ atteso: e.note.slice().sort((a, b) => Math.abs(a.midi - midi) - Math.abs(b.midi - midi))[0], suonato: midi });
      const el = document.getElementById(e.note[0].id);
      if (el) { el.classList.add('esito-sbagliata'); setTimeout(() => el.classList.remove('esito-sbagliata'), 400); }
      return;
    }
    es.presi.add(midi);
    // accordi: con tastiera e MIDI tutte le note (premute insieme o una dopo l'altra); con il microfono ne basta una
    const completo = es.ingresso === 'microfono' || e.note.every((n) => es.presi.has(n.midi));
    if (!completo) return;
    e.note.forEach((n) => { const x = document.getElementById(n.id); if (x) { x.classList.remove('attiva'); x.classList.add('esito-ok'); } ST.annota('note', `${n.mano}:${nomeNota(n.n)}`, true); });
    es.tempiEvento.push((performance.now() - es.inizioEvento) / 1000);
    es.i += 1;
    if (es.i >= es.eventi.length) {
      es.stato = 'fatto';
      const tot = es.eventi.reduce((a, x) => a + x.note.length, 0);
      const medio = es.tempiEvento.reduce((a, b) => a + b, 0) / es.tempiEvento.length;
      const p = Math.max(0, 1 - es.errori / Math.max(1, tot)) * (medio < 1.5 ? 1 : medio < 3 ? 0.85 : 0.7);
      concludi(p, `<b>${Math.round(p * 100)}%</b> · ${es.errori} note sbagliate · in media ${medio.toFixed(1)} s per nota`, es.sbagli, null);
      return;
    }
    evidenziaAttesa();
  }

  // ------------------------------------------------------------ esito e consigli
  function concludi(p, testo, sbagli, perNota) {
    const es = V.es;
    document.querySelectorAll('#pv-foglio .coperta').forEach((x) => x.remove());
    es.risultati.push(Math.min(1, p));
    es.k += 1;
    $('pv-progresso').style.width = `${(es.k / VOLTE) * 100}%`;
    $('pv-esito').innerHTML = testo;
    $('pv-consigli').innerHTML = consigli(es, sbagli, perNota).map((c) => `<li>${c}</li>`).join('');
    $('pv-stato').textContent = es.modo === 'attesa' ? 'Fatto.' : 'Verde = giusta e a tempo, blu = in anticipo, arancio = in ritardo, rosso = sbagliata, grigio = mancata.';
    $('pv-avanti').hidden = false;
    $('pv-avanti').textContent = es.k >= VOLTE ? 'Risultato' : 'Avanti';
    $('pv-via').hidden = false;
    $('pv-via').textContent = 'Ripeti';
    V.ripeti = true;
    // dopo tre prove riuscite in «Attesa» si consiglia di passare ad «A tempo»
    if (es.modo === 'attesa' && p >= 0.85) {
      const n = ST.impostazione('attesaRiuscite', 0) + 1;
      ST.imposta('attesaRiuscite', n);
      if (n >= 3) $('pv-consigli').innerHTML += '<li class="importante">Le note sono sicure: è il momento di passare ad «A tempo» nelle impostazioni, anche più lentamente.</li>';
    }
  }

  function consigli(es, sbagli, perNota) {
    const out = [];
    const fr = es.fr;
    const reali = sbagli.filter((s) => !s.extra && s.atteso);
    // armatura dimenticata
    const armatura = reali.filter((s) => s.atteso.n.alt && Math.abs(s.suonato - s.atteso.midi) === 1);
    if (armatura.length) {
      const nome = P.NOMI_PASSI[armatura[0].atteso.n.passo];
      out.push(`Attenzione all'armatura: ${nome} va suonato ${armatura[0].atteso.n.alt > 0 ? 'diesis' : 'bemolle'} in tutto il brano, su ogni ottava. Prima di iniziare ripeterlo a voce e appoggiare il dito sul tasto giusto.`);
    }
    const ottave = reali.filter((s) => Math.abs(s.suonato - s.atteso.midi) === 12);
    if (ottave.length) out.push('Alcune note sono giuste ma all\'ottava sbagliata: controllare la posizione della mano rispetto al Do centrale.');
    const gradi = reali.filter((s) => { const d = Math.abs(s.suonato - s.atteso.midi); return d >= 1 && d <= 4 && !armatura.includes(s); });
    if (gradi.length >= 2) {
      const sinistra = gradi.filter((s) => s.atteso.mano === 's').length > gradi.length / 2;
      out.push(sinistra
        ? 'In chiave di basso le note scambiate di un grado sono frequenti: usare le note guida (Fa sulla quarta riga, Sol sulla prima, Do centrale sul primo taglio sopra) e leggere a intervalli da lì.'
        : 'Leggere per intervalli più che nota per nota: da riga a spazio vicino è una seconda, da riga a riga una terza. Note guida: Sol sulla seconda riga, Do centrale sul primo taglio sotto, Fa sulla quinta riga.');
    }
    if (perNota) {
      const scarti = [...perNota.values()].filter((x) => !x.implicita).map((x) => x.scarto);
      const medio = scarti.length ? scarti.reduce((a, b) => a + b, 0) / scarti.length : 0;
      if (medio > 70) out.push('Si arriva in ritardo: di solito vuol dire che si cerca la nota quando è già il momento di suonarla. Abbassare il tempo di 10 e tenere gli occhi una battuta avanti (provare «Battuta coperta»).');
      // pause di lettura: più eventi consecutivi mancati
      let fila = 0, maxFila = 0;
      es.eventi.forEach((e) => { const presa = e.note.some((n) => perNota.has(n.id)); fila = presa ? 0 : fila + 1; maxFila = Math.max(maxFila, fila); });
      if (maxFila >= 3) out.push('C\'è stata una pausa: ci si è fermati a cercare. Meglio saltare una nota e ritrovare il punto che fermarsi: il tempo non aspetta.');
      if (es.mani.length === 2) {
        const sx = es.eventi.flatMap((e) => e.note).filter((n) => n.mano === 's');
        const prese = sx.filter((n) => perNota.has(n.id)).length;
        if (sx.length && prese / sx.length < 0.6) out.push('La mano sinistra resta indietro: studiare il frammento a mani separate (con l\'altra mano suonata dall\'app), poi di nuovo insieme a tempo lento.');
      }
    }
    // mano piccola: errori su bicordi o salti ampi
    const largo = reali.filter((s) => fr.note.some((n) => n.tick === s.atteso.tick && n.mano === s.atteso.mano && Math.abs(n.midi - s.atteso.midi) >= 8));
    if (largo.length && ST.impostazione('manoPiccola', 12) <= 12) out.push('Sugli intervalli larghi: con una mano piccola si può arpeggiare velocemente il bicordo dal basso, oppure affidare una nota all\'altra mano quando è libera. Ammorbidire il polso invece di allungare le dita.');
    if (!out.length) out.push(es.modo === 'attesa' ? 'Bene. Quando le note sono sicure, provare lo stesso livello «A tempo».' : 'Molto bene: alzare il tempo di 5, o passare al livello successivo. Leggere ogni giorno un po\' di musica nuova conta più di ripetere sempre la stessa.');
    return out.slice(0, 4);
  }

  function avanti() {
    const es = V.es;
    if (es.k < VOLTE) { nuovo(); return; }
    const media = es.risultati.reduce((a, b) => a + b, 0) / es.risultati.length;
    const n = media >= 0.9 ? 3 : media >= 0.75 ? 2 : media >= 0.55 ? 1 : 0;
    ST.registraSessione(`pv-${es.tipo}`, $('pv-titolo').textContent, media, (performance.now() - es.inizio) / 1000);
    if (es.livello && es.modo === 'tempo' && maniAttive(es).length === 2) {
      const prima = ST.prog().livelli[es.livello.id];
      if (!prima || n > prima.stelle) { ST.prog().livelli[es.livello.id] = { stelle: n, perc: media, data: new Date().toISOString() }; radice.salvaRecord(); }
    }
    ST.imposta(`tempo-pv-${es.livello ? es.livello.id : 'bib'}`, es.tempo);
    radice.fineGenerica({
      stelle: n,
      titolo: ['Ancora un po\' di esercizio', 'Buon inizio', 'Molto bene', 'Eccellente'][n],
      dettaglio: `Media ${Math.round(media * 100)}% su ${es.risultati.length} frammenti, a ${es.tempo} battiti al minuto, ${es.modo === 'attesa' ? 'in «Attesa»' : 'a tempo'}.` +
        (es.modo === 'attesa' ? ' Le stelle del livello si ottengono suonando «A tempo» a due mani.' : n < 2 ? ' Conviene abbassare il tempo: la lettura scorrevole viene prima della velocità.' : ''),
      ripeti: () => avvia({ tipo: es.tipo, livello: es.livello, brano: es.brano, tempo: es.tempo }),
      prossimo: radice.sessione ? null : (es.livello && n >= 2 ? () => avvia({ tipo: 'genera', livello: LIVELLI_PV[Math.min(LIVELLI_PV.indexOf(es.livello) + 1, LIVELLI_PV.length - 1)] }) : null),
    });
  }

  // ------------------------------------------------------------ frammenti dalla biblioteca
  async function elencoBrani() {
    if (!radice.flutter_inappwebview) return [];
    try { return (await radice.flutter_inappwebview.callHandler('brani')) || []; } catch (e) { return []; }
  }
  async function costruisciBiblioteca() {
    const sel = $('pv-brano');
    const brani = await elencoBrani();
    V.brani = brani;
    sel.innerHTML = brani.length ? brani.map((b, k) => `<option value="${k}">${b.titolo}${b.autore ? ` — ${b.autore}` : ''}</option>`).join('') : '<option value="">Nessuno spartito in biblioteca</option>';
    $('pv-brano-via').disabled = !brani.length;
  }
  async function frammentoBiblioteca(es) {
    const tk = radice.S.tk;
    if (!es.brano.dati) {
      const r = await fetch(es.brano.url);
      es.brano.dati = await r.text();
    }
    tk.setOptions({ scale: 60, pageWidth: Math.round(Math.min(1150, $('pv-foglio').clientWidth - 10) * 100 / 60), adjustPageHeight: true, header: 'none', footer: 'none', breaks: 'auto', pageMarginTop: 40, pageMarginBottom: 40, font: 'Leipzig' });
    tk.loadData(es.brano.dati);
    const mei = tk.getMEI();
    const totale = (mei.match(/<measure /g) || []).length;
    const lung = +$('pv-brano-battute').value || 4;
    if (!totale) { $('pv-stato').textContent = 'Questo spartito non ha battute leggibili.'; return null; }
    // in ordine, un frammento dopo l'altro (si riparte dall'inizio alla fine del brano)
    const chiave = `bib:${es.brano.url}`;
    let da = ST.impostazione(chiave, 1);
    if (da > totale) da = 1;
    const a = Math.min(totale, da + lung - 1);
    ST.imposta(chiave, a + 1 > totale ? 1 : a + 1);
    tk.select({ measureRange: `${da}-${a}` });
    tk.redoLayout();
    return { biblioteca: true, da, a, totale, tickB: 48, battute: a - da + 1, note: [] };
  }
  function mostraBiblioteca(fr) {
    const tk = radice.S.tk;
    $('pv-foglio').innerHTML = `<div class="pv-pagina">${tk.renderToSVG(1)}</div>`;
    $('pv-titolo').textContent = `${V.es.brano.titolo} · battute ${fr.da}–${fr.a} di ${fr.totale}`;
    // note e istanti dalla mappa temporale di Verovio (in semiminime)
    const tm = tk.renderToTimemap({ includeMeasures: true, includeRests: false });
    fr.note = [];
    const pagina = $('pv-foglio');
    tm.forEach((x) => (x.on || []).forEach((id) => {
      const v = tk.getMIDIValuesForElement(id);
      const el = pagina.querySelector(`#${CSS.escape(id)}`);
      if (!v || !el) return;
      const staff = el.closest('g.staff');
      const misura = el.closest('g.measure');
      const pos = staff && misura ? [...misura.querySelectorAll(':scope > g.staff')].indexOf(staff) : 0;
      const passo = (tk.getElementAttr(id) || {}).pname || 'c';
      const ott = +((tk.getElementAttr(id) || {}).oct || 4);
      fr.note.push({ id, tick: Math.round(x.qstamp * 12), d: Math.max(3, Math.round((v.duration || 500) / 500 * 12)), midi: v.pitch, mano: pos === 0 ? 'd' : 's', idx: idx(passo, ott), n: { passo, ott, alt: 0, midi: v.pitch } });
    }));
    const t0 = fr.note.length ? Math.min(...fr.note.map((n) => n.tick)) : 0;
    fr.note.forEach((n) => { n.tick -= t0; });
    const fine = fr.note.reduce((a, n) => Math.max(a, n.tick + n.d), 0);
    fr.tickB = Math.max(12, Math.round(fine / fr.battute / 12) * 12);
    fr.metro = '4/4';
    fr.conf = { mani: fr.note.some((n) => n.mano === 's') ? 'ds' : 'd' };
    $('pv-mani-cornice').hidden = fr.conf.mani !== 'ds';
  }

  // ------------------------------------------------------------ lettura per intervalli
  const INT = ['Unisono', 'Seconda', 'Terza', 'Quarta', 'Quinta', 'Sesta', 'Settima', 'Ottava'];
  function avviaIntervalli(max) {
    V.int = { max, k: 0, giuste: 0, tempi: [], inizio: performance.now() };
    radice.mostra('int');
    prossimoIntervallo();
  }
  function prossimoIntervallo() {
    const it = V.int;
    if (it.k >= 20) {
      const p = it.giuste / 20;
      const medio = it.tempi.reduce((a, b) => a + b, 0) / Math.max(1, it.tempi.length);
      ST.registraSessione('intervalli', 'Lettura per intervalli', p, (performance.now() - it.inizio) / 1000);
      radice.fineGenerica({
        stelle: p >= 0.95 && medio < 2 ? 3 : p >= 0.8 ? 2 : p >= 0.6 ? 1 : 0,
        titolo: 'Lettura per intervalli', dettaglio: `${it.giuste} su 20, in media ${medio.toFixed(1)} secondi. L'obiettivo è riconoscere l'intervallo «a colpo d'occhio», sotto il secondo.`,
        ripeti: () => avviaIntervalli(it.max), prossimo: null,
      });
      return;
    }
    const chiave = Math.random() < 0.6 ? 'G2' : 'F4';
    const base = chiave === 'G2' ? 30 : 18;
    const a = base + Math.floor(Math.random() * 7);
    const salto = 1 + Math.floor(Math.random() * it.max);
    const b = a + (Math.random() < 0.5 ? salto : -salto);
    it.atteso = { salto, su: b > a };
    const n1 = P.daIndiceDiatonico(a, 0), n2 = P.daIndiceDiatonico(b, 0);
    const k = P.CHIAVI[chiave];
    const mei = `${ST.testa}<scoreDef><staffGrp><staffDef n="1" lines="5"><clef shape="${k.segno}" line="${k.riga}"/></staffDef></staffGrp></scoreDef><section><measure right="invis"><staff n="1"><layer n="1"><note pname="${n1.passo}" oct="${n1.ott}" dur="4"/><note pname="${n2.passo}" oct="${n2.ott}" dur="4"/></layer></staff></measure></section>${ST.coda}`;
    const tk = radice.S.tk;
    tk.setOptions({ scale: 90, pageWidth: 600, adjustPageHeight: true, header: 'none', footer: 'none', breaks: 'none', pageMarginTop: 60, pageMarginBottom: 60, pageMarginLeft: 30, pageMarginRight: 30, font: 'Leipzig' });
    tk.loadData(mei);
    $('int-foglio').innerHTML = tk.renderToSVG(1);
    $('int-esito').innerHTML = '&nbsp;';
    $('int-progresso').style.width = `${(it.k / 20) * 100}%`;
    const cont = $('int-risposte');
    cont.innerHTML = '';
    for (let s = 1; s <= it.max; s++) {
      ['↑', '↓'].forEach((dir) => {
        const bt = document.createElement('button');
        bt.textContent = `${INT[s]} ${dir}`;
        bt.onclick = () => rispostaIntervallo(s, dir === '↑', bt);
        cont.appendChild(bt);
      });
    }
    it.t = performance.now();
    it.attende = true;
  }
  function rispostaIntervallo(s, su, bt) {
    const it = V.int;
    if (!it.attende) return;
    it.attende = false;
    const ok = s === it.atteso.salto && su === it.atteso.su;
    it.k += 1;
    if (ok) { it.giuste += 1; it.tempi.push((performance.now() - it.t) / 1000); bt.classList.add('ok'); }
    else bt.classList.add('no');
    const pari = it.atteso.salto % 2 === 0;
    $('int-esito').innerHTML = ok ? '✓' : `Era una ${INT[it.atteso.salto].toLowerCase()} ${it.atteso.su ? 'ascendente' : 'discendente'}.<span class="spiega-breve">${it.atteso.salto === 1 ? 'Riga e spazio vicini: seconda.' : pari ? 'Da riga a riga (o spazio a spazio): intervalli dispari — terza, quinta, settima.' : 'Da riga a spazio: intervalli pari — seconda, quarta, sesta, ottava.'}</span>`;
    setTimeout(prossimoIntervallo, ok ? 500 : 1800);
  }

  // ------------------------------------------------------------ collegamenti
  function collega() {
    const f = $('pv-impostazioni');
    f.ingresso.onchange = () => { ST.imposta('ingresso', f.ingresso.value); avvisoModo(); };
    f.modo.onchange = () => { ST.imposta('modoPv', f.modo.value); avvisoModo(); };
    f.mano.onchange = () => ST.imposta('manoPiccola', +f.mano.value);
    f.coperta.onchange = () => ST.imposta('coperta', f.coperta.checked);
    $('pv-via').onclick = () => { if (V.ripeti) { V.ripeti = false; nuovo(true).then(() => via()); return; } via(); };
    $('pv-avanti').onclick = () => { V.ripeti = false; avanti(); };
    $('pv-tempo').oninput = (e) => { V.es.tempo = +e.target.value; $('pv-tempo-val').textContent = e.target.value; };
    $('pv-ascolta').onclick = () => {
      const es = V.es;
      if (!es || !es.fr) return;
      radice.motore.avvia();
      const sTick = (60 / es.tempo) / 12;
      const t0 = radice.motore.ctx.currentTime + 0.1;
      es.fr.note.forEach((n) => radice.motore.nota(radice.S.suonoPiano, n.midi, t0 + n.tick * sTick, n.d * sTick * 0.95, 0.6));
    };
    $('pv-brano-via').onclick = () => { const b = V.brani && V.brani[+$('pv-brano').value]; if (b) avvia({ tipo: 'biblioteca', brano: { ...b } }); };
    $('int-23').onclick = () => avviaIntervalli(2);
    $('int-5').onclick = () => avviaIntervalli(4);
    $('int-8').onclick = () => avviaIntervalli(7);
  }
  function ferma() {
    clearTimeout(V.timer);
    clearInterval(V.conto);
    if (V.es) V.es.stato = 'fermo';
    radice.Ingressi.suNota = null;
    radice.Ingressi.ferma();
    radice.Ingressi.silenzi = [];
    if (radice.motore.silenzio) radice.motore.silenzio();
  }

  radice.PrimaVista = { costruisci, costruisciBiblioteca, collega, avvia, ferma, livelloAttuale, LIVELLI_PV, genera, meiFrammento, avviaIntervalli, _es: () => V.es };
})(window);
