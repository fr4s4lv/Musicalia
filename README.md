# Musicalia

Leggio, esecuzione degli spartiti e atlante degli strumenti musicali.
Flutter: iPhone/iPad, Mac, Windows, Android.

## Prima tappa
- Biblioteca: brani di esempio e spartiti importati (MusicXML: .musicxml, .xml, .mxl)
- Leggio: notazione Verovio, esecuzione con campioni reali, nota e battuta evidenziate,
  tempo 25–200%, mano destra/sinistra, metronomo, zoom, tocco su nota o battuta per partire da lì
- Strumenti: 53 voci per classe Hornbostel-Sachs, tastiera suonabile, scala/arpeggio/melodia
- Tema chiaro, scuro o automatico

## Seconda tappa
- Scrittura: editor di partiture (rigo singolo in sei chiavi o doppio pentagramma), durate dalla semibreve
  alla semibiscroma, punti, pause, accordi, terzine, alterazioni, articolazioni, ornamenti, legature,
  dinamiche e forcelle, indicazioni di tempo e d'espressione in italiano, testo sotto le note, stanghette
  e ritornelli, cambi di metro e tonalità; ascolto; esportazione PDF, MIDI, MusicXML, MEI, .musicalia;
  invio alla biblioteca
- Lettura: percorso in 16 tappe (righe, spazi, tagli, chiave di basso, pianoforte, scale, chiavi di do,
  orecchio) ed esercizio libero; risposte con nomi o tastiera; stelle e note da ripassare

## Struttura
- `lib/` app Flutter (schermate, servizi, tema)
- `assets/web/` leggio e tastiera (HTML/JS) serviti da un server locale su 127.0.0.1
- `assets/suoni/` campioni FluidR3 GM (MIT); `tools/scarica_suoni.py` li rigenera da `assets/dati/strumenti.json`
- `.github/workflows/compila.yml` crea le cartelle di piattaforma e compila Windows (.exe + portatile), Mac e iOS (IPA non firmata)
- `.github/workflows/android.yml` compila `Musicalia.apk`; `tools/android/prepara.py` completa il progetto Android (nome, permessi, «Apri con», firma)

L'APK è firmato con la chiave di prova `tools/android/musicalia-prova.jks`, sempre la stessa, così gli aggiornamenti si installano
sopra la versione precedente. Per una chiave propria: segreti del repository `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`,
`ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` (cambiandola, la versione già installata va prima disinstallata).

## Prossime tappe
- Lettura dei PDF (riconoscimento ottico) con correzione delle note dubbie
- Pianoforte a campioni più ricchi, pedale, loop di battute, trasposizione
- Descrizioni e storia degli strumenti
