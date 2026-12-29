package it.musicalia.cartella_condivisa;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import io.flutter.embedding.engine.plugins.FlutterPlugin;
import io.flutter.embedding.engine.plugins.activity.ActivityAware;
import io.flutter.embedding.engine.plugins.activity.ActivityPluginBinding;
import io.flutter.plugin.common.MethodCall;
import io.flutter.plugin.common.MethodChannel;
import io.flutter.plugin.common.PluginRegistry;

/**
 * La cartella condivisa della sincronizzazione su Android: una cartella scelta con il selettore
 * del sistema, che concede un accesso permanente solo a quella.
 */
public class CartellaCondivisaPlugin implements FlutterPlugin, MethodChannel.MethodCallHandler, ActivityAware,
        PluginRegistry.ActivityResultListener {
    private static final int SCELTA = 47201;
    private static final String CHIAVE = "musicalia.sincronia.cartella";

    private interface Corpo {
        Object esegui(Uri radice) throws Exception;
    }

    private static final class Voce {
        final String id, nome;
        final boolean cartella;
        final long dimensione, modificato;

        Voce(String id, String nome, boolean cartella, long dimensione, long modificato) {
            this.id = id;
            this.nome = nome;
            this.cartella = cartella;
            this.dimensione = dimensione;
            this.modificato = modificato;
        }
    }

    private MethodChannel canale;
    private Context contesto;
    private ActivityPluginBinding legame;
    private MethodChannel.Result attesa;
    private final Handler principale = new Handler(Looper.getMainLooper());
    private final ExecutorService lavoro = Executors.newSingleThreadExecutor();

    @Override
    public void onAttachedToEngine(FlutterPluginBinding b) {
        contesto = b.getApplicationContext();
        canale = new MethodChannel(b.getBinaryMessenger(), "musicalia/cartella_condivisa");
        canale.setMethodCallHandler(this);
    }

    @Override
    public void onDetachedFromEngine(FlutterPluginBinding b) {
        canale.setMethodCallHandler(null);
        lavoro.shutdown();
    }

    @Override
    public void onAttachedToActivity(ActivityPluginBinding b) {
        legame = b;
        b.addActivityResultListener(this);
    }

    @Override
    public void onDetachedFromActivity() {
        if (legame != null) legame.removeActivityResultListener(this);
        legame = null;
    }

    @Override
    public void onReattachedToActivityForConfigChanges(ActivityPluginBinding b) {
        onAttachedToActivity(b);
    }

    @Override
    public void onDetachedFromActivityForConfigChanges() {
        onDetachedFromActivity();
    }

    // ---- la cartella

    private SharedPreferences preferenze() {
        return contesto.getSharedPreferences("cartella_condivisa", Context.MODE_PRIVATE);
    }

    private ContentResolver archivio() {
        return contesto.getContentResolver();
    }

    private Uri cartella() {
        String s = preferenze().getString(CHIAVE, null);
        if (s == null) return null;
        Uri u = Uri.parse(s);
        for (UriPermission p : archivio().getPersistedUriPermissions()) {
            if (p.getUri().equals(u) && p.isReadPermission() && p.isWritePermission()) return u;
        }
        return null;
    }

    private String nome(Uri albero) {
        String id = DocumentsContract.getTreeDocumentId(albero);
        Uri doc = DocumentsContract.buildDocumentUriUsingTree(albero, id);
        try (Cursor c = archivio().query(doc, new String[]{Document.COLUMN_DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (Exception e) {
            // si ricava dall'identificativo
        }
        String n = id.substring(Math.max(id.lastIndexOf('/'), id.lastIndexOf(':')) + 1);
        return n.isEmpty() ? "Cartella condivisa" : n;
    }

    private List<Voce> figli(Uri radice, String id) throws IOException {
        List<Voce> voci = new ArrayList<>();
        Uri u = DocumentsContract.buildChildDocumentsUriUsingTree(radice, id);
        String[] colonne = {Document.COLUMN_DOCUMENT_ID, Document.COLUMN_DISPLAY_NAME, Document.COLUMN_MIME_TYPE,
                Document.COLUMN_SIZE, Document.COLUMN_LAST_MODIFIED};
        try (Cursor c = archivio().query(u, colonne, null, null, null)) {
            // senza elenco non si sa nulla: meglio un errore che una cartella creduta vuota
            if (c == null) throw new IOException("la cartella condivisa non risponde");
            while (c.moveToNext()) {
                String n = c.getString(1);
                if (n == null) continue;
                voci.add(new Voce(c.getString(0), n, Document.MIME_TYPE_DIR.equals(c.getString(2)),
                        c.isNull(3) ? 0 : c.getLong(3), c.isNull(4) ? 0 : c.getLong(4)));
            }
        }
        return voci;
    }

    private Voce figlio(Uri radice, String id, String nome) throws IOException {
        for (Voce v : figli(radice, id)) if (v.nome.equals(nome)) return v;
        return null;
    }

    private static List<String> parti(String rel) {
        List<String> l = new ArrayList<>();
        for (String p : (rel == null ? "" : rel).split("/")) {
            if (!p.isEmpty() && !p.equals(".") && !p.equals("..")) l.add(p);
        }
        return l;
    }

    /** Identificativo della sottocartella; null se non c'è (o la crea, se richiesto). */
    private String sottocartella(Uri radice, List<String> parti, boolean crea) throws IOException {
        String id = DocumentsContract.getTreeDocumentId(radice);
        for (String p : parti) {
            Voce v = figlio(radice, id, p);
            if (v != null && v.cartella) {
                id = v.id;
                continue;
            }
            if (!crea) return null;
            Uri nuova = DocumentsContract.createDocument(archivio(),
                    DocumentsContract.buildDocumentUriUsingTree(radice, id), Document.MIME_TYPE_DIR, p);
            if (nuova == null) throw new IOException("non si può creare la cartella «" + p + "»");
            id = DocumentsContract.getDocumentId(nuova);
        }
        return id;
    }

    private Voce trova(Uri radice, List<String> parti) throws IOException {
        if (parti.isEmpty()) return null;
        String dir = sottocartella(radice, parti.subList(0, parti.size() - 1), false);
        return dir == null ? null : figlio(radice, dir, parti.get(parti.size() - 1));
    }

    private static void copia(InputStream in, OutputStream out) throws IOException {
        byte[] b = new byte[65536];
        for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
        out.flush();
    }

    /** Esegue il lavoro sulla cartella fuori dal thread principale, una richiesta alla volta. */
    private void nellaCartella(final MethodChannel.Result result, final Corpo corpo) {
        lavoro.execute(() -> {
            try {
                Uri radice = cartella();
                if (radice == null) {
                    principale.post(() -> result.error("nessuna", "Nessuna cartella condivisa", null));
                    return;
                }
                final Object r = corpo.esegui(radice);
                principale.post(() -> result.success(r));
            } catch (Exception e) {
                final String m = e.getMessage() == null ? e.toString() : e.getMessage();
                principale.post(() -> result.error("errore", m, null));
            }
        });
    }

    // ---- canale

    @Override
    public void onMethodCall(MethodCall call, final MethodChannel.Result result) {
        switch (call.method) {
            case "scegli":
                scegli(result);
                break;
            case "nome":
                lavoro.execute(() -> {
                    Uri u = cartella();
                    final String n = u == null ? null : nome(u);
                    principale.post(() -> result.success(n));
                });
                break;
            case "scollega":
                lascia();
                result.success(null);
                break;
            case "elenca": {
                final List<String> dir = parti(call.argument("dir"));
                nellaCartella(result, radice -> {
                    List<Map<String, Object>> voci = new ArrayList<>();
                    String id = sottocartella(radice, dir, false);
                    if (id == null) return voci;
                    for (Voce v : figli(radice, id)) {
                        if (v.nome.startsWith(".")) continue;
                        Map<String, Object> m = new HashMap<>();
                        m.put("nome", v.nome);
                        m.put("dimensione", v.dimensione);
                        m.put("modificato", v.modificato);
                        m.put("cartella", v.cartella);
                        m.put("locale", true);
                        voci.add(m);
                    }
                    return voci;
                });
                break;
            }
            case "scarica": {
                final List<String> rel = parti(call.argument("rel"));
                final File dest = new File(String.valueOf((Object) call.argument("dest")));
                nellaCartella(result, radice -> {
                    Voce v = trova(radice, rel);
                    if (v == null || v.cartella) return false;
                    File dir = dest.getParentFile();
                    if (dir != null && !dir.isDirectory() && !dir.mkdirs()) throw new IOException("cartella locale non disponibile");
                    // prima in un file provvisorio: una copia interrotta non rovina quello che c'è già
                    File tmp = new File(dest.getPath() + ".tmp");
                    try (InputStream in = archivio().openInputStream(DocumentsContract.buildDocumentUriUsingTree(radice, v.id));
                         OutputStream out = new FileOutputStream(tmp)) {
                        if (in == null) return false;
                        copia(in, out);
                    } catch (FileNotFoundException e) {
                        return false;
                    }
                    if (!tmp.renameTo(dest)) throw new IOException("non si può scrivere " + dest.getName());
                    return true;
                });
                break;
            }
            case "carica": {
                final List<String> rel = parti(call.argument("rel"));
                final File src = new File(String.valueOf((Object) call.argument("src")));
                nellaCartella(result, radice -> {
                    if (rel.isEmpty()) throw new IOException("nome mancante");
                    String nome = rel.get(rel.size() - 1);
                    String dir = sottocartella(radice, rel.subList(0, rel.size() - 1), true);
                    Voce v = figlio(radice, dir, nome);
                    Uri doc = v != null ? DocumentsContract.buildDocumentUriUsingTree(radice, v.id)
                            : DocumentsContract.createDocument(archivio(), DocumentsContract.buildDocumentUriUsingTree(radice, dir),
                            "application/octet-stream", nome);
                    if (doc == null) throw new IOException("non si può creare «" + nome + "»");
                    try (InputStream in = new FileInputStream(src); OutputStream out = archivio().openOutputStream(doc, "wt")) {
                        if (out == null) throw new IOException("non si può scrivere «" + nome + "»");
                        copia(in, out);
                    }
                    return null;
                });
                break;
            }
            case "rimuovi": {
                final List<String> rel = parti(call.argument("rel"));
                nellaCartella(result, radice -> {
                    Voce v = trova(radice, rel);
                    if (v != null) DocumentsContract.deleteDocument(archivio(), DocumentsContract.buildDocumentUriUsingTree(radice, v.id));
                    return null;
                });
                break;
            }
            default:
                result.notImplemented();
        }
    }

    // ---- scelta della cartella

    private void lascia() {
        String s = preferenze().getString(CHIAVE, null);
        preferenze().edit().remove(CHIAVE).apply();
        if (s == null) return;
        try {
            archivio().releasePersistableUriPermission(Uri.parse(s),
                    Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (SecurityException e) {
            // permesso già tolto dal sistema
        }
    }

    private void scegli(MethodChannel.Result result) {
        if (legame == null || attesa != null) {
            result.success(null);
            return;
        }
        attesa = result;
        Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION
                | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION | Intent.FLAG_GRANT_PREFIX_URI_PERMISSION);
        try {
            legame.getActivity().startActivityForResult(i, SCELTA);
        } catch (ActivityNotFoundException e) {
            attesa = null;
            result.error("scelta", "manca l'app File del sistema", null);
        }
    }

    @Override
    public boolean onActivityResult(int codice, int esito, Intent dati) {
        if (codice != SCELTA) return false;
        final MethodChannel.Result r = attesa;
        attesa = null;
        if (r == null) return true;
        final Uri u = esito == Activity.RESULT_OK && dati != null ? dati.getData() : null;
        if (u == null) {
            r.success(null);
            return true;
        }
        try {
            String prima = preferenze().getString(CHIAVE, null);
            if (prima != null && !prima.equals(u.toString())) lascia();
            archivio().takePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
            preferenze().edit().putString(CHIAVE, u.toString()).apply();
            lavoro.execute(() -> {
                final String n = nome(u);
                principale.post(() -> r.success(n));
            });
        } catch (SecurityException e) {
            r.error("accesso", "questa cartella non concede un accesso permanente: sceglierne un'altra", null);
        }
        return true;
    }
}
