"""Aggiunge agli Info.plist di iOS e macOS i tipi di file che Musicalia sa aprire,
così compare «Apri con Musicalia» in File, Finder, Mail, Safari e nel menu Condividi."""
import plistlib
import sys

TIPI_IMPORTATI = [
    ('com.recordare.musicxml.uncompressed', 'Spartito MusicXML', ['public.xml', 'public.data'], ['musicxml'], ['application/vnd.recordare.musicxml+xml']),
    ('com.recordare.musicxml', 'Spartito MusicXML compresso', ['public.data', 'public.archive'], ['mxl'], ['application/vnd.recordare.musicxml']),
    ('org.music-encoding.mei', 'Spartito MEI', ['public.xml', 'public.data'], ['mei'], []),
    ('edu.stanford.ccarh.humdrum', 'Spartito Humdrum', ['public.plain-text', 'public.data'], ['krn'], []),
]
TIPI_ESPORTATI = [
    ('it.musicalia.composizione', 'Composizione di Musicalia', ['public.json', 'public.data'], ['musicalia'], []),
]
DOCUMENTI = [
    ('PDF', 'Alternate', ['com.adobe.pdf']),
    ('Spartito', 'Default', ['com.recordare.musicxml.uncompressed', 'com.recordare.musicxml', 'org.music-encoding.mei', 'edu.stanford.ccarh.humdrum']),
    ('Composizione di Musicalia', 'Owner', ['it.musicalia.composizione']),
]


def dichiarazione(t):
    uti, nome, conforme, est, mime = t
    d = {'UTTypeIdentifier': uti, 'UTTypeDescription': nome, 'UTTypeConformsTo': conforme,
         'UTTypeTagSpecification': {'public.filename-extension': est}}
    if mime:
        d['UTTypeTagSpecification']['public.mime-type'] = mime
    return d


def aggiorna(percorso, mac):
    with open(percorso, 'rb') as f:
        p = plistlib.load(f)
    p['UTImportedTypeDeclarations'] = [dichiarazione(t) for t in TIPI_IMPORTATI]
    p['UTExportedTypeDeclarations'] = [dichiarazione(t) for t in TIPI_ESPORTATI]
    p['CFBundleDocumentTypes'] = [
        {'CFBundleTypeName': nome, 'CFBundleTypeRole': 'Viewer' if nome == 'PDF' else 'Editor',
         'LSHandlerRank': rango, 'LSItemContentTypes': tipi}
        for nome, rango, tipi in DOCUMENTI
    ]
    if not mac:
        p['UIFileSharingEnabled'] = True
        p['LSSupportsOpeningDocumentsInPlace'] = True
    with open(percorso, 'wb') as f:
        plistlib.dump(p, f)
    print('tipi di documento aggiunti a', percorso)


if __name__ == '__main__':
    aggiorna(sys.argv[1], False)
    aggiorna(sys.argv[2], True)
