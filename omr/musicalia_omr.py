"""Musicalia — programma di riconoscimento degli spartiti PDF.

Uso: musicalia-omr <spartito.pdf|immagine> <uscita.musicxml> [letture: 1, 2 o 3] [dpi]
     musicalia-omr --audiveris <lettura.mxl> [altri movimenti.mxl…] <uscita.musicxml>
     musicalia-omr --confronta <lettura homr.musicxml> <lettura Audiveris.mxl…> <uscita.musicxml>
     musicalia-omr --rileggi <spartito.pdf|immagine> <pagina> <x0> <y0> <x1> <y1> <uscita.musicxml>
         (rilettura di un solo sistema: riquadro in frazioni della pagina)
La memoria delle correzioni si indica con la variabile d'ambiente MUSICALIA_MEMORIA.
Scrive sullo standard error l'avanzamento di homr ("Merging N files", "Finished ..."),
e alla fine sullo standard output la riga "FATTO <percorso>" oppure "ERRORE <motivo>".
"""
import glob
import os
import shutil
import sys
import tempfile

from correzione import correggi_file


def audiveris(args):
    """Lettura di Audiveris (uno o più movimenti .mxl) in un unico MusicXML; con --confronta
    viene unita battuta per battuta alla lettura di homr."""
    import confronto
    confrontare = args[0] == '--confronta'
    file_h = args[1] if confrontare else None
    movimenti, uscita = args[(2 if confrontare else 1):-1], os.path.abspath(args[-1])
    tmp = tempfile.mkdtemp(prefix='musicalia-audiveris-')
    try:
        estratti = [confronto.leggi_mxl(m, os.path.join(tmp, f'm{k}.xml')) for k, m in enumerate(movimenti)]
        if not estratti:
            print('ERRORE nessuna lettura di Audiveris', flush=True)
            sys.exit(1)
        unico = confronto.unisci_movimenti(estratti, os.path.join(tmp, 'audiveris.xml'))
        if confrontare:
            n, descrizione = confronto.confronta(file_h, unico, uscita)
            print(f'CONFRONTO {descrizione}', flush=True)
        else:
            shutil.copy(unico, uscita)
        import finitura
        finitura.finisci(uscita)
        print(f'FATTO {uscita}', flush=True)
    except SystemExit:
        raise
    except Exception as e:  # noqa: BLE001
        print(f'ERRORE {e}', flush=True)
        sys.exit(1)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def rileggi(args):
    """Rilegge un solo sistema della pagina: lo ritaglia, lo ingrandisce e lo legge con tre letture."""
    entrata, pagina = os.path.abspath(args[0]), int(args[1])
    x0, y0, x1, y1 = (float(v) for v in args[2:6])
    uscita = os.path.abspath(args[6])
    tmp = tempfile.mkdtemp(prefix='musicalia-rilettura-')
    try:
        import cv2
        import numpy as np
        if entrata.lower().endswith('.pdf'):
            import pypdfium2 as pdfium
            doc = pdfium.PdfDocument(entrata)
            img = doc[pagina - 1].render(scale=400 / 72).to_pil().convert('L')
            im = np.array(img)
        else:
            im = cv2.imread(entrata, cv2.IMREAD_GRAYSCALE)
        alto, largo = im.shape
        # un po' di margine: il sistema intero, con chiave e armatura all'inizio
        mx, my = (x1 - x0) * 0.01, (y1 - y0) * 0.12
        a, b = int(max(0, y0 - my) * alto), int(min(1, y1 + my) * alto)
        c, d = int(max(0, x0 - mx) * largo), int(min(1, x1 + mx) * largo)
        ritaglio = im[a:b, c:d]
        # bordo bianco intorno: il motore riconosce meglio il rigo se non tocca i margini
        ritaglio = cv2.copyMakeBorder(ritaglio, 60, 60, 40, 40, cv2.BORDER_CONSTANT, value=255)
        percorso = os.path.join(tmp, 'spartito.png')
        cv2.imwrite(percorso, ritaglio)
        from homr import main as homr_main
        import rilettura
        import pulizia
        rilettura.letture = 3
        rilettura.installa(homr_main)
        pulizia.installa(homr_main)
        sys.argv = ['homr', percorso, '--no-title']
        homr_main.main()
        prodotto = os.path.join(tmp, 'spartito.musicxml')
        if not os.path.exists(prodotto):
            print('ERRORE nessun pentagramma riconosciuto nel riquadro', flush=True)
            sys.exit(1)
        try:
            import allineamento
            allineamento.allinea_file(prodotto)
        except Exception as e:  # noqa: BLE001
            print('Allineamento non riuscito:', e, file=sys.stderr, flush=True)
        correggi_file(prodotto, uscita)
        import finitura
        finitura.finisci(uscita)
        print(f'FATTO {uscita}', flush=True)
    except SystemExit:
        raise
    except Exception as e:  # noqa: BLE001
        print(f'ERRORE {e}', flush=True)
        sys.exit(1)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def main():
    if len(sys.argv) > 1 and sys.argv[1] in ('--audiveris', '--confronta'):
        return audiveris(sys.argv[1:])
    if len(sys.argv) > 1 and sys.argv[1] == '--rileggi':
        return rileggi(sys.argv[2:])
    if len(sys.argv) < 3:
        print('ERRORE uso: musicalia-omr <spartito.pdf> <uscita.musicxml>', flush=True)
        sys.exit(2)
    entrata, uscita = os.path.abspath(sys.argv[1]), os.path.abspath(sys.argv[2])
    tmp = tempfile.mkdtemp(prefix='musicalia-omr-')
    try:
        est = os.path.splitext(entrata)[1].lower() or '.pdf'
        copia = os.path.join(tmp, 'spartito' + est)
        shutil.copy(entrata, copia)
        from homr import main as homr_main
        import pagine
        import rilettura
        pagine.installa(homr_main)
        rilettura.letture = int(sys.argv[3]) if len(sys.argv) > 3 and sys.argv[3].isdigit() else 1
        rilettura.installa(homr_main)
        import pulizia
        pulizia.installa(homr_main)
        if len(sys.argv) > 4 and sys.argv[4].isdigit():
            dpi = max(150, min(450, int(sys.argv[4])))
            rendi = homr_main.render_pdf_to_image
            homr_main.render_pdf_to_image = lambda percorso, *_a, **_k: rendi(percorso, dpi)
        sys.argv = ['homr', copia, '--no-title']
        homr_main.main()
        risultati = sorted(glob.glob(os.path.join(tmp, '*.musicxml')), key=os.path.getsize, reverse=True)
        if not risultati:
            print('ERRORE nessun pentagramma riconosciuto', flush=True)
            sys.exit(1)
        pagine.annota_pagina_singola(risultati[0])  # una sola pagina: allineamento e testi qui
        n = correggi_file(risultati[0], uscita)
        import finitura
        finitura.finisci(uscita)
        print(f'CORRETTE {n}', flush=True)
        print(f'FATTO {uscita}', flush=True)
    except SystemExit:
        raise
    except Exception as e:  # noqa: BLE001
        print(f'ERRORE {e}', flush=True)
        sys.exit(1)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == '__main__':
    # necessario per PyInstaller con processi figli
    import multiprocessing
    multiprocessing.freeze_support()
    main()
