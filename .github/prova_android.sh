#!/bin/bash
# avvio dell'app su un tablet simulato e lettura dello spartito PDF di esempio («Apri con»)
P=it.musicalia.musicalia
mkdir -p prova
foto(){ adb exec-out screencap -p > "prova/$1.png"; }
tocca(){ # tocca la voce con questo testo
  adb shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1; adb pull /sdcard/ui.xml prova/ui.xml > /dev/null 2>&1
  python3 - "$1" <<'PY'
import re, subprocess, sys
t = open('prova/ui.xml', encoding='utf-8').read()
for n in re.findall(r'<node [^>]*>', t):
    m = re.search(r'(?:text|content-desc)="([^"]*)"', n)
    v = ' '.join(re.findall(r'(?:text|content-desc)="([^"]*)"', n))
    if sys.argv[1] in v:
        x0, y0, x1, y1 = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups())
        subprocess.call(['adb', 'shell', 'input', 'tap', str((x0 + x1) // 2), str((y0 + y1) // 2)])
        print('toccato', v); break
else:
    print('non trovato', sys.argv[1])
PY
}
adb root; sleep 3
adb shell settings put global hide_error_dialogs 1
adb shell wm size 1280x800; adb shell wm density 160
nproc > prova/processori.txt; adb shell nproc >> prova/processori.txt
adb install -r dist/Musicalia.apk > prova/installazione.txt 2>&1
adb logcat -G 8M; adb logcat -c
adb shell monkey -p $P -c android.intent.category.LAUNCHER 1
sleep 45; foto 1-biblioteca
tocca Strumenti | tee -a prova/tocchi.txt; sleep 8; foto 2-strumenti
tocca Lettura | tee -a prova/tocchi.txt; sleep 15; foto 3-lettura
adb shell mkdir -p /sdcard/Android/data/$P/files
adb push omr/prova.pdf /data/data/$P/cache/prova.pdf
adb shell chmod 666 /data/data/$P/cache/prova.pdf
adb shell am start -n $P/.MainActivity -a android.intent.action.VIEW -d file:///data/data/$P/cache/prova.pdf -t application/pdf
sleep 8; foto 4-apri-pdf
tocca Normale | tee -a prova/tocchi.txt; sleep 2
tocca Leggere | tee -a prova/tocchi.txt
for i in $(seq 1 80); do
  sleep 30
  [ $i = 1 ] && foto 5-lettura-in-corso
  [ $i = 8 ] && foto 6-lettura-in-corso
  if adb shell "ls /data/data/$P/files/Musicalia/brani 2>/dev/null" | grep -q musicxml; then echo "letto dopo $((i*30)) secondi" | tee prova/tempo.txt; break; fi
done
sleep 12; foto 7-esito
adb shell "cat /data/data/$P/files/Musicalia/brani/*.musicxml" > prova/risultato.musicxml 2>/dev/null
echo "battute: $(grep -o '<measure ' prova/risultato.musicxml | wc -l), scritte: $(grep -oi 'Inventio' prova/risultato.musicxml | head -1)" | tee -a prova/tempo.txt
adb logcat -d | grep MISURA > prova/misure.txt
adb shell pidof $P > prova/pid.txt
adb logcat -d | grep -E "flutter|AndroidRuntime|FATAL|musicalia|chromium|onnx|lowmemory|lmkd" | tail -500 > prova/logcat.txt
exit 0
