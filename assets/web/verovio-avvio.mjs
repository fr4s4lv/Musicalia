// Avvio di Verovio con il supporto Humdrum (archivio KernScores) oltre a MusicXML e MEI.
// Espone la stessa interfaccia della vecchia versione: new verovio.toolkit()
import createVerovioModule from './verovio-module-hum.mjs';
import { VerovioToolkit } from './verovio.mjs';

const modulo = await createVerovioModule();
window.verovio = { toolkit: function () { return new VerovioToolkit(modulo); } };
window.verovioPronto = true;
if (window.suVerovioPronto) window.suVerovioPronto();
