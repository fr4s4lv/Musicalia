#!/usr/bin/env python3
"""Inserisce la gestione della finestra nei progetti generati da «flutter create».

Uso: python3 tools/finestra/applica.py macos|windows   (dalla cartella del progetto)
"""
import os
import re
import shutil
import sys

QUI = os.path.dirname(os.path.abspath(__file__))


def sostituisci(percorso, vecchio, nuovo, regex=False):
    s = open(percorso, encoding='utf-8').read()
    n = re.subn(vecchio, nuovo, s) if regex else (s.replace(vecchio, nuovo, 1), s.count(vecchio))
    if not n[1]:
        sys.exit(f'{percorso}: punto di inserimento non trovato ({vecchio[:40]}…)')
    open(percorso, 'w', encoding='utf-8').write(n[0])


if sys.argv[1] == 'macos':
    shutil.copy(os.path.join(QUI, 'MainFlutterWindow.swift'), 'macos/Runner/MainFlutterWindow.swift')
else:
    shutil.copy(os.path.join(QUI, 'finestra.h'), 'windows/runner/finestra.h')
    main = 'windows/runner/main.cpp'
    sostituisci(main, '#include "flutter_window.h"', '#include "flutter_window.h"\n#include "finestra.h"')
    sostituisci(main, r'Win32Window::Point origin\(\d+, \d+\);\s*Win32Window::Size size\(\d+, \d+\);',
                'LONG fx, fy, fw, fh;\n  bool ingrandita;\n  finestra::Iniziale(&fx, &fy, &fw, &fh, &ingrandita);\n'
                '  Win32Window::Point origin(fx, fy);\n  Win32Window::Size size(fw, fh);', regex=True)
    sostituisci(main, '  window.SetQuitOnClose(true);',
                '  window.SetQuitOnClose(true);\n  if (ingrandita) ::ShowWindow(window.GetHandle(), SW_MAXIMIZE);')
    fw = 'windows/runner/flutter_window.cpp'
    sostituisci(fw, '#include "flutter_window.h"', '#include "flutter_window.h"\n#include "finestra.h"')
    sostituisci(fw, '  switch (message) {', '  switch (message) {\n    case WM_CLOSE:\n      finestra::Salva(hwnd);\n      break;')
print('finestra:', sys.argv[1], 'ok')
