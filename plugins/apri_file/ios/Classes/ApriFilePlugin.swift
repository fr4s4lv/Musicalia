import Flutter
import UIKit

/// Riceve i file aperti con Musicalia (da File, Mail, Safari, «Condividi»…).
/// Funziona sia con il ciclo di vita a scene (Flutter recente) sia con quello classico:
/// i metodi delle scene sono esposti all'Objective-C e registrati solo se Flutter li supporta.
public class ApriFilePlugin: NSObject, FlutterPlugin {
  private var canale: FlutterMethodChannel?
  private var inAttesa: [String] = []
  private var pronto = false

  public static func register(with registrar: FlutterPluginRegistrar) {
    let istanza = ApriFilePlugin()
    let canale = FlutterMethodChannel(name: "musicalia/apri_file", binaryMessenger: registrar.messenger())
    istanza.canale = canale
    registrar.addMethodCallDelegate(istanza, channel: canale)
    registrar.addApplicationDelegate(istanza)
    let sel = NSSelectorFromString("addSceneDelegate:")
    if (registrar as AnyObject).responds(to: sel) {
      _ = (registrar as AnyObject).perform(sel, with: istanza)
    }
  }

  public func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    if call.method == "iniziali" {
      pronto = true
      result(inAttesa)
      inAttesa = []
    } else {
      result(FlutterMethodNotImplemented)
    }
  }

  /// Copia il file in una cartella dell'app (l'originale può stare in iCloud o in un'altra app).
  private func copia(_ url: URL) -> String? {
    guard url.isFileURL else { return nil }
    let accesso = url.startAccessingSecurityScopedResource()
    defer { if accesso { url.stopAccessingSecurityScopedResource() } }
    let dest = FileManager.default.temporaryDirectory.appendingPathComponent("aperti", isDirectory: true)
    try? FileManager.default.createDirectory(at: dest, withIntermediateDirectories: true)
    let destinazione = dest.appendingPathComponent(url.lastPathComponent)
    try? FileManager.default.removeItem(at: destinazione)
    var errore: NSError?
    var ok = false
    NSFileCoordinator().coordinate(readingItemAt: url, options: [.withoutChanges], error: &errore) { u in
      ok = (try? FileManager.default.copyItem(at: u, to: destinazione)) != nil
    }
    return ok ? destinazione.path : nil
  }

  private func ricevi(_ urls: [URL]) -> Bool {
    let percorsi = urls.compactMap { copia($0) }
    if percorsi.isEmpty { return false }
    if pronto, let c = canale {
      c.invokeMethod("file", arguments: percorsi)
    } else {
      inAttesa.append(contentsOf: percorsi)
    }
    return true
  }

  // ---- ciclo di vita classico

  public func application(_ application: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
    return ricevi([url])
  }

  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [AnyHashable: Any] = [:]) -> Bool {
    if let url = launchOptions[UIApplication.LaunchOptionsKey.url] as? URL { _ = ricevi([url]) }
    return true
  }

  // ---- ciclo di vita a scene

  @objc(scene:willConnectToSession:options:)
  public func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) -> Bool {
    _ = ricevi(connectionOptions.urlContexts.map { $0.url })
    return false
  }

  @objc(scene:openURLContexts:)
  public func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) -> Bool {
    return ricevi(URLContexts.map { $0.url })
  }
}
