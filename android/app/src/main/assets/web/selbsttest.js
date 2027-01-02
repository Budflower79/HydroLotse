(function () {
  'use strict';

  function laden(pfad) {
    return new Promise(function (ok, fehler) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', pfad, true);
      xhr.onload = function () { ok(xhr.responseText); };
      xhr.onerror = function () { fehler(new Error('Konnte ' + pfad + ' nicht laden')); };
      xhr.send();
    });
  }

  function nah(a, b, pfad, fehlerListe) {
    if (typeof a === 'number' && typeof b === 'number') {
      if (Math.abs(a - b) > 1e-4 + 1e-4 * Math.abs(b)) fehlerListe.push(pfad + ': ' + a + ' statt ' + b);
      return;
    }
    if (Array.isArray(b)) {
      if (!Array.isArray(a) || a.length !== b.length) { fehlerListe.push(pfad + ': andere Länge'); return; }
      if (Array.isArray(b[0])) {
        for (var i = 0; i < b[0].length; i++) {
          if (a[i][0] !== b[i][0]) { fehlerListe.push(pfad + ': andere Salze oder Reihenfolge'); return; }
        }
      }
      b.forEach(function (x, i) { nah(a[i], x, pfad + '[' + i + ']', fehlerListe); });
      return;
    }
    if (b && typeof b === 'object') {
      var ka = Object.keys(a || {}).sort(), kb = Object.keys(b).sort();
      if (ka.join('|') !== kb.join('|')) { fehlerListe.push(pfad + ': andere Felder'); return; }
      kb.forEach(function (k) { nah(a[k], b[k], pfad + '.' + k, fehlerListe); });
      return;
    }
    if (a !== b) fehlerListe.push(pfad + ': ' + a + ' statt ' + b);
  }

  function pruefen(ergebnisse, erwartet) {
    var fehlerListe = [], anzahl = 0;
    Object.keys(erwartet).forEach(function (gruppe) {
      var ist = ergebnisse[gruppe], soll = erwartet[gruppe];
      anzahl++;
      if (!ist) { fehlerListe.push(gruppe + ': fehlt ganz'); return; }
      Object.keys(soll).forEach(function (fall) {
        anzahl++;
        if (!(fall in ist)) { fehlerListe.push(gruppe + ' / ' + fall + ': fehlt'); return; }
        nah(ist[fall], soll[fall], gruppe + ' / ' + fall, fehlerListe);
      });
    });
    return { anzahl: anzahl, fehler: fehlerListe };
  }

  function laufen() {
    var ausgabe = document.getElementById('ausgabe');
    ausgabe.textContent = 'Prüfe …';
    Promise.all([laden('js/daten.js'), laden('js/kern.js'), laden('kern.faelle.js'), laden('kern-erwartet.json')])
      .then(function (teile) {
        var datenBlock = teile[0], kernBlock = teile[1], fallText = teile[2], erwartetText = teile[3];

        const lauf = function (code) {
          return new Function('module', 'root', code + '\nreturn module.exports;');
        };
        const datenModul = { exports: {} };
        lauf(datenBlock)(datenModul, {});
        const BASIS = datenModul.exports;
        const kernModul = { exports: {} };
        lauf(kernBlock)(kernModul, {});
        const K = kernModul.exports;
        if (!BASIS || !K || !K.rezept) throw new Error('Stammdaten oder Rechenkern ließen sich nicht laden');

        const faelle = lauf(fallText)({ exports: {} }, {});
        var ergebnisse = faelle(K, BASIS).ergebnisse();

        var ergebnis = pruefen(ergebnisse, JSON.parse(erwartetText));

        if (ergebnis.fehler.length === 0) {
          ausgabe.innerHTML = '<div class="ok">&#10003; Rechenkern stimmt</div>'
            + '<div class="klein">' + ergebnis.anzahl + ' Prüfungen, keine Abweichung.<br>'
            + 'Die App rechnet auf diesem Gerät genauso wie die Web-Version.</div>';
          window.TankPilotSelbsttest = { ok: true, anzahl: ergebnis.anzahl, fehler: [] };
        } else {
          ausgabe.innerHTML = '<div class="schlecht">&#10007; ' + ergebnis.fehler.length + ' Abweichung(en)</div>'
            + '<div class="klein">' + ergebnis.anzahl + ' Prüfungen.</div><ul class="klein">'
            + ergebnis.fehler.slice(0, 20).map(function (f) { return '<li>' + f + '</li>'; }).join('')
            + '</ul>';
          window.TankPilotSelbsttest = { ok: false, anzahl: ergebnis.anzahl, fehler: ergebnis.fehler };
        }
      })
      .catch(function (e) {
        ausgabe.innerHTML = '<div class="schlecht">Prüfung nicht möglich</div><div class="klein">' + e.message + '</div>';
        window.TankPilotSelbsttest = { ok: false, anzahl: 0, fehler: [e.message] };
      });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', laufen);
  else laufen();
})();
