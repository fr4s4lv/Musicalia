import Flutter
import UIKit
import UniformTypeIdentifiers

/// La cartella condivisa della sincronizzazione: una cartella scelta in File (iCloud Drive,
/// Google Drive, OneDrive, Dropbox…). L'app ne conserva un segnalibro e la legge e la scrive
/// con NSFileCoordinator, come si aspettano le app dei servizi cloud.
public class CartellaCondivisaPlugin: NSObject, FlutterPlugin, UIDocumentPickerDelegate {
  private static let chiave = "musicalia.sincronia.segnalibro"
  private var attesa: FlutterResult?

  public static func register(with registrar: FlutterPluginRegistrar) {
    let canale = FlutterMethodChannel(name: "musicalia/cartella_condivisa", binaryMessenger: registrar.messenger())
    let istanza = CartellaCondivisaPlugin()
    registrar.addMethodCallDelegate(istanza, channel: canale)
  }

  // ---- la cartella

  private static func cartella() -> URL? {
    guard let dati = UserDefaults.standard.data(forKey: chiave) else { return nil }
    var vecchio = false
    guard let url = try? URL(resolvingBookmarkData: dati, options: [], relativeTo: nil, bookmarkDataIsStale: &vecchio) else { return nil }
    if vecchio {
      let ok = url.startAccessingSecurityScopedResource()
      if let nuovo = try? url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil) {
        UserDefaults.standard.set(nuovo, forKey: chiave)
      }
      if ok { url.stopAccessingSecurityScopedResource() }
    }
    return url
  }

  private static func voce(_ radice: URL, _ rel: String) -> URL {
    var u = radice
    for parte in rel.split(separator: "/") where parte != ".." && parte != "." { u.appendPathComponent(String(parte)) }
    return u
  }

  private static func lettura(_ url: URL, _ corpo: (URL) throws -> Void) throws {
    try? FileManager.default.startDownloadingUbiquitousItem(at: url)
    var e1: NSError?
    var e2: Error?
    NSFileCoordinator().coordinate(readingItemAt: url, options: [], error: &e1) { u in
      do { try corpo(u) } catch { e2 = error }
    }
    if let e = e1 ?? e2 { throw e }
  }

  private static func scrittura(_ url: URL, eliminando: Bool = false, _ corpo: (URL) throws -> Void) throws {
    try FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
    var e1: NSError?
    var e2: Error?
    NSFileCoordinator().coordinate(writingItemAt: url, options: eliminando ? .forDeleting : .forReplacing, error: &e1) { u in
      do { try corpo(u) } catch { e2 = error }
    }
    if let e = e1 ?? e2 { throw e }
  }

  /// Esegue `corpo` con accesso alla cartella, fuori dal thread principale.
  private static func nellaCartella(_ result: @escaping FlutterResult, _ corpo: @escaping (URL) throws -> Any?) {
    DispatchQueue.global(qos: .utility).async {
      guard let radice = cartella() else {
        DispatchQueue.main.async { result(FlutterError(code: "nessuna", message: "Nessuna cartella condivisa", details: nil)) }
        return
      }
      let ok = radice.startAccessingSecurityScopedResource()
      defer { if ok { radice.stopAccessingSecurityScopedResource() } }
      do {
        let r = try corpo(radice)
        DispatchQueue.main.async { result(r) }
      } catch {
        DispatchQueue.main.async { result(FlutterError(code: "errore", message: error.localizedDescription, details: nil)) }
      }
    }
  }

  // ---- canale

  public func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    let a = call.arguments as? [String: Any] ?? [:]
    switch call.method {
    case "scegli":
      attesa = result
      let picker = UIDocumentPickerViewController(forOpeningContentTypes: [UTType.folder])
      picker.delegate = self
      picker.allowsMultipleSelection = false
      CartellaCondivisaPlugin.inCima()?.present(picker, animated: true)
    case "nome":
      result(CartellaCondivisaPlugin.cartella()?.lastPathComponent)
    case "scollega":
      UserDefaults.standard.removeObject(forKey: CartellaCondivisaPlugin.chiave)
      result(nil)
    case "elenca":
      let dir = a["dir"] as? String ?? ""
      CartellaCondivisaPlugin.nellaCartella(result) { radice in
        let url = CartellaCondivisaPlugin.voce(radice, dir)
        let chiavi: [URLResourceKey] = [.fileSizeKey, .contentModificationDateKey, .isDirectoryKey]
        let trovati = (try? FileManager.default.contentsOfDirectory(at: url, includingPropertiesForKeys: chiavi)) ?? []
        var voci: [[String: Any]] = []
        for f in trovati {
          var nome = f.lastPathComponent
          var locale = true
          if nome.hasPrefix("."), nome.hasSuffix(".icloud") {
            nome = String(nome.dropFirst().dropLast(7))
            locale = false
          } else if nome.hasPrefix(".") {
            continue
          }
          let v = try? f.resourceValues(forKeys: Set(chiavi))
          voci.append([
            "nome": nome,
            "dimensione": v?.fileSize ?? 0,
            "modificato": Int((v?.contentModificationDate?.timeIntervalSince1970 ?? 0) * 1000),
            "cartella": v?.isDirectory ?? false,
            "locale": locale,
          ])
        }
        return voci
      }
    case "scarica":
      let rel = a["rel"] as? String ?? ""
      let dest = URL(fileURLWithPath: a["dest"] as? String ?? "")
      CartellaCondivisaPlugin.nellaCartella(result) { radice in
        let url = CartellaCondivisaPlugin.voce(radice, rel)
        var trovato = false
        try CartellaCondivisaPlugin.lettura(url) { u in
          if FileManager.default.fileExists(atPath: u.path) {
            try? FileManager.default.removeItem(at: dest)
            try FileManager.default.createDirectory(at: dest.deletingLastPathComponent(), withIntermediateDirectories: true)
            try FileManager.default.copyItem(at: u, to: dest)
            trovato = true
          }
        }
        return trovato
      }
    case "carica":
      let rel = a["rel"] as? String ?? ""
      let src = URL(fileURLWithPath: a["src"] as? String ?? "")
      CartellaCondivisaPlugin.nellaCartella(result) { radice in
        let url = CartellaCondivisaPlugin.voce(radice, rel)
        try CartellaCondivisaPlugin.scrittura(url) { u in
          if FileManager.default.fileExists(atPath: u.path) { try FileManager.default.removeItem(at: u) }
          try FileManager.default.copyItem(at: src, to: u)
        }
        return nil
      }
    case "rimuovi":
      let rel = a["rel"] as? String ?? ""
      CartellaCondivisaPlugin.nellaCartella(result) { radice in
        let url = CartellaCondivisaPlugin.voce(radice, rel)
        if FileManager.default.fileExists(atPath: url.path) {
          try CartellaCondivisaPlugin.scrittura(url, eliminando: true) { u in try FileManager.default.removeItem(at: u) }
        }
        return nil
      }
    default:
      result(FlutterMethodNotImplemented)
    }
  }

  private static func inCima() -> UIViewController? {
    let finestre = UIApplication.shared.connectedScenes.compactMap { $0 as? UIWindowScene }.flatMap { $0.windows }
    var vc = (finestre.first { $0.isKeyWindow } ?? finestre.first)?.rootViewController
    while let p = vc?.presentedViewController { vc = p }
    return vc
  }

  // ---- scelta della cartella

  public func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
    guard let r = attesa else { return }
    attesa = nil
    guard let url = urls.first else { r(nil); return }
    let ok = url.startAccessingSecurityScopedResource()
    defer { if ok { url.stopAccessingSecurityScopedResource() } }
    do {
      let dati = try url.bookmarkData(options: [], includingResourceValuesForKeys: nil, relativeTo: nil)
      UserDefaults.standard.set(dati, forKey: CartellaCondivisaPlugin.chiave)
      r(url.lastPathComponent)
    } catch {
      r(FlutterError(code: "segnalibro", message: error.localizedDescription, details: nil))
    }
  }

  public func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
    attesa?(nil)
    attesa = nil
  }
}
