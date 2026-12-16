// Musicalia — note da una tastiera MIDI con CoreMIDI (iPhone, iPad e Mac).
// Ogni nota premuta o rilasciata arriva a Dart con il metodo «nota» [on, numero, velocità].
import CoreMIDI
import Foundation
#if os(iOS)
import Flutter
#else
import FlutterMacOS
#endif

public class MidiIngressoPlugin: NSObject, FlutterPlugin {
  private var canale: FlutterMethodChannel?
  private var client = MIDIClientRef()
  private var porta = MIDIPortRef()

  public static func register(with registrar: FlutterPluginRegistrar) {
    #if os(iOS)
    let messenger = registrar.messenger()
    #else
    let messenger = registrar.messenger
    #endif
    let c = FlutterMethodChannel(name: "musicalia/midi", binaryMessenger: messenger)
    let istanza = MidiIngressoPlugin()
    istanza.canale = c
    registrar.addMethodCallDelegate(istanza, channel: c)
  }

  public func handle(_ call: FlutterMethodCall, result: @escaping FlutterResult) {
    switch call.method {
    case "avvia":
      avvia()
      result(dispositivi())
    case "dispositivi":
      result(dispositivi())
    default:
      result(FlutterMethodNotImplemented)
    }
  }

  private func avvia() {
    if client == 0 {
      MIDIClientCreateWithBlock("Musicalia" as CFString, &client) { [weak self] _ in
        // dispositivi collegati o scollegati
        DispatchQueue.main.async { self?.collega() }
      }
      MIDIInputPortCreateWithBlock(client, "Ingresso" as CFString, &porta) { [weak self] lista, _ in
        self?.ricevi(lista)
      }
    }
    collega()
  }

  private func collega() {
    guard porta != 0 else { return }
    for i in 0..<MIDIGetNumberOfSources() {
      MIDIPortConnectSource(porta, MIDIGetSource(i), nil)
    }
  }

  private func dispositivi() -> [String] {
    var nomi: [String] = []
    for i in 0..<MIDIGetNumberOfSources() {
      var nome: Unmanaged<CFString>?
      if MIDIObjectGetStringProperty(MIDIGetSource(i), kMIDIPropertyDisplayName, &nome) == noErr, let n = nome?.takeRetainedValue() {
        nomi.append(n as String)
      }
    }
    return nomi
  }

  private func ricevi(_ lista: UnsafePointer<MIDIPacketList>) {
    var eventi: [[Int]] = []
    var pacchetto = lista.pointee.packet
    for _ in 0..<lista.pointee.numPackets {
      let lunghezza = Int(pacchetto.length)
      let dati = withUnsafeBytes(of: pacchetto.data) { Array($0.prefix(min(lunghezza, 256))) }
      var stato: UInt8 = 0
      var i = 0
      while i < dati.count {
        let b = dati[i]
        if b & 0x80 != 0 {
          stato = b
          i += 1
          // messaggi di sistema: si saltano
          if b >= 0xF0 { stato = 0 }
          continue
        }
        let tipo = stato & 0xF0
        if (tipo == 0x90 || tipo == 0x80) && i + 1 < dati.count {
          let nota = Int(dati[i]), vel = Int(dati[i + 1])
          eventi.append([tipo == 0x90 && vel > 0 ? 1 : 0, nota, vel])
          i += 2
        } else if tipo == 0xC0 || tipo == 0xD0 {
          i += 1
        } else {
          i += 2
        }
      }
      pacchetto = MIDIPacketNext(&pacchetto).pointee
    }
    if eventi.isEmpty { return }
    DispatchQueue.main.async { [weak self] in
      for e in eventi { self?.canale?.invokeMethod("nota", arguments: e) }
    }
  }
}
