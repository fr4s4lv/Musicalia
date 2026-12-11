import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';

import 'package:flutter/foundation.dart';
import 'package:nsd/nsd.dart' as nsd;
import 'package:path/path.dart' as p;
import 'package:path_provider/path_provider.dart';

import 'riconoscimento.dart';

/// Lettura dei PDF in rete: Musicalia su Mac o Windows fa da «lettore» per
/// iPhone e iPad collegati alla stessa rete di casa. Il computer si annuncia
/// con Bonjour e accetta solo richieste con il suo codice di abbinamento.
const tipoServizio = '_musicalia._tcp';
const portaServizio = 47318;
const _versioneProtocollo = 1;

Future<File> _fileImpostazioni() async {
  final d = await getApplicationSupportDirectory();
  final c = Directory(p.join(d.path, 'Musicalia'));
  if (!await c.exists()) await c.create(recursive: true);
  return File(p.join(c.path, 'rete.json'));
}

Future<Map<String, dynamic>> _leggiImpostazioni() async {
  try {
    final f = await _fileImpostazioni();
    if (await f.exists()) return jsonDecode(await f.readAsString()) as Map<String, dynamic>;
  } catch (_) {}
  return {};
}

Future<void> _scriviImpostazioni(Map<String, dynamic> m) async {
  try {
    await (await _fileImpostazioni()).writeAsString(jsonEncode(m));
  } catch (_) {}
}

String _codiceNuovo() => List.generate(6, (_) => Random.secure().nextInt(10)).join();

// ======================================================================
// Computer: servizio di lettura
// ======================================================================

class _Lavoro {
  _Lavoro(this.id, this.nome);
  final String id;
  final String nome;
  String stato = 'in corso'; // in corso | fatto | errore | annullato
  int fatte = 0, totali = 0;
  String messaggio = 'In attesa…';
  String? errore;
  String? risultato;
  final DateTime creato = DateTime.now();

  Map<String, dynamic> toJson() =>
      {'id': id, 'nome': nome, 'stato': stato, 'fatte': fatte, 'totali': totali, 'messaggio': messaggio, if (errore != null) 'errore': errore};
}

class ServizioLettura {
  ServizioLettura._();
  static final ServizioLettura istanza = ServizioLettura._();

  final attivo = ValueNotifier<bool>(false);
  final ultimaAttivita = ValueNotifier<String?>(null);
  String codice = '';
  String idComputer = '';
  HttpServer? _server;
  nsd.Registration? _annuncio;
  final Map<String, _Lavoro> _lavori = {};
  _Lavoro? _corrente;

  bool get disponibile => Riconoscimento.istanza.disponibile;

  String get nomeComputer {
    final n = Platform.localHostname.replaceAll(RegExp(r'\.local$'), '');
    return n.isEmpty ? 'Computer' : n;
  }

  /// All'avvio: riattiva il servizio se era acceso.
  Future<void> avvio() async {
    if (!disponibile) return;
    final m = await _leggiImpostazioni();
    codice = (m['codice'] as String?) ?? _codiceNuovo();
    idComputer = (m['id'] as String?) ?? List.generate(12, (_) => Random.secure().nextInt(16).toRadixString(16)).join();
    if (m['codice'] == null || m['id'] == null) await _salva(m['attivo'] == true);
    if (m['attivo'] == true) {
      try {
        await accendi();
      } catch (_) {}
    }
  }

  Future<void> _salva(bool acceso) => _scriviImpostazioni({'attivo': acceso, 'codice': codice, 'id': idComputer});

  Future<void> nuovoCodice() async {
    codice = _codiceNuovo();
    await _salva(attivo.value);
  }

  Future<void> accendi() async {
    if (_server != null) return;
    if (codice.isEmpty) await avvio();
    final s = await HttpServer.bind(InternetAddress.anyIPv4, portaServizio, shared: true);
    _server = s;
    s.listen(_gestisci, onError: (_) {});
    try {
      _annuncio = await nsd.register(nsd.Service(
        name: 'Musicalia su $nomeComputer',
        type: tipoServizio,
        port: portaServizio,
        txt: {'id': utf8.encode(idComputer), 'v': utf8.encode('$_versioneProtocollo')},
      ));
    } catch (_) {
      // senza Bonjour si può sempre inserire l'indirizzo a mano
    }
    attivo.value = true;
    await _salva(true);
  }

  Future<void> spegni() async {
    final a = _annuncio;
    _annuncio = null;
    if (a != null) {
      try {
        await nsd.unregister(a);
      } catch (_) {}
    }
    await _server?.close(force: true);
    _server = null;
    attivo.value = false;
    await _salva(false);
  }

