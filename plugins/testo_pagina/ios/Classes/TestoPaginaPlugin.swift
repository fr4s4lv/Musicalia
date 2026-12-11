import Flutter
import UIKit
import Vision

/// Legge le scritte di una pagina di spartito (titolo, autore, tempo, diciture)
/// con il riconoscimento del testo di iOS: senza rete e senza modelli aggiuntivi.
public class TestoPaginaPlugin: NSObject, FlutterPlugin {
  public static func register(with registrar: FlutterPluginRegistrar) {
    let canale = FlutterMethodChannel(name: "musicalia/testo_pagina", binaryMessenger: registrar.messenger())
    registrar.addMethodCallDelegate(TestoPaginaPlugin(), channel: canale)
  }

  public func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    guard call.method == "leggi",
          let a = call.arguments as? [String: Any],
          let percorso = a["percorso"] as? String else {
      result(FlutterMethodNotImplemented)
      return
    }
    DispatchQueue.global(qos: .userInitiated).async {
      guard let immagine = UIImage(contentsOfFile: percorso)?.cgImage else {
        DispatchQueue.main.async { result([]) }
        return
      }
      let larghezza = CGFloat(immagine.width), altezza = CGFloat(immagine.height)
      let richiesta = VNRecognizeTextRequest()
      richiesta.recognitionLevel = .accurate
      richiesta.usesLanguageCorrection = true
      richiesta.recognitionLanguages = ["it-IT", "en-US", "de-DE", "fr-FR", "es-ES"]
      richiesta.minimumTextHeight = 0.006
      var righe: [[String: Any]] = []
      do {
        try VNImageRequestHandler(cgImage: immagine, options: [:]).perform([richiesta])
        for o in richiesta.results ?? [] {
          guard let c = o.topCandidates(1).first else { continue }
          let b = o.boundingBox  // normalizzato, origine in basso a sinistra
          righe.append([
            "testo": c.string,
            "x": Double(b.minX * larghezza),
            "y": Double((1 - b.maxY) * altezza),
            "w": Double(b.width * larghezza),
            "h": Double(b.height * altezza),
            "fiducia": Double(c.confidence),
          ])
        }
      } catch {
        // senza testi lo spartito si legge lo stesso
      }
      DispatchQueue.main.async { result(righe) }
    }
  }
}
