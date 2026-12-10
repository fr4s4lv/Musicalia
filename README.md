# Musicalia

Leggio, esecuzione degli spartiti e atlante degli strumenti musicali.
Flutter: iPhone/iPad, Mac, Windows.

## Prima tappa
- Biblioteca: brani di esempio e spartiti importati (MusicXML: .musicxml, .xml, .mxl)
- Leggio: notazione Verovio, esecuzione con campioni reali, nota e battuta evidenziate,
  tempo 25–200%, mano destra/sinistra, metronomo, zoom, tocco su nota o battuta per partire da lì
- Strumenti: 53 voci per classe Hornbostel-Sachs, tastiera suonabile, scala/arpeggio/melodia
- Tema chiaro, scuro o automatico

## Struttura
- `lib/` app Flutter (schermate, servizi, tema)
- `assets/web/` leggio e tastiera (HTML/JS) serviti da un server locale su 127.0.0.1
- `assets/suoni/` campioni FluidR3 GM (MIT); `tools/scarica_suoni.py` li rigenera da `assets/dati/strumenti.json`
- `.github/workflows/compila.yml` crea le cartelle di piattaforma e compila Windows (.exe + portatile), Mac e iOS (IPA non firmata)

## Prossime tappe
- Lettura dei PDF (riconoscimento ottico) con correzione delle note dubbie
- Pianoforte a campioni più ricchi, pedale, loop di battute, trasposizione
- Descrizioni e storia degli strumenti
