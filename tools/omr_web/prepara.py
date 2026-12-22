#!/usr/bin/env python3
"""Prepara il riconoscimento degli spartiti che gira dentro l'app (iPad, iPhone…):
Pyodide (Python per il web) con numpy, OpenCV e Pillow, onnxruntime-web, i modelli di homr
e una copia di homr resa asincrona. Tutto finisce in assets/web/omr (escluso dal repository).

Uso: python tools/omr_web/prepara.py   (dalla cartella del progetto; serve pip e npm)
"""
import glob, io, os, shutil, subprocess, sys, tarfile, tempfile, urllib.request, zipfile

RADICE = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
QUI = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(RADICE, 'assets', 'web', 'omr')
PYODIDE = '0.28.3'
ORT_WEB = '1.23.2'
HOMR = '1.0.0'
PACCHETTI = ['numpy', 'opencv_python', 'pillow']


def homr_installato():
    try:
        import homr
        return os.path.dirname(homr.__file__)
    except ImportError:
        return None


def main():
    os.makedirs(DEST, exist_ok=True)
    # 1. homr e i suoi modelli
    if not homr_installato():
        subprocess.check_call([sys.executable, '-m', 'pip', 'install', '-q', f'homr=={HOMR}', 'onnxruntime'])
    sorg = homr_installato()
    subprocess.check_call([shutil.which('homr') or 'homr', '--init', '--no-title'])
    # sempre i modelli per processore (non le varianti fp16 per GPU che homr sceglie su alcuni sistemi)
    subprocess.check_call([sys.executable, '-c', 'from homr.main import download_weights; download_weights(False, False, False)'])
    modelli = os.path.join(DEST, 'modelli')
    os.makedirs(modelli, exist_ok=True)
    for f in glob.glob(os.path.join(sorg, '**', '*.onnx'), recursive=True):
        if '_fp16' in f:
            continue
        shutil.copy(f, os.path.join(modelli, os.path.basename(f)))
    print('modelli:', sorted(os.listdir(modelli)))
    if not any(n.startswith('segnet_') for n in os.listdir(modelli)):
        raise SystemExit('manca il modello di segmentazione (segnet)')
    # 2. homr asincrono + moduli di appoggio, in un unico zip
    tmp = tempfile.mkdtemp()
    subprocess.check_call([sys.executable, os.path.join(QUI, 'asincrono.py'), sorg, os.path.join(tmp, 'homr')])
    with zipfile.ZipFile(os.path.join(DEST, 'omr.zip'), 'w', zipfile.ZIP_DEFLATED) as z:
        for base in (tmp, os.path.join(QUI, 'pyodide_lib')):
            for r, _, nomi in os.walk(base):
                for n in nomi:
                    if n.endswith(('.onnx', '.pyc')):
                        continue
                    p = os.path.join(r, n)
                    z.write(p, os.path.relpath(p, base))
        z.write(os.path.join(RADICE, 'omr', 'correzione.py'), 'correzione.py')
        z.write(os.path.join(RADICE, 'omr', 'pagine.py'), 'pagine.py')
        z.write(os.path.join(RADICE, 'omr', 'testi.py'), 'testi.py')
        z.write(os.path.join(RADICE, 'omr', 'allineamento.py'), 'allineamento.py')
        z.write(os.path.join(RADICE, 'omr', 'rilettura.py'), 'rilettura.py')
        z.write(os.path.join(RADICE, 'omr', 'pulizia.py'), 'pulizia.py')
        z.write(os.path.join(RADICE, 'omr', 'posizioni.py'), 'posizioni.py')
        z.write(os.path.join(RADICE, 'omr', 'controllo.py'), 'controllo.py')
        z.write(os.path.join(RADICE, 'omr', 'memoria.py'), 'memoria.py')
        z.write(os.path.join(RADICE, 'omr', 'finitura.py'), 'finitura.py')
    shutil.rmtree(tmp)
    # 3. Pyodide (solo i file necessari)
    pdir = os.path.join(DEST, 'pyodide')
    if not os.path.exists(os.path.join(pdir, 'pyodide.asm.wasm')):
        os.makedirs(pdir, exist_ok=True)
        url = f'https://github.com/pyodide/pyodide/releases/download/{PYODIDE}/pyodide-{PYODIDE}.tar.bz2'
        print('scarico', url)
        archivio = os.path.join(tempfile.gettempdir(), 'pyodide.tar.bz2')
        urllib.request.urlretrieve(url, archivio)
        fissi = {'pyodide.asm.wasm', 'pyodide.asm.js', 'python_stdlib.zip', 'pyodide-lock.json', 'pyodide.mjs', 'pyodide.js'}
        with tarfile.open(archivio) as t:
            for m in t.getmembers():
                nome = os.path.basename(m.name)
                if nome in fissi or (nome.endswith('.whl') and any(nome.startswith(p + '-') for p in PACCHETTI)):
                    with t.extractfile(m) as s, open(os.path.join(pdir, nome), 'wb') as d:
                        shutil.copyfileobj(s, d)
        os.remove(archivio)
    print('pyodide:', sorted(os.listdir(pdir)))
    # 4. onnxruntime-web (motore WebAssembly)
    odir = os.path.join(DEST, 'ort')
    if not os.path.exists(os.path.join(odir, 'ort.wasm.min.mjs')):
        os.makedirs(odir, exist_ok=True)
        tmp = tempfile.mkdtemp()
        subprocess.check_call([shutil.which('npm') or 'npm', 'pack', f'onnxruntime-web@{ORT_WEB}', '--silent'], cwd=tmp)
        tgz = glob.glob(os.path.join(tmp, '*.tgz'))[0]
        with tarfile.open(tgz) as t:
            for nome in ('ort.wasm.min.mjs', 'ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'):
                with t.extractfile(f'package/dist/{nome}') as s, open(os.path.join(odir, nome), 'wb') as d:
                    shutil.copyfileobj(s, d)
        shutil.rmtree(tmp)
    print('ort:', sorted(os.listdir(odir)))


if __name__ == '__main__':
    main()