  /// Indirizzi IPv4 del computer nella rete locale, da inserire a mano se serve.
  Future<List<String>> indirizzi() async {
    final out = <String>[];
    try {
      for (final i in await NetworkInterface.list(type: InternetAddressType.IPv4)) {
        for (final a in i.addresses) {
          if (!a.isLoopback && !a.address.startsWith('169.254')) out.add(a.address);
        }
      }
    } catch (_) {}
    return out;
  }

  Future<void> _rispondi(HttpRequest r, int codiceHttp, Object corpo, {String tipo = 'application/json; charset=utf-8'}) async {
    r.response.statusCode = codiceHttp;
    r.response.headers.set(HttpHeaders.contentTypeHeader, tipo);
    r.response.write(corpo is String ? corpo : jsonEncode(corpo));
    await r.response.close();
  }

  void _pulisci() {
    final limite = DateTime.now().subtract(const Duration(hours: 2));
    _lavori.removeWhere((_, l) => l.stato != 'in corso' && l.creato.isBefore(limite));
  }

  Future<void> _gestisci(HttpRequest r) async {
    try {
      final parti = r.uri.pathSegments;
      if (parti.isEmpty || parti.first != 'omr') return _rispondi(r, 404, {'errore': 'non trovato'});
      if (parti.length == 2 && parti[1] == 'info' && r.method == 'GET') {
        return _rispondi(r, 200, {'nome': nomeComputer, 'id': idComputer, 'versione': _versioneProtocollo, 'occupato': Riconoscimento.istanza.occupato});
      }
      if (r.headers.value('x-codice') != codice) {
        await Future<void>.delayed(const Duration(milliseconds: 600)); // rallenta i tentativi a caso
        return _rispondi(r, 403, {'errore': 'codice'});
      }
      _pulisci();
      // POST /omr/lavori  (corpo: il PDF)
      if (parti.length == 2 && parti[1] == 'lavori' && r.method == 'POST') {
        if (_corrente != null && _corrente!.stato == 'in corso' || Riconoscimento.istanza.occupato) {
          return _rispondi(r, 409, {'errore': 'Il computer sta già leggendo un altro spartito: riprovare tra poco.'});
        }
        final nome = Uri.decodeComponent(r.headers.value('x-nome') ?? 'Spartito');
        final dati = BytesBuilder(copy: false);
        await for (final pezzo in r) {
          dati.add(pezzo);
          if (dati.length > 200 * 1024 * 1024) return _rispondi(r, 413, {'errore': 'PDF troppo grande'});
        }
        final byte = dati.takeBytes();
        if (byte.length < 5 || String.fromCharCodes(byte.sublist(0, 5)) != '%PDF-') {
          return _rispondi(r, 400, {'errore': 'Il file non è un PDF.'});
        }
        final id = '${DateTime.now().millisecondsSinceEpoch}${Random().nextInt(1000)}';
        final lavoro = _Lavoro(id, nome);
        _lavori[id] = lavoro;
        _corrente = lavoro;
        unawaited(_esegui(lavoro, byte));
        return _rispondi(r, 200, lavoro.toJson());
      }
      if (parti.length >= 3 && parti[1] == 'lavori') {
        final l = _lavori[parti[2]];
        if (l == null) return _rispondi(r, 404, {'errore': 'Lettura non trovata (forse il computer è stato riavviato).'});
        if (parti.length == 3 && r.method == 'GET') return _rispondi(r, 200, l.toJson());
        if (parti.length == 3 && r.method == 'DELETE') {
          if (l.stato == 'in corso' && identical(l, _corrente)) Riconoscimento.istanza.annulla();
          l.stato = 'annullato';
          return _rispondi(r, 200, l.toJson());
        }
        if (parti.length == 4 && parti[3] == 'risultato' && r.method == 'GET') {
          if (l.risultato == null) return _rispondi(r, 409, {'errore': 'Lettura non ancora finita'});
          return _rispondi(r, 200, l.risultato!, tipo: 'application/vnd.recordare.musicxml+xml; charset=utf-8');
        }
      }
      return _rispondi(r, 404, {'errore': 'non trovato'});
    } catch (e) {
      try {
        await _rispondi(r, 500, {'errore': '$e'});
      } catch (_) {}
    }
  }

