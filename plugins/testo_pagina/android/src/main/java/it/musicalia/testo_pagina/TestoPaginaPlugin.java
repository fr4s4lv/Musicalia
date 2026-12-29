package it.musicalia.testo_pagina;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.os.Handler;
import android.os.Looper;

import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import io.flutter.embedding.engine.plugins.FlutterPlugin;
import io.flutter.plugin.common.MethodCall;
import io.flutter.plugin.common.MethodChannel;

/**
 * Legge le scritte di una pagina di spartito (titolo, autore, tempo, diciture) con ML Kit,
 * incluso nell'app: senza rete.
 */
public class TestoPaginaPlugin implements FlutterPlugin, MethodChannel.MethodCallHandler {
    private MethodChannel canale;
    private TextRecognizer lettore;
    private final Handler principale = new Handler(Looper.getMainLooper());

    @Override
    public void onAttachedToEngine(FlutterPluginBinding b) {
        canale = new MethodChannel(b.getBinaryMessenger(), "musicalia/testo_pagina");
        canale.setMethodCallHandler(this);
    }

    @Override
    public void onDetachedFromEngine(FlutterPluginBinding b) {
        canale.setMethodCallHandler(null);
        if (lettore != null) lettore.close();
        lettore = null;
    }

    @Override
    public void onMethodCall(MethodCall call, final MethodChannel.Result result) {
        final String percorso = call.argument("percorso");
        if (!"leggi".equals(call.method) || percorso == null) {
            result.notImplemented();
            return;
        }
        if (lettore == null) lettore = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        final TextRecognizer l = lettore;
        new Thread(() -> {
            final List<Map<String, Object>> righe = new ArrayList<>();
            Bitmap pagina = null;
            try {
                pagina = BitmapFactory.decodeFile(percorso);
                if (pagina != null) leggi(l, pagina, righe);
            } catch (Exception | OutOfMemoryError e) {
                // senza testi lo spartito si legge lo stesso
            } finally {
                if (pagina != null) pagina.recycle();
            }
            principale.post(() -> result.success(righe));
        }).start();
    }

    /**
     * La pagina intera è troppo grande per il lettore, che perde le scritte piccole e scambia le
     * note per lettere: si legge a fasce orizzontali sovrapposte. Una scritta vicina al bordo di una
     * fascia vale solo in quella in cui sta più al centro.
     */
    private static void leggi(TextRecognizer l, Bitmap pagina, List<Map<String, Object>> righe) throws Exception {
        final int alta = Math.max(200, pagina.getWidth() / 3), passo = alta * 3 / 4, bordo = (alta - passo) / 2;
        for (int y = 0; y < pagina.getHeight(); y += passo) {
            int h = Math.min(alta, pagina.getHeight() - y);
            if (h < 32) break;
            boolean prima = y == 0, ultima = y + passo >= pagina.getHeight();
            Bitmap fascia = Bitmap.createBitmap(pagina, 0, y, pagina.getWidth(), h);
            try {
                Text t = Tasks.await(l.process(InputImage.fromBitmap(fascia, 0)));
                for (Map<String, Object> r : righe(t)) {
                    double centro = (double) r.get("y") + (double) r.get("h") / 2;
                    if ((!prima && centro < bordo) || (!ultima && centro >= bordo + passo)) continue;
                    r.put("y", (double) r.get("y") + y);
                    righe.add(r);
                }
            } finally {
                if (fascia != pagina) fascia.recycle();
            }
        }
    }

    private static List<Map<String, Object>> righe(Text testo) {
        List<Map<String, Object>> righe = new ArrayList<>();
        for (Text.TextBlock blocco : testo.getTextBlocks()) {
            for (Text.Line riga : blocco.getLines()) {
                Rect q = riga.getBoundingBox();
                // sotto questa sicurezza sono quasi sempre gruppi di note presi per lettere
                if (q == null || riga.getConfidence() < 0.6f) continue;
                Map<String, Object> m = new HashMap<>();
                m.put("testo", riga.getText());
                m.put("x", (double) q.left);
                m.put("y", (double) q.top);
                m.put("w", (double) q.width());
                m.put("h", (double) q.height());
                m.put("fiducia", (double) riga.getConfidence());
                righe.add(m);
            }
        }
        return righe;
    }
}
