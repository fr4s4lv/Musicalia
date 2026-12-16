// Musicalia — basi comuni degli esercizi di ritmo e di lettura a prima vista:
// tempo e metronomo, figure ritmiche, costruzione del MEI, progressi, consigli.
'use strict';
(function (radice) {
  const P = radice.Partitura;

  // ------------------------------------------------------------ durate
  // 12 tick per semiminima: bastano per semicrome (3), crome (6), terzine di crome (4) e punti
  const Q = 12;
  const DURATE = { 48: [1, 0], 36: [2, 1], 24: [2, 0], 18: [4, 1], 12: [4, 0], 9: [8, 1], 6: [8, 0], 3: [16, 0], 4: [8, 0] };

  // metri: «battiti» = durata di ogni battito in tick (i tempi composti hanno il battito puntato)
  const METRI = {
    '4/4': { conta: 4, unita: 4, battiti: [12, 12, 12, 12] },
    '3/4': { conta: 3, unita: 4, battiti: [12, 12, 12] },
    '2/4': { conta: 2, unita: 4, battiti: [12, 12] },
    '6/8': { conta: 6, unita: 8, battiti: [18, 18], composto: true },
    '9/8': { conta: 9, unita: 8, battiti: [18, 18, 18], composto: true },
    '12/8': { conta: 12, unita: 8, battiti: [18, 18, 18, 18], composto: true },
    '5/4': { conta: 5, unita: 4, battiti: [12, 12, 12, 12, 12] },
    '7/8': { conta: 7, unita: 8, battiti: [12, 12, 18], irregolare: true },
  };
  const tickBattuta = (m) => METRI[m].battiti.reduce((a, b) => a + b, 0);

  // ------------------------------------------------------------ figure ritmiche (cellule)
  // ogni cellula riempie uno o più battiti; [durata, pausa?]; «t» = terzina
  const C = (id, nome, battito, parti, extra = {}) => ({ id, nome, battito, parti, durata: parti.reduce((a, x) => a + x[0], 0), ...extra });
  const n = (d) => [d, false];
  const r = (d) => [d, true];
  const CELLULE = [
    // battito semplice (12)
    C('sm', 'Semiminima', 12, [n(12)]),
    C('sm-p', 'Pausa di semiminima', 12, [r(12)]),
    C('cc', 'Due crome', 12, [n(6), n(6)]),
    C('pc', 'Pausa e croma (contrattempo)', 12, [r(6), n(6)]),
    C('cp', 'Croma e pausa', 12, [n(6), r(6)]),
    C('ssss', 'Quattro semicrome', 12, [n(3), n(3), n(3), n(3)]),
    C('css', 'Croma e due semicrome', 12, [n(6), n(3), n(3)]),
    C('ssc', 'Due semicrome e croma', 12, [n(3), n(3), n(6)]),
    C('scs', 'Semicroma, croma, semicroma', 12, [n(3), n(6), n(3)]),
    C('cps', 'Croma puntata e semicroma', 12, [n(9), n(3)]),
    C('scp', 'Semicroma e croma puntata (ritmo lombardo)', 12, [n(3), n(9)]),
    C('t', 'Terzina di crome', 12, [n(4), n(4), n(4)], { terzina: true }),
    C('ps-sss', 'Pausa di semicroma e tre semicrome', 12, [r(3), n(3), n(3), n(3)]),
    C('ss-ps-s', 'Semicrome con pausa', 12, [n(3), n(3), r(3), n(3)]),
    // due battiti semplici (24)
    C('m', 'Minima', 24, [n(24)]),
    C('m-p', 'Pausa di minima', 24, [r(24)]),
    C('smp-c', 'Semiminima puntata e croma', 24, [n(18), n(6)]),
    C('sinc', 'Sincope (croma, semiminima, croma)', 24, [n(6), n(12), n(6)]),
    // tre e quattro battiti
    C('mp', 'Minima puntata', 36, [n(36)]),
    C('sb', 'Semibreve', 48, [n(48)]),
    C('sinc-l', 'Sincope larga (semiminima, minima, semiminima)', 48, [n(12), n(24), n(12)]),
    // battito composto (18)
    C('c3', 'Tre crome', 18, [n(6), n(6), n(6)]),
    C('smc', 'Semiminima e croma', 18, [n(12), n(6)]),
    C('csm', 'Croma e semiminima', 18, [n(6), n(12)]),
    C('smpt', 'Semiminima puntata', 18, [n(18)]),
    C('smpt-p', 'Pausa di semiminima puntata', 18, [r(18)]),
    C('siciliana', 'Siciliana (croma puntata, semicroma, croma)', 18, [n(9), n(3), n(6)]),
    C('c-ss-c', 'Croma, due semicrome, croma', 18, [n(6), n(3), n(3), n(6)]),
    C('pc-c', 'Pausa di croma e due crome', 18, [r(6), n(6), n(6)]),
  ];
  const CELLA = Object.fromEntries(CELLULE.map((c) => [c.id, c]));

  // livelli del percorso ritmico
  const LIVELLI_RITMO = [
    { id: 'r1', nome: 'Semiminime e minime', desc: 'Il battito, in 4/4', metri: ['4/4'], cellule: ['sm', 'm', 'sb'] },
    { id: 'r2', nome: 'Le pause', desc: 'Contare anche il silenzio', metri: ['4/4'], cellule: ['sm', 'm', 'sm-p', 'm-p'] },
    { id: 'r3', nome: 'Le crome', desc: 'Due note per battito: «1 e»', metri: ['4/4'], cellule: ['sm', 'cc', 'm', 'sm-p'] },
    { id: 'r4', nome: '3/4 e 2/4', desc: 'Il valzer e la marcia', metri: ['3/4', '2/4'], cellule: ['sm', 'cc', 'm', 'mp', 'sm-p'] },
    { id: 'r5', nome: 'Il punto', desc: 'Semiminima puntata e croma', metri: ['4/4', '3/4'], cellule: ['sm', 'cc', 'm', 'smp-c', 'mp'] },
    { id: 'r6', nome: 'Il contrattempo', desc: 'Note sull\'«e», tra i battiti', metri: ['4/4', '2/4'], cellule: ['sm', 'cc', 'pc', 'cp', 'sm-p'] },
    { id: 'r7', nome: 'Le semicrome', desc: 'Quattro note per battito', metri: ['4/4', '2/4'], cellule: ['sm', 'cc', 'ssss', 'css', 'ssc'] },
    { id: 'r8', nome: 'La sincope', desc: 'L\'accento spostato', metri: ['4/4'], cellule: ['sm', 'cc', 'sinc', 'sinc-l', 'smp-c'] },
    { id: 'r9', nome: 'Croma puntata', desc: 'Il ritmo «saltellato»', metri: ['4/4', '2/4'], cellule: ['sm', 'cc', 'cps', 'ssss', 'scs'] },
    { id: 'r10', nome: 'Le terzine', desc: 'Tre note al posto di due', metri: ['4/4', '3/4'], cellule: ['sm', 'cc', 't', 'm'] },
    { id: 'r11', nome: '6/8', desc: 'Il tempo composto: due battiti puntati', metri: ['6/8'], cellule: ['c3', 'smc', 'smpt', 'csm', 'smpt-p'] },
    { id: 'r12', nome: '9/8 e 12/8', desc: 'Tre e quattro battiti composti', metri: ['9/8', '12/8'], cellule: ['c3', 'smc', 'smpt', 'siciliana', 'c-ss-c', 'pc-c'] },
    { id: 'r13', nome: 'Tempi irregolari', desc: '5/4 e 7/8', metri: ['5/4', '7/8'], cellule: ['sm', 'cc', 'm', 'c3', 'smc', 'smpt'] },
    { id: 'r14', nome: 'Tutto insieme', desc: 'Semicrome, pause e ritmo lombardo', metri: ['4/4', '3/4', '2/4'], cellule: ['cc', 'ssss', 'css', 'ssc', 'scs', 'cps', 'scp', 'ps-sss', 'ss-ps-s', 'sinc', 't', 'pc'] },
  ];

  // ------------------------------------------------------------ progressi (salvati con il record della lettura)
  const prog = () => {
    if (!S.record.studio) S.record.studio = { cellule: {}, note: {}, sessioni: [], impostazioni: {}, livelli: {} };
    const st = S.record.studio;
    st.cellule = st.cellule || {}; st.note = st.note || {}; st.sessioni = st.sessioni || []; st.impostazioni = st.impostazioni || {}; st.livelli = st.livelli || {};
    return st;
  };
  function impostazione(chiave, predefinito) { const v = prog().impostazioni[chiave]; return v === undefined ? predefinito : v; }
  function imposta(chiave, valore) { prog().impostazioni[chiave] = valore; salvaRecord(); }

  // statistica di una figura o di una nota: media mobile di riuscita (0..1)
  function annota(tipo, id, riuscita) {
    const t = prog()[tipo];
    const x = t[id] || { v: 0.6, n: 0 };
    x.v = x.v * 0.8 + (riuscita ? 1 : 0) * 0.2;
    x.n += 1;
    t[id] = x;
  }
  // figure più deboli prima: peso = 1 + 3 × (1 − riuscita)
  function peso(tipo, id) { const x = prog()[tipo][id]; return 1 + 3 * (1 - (x ? x.v : 0.6)); }
  function scegliPesato(lista, pesoDi) {
    const pesi = lista.map(pesoDi);
    let s = Math.random() * pesi.reduce((a, b) => a + b, 0);
    for (let k = 0; k < lista.length; k++) { s -= pesi[k]; if (s <= 0) return lista[k]; }
    return lista[lista.length - 1];
  }
  function registraSessione(tipo, titolo, esito, secondi) {
    const st = prog();
    st.sessioni.push({ tipo, titolo, esito: Math.round(esito * 100), secondi: Math.round(secondi), data: new Date().toISOString() });
    if (st.sessioni.length > 400) st.sessioni.splice(0, st.sessioni.length - 400);
    salvaRecord();
  }

  // ------------------------------------------------------------ generazione di ritmi
  // riempie le battute con cellule del livello, privilegiando quelle sbagliate più spesso
  function generaRitmo(livello, battute, metro) {
    const lv = typeof livello === 'string' ? LIVELLI_RITMO.find((l) => l.id === livello) : livello;
    metro = metro || lv.metri[Math.floor(Math.random() * lv.metri.length)];
    const battiti = METRI[metro].battiti;
    const disponibili = lv.cellule.map((id) => CELLA[id]);
    const out = [];
    for (let b = 0; b < battute; b++) {
      const bat = [];
      let i = 0;
      while (i < battiti.length) {
        // cellule che entrano nei battiti rimasti, allineate al battito
        const resto = battiti.slice(i);
        const adatte = disponibili.filter((c) => {
          if (c.battito !== battiti[i] && !(c.battito > battiti[i] && battiti[i] === 12 && c.battito % 12 === 0)) return false;
          let somma = 0, k = 0;
          while (somma < c.durata && k < resto.length) somma += resto[k++];
          return somma === c.durata && resto.slice(0, k).every((x) => x === resto[0]);
        });
        // l'ultima battuta finisce su una nota lunga o su una figura «ferma», non su una pausa
        let c = scegliPesato(adatte.length ? adatte : [CELLA.sm], (x) => peso('cellule', x.id) * (x.durata > 24 ? 0.5 : 1));
        if (b === battute - 1 && i + Math.round(c.durata / battiti[i]) >= battiti.length && c.parti[c.parti.length - 1][1]) {
          const ferma = adatte.filter((x) => !x.parti[x.parti.length - 1][1]);
          if (ferma.length) c = ferma[Math.floor(Math.random() * ferma.length)];
        }
        bat.push(c);
        let somma = 0;
        while (somma < c.durata) somma += battiti[i++];
      }
      // non tutta di pause
      if (bat.every((c) => c.parti.every((x) => x[1]))) {
        const piena = { 12: 'sm', 18: 'smpt', 24: 'm', 36: 'mp', 48: 'sb' }[bat[0].durata];
        if (piena) bat[0] = CELLA[piena];
      }
      out.push(bat);
    }
    return { metro, battute: out };
  }

  // eventi temporali di un ritmo: [{tick, durata, pausa, cella, battuta}]
  function eventiRitmo(ritmo) {
    const ev = [];
    let t = 0;
    ritmo.battute.forEach((bat, b) => bat.forEach((c) => c.parti.forEach(([d, pausa], k) => {
      ev.push({ tick: t, durata: d, pausa, cella: c.id, battuta: b, primo: k === 0, terzina: !!c.terzina });
      t += d;
    })));
    return { eventi: ev, totale: t };
  }

  // sillabe del conteggio: «1 e 2 e», «1 ti e ti», «1 e a» (terzine), «1 2 3 4 5 6» in 6/8
  function sillaba(metro, tickInBattuta, terzina) {
    const m = METRI[metro];
    let t = 0;
    for (let k = 0; k < m.battiti.length; k++) {
      const b = m.battiti[k];
      if (tickInBattuta < t + b) {
        const dentro = tickInBattuta - t;
        if (m.composto || b === 18) {
          const croma = Math.floor(dentro / 6), resto = dentro % 6;
          if (resto) return 'ti';
          return m.composto ? String(k * 3 + croma + 1) : (croma === 0 ? String(k + 1) : ['', 'e', 'a'][croma]);
        }
        if (terzina) return ['', 'e', 'a'][Math.round(dentro / 4)] || String(k + 1);
        if (dentro === 0) return String(k + 1);
        if (dentro === 6) return 'e';
        return 'ti';
      }
      t += b;
    }
    return '';
  }

  // ------------------------------------------------------------ MEI
  const testa = '<?xml version="1.0" encoding="UTF-8"?><mei xmlns="http://www.music-encoding.org/ns/mei" meiversion="5.0"><meiHead><fileDesc><titleStmt><title/></titleStmt><pubStmt/></fileDesc></meiHead><music><body><mdiv><score>';
  const coda = '</score></mdiv></body></music></mei>';
  const attr = (o) => Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => ` ${k}="${v}"`).join('');
  function durMei(d) { const x = DURATE[d]; return x ? { dur: x[0], dots: x[1] || undefined } : { dur: 4 }; }
  // una cellula in MEI; «nota(k, parte)» restituisce gli attributi o il contenuto della nota
  function cellaMei(c, contenuto) {
    const parti = c.parti.map(([d, pausa], k) => {
      const dm = durMei(d);
      if (pausa) return `<rest${attr({ ...dm, 'xml:id': contenuto.idPausa && contenuto.idPausa(k) })}/>`;
      return contenuto.nota(k, dm);
    });
    const brevi = c.parti.filter(([d]) => d < 12).length;
    let corpo = parti.join('');
    if (brevi >= 2 && c.parti.every(([d]) => d < 12)) corpo = `<beam>${corpo}</beam>`;
    else if (brevi >= 2 && c.battito === 18 && c.parti.every(([d]) => d <= 9)) corpo = `<beam>${corpo}</beam>`;
    if (c.terzina) corpo = `<tuplet num="3" numbase="2" bracket.visible="false">${corpo}</tuplet>`;
    return corpo;
  }
  function meiRitmo(ritmo, opz = {}) {
    const m = METRI[ritmo.metro];
    let k = 0; // indice dell'evento (note e pause), come in eventiRitmo
    const misure = ritmo.battute.map((bat, b) => {
      let tb = 0; // tick dall'inizio della battuta
      const corpo = bat.map((c) => {
        const base = k, inizio = tb;
        const xml = cellaMei(c, {
          idPausa: (j) => `r${base + j}`,
          nota: (j, dm) => {
            let tick = inizio;
            for (let q = 0; q < j; q++) tick += c.parti[q][0];
            const syl = opz.conteggio ? `<verse><syl>${sillaba(ritmo.metro, tick, c.terzina)}</syl></verse>` : '';
            return `<note${attr({ 'xml:id': `n${base + j}`, ...dm, loc: 0, 'stem.dir': 'up' })}>${syl}</note>`;
          },
        });
        k += c.parti.length;
        tb += c.durata;
        return xml;
      }).join('');
      return `<measure n="${b + 1}" xml:id="m${b}"><staff n="1"><layer n="1">${corpo}</layer></staff></measure>`;
    }).join('');
    return `${testa}<scoreDef${attr({ 'meter.count': m.conta, 'meter.unit': m.unita })}><staffGrp><staffDef n="1" lines="1"><clef shape="perc" line="1"/></staffDef></staffGrp></scoreDef><section>${misure}</section>${coda}`;
  }

  // ------------------------------------------------------------ tempo: orologio audio ↔ eventi del tocco
  // mappa il tempo dell'audio (quando il suono esce davvero) sul tempo di performance.now()
  function orologio() {
    const ctx = radice.motore.ctx;
    if (ctx.getOutputTimestamp) {
      const ts = ctx.getOutputTimestamp();
      if (ts && ts.performanceTime) return (tAudio) => ts.performanceTime + (tAudio - ts.contextTime) * 1000;
    }
    const ora = performance.now(), base = ctx.currentTime, lat = (ctx.outputLatency || ctx.baseLatency || 0.02) * 1000;
    return (tAudio) => ora + (tAudio - base) * 1000 + lat;
  }
  // ritardo personale (calibrazione): tocchi e suoni che arrivano in ritardo dal dispositivo
  const latenza = () => impostazione('latenza', 0);

  // metronomo programmato in anticipo: «battiti» = [{t: secondi audio, accento}]
  function metronomo(battiti) {
    const m = radice.motore;
    battiti.forEach((b) => { if (!b.muto) m.click(b.t, b.accento); });
  }

  // ------------------------------------------------------------ consigli
  const CONSIGLI_CELLA = {
    sm: 'La semiminima dura un battito intero: battere insieme al click, senza anticipare.',
    m: 'La minima vale due battiti: contare «1-2» tenendo la nota, e battere solo sull\'«1».',
    sb: 'La semibreve riempie la battuta: contare «1-2-3-4» senza battere dopo l\'«1».',
    mp: 'La minima puntata vale tre battiti: «1-2-3».',
    'sm-p': 'Le pause si contano come le note: dire il numero a bassa voce, senza battere.',
    'm-p': 'La pausa di minima dura due battiti: contarli entrambi prima di ripartire.',
    cc: 'Due crome per battito: contare «1 e 2 e» e battere su ogni sillaba, con il numero sul click.',
    pc: 'Contrattempo: il colpo va sull\'«e», a metà fra due click. Dire «1 E 2 E» battendo solo le «e».',
    cp: 'La croma cade sul battito, poi silenzio: staccare subito la mano dopo il click.',
    ssss: 'Quattro semicrome: contare «1 ti e ti», tutte uguali. Partire lenti: la regolarità conta più della velocità.',
    css: 'Croma e due semicrome: «1 – e ti». La prima nota è lunga il doppio delle altre due.',
    ssc: 'Due semicrome e croma: «1 ti e –». Le due rapide all\'inizio, poi la nota più lunga.',
    scs: 'Semicroma, croma, semicroma: «1 ti – ti». La nota centrale cade sul «ti» e dura il doppio.',
    cps: 'Croma puntata e semicroma: la seconda nota cade sull\'ultimo «ti» («1 – – ti»), molto vicina al battito successivo.',
    scp: 'Ritmo lombardo: la nota breve è sul battito, quella lunga subito dopo («1 ti – –»).',
    t: 'Terzina: tre note uguali in un battito, «1 e a». Non devono suonare come croma e due semicrome.',
    'smp-c': 'Semiminima puntata e croma: «1 – 2 E». La croma cade sull\'«e» del secondo battito.',
    sinc: 'Sincope: «1 E – E». La nota centrale parte sull\'«e» e scavalca il battito: non ribattere sul «2».',
    'sinc-l': 'Sincope larga: la minima parte sul secondo battito e tiene fino al quarto.',
    c3: 'In 6/8 si contano sei crome raggruppate a tre: «1 2 3 4 5 6», con l\'accento su 1 e 4.',
    smc: 'Semiminima e croma in 6/8: «1 – 3», lunga-breve, come un passo zoppicante.',
    csm: 'Croma e semiminima in 6/8: «1 2 –», breve-lunga.',
    smpt: 'La semiminima puntata è il battito del 6/8: un colpo ogni tre crome.',
    'smpt-p': 'Pausa di un battito intero in 6/8: contare «1 2 3» in silenzio.',
    siciliana: 'Siciliana: croma puntata, semicroma e croma, «1 – ti 3»: dondolante.',
    'c-ss-c': 'Croma, due semicrome, croma: le due rapide stanno al posto della seconda croma.',
    'pc-c': 'Pausa sulla prima croma: il colpo parte dal «2».',
    'ps-sss': 'Pausa di semicroma: silenzio sul battito, poi tre semicrome «– ti e ti».',
    'ss-ps-s': 'Semicrome con pausa: «1 ti – ti», la pausa è sull\'«e».',
  };

  function consigliRitmo(analisi) {
    const out = [];
    const { medio, sbagliateCellule, mancate, extra, varianza } = analisi;
    if (medio > 45) out.push('In media il colpo arriva in ritardo. Ascoltare il click e cercare di «cadere insieme» a lui, non di rispondergli.');
    else if (medio < -45) out.push('In media il colpo arriva in anticipo: la fretta. Respirare e lasciare che il click arrivi per primo.');
    if (varianza > 60) out.push('I colpi sono irregolari: provare a un tempo più lento finché sono tutti verdi, poi aumentare di 5 alla volta.');
    if (extra > 0) out.push('Ci sono colpi in più, di solito nelle pause o nelle note lunghe: contare a voce la durata, senza battere.');
    if (mancate > 0) out.push('Alcune note sono state saltate: guardare una figura avanti, mentre si batte quella attuale.');
    sbagliateCellule.slice(0, 2).forEach((id) => { if (CONSIGLI_CELLA[id]) out.push(CONSIGLI_CELLA[id]); });
    if (!out.length) out.push('Ottimo: provare a togliere il metronomo, o ad aumentare il tempo.');
    return out;
  }

  // analisi dei tocchi rispetto alle note attese (tempi in millisecondi)
  function confronta(attesi, tocchi, finestra) {
    const usati = new Set();
    const esito = attesi.map((a) => {
      let migliore = -1, dist = Infinity;
      tocchi.forEach((t, k) => {
        if (usati.has(k)) return;
        const d = t - a.ms;
        if (Math.abs(d) <= finestra(a) && Math.abs(d) < Math.abs(dist)) { migliore = k; dist = d; }
      });
      if (migliore >= 0) usati.add(migliore);
      return { ...a, scarto: migliore >= 0 ? dist : null };
    });
    const extra = tocchi.filter((_, k) => !usati.has(k));
    return { esito, extra };
  }

  function stelle(n) { return `${'★'.repeat(n)}<span class="vuota">${'★'.repeat(3 - n)}</span>`; }

  radice.Studio = {
    Q, METRI, tickBattuta, CELLULE, CELLA, LIVELLI_RITMO, generaRitmo, eventiRitmo, sillaba,
    testa, coda, attr, durMei, cellaMei, meiRitmo, orologio, latenza, metronomo,
    prog, impostazione, imposta, annota, peso, scegliPesato, registraSessione,
    CONSIGLI_CELLA, consigliRitmo, confronta, stelle,
  };
})(window);
