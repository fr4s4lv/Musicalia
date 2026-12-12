import Cocoa
import FlutterMacOS

/// Riceve i file aperti con Musicalia dal Finder («Apri con», doppio clic, trascinamento sull'icona).
public class ApriFilePlugin: NSObject, FlutterPlugin, FlutterAppLifecycleDelegate {
  private var canale: FlutterMethodChannel?
  private var inAttesa: [String] = []
  private var pronto = false

  public static func register(with registrar: FlutterPluginRegistrar) {
    let istanza = ApriFilePlugin()
    let canale = FlutterMethodChannel(name: "musicalia/apri_file", binaryMessenger: registrar.messenger)
    istanza.canale = canale
    registrar.addMethodCallDelegate(istanza, channel: canale)
    registrar.addApplicationDelegate(istanza)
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

  @objc(handleOpenURLs:)
  public func handleOpen(_ urls: [URL]) -> Bool {
    let percorsi = urls.filter { $0.isFileURL }.map { $0.path }
    if percorsi.isEmpty { return false }
    if pronto, let c = canale { c.invokeMethod("file", arguments: percorsi) } else { inAttesa.append(contentsOf: percorsi) }
    return true
  }
}
