/* Musicalia — copertina di un brano per la biblioteca: il primo rigo vero, disegnato da Verovio,
   senza nome dello strumento né indicazioni di tempo, a piena larghezza, come immagine PNG
   (inchiostro nero su fondo trasparente: l'app lo colora secondo il tema). */
(function () {
  let tk = null;
  const BASE = {
    pageHeight: 6000, adjustPageHeight: true, scale: 40, header: 'none', footer: 'none', svgViewBox: true,
    pageMarginTop: 0, pageMarginBottom: 0, pageMarginLeft: 0, pageMarginRight: 0, pageWidth: 1250, transpose: '',
  };

  function carica(dati) {
    if (dati.zip != null) return tk.loadZipDataBase64(dati.zip);
    return tk.loadData(dati.testo);
  }

  /** Toglie scritte e spazio del nome dello strumento; restituisce il testo SVG pronto. */
  function pulisci(testo) {
    const box = document.createElement('div');
    box.style.cssText = 'position:absolute;left:-10000px;top:0;width:900px;visibility:hidden;pointer-events:none';
    box.innerHTML = testo;
    document.body.appendChild(box);
    try {
      const svg = box.querySelector('svg');
      svg.querySelectorAll('g.label, g.labelAbbr, g.tempo, g.dir, g.dynam, g.pgHead, g.pgFoot, g.reh, g.harm, g.mNum').forEach((e) => e.remove());
      const inner = svg.querySelector('svg.definition-scale');
      if (inner) {
        const vb = inner.viewBox.baseVal;
        const inv = inner.getScreenCTM().inverse();
        let x0 = Infinity;
        svg.querySelectorAll('g.staff, g.grpSym, g.brace').forEach((e) => {
          const b = e.getBBox();
          const p = new DOMPoint(b.x, b.y).matrixTransform(inv.multiply(e.getScreenCTM()));
          x0 = Math.min(x0, p.x);
        });
        if (isFinite(x0) && x0 > vb.x) {
          const taglio = x0 - vb.x - vb.width * 0.004;
          const f = taglio / vb.width;
          const ov = svg.viewBox.baseVal;
          const iw = parseFloat(inner.getAttribute('width')) || ov.width;
          inner.setAttribute('viewBox', `${vb.x + taglio} ${vb.y} ${vb.width - taglio} ${vb.height}`);
          inner.setAttribute('width', iw * (1 - f));
          svg.setAttribute('viewBox', `${ov.x} ${ov.y} ${ov.width - iw * f} ${ov.height}`);
        }
      }
      const ov = svg.viewBox.baseVal;
      const larghezza = 1100;
      svg.setAttribute('width', larghezza);
      svg.setAttribute('height', Math.round((larghezza * ov.height) / ov.width));
      svg.setAttribute('color', '#000');
      return { testo: new XMLSerializer().serializeToString(svg), w: larghezza, h: Math.round((larghezza * ov.height) / ov.width) };
    } finally {
      box.remove();
    }
  }

  function inPng({ testo, w, h }) {
    return new Promise((ok, no) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        c.getContext('2d').drawImage(img, 0, 0, w, h);
        ok(c.toDataURL('image/png').replace(/^data:image\/png;base64,/, ''));
      };
      img.onerror = () => no(new Error('copertina non disegnata'));
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(testo);
    });
  }

  /** dati: { testo } (MusicXML, MEI, Humdrum) oppure { zip } (MusicXML compresso, base64). PNG in base64. */
  async function crea(dati) {
    if (!window.verovio) throw new Error('motore non pronto');
    if (!tk) tk = new window.verovio.toolkit();
    tk.setOptions({ ...BASE, breaks: 'auto' });
    if (!carica(dati)) throw new Error('formato');
    // le battute del primo rigo, e solo quelle, su tutta la larghezza
    const prova = document.createElement('div');
    prova.innerHTML = tk.renderToSVG(1);
    const sistema = prova.querySelector('g.system');
    const misure = sistema ? [...sistema.querySelectorAll('g.measure')] : [];
    if (!misure.length) throw new Error('vuoto');
    tk.setOptions({ ...BASE, breaks: 'none' });
    tk.select({ start: misure[0].id, end: misure[misure.length - 1].id });
    tk.redoLayout();
    const svg = tk.renderToSVG(1);
    tk.select({});
    return inPng(pulisci(svg));
  }

  window.Copertina = { crea };
})();
