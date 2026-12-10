// Musicalia — mostra gli errori invece di una pagina vuota
(function () {
  function mostra(testo) {
    try {
      var box = document.getElementById('diagnosi-musicalia');
      if (!box) {
        box = document.createElement('div');
        box.id = 'diagnosi-musicalia';
        box.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:99999;background:#7A2338;color:#fff;' +
          'font:13px/1.4 -apple-system,Segoe UI,sans-serif;padding:12px 14px;border-radius:12px;white-space:pre-wrap;max-height:40vh;overflow:auto';
        (document.body || document.documentElement).appendChild(box);
      }
      box.textContent += (box.textContent ? '\n' : 'Errore nella pagina (riferirlo a Claude):\n') + testo;
      if (window.flutter_inappwebview && window.flutter_inappwebview.callHandler) window.flutter_inappwebview.callHandler('errore', testo);
    } catch (e) { /* niente */ }
  }
  window.mostraErrore = mostra;
  window.addEventListener('error', function (e) {
    mostra((e.message || 'errore') + (e.filename ? ' — ' + e.filename.split('/').pop() + ':' + e.lineno : ''));
  });
  window.addEventListener('unhandledrejection', function (e) {
    mostra('Promessa non gestita: ' + (e.reason && (e.reason.message || e.reason)));
  });
})();
