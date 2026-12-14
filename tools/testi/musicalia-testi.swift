// Musicalia — lettura delle scritte di una pagina di spartito sul Mac (Vision).
// Uso: musicalia-testi <immagine>
// Scrive sullo standard output {"larghezza", "altezza", "righe": [{"testo","x","y","w","h","fiducia"}]}
// in pixel dell'immagine, origine in alto a sinistra (come la versione per iPhone e iPad).
import AppKit
import Foundation
import Vision

func esci(_ oggetto: Any) -> Never {
  let dati = (try? JSONSerialization.data(withJSONObject: oggetto)) ?? Data("{}".utf8)
  FileHandle.standardOutput.write(dati)
  exit(0)
}

guard CommandLine.arguments.count > 1,
      let img = NSImage(contentsOfFile: CommandLine.arguments[1]),
      let immagine = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else {
  esci(["righe": []])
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
} catch {}
esci(["larghezza": Double(larghezza), "altezza": Double(altezza), "righe": righe])