  Future<void> _esegui(_Lavoro l, Uint8List pdf) async {
    final tmp = await getTemporaryDirectory();
    final cartella = await Directory(p.join(tmp.path, 'musicalia-rete-${l.id}')).create(recursive: true);
    final nomeFile = l.nome.replaceAll(RegExp(r'[\\/:*?"<>|]'), '').trim();
    final file = File(p.join(cartella.path, '${nomeFile.isEmpty ? 'spartito' : nomeFile}.pdf'));
    ultimaAttivita.value = 'Lettura di «${l.nome}» per un altro dispositivo…';
    try {
      await file.writeAsBytes(pdf);
      final uscita = await Riconoscimento.istanza.leggi(file.path, (a) {
        l.fatte = a.fatte;
        l.totali = a.totali;
        l.messaggio = a.messaggio;
      });
      l.risultato = await uscita.readAsString();
      try {
        await uscita.parent.delete(recursive: true);
      } catch (_) {}
      if (l.stato == 'in corso') l.stato = 'fatto';
      ultimaAttivita.value = 'Letto «${l.nome}» per un altro dispositivo.';
    } catch (e) {
      if (l.stato == 'in corso') {
        l.stato = 'errore';
        l.errore = e is StateError ? e.message : '$e';
      }
      ultimaAttivita.value = null;
    } finally {
      try {
        await cartella.delete(recursive: true);
      } catch (_) {}
    }
  }
}

// ======================================================================
// iPhone e iPad: ricerca dei computer e invio dei PDF
// ======================================================================

class Lettore {
  Lettore({required this.nome, required this.indirizzo, required this.porta, this.id});
  final String nome;
  final String indirizzo;
  final int porta;
  final String? id;

  String get chiave => id ?? '$indirizzo:$porta';
}

class CodiceSbagliato implements Exception {}

class ClienteLettura {
  ClienteLettura._();
  static final ClienteLettura istanza = ClienteLettura._();

  final lettori = ValueNotifier<List<Lettore>>([]);
  nsd.Discovery? _ricerca;
  bool _avviata = false;

  /// Cerca i computer con Musicalia nella rete (Bonjour).
  Future<void> cerca() async {
    if (_ricerca != null || _avviata) return;
    _avviata = true;
    try {
      final d = await nsd.startDiscovery(tipoServizio, ipLookupType: nsd.IpLookupType.v4).timeout(const Duration(seconds: 10));
      _ricerca = d;
      void aggiorna() {
        final trovati = <Lettore>[];
        for (final s in d.services) {
          final ip = s.addresses?.isNotEmpty == true ? s.addresses!.first.address : s.host;
          if (ip == null || s.port == null) continue;
          final id = s.txt?['id'];
          trovati.add(Lettore(
            nome: (s.name ?? 'Computer').replaceFirst('Musicalia su ', ''),
            indirizzo: ip,
            porta: s.port!,
            id: id == null ? null : utf8.decode(id),
          ));
        }
        lettori.value = trovati;
      }

      d.addListener(aggiorna);
      aggiorna();
    } catch (_) {
      // senza Bonjour resta l'indirizzo a mano
      _avviata = false;
    }
  }

  Future<void> smetti() async {
    final d = _ricerca;
    _ricerca = null;
    if (d != null) {
      try {
        await nsd.stopDiscovery(d);
      } catch (_) {}
    }
  }

  Future<String?> codiceSalvato(Lettore l) async => ((await _leggiImpostazioni())['codici'] as Map?)?[l.chiave] as String?;

  Future<void> salvaCodice(Lettore l, String codice) async {
    final m = await _leggiImpostazioni();
    final codici = Map<String, dynamic>.from((m['codici'] as Map?) ?? {});
    codici[l.chiave] = codice;
    m['codici'] = codici;
    m['ultimo'] = {'indirizzo': l.indirizzo, 'porta': l.porta, 'nome': l.nome, 'id': l.id};
    await _scriviImpostazioni(m);
  }

  Future<Lettore?> ultimoUsato() async {
    final u = (await _leggiImpostazioni())['ultimo'] as Map?;
    if (u == null) return null;
    return Lettore(nome: u['nome'] as String? ?? 'Computer', indirizzo: u['indirizzo'] as String, porta: u['porta'] as int? ?? portaServizio, id: u['id'] as String?);
  }

  HttpClient _client() => HttpClient()..connectionTimeout = const Duration(seconds: 6);

  Future<Map<String, dynamic>> _json(HttpClientResponse r) async {
    final testo = await r.transform(utf8.decoder).join();
    if (r.statusCode == 403) throw CodiceSbagliato();
    Map<String, dynamic> j;
    try {
      j = jsonDecode(testo) as Map<String, dynamic>;
    } catch (_) {
      throw StateError('Risposta non valida dal computer.');
    }
    if (r.statusCode != 200) throw StateError(j['errore'] as String? ?? 'Errore ${r.statusCode}');
    return j;
  }

