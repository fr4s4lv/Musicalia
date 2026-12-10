// Avvio di Verovio con il supporto Humdrum (archivio KernScores) oltre a MusicXML e MEI.
// Espone la stessa interfaccia della vecchia versione: new verovio.toolkit()
// (senza "await" al primo livello, per compatibilità con le versioni meno recenti di Safari)
import createVerovioModule from './verovio-module-hum.mjs';
import { VerovioToolkit } from './verovio.mjs';

createVerovioModule().then((modulo) => {
  window.verovio = { toolkit: function () { return new VerovioToolkit(modulo); } };
  window.verovioPronto = true;
  if (window.suVerovioPronto) window.suVerovioPronto();
}).catch((e) => {
  if (window.mostraErrore) window.mostraErrore('Motore di notazione: ' + (e && (e.message || e)));
});
