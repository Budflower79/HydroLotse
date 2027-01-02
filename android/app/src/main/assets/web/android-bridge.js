(function () {
  'use strict';

  function zurueck() {
    if (window.TankPilotApp && typeof window.TankPilotApp.zurueck === 'function') {
      try { return window.TankPilotApp.zurueck(); } catch (e) {  }
    }
    var knopf = document.querySelector('.zurueck[data-act="zurueck"]')
             || document.querySelector('[data-act="setupZurueck"]');
    if (knopf) { knopf.click(); return true; }
    return false;
  }

  var MARKER = '|NAME|';
  function holeDaten(url, name) {
    return new Promise(function (fertig) {
      try {
        var xhr = new XMLHttpRequest();
        xhr.open('GET', url, true);
        xhr.responseType = 'blob';
        xhr.onload = function () {
          var leser = new FileReader();
          leser.onload = function () {
            if (window.AndroidBruecke && window.AndroidBruecke.uebergeben) {
              window.AndroidBruecke.uebergeben(name + MARKER + String(leser.result));
            }
            fertig(true);
          };
          leser.onerror = function () { fertig(false); };
          leser.readAsDataURL(xhr.response);
        };
        xhr.onerror = function () { fertig(false); };
        xhr.send();
      } catch (e) {
        fertig(false);
      }
    });
  }

  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[download]');
    if (!a) return;
    ev.preventDefault();
    var name = a.getAttribute('download') || 'hydrolotse-datei';
    holeDaten(a.href, name);
  }, true);

  window.TankPilotApp = window.TankPilotApp || {};
  if (typeof window.TankPilotApp.zurueck !== 'function') window.TankPilotApp.zurueck = zurueck;
  window.TankPilotApp.holeDaten = holeDaten;
})();
