
// 0.19.1 : sur le site de test seulement, une erreur du jeu s'affiche en bas de l'écran (pour la signaler).
(function () {
  if (!/(^|\.)stagingbafifinance\.com$|^localhost$|^127\.0\.0\.1$/.test(location.hostname)) return;
  addEventListener('error', function (e) {
    var b = document.getElementById('diagErr');
    if (!b) { b = document.createElement('div'); b.id = 'diagErr'; b.setAttribute('role', 'alert');
      b.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#B3261E;color:#fff;font:600 13px/1.35 system-ui,sans-serif;padding:8px 10px;border-radius:10px;white-space:pre-wrap';
      (document.body || document.documentElement).appendChild(b); }
    var f = String(e.filename || '').split('/').pop().split('?')[0];
    b.textContent += 'Erreur : ' + e.message + (f ? ' (' + f + ' ligne ' + e.lineno + ')' : '') + '\n';
  });
})();
