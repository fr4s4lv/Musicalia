package it.musicalia.midi_ingresso;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.pm.PackageManager;
import android.media.midi.MidiDevice;
import android.media.midi.MidiDeviceInfo;
import android.media.midi.MidiManager;
import android.media.midi.MidiOutputPort;
import android.media.midi.MidiReceiver;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

import io.flutter.embedding.engine.plugins.FlutterPlugin;
import io.flutter.embedding.engine.plugins.activity.ActivityAware;
import io.flutter.embedding.engine.plugins.activity.ActivityPluginBinding;
import io.flutter.plugin.common.MethodCall;
import io.flutter.plugin.common.MethodChannel;
import io.flutter.plugin.common.PluginRegistry;

/**
 * Note da una tastiera MIDI (USB o Bluetooth già collegata) e permesso del microfono,
 * i due modi di suonare negli esercizi di lettura.
 */
public class MidiIngressoPlugin implements FlutterPlugin, MethodChannel.MethodCallHandler, ActivityAware,
        PluginRegistry.RequestPermissionsResultListener {
    private static final int MICROFONO = 47301;

    private MethodChannel canale;
    private Context contesto;
    private MidiManager midi;
    private MidiManager.DeviceCallback ascolto;
    private ActivityPluginBinding legame;
    private final List<MethodChannel.Result> attesaMicrofono = new ArrayList<>();
    private final Map<Integer, MidiDevice> aperti = new HashMap<>();
    private final Handler principale = new Handler(Looper.getMainLooper());

    @Override
    public void onAttachedToEngine(FlutterPluginBinding b) {
        contesto = b.getApplicationContext();
        if (contesto.getPackageManager().hasSystemFeature(PackageManager.FEATURE_MIDI)) {
            midi = (MidiManager) contesto.getSystemService(Context.MIDI_SERVICE);
        }
        canale = new MethodChannel(b.getBinaryMessenger(), "musicalia/midi");
        canale.setMethodCallHandler(this);
    }

    @Override
    public void onDetachedFromEngine(FlutterPluginBinding b) {
        canale.setMethodCallHandler(null);
        if (midi != null && ascolto != null) midi.unregisterDeviceCallback(ascolto);
        for (MidiDevice d : aperti.values()) chiudi(d);
        aperti.clear();
    }

    @Override
    public void onAttachedToActivity(ActivityPluginBinding b) {
        legame = b;
        b.addRequestPermissionsResultListener(this);
    }

    @Override
    public void onDetachedFromActivity() {
        if (legame != null) legame.removeRequestPermissionsResultListener(this);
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
    public void onMethodCall(MethodCall call, MethodChannel.Result result) {
        switch (call.method) {
            case "avvia":
                avvia();
                result.success(dispositivi());
                break;
            case "dispositivi":
                result.success(dispositivi());
                break;
            case "microfono":
                microfono(result);
                break;
            default:
                result.notImplemented();
        }
    }

    // ---- MIDI

    @SuppressWarnings("deprecation")
    private MidiDeviceInfo[] elenco() {
        return midi == null ? new MidiDeviceInfo[0] : midi.getDevices();
    }

    private List<String> dispositivi() {
        List<String> nomi = new ArrayList<>();
        for (MidiDeviceInfo i : elenco()) {
            // le «uscite» di una tastiera sono le note che manda all'app
            if (i.getOutputPortCount() == 0) continue;
            Bundle p = i.getProperties();
            String n = p.getString(MidiDeviceInfo.PROPERTY_NAME);
            if (n == null) n = p.getString(MidiDeviceInfo.PROPERTY_PRODUCT);
            nomi.add(n == null ? "Tastiera MIDI" : n);
        }
        return nomi;
    }

    @SuppressWarnings("deprecation")
    private void avvia() {
        if (midi == null) return;
        if (ascolto == null) {
            ascolto = new MidiManager.DeviceCallback() {
                @Override public void onDeviceAdded(MidiDeviceInfo i) {
                    apri(i);
                }
                @Override public void onDeviceRemoved(MidiDeviceInfo i) {
                    MidiDevice d = aperti.remove(i.getId());
                    if (d != null) chiudi(d);
                }
            };
            midi.registerDeviceCallback(ascolto, principale);
        }
        for (MidiDeviceInfo i : elenco()) apri(i);
    }

    private void apri(final MidiDeviceInfo i) {
        if (i.getOutputPortCount() == 0 || aperti.containsKey(i.getId())) return;
        aperti.put(i.getId(), null); // apertura in corso
        midi.openDevice(i, d -> {
            if (d == null) {
                aperti.remove(i.getId());
                return;
            }
            if (!aperti.containsKey(i.getId())) {
                chiudi(d); // scollegata nel frattempo
                return;
            }
            aperti.put(i.getId(), d);
            for (MidiDeviceInfo.PortInfo p : i.getPorts()) {
                if (p.getType() != MidiDeviceInfo.PortInfo.TYPE_OUTPUT) continue;
                MidiOutputPort porta = d.openOutputPort(p.getPortNumber());
                if (porta != null) porta.connect(new Lettore());
            }
        }, principale);
    }

    private static void chiudi(MidiDevice d) {
        if (d == null) return;
        try {
            d.close();
        } catch (IOException e) {
            // già scollegata
        }
    }

    /** Interpreta i messaggi di una porta; ogni porta ricorda il proprio stato corrente. */
    private final class Lettore extends MidiReceiver {
        private int stato, primo = -1;

        @Override
        public void onSend(byte[] dati, int inizio, int quanti, long quando) {
            for (int k = inizio; k < inizio + quanti; k++) {
                int b = dati[k] & 0xFF;
                if (b >= 0xF8) continue; // orologio e simili: possono stare in mezzo agli altri
                if (b >= 0x80) {
                    stato = b >= 0xF0 ? 0 : b;
                    primo = -1;
                    continue;
                }
                int tipo = stato & 0xF0;
                if (tipo == 0 || tipo == 0xC0 || tipo == 0xD0) continue;
                if (primo < 0) {
                    primo = b;
                    continue;
                }
                int nota = primo;
                primo = -1;
                if (tipo == 0x90 || tipo == 0x80) {
                    final List<Integer> e = Arrays.asList(tipo == 0x90 && b > 0 ? 1 : 0, nota, b);
                    principale.post(() -> canale.invokeMethod("nota", e));
                }
            }
        }
    }

    // ---- microfono

    private boolean consentito() {
        return contesto.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    private void microfono(MethodChannel.Result result) {
        Activity a = legame == null ? null : legame.getActivity();
        if (consentito() || a == null) {
            result.success(consentito());
            return;
        }
        attesaMicrofono.add(result);
        if (attesaMicrofono.size() == 1) a.requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MICROFONO);
    }

    @Override
    public boolean onRequestPermissionsResult(int codice, String[] permessi, int[] esiti) {
        if (codice != MICROFONO) return false;
        for (MethodChannel.Result r : attesaMicrofono) r.success(consentito());
        attesaMicrofono.clear();
        return true;
    }
}
