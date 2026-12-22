"""Ultimi passaggi su ogni lettura, qualunque sia il motore: memoria delle correzioni, poi
controllo dei ritmi. Non deve mai far fallire la lettura."""
import sys


def finisci(percorso, memoria_file=None):
    try:
        import memoria
        memoria.applica_file(percorso, memoria_file)
    except Exception as e:  # noqa: BLE001
        print(f'Memoria delle correzioni non applicata: {e}', file=sys.stderr, flush=True)
    try:
        import controllo
        controllo.correggi_file(percorso)
    except Exception as e:  # noqa: BLE001
        print(f'Controllo dei ritmi non riuscito: {e}', file=sys.stderr, flush=True)
