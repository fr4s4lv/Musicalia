package it.musicalia.apri_file;

import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.OpenableColumns;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import io.flutter.embedding.engine.plugins.FlutterPlugin;
import io.flutter.embedding.engine.plugins.activity.ActivityAware;
import io.flutter.embedding.engine.plugins.activity.ActivityPluginBinding;
import io.flutter.plugin.common.MethodCall;
import io.flutter.plugin.common.MethodChannel;
import io.flutter.plugin.common.PluginRegistry;

/**
 * Riceve i file aperti con Musicalia («Apri con», «Condividi») e li copia in una cartella
 * temporanea dell'app, da cui si leggono senza permessi particolari.
 */
public class ApriFilePlugin implements FlutterPlugin, MethodChannel.MethodCallHandler, ActivityAware,
        PluginRegistry.NewIntentListener {
    private MethodChannel canale;
    private Context contesto;
    private ActivityPluginBinding legame;
    private boolean pronto;
    private boolean avvioLetto;
    private final List<String> inAttesa = new ArrayList<>();
    private final Handler principale = new Handler(Looper.getMainLooper());
    private final ExecutorService lavoro = Executors.newSingleThreadExecutor();

    @Override
    public void onAttachedToEngine(FlutterPluginBinding b) {
        contesto = b.getApplicationContext();
        canale = new MethodChannel(b.getBinaryMessenger(), "musicalia/apri_file");
        canale.setMethodCallHandler(this);
    }

    @Override
    public void onDetachedFromEngine(FlutterPluginBinding b) {
        canale.setMethodCallHandler(null);
        lavoro.shutdown();
    }

    @Override
    public void onMethodCall(MethodCall call, final MethodChannel.Result result) {
        if (!"iniziali".equals(call.method)) {
            result.notImplemented();
            return;
        }
        // in coda dopo le copie già cominciate, così l'elenco è completo
        lavoro.execute(() -> principale.post(() -> {
            pronto = true;
            result.success(new ArrayList<>(inAttesa));
            inAttesa.clear();
        }));
    }

    @Override
    public void onAttachedToActivity(ActivityPluginBinding b) {
        legame = b;
        b.addOnNewIntentListener(this);
        if (!avvioLetto) {
            avvioLetto = true;
            Intent i = b.getActivity().getIntent();
            // riaprendo l'app dalle recenti il file di prima non va aperto di nuovo
            if (i != null && (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) == 0) ricevi(i);
        }
    }

    @Override
    public void onDetachedFromActivity() {
        if (legame != null) legame.removeOnNewIntentListener(this);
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

    @Override
    public boolean onNewIntent(Intent i) {
        return ricevi(i);
    }

    @SuppressWarnings("deprecation")
    private boolean ricevi(Intent i) {
        final Set<Uri> uri = new LinkedHashSet<>();
        String azione = i.getAction();
        if (Intent.ACTION_VIEW.equals(azione) && i.getData() != null) {
            uri.add(i.getData());
        } else if (Intent.ACTION_SEND.equals(azione)) {
            Uri u = i.getParcelableExtra(Intent.EXTRA_STREAM);
            if (u != null) uri.add(u);
        } else if (Intent.ACTION_SEND_MULTIPLE.equals(azione)) {
            List<Uri> l = i.getParcelableArrayListExtra(Intent.EXTRA_STREAM);
            if (l != null) uri.addAll(l);
        }
        if (uri.isEmpty()) return false;
        lavoro.execute(() -> {
            final List<String> percorsi = new ArrayList<>();
            for (Uri u : uri) {
                String p = copia(u);
                if (p != null) percorsi.add(p);
            }
            if (percorsi.isEmpty()) return;
            principale.post(() -> {
                if (pronto) canale.invokeMethod("file", percorsi); else inAttesa.addAll(percorsi);
            });
        });
        return true;
    }

    private String nome(Uri u) {
        String n = null;
        if (ContentResolver.SCHEME_CONTENT.equals(u.getScheme())) {
            try (Cursor c = contesto.getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
                if (c != null && c.moveToFirst()) n = c.getString(0);
            } catch (Exception e) {
                // si ricava dall'indirizzo
            }
        }
        if (n == null || n.isEmpty()) n = u.getLastPathSegment();
        n = n == null || n.isEmpty() ? "Spartito" : n.substring(n.lastIndexOf('/') + 1);
        n = n.replaceAll("[\\\\/:*?\"<>|]", "_");
        if (n.lastIndexOf('.') <= 0) {
            String tipo = contesto.getContentResolver().getType(u);
            if ("application/pdf".equals(tipo)) n += ".pdf";
            else if (tipo != null && tipo.endsWith("xml")) n += ".musicxml";
        }
        return n;
    }

    private String copia(Uri u) {
        File dir = new File(contesto.getCacheDir(), "aperti");
        if (!dir.isDirectory() && !dir.mkdirs()) return null;
        File dest = new File(dir, nome(u));
        try (InputStream in = contesto.getContentResolver().openInputStream(u); OutputStream out = new FileOutputStream(dest)) {
            if (in == null) return null;
            byte[] b = new byte[65536];
            for (int n; (n = in.read(b)) > 0; ) out.write(b, 0, n);
            return dest.getPath();
        } catch (Exception e) {
            return null;
        }
    }
}
