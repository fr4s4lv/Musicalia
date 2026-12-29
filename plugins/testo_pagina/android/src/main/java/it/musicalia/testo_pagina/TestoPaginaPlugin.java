package it.musicalia.testo_pagina;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.os.Handler;
import android.os.Looper;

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
            Bitmap b = null;
            try {
                b = BitmapFactory.decodeFile(percorso);
            } catch (OutOfMemoryError e) {
                // senza testi lo spartito si legge lo stesso
            }
            final Bitmap pagina = b;
            principale.post(() -> {
                if (pagina == null) {
                    result.success(new ArrayList<>());
                    return;
                }
                l.process(InputImage.fromBitmap(pagina, 0)).addOnCompleteListener(t -> {
                    List<Map<String, Object>> righe = t.isSuccessful() ? righe(t.getResult()) : new ArrayList<>();
                    pagina.recycle();
                    result.success(righe);
                });
            });
        }).start();
    }

    private static List<Map<String, Object>> righe(Text testo) {
        List<Map<String, Object>> righe = new ArrayList<>();
        for (Text.TextBlock blocco : testo.getTextBlocks()) {
            for (Text.Line riga : blocco.getLines()) {
                Rect q = riga.getBoundingBox();
                if (q == null) continue;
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
