import Cocoa
import FlutterMacOS

// Finestra principale di Musicalia su Mac: alla prima apertura occupa quasi tutto lo schermo
// (lasciando liberi Dock e barra dei menu); poi macOS ricorda misura e posizione scelte.
class MainFlutterWindow: NSWindow {
  override func awakeFromNib() {
    let flutterViewController = FlutterViewController()
    self.contentViewController = flutterViewController
    if !self.setFrameUsingName("MusicaliaFinestra") {
      if let schermo = (NSScreen.main ?? NSScreen.screens.first)?.visibleFrame {
        let r = schermo.insetBy(dx: schermo.width * 0.03, dy: schermo.height * 0.03)
        self.setFrame(r, display: true)
      }
    }
    self.setFrameAutosaveName("MusicaliaFinestra")
    self.minSize = NSSize(width: 760, height: 540)
    RegisterGeneratedPlugins(registry: flutterViewController)
    super.awakeFromNib()
  }
}
