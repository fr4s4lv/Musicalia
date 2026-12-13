"""Genera i disegni dell'atlante in assets/img/strumenti/ (e, con --anteprima, PNG di controllo)."""
import importlib, os, subprocess, sys
QUI = os.path.dirname(os.path.abspath(__file__))
DEST = os.path.join(QUI, '..', '..', 'assets', 'img', 'strumenti')
sys.path.insert(0, QUI)
os.makedirs(DEST, exist_ok=True)
moduli = [m for m in sys.argv[1:] if not m.startswith('--')] or [f[:-3] for f in os.listdir(QUI) if f.endswith('.py') and f not in ('base.py', 'genera.py')]
for nome in moduli:
    mod = importlib.import_module(nome)
    for id_, f in mod.DISEGNI.items():
        svg = f()
        p = os.path.join(DEST, f'{id_}.svg')
        open(p, 'w').write(svg)
        if '--anteprima' in sys.argv:
            os.makedirs('/tmp/anteprime', exist_ok=True)
            subprocess.run(['rsvg-convert', '-w', '400', '-b', '#FBF7EE', p, '-o', f'/tmp/anteprime/{id_}.png'], check=True)
        print('ok', id_)