  /// Controlla che all'indirizzo risponda Musicalia; restituisce il lettore con nome e id.
  Future<Lettore> verifica(String indirizzo, [int porta = portaServizio]) async {
    final c = _client();
    try {
      final rq = await c.getUrl(Uri(scheme: 'http', host: indirizzo, port: porta, path: '/omr/info'));
      final j = await _json(await rq.close().timeout(const Duration(seconds: 8)));
      return Lettore(nome: j['nome'] as String? ?? 'Computer', indirizzo: indirizzo, porta: porta, id: j['id'] as String?);
    } on SocketException {
      throw StateError('Il computer non risponde. Controllare che Musicalia sia aperta e che la lettura per iPhone e iPad sia attiva.');
    } on TimeoutException {
      throw StateError('Il computer non risponde.');
    } finally {
      c.close(force: true);
    }
  }

  bool _annullato = false;
  String? _lavoroCorrente;
  Lettore? _lettoreCorrente;
  String? _codiceCorrente;

  Future<void> annulla() async {
    _annullato = true;
    final id = _lavoroCorrente, l = _lettoreCorrente, cod = _codiceCorrente;
    if (id == null || l == null || cod == null) return;
    final c = _client();
    try {
      final rq = await c.deleteUrl(Uri(scheme: 'http', host: l.indirizzo, port: l.porta, path: '/omr/lavori/$id'));
      rq.headers.set('x-codice', cod);
      await (await rq.close()).drain<void>();
    } catch (_) {
    } finally {
      c.close(force: true);
    }
  }

  /// Manda il PDF al computer, segue l'avanzamento e restituisce il MusicXML.
  Future<String> leggi(Lettore l, String codice, String pdf, void Function(Avanzamento) avanzamento) async {
    _annullato = false;
    _lettoreCorrente = l;
    _codiceCorrente = codice;
    final base = Uri(scheme: 'http', host: l.indirizzo, port: l.porta);
    final c = _client();
    try {
      avanzamento(const Avanzamento(0, 0, 'Invio del PDF al computer…'));
      final rq = await c.postUrl(base.replace(path: '/omr/lavori'));
      rq.headers.set('x-codice', codice);
      rq.headers.set('x-nome', Uri.encodeComponent(p.basenameWithoutExtension(pdf)));
      rq.headers.contentType = ContentType('application', 'pdf');
      await rq.addStream(File(pdf).openRead());
      final lavoro = await _json(await rq.close());
      final id = lavoro['id'] as String;
      _lavoroCorrente = id;
      var errori = 0;
      while (true) {
        if (_annullato) throw StateError('Lettura annullata.');
        await Future<void>.delayed(const Duration(milliseconds: 1200));
        Map<String, dynamic> j;
        try {
          final g = await c.getUrl(base.replace(path: '/omr/lavori/$id'));
          g.headers.set('x-codice', codice);
          j = await _json(await g.close().timeout(const Duration(seconds: 10)));
          errori = 0;
        } on CodiceSbagliato {
          rethrow;
        } on StateError {
          rethrow;
        } catch (_) {
          // rete momentaneamente assente (schermo bloccato, Wi-Fi): si riprova
          if (++errori > 60) throw StateError('Collegamento con il computer perso.');
          continue;
        }
        final stato = j['stato'] as String?;
        if (stato == 'in corso') {
          avanzamento(Avanzamento(j['fatte'] as int? ?? 0, j['totali'] as int? ?? 0, 'Sul computer: ${j['messaggio'] ?? ''}'));
          continue;
        }
        if (stato == 'errore') throw StateError(j['errore'] as String? ?? 'Riconoscimento non riuscito.');
        if (stato == 'annullato') throw StateError('Lettura annullata.');
        break;
      }
      avanzamento(const Avanzamento(1, 1, 'Ricezione dello spartito…'));
      final g = await c.getUrl(base.replace(path: '/omr/lavori/$id/risultato'));
      g.headers.set('x-codice', codice);
      final r = await g.close();
      final xml = await r.transform(utf8.decoder).join();
      if (r.statusCode != 200) throw StateError('Spartito non ricevuto (${r.statusCode}).');
      return xml;
    } on SocketException {
      throw StateError('Il computer non risponde. Controllare che Musicalia sia aperta e che la lettura per iPhone e iPad sia attiva.');
    } finally {
      _lavoroCorrente = null;
      c.close(force: true);
    }
  }
}
