"""Completa il progetto Android creato da «flutter create»: nome, permessi, «Apri con
Musicalia», server interno e firma.

La firma dev'essere sempre la stessa, altrimenti Android rifiuta gli aggiornamenti e
costringe a disinstallare l'app (perdendo spartiti e composizioni). Si usa la chiave di
prova di questa cartella, oppure quella propria indicata con le variabili ANDROID_KEYSTORE,
ANDROID_KEYSTORE_PASSWORD, ANDROID_KEY_ALIAS e ANDROID_KEY_PASSWORD.

Uso: python3 tools/android/prepara.py   (dalla cartella del progetto, dopo flutter create)
"""
import json
import os
import re

QUI = os.path.dirname(os.path.abspath(__file__))
APP = os.path.join(os.path.dirname(os.path.dirname(QUI)), 'android', 'app')

PERMESSI = '''
    <uses-permission android:name="android.permission.INTERNET" />
    <!-- esercizi di lettura: riconoscimento delle note suonate -->
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
    <uses-feature android:name="android.hardware.microphone" android:required="false" />
    <uses-feature android:name="android.software.midi" android:required="false" />
'''

# gli spartiti MusicXML e le composizioni arrivano spesso come «file qualsiasi»
TIPI = ['application/pdf', 'application/vnd.recordare.musicxml', 'application/vnd.recordare.musicxml+xml',
        'application/xml', 'text/xml', 'application/json', 'application/octet-stream']
DATI = '\n'.join(f'                <data android:mimeType="{t}" />' for t in TIPI)
FILTRI = f'''
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <data android:scheme="content" />
                <data android:scheme="file" />
{DATI}
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.SEND" />
                <action android:name="android.intent.action.SEND_MULTIPLE" />
                <category android:name="android.intent.category.DEFAULT" />
{DATI}
            </intent-filter>
            <!-- i file li riceve il componente apri_file: Flutter non deve prenderli per pagine dell'app -->
            <meta-data android:name="flutter_deeplinking_enabled" android:value="false" />
        </activity>'''

RETE = '''<?xml version="1.0" encoding="utf-8"?>
<!-- le pagine dell'app arrivano dal server interno, in http ma solo dentro il dispositivo -->
<network-security-config>
    <domain-config cleartextTrafficPermitted="true">
        <domain includeSubdomains="false">127.0.0.1</domain>
    </domain-config>
</network-security-config>
'''


def manifesto():
    f = os.path.join(APP, 'src', 'main', 'AndroidManifest.xml')
    t = open(f, encoding='utf-8').read()
    if 'network_security_config' in t:
        return
    t = re.sub(r'<manifest ([^>]*)>', lambda m: m.group(0) + PERMESSI, t, count=1)
    t = re.sub(r'android:label="[^"]*"', 'android:label="Musicalia"', t, count=1)
    t = t.replace('<application', '<application\n        android:networkSecurityConfig="@xml/network_security_config"\n        android:largeHeap="true"', 1)
    # una sola istanza: un file aperto da un'altra app arriva alla stessa finestra
    t, n1 = re.subn(r'android:launchMode="[^"]*"', 'android:launchMode="singleTask"', t, count=1)
    t, n2 = re.subn(r'\n\s*</activity>', lambda _: FILTRI, t, count=1)
    if not (n1 and n2):
        raise SystemExit('AndroidManifest.xml diverso dal previsto:\n' + t)
    open(f, 'w', encoding='utf-8').write(t)
    xml = os.path.join(APP, 'src', 'main', 'res', 'xml')
    os.makedirs(xml, exist_ok=True)
    open(os.path.join(xml, 'network_security_config.xml'), 'w', encoding='utf-8').write(RETE)


def gradle():
    f = os.path.join(APP, 'build.gradle.kts')
    t = open(f, encoding='utf-8').read()
    if 'create("musicalia")' in t:
        return
    chiave = os.environ.get('ANDROID_KEYSTORE') or os.path.join(QUI, 'musicalia-prova.jks')
    parola = os.environ.get('ANDROID_KEYSTORE_PASSWORD') or 'musicalia-prova'
    alias = os.environ.get('ANDROID_KEY_ALIAS') or 'musicalia'
    parola_chiave = os.environ.get('ANDROID_KEY_PASSWORD') or parola

    def k(s):
        return json.dumps(s).replace('$', '\\$')

    firma = f'''signingConfigs {{
        create("musicalia") {{
            storeFile = file({k(chiave)})
            storePassword = {k(parola)}
            keyAlias = {k(alias)}
            keyPassword = {k(parola_chiave)}
        }}
    }}

    buildTypes {{'''
    t, n1 = re.subn(r'buildTypes\s*\{', lambda _: firma, t, count=1)
    # niente riduzione del codice: ONNX Runtime cerca le sue classi per nome
    t, n2 = re.subn(r'signingConfig = signingConfigs.getByName\("debug"\)',
                    'signingConfig = signingConfigs.getByName("musicalia")\n'
                    '            isMinifyEnabled = false\n            isShrinkResources = false', t, count=1)
    if not (n1 and n2):
        raise SystemExit('build.gradle.kts diverso dal previsto:\n' + t)
    open(f, 'w', encoding='utf-8').write(t)


def radice():
    """Alcuni pacchetti dichiarano una versione vecchia dell'SDK, rifiutata dalle librerie recenti."""
    f = os.path.join(os.path.dirname(APP), 'build.gradle.kts')
    t = open(f, encoding='utf-8').read()
    if 'compileSdk minimo' in t:
        return
    t = '''// compileSdk minimo per tutti i pacchetti
subprojects {
    afterEvaluate {
        val android = extensions.findByName("android") ?: return@afterEvaluate
        val leggi = android.javaClass.methods.firstOrNull { it.name == "getCompileSdk" && it.parameterCount == 0 }
        val scrivi = android.javaClass.methods.firstOrNull { it.name == "setCompileSdk" && it.parameterCount == 1 }
        if (leggi != null && scrivi != null && ((leggi.invoke(android) as? Int) ?: 0) < 36) scrivi.invoke(android, 36)
    }
}

''' + t
    open(f, 'w', encoding='utf-8').write(t)



def proprieta():
    """flutter_inappwebview usa ancora un file di regole che le versioni recenti rifiutano."""
    f = os.path.join(os.path.dirname(APP), 'gradle.properties')
    t = open(f, encoding='utf-8').read()
    if 'proguardAndroidTxt' not in t:
        open(f, 'a', encoding='utf-8').write('\nandroid.r8.proguardAndroidTxt.disallowed=false\n')


manifesto()
gradle()
radice()
proprieta()
print('progetto Android di Musicalia pronto')
