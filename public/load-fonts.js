// Carrega o CSS do Google Fonts (Inter e IBM Plex Mono) sem bloquear a renderização inicial.
// Arquivo externo de propósito: o CSP do Studio não permite scripts nem handlers inline.
(function () {
  var href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;500;600&family=Inter:wght@300;400;600;800;900&display=swap';
  function load() {
    var link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }
  if (document.readyState === 'complete') load();
  else window.addEventListener('load', load, { once: true });
})();
