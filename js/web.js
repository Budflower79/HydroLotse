// HydroLotse im Browser (seit 1.24.0): Betrieb ohne Internet, Dateien sichern, Zurück-Taste, Startbildschirm, zweiter Tab.
// In der Android-App (window.AndroidBruecke) macht das alles die Hülle, dort tut diese Datei nichts.
window.HydroLotseWeb = (() => {
  'use strict';
  const aktiv = () => !window.AndroidBruecke;
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/.test(navigator.userAgent);
  const alsApp = () => navigator.standalone === true || (!!window.matchMedia && matchMedia('(display-mode: standalone)').matches);

  // Datei sichern. Auf iPhone und iPad über „Teilen“ (dort „In Dateien sichern“), weil der Download vom Startbildschirm aus unzuverlässig ist,
  // sonst als normaler Download. Ergebnis: 'geteilt', 'geladen' oder 'abbruch'.
  async function dateiSichern(blob, name) {
    if (aktiv() && ios) {
      const datei = new File([blob], name, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [datei] })) {
        try { await navigator.share({ files: [datei] }); return 'geteilt'; } catch (e) { if (e && e.name === 'AbortError') return 'abbruch'; }
      }
    }
    const a = document.createElement('a'), url = URL.createObjectURL(blob);
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 6e4);
    return 'geladen';
  }

  // Den Browser bitten, die Daten nicht von selbst aufzuräumen. Fragt je nach Browser nach, deshalb erst nach der Einrichtung.
  let gebeten = false;
  async function behalten() {
    if (gebeten || !aktiv() || !navigator.storage || !navigator.storage.persist) return;
    gebeten = true; try { if (!(await navigator.storage.persisted())) await navigator.storage.persist(); } catch (e) {}
  }

  // Zurück-Taste und Zurück-Geste: erst in der App zurück, auf der Übersicht verlässt sie die Seite wie gewohnt.
  function zurueckAn(zurueck) {
    if (!aktiv()) return;
    const halt = () => { if (!(history.state && history.state.hydrolotse)) history.pushState({ hydrolotse: 1 }, ''); };
    document.addEventListener('click', halt);
    window.addEventListener('popstate', ev => { if (!(ev.state && ev.state.hydrolotse) && zurueck()) halt(); });
  }

  // Zwei offene Tabs: Hat ein anderer gespeichert, den neuen Stand übernehmen, sonst überschreibt der alte ihn.
  function andererTab(schluessel, neu) {
    if (aktiv()) window.addEventListener('storage', ev => { if (ev.key === schluessel && ev.newValue) neu(); });
  }

  // Chrome und Edge bieten das Installieren an
  let angebot = null;
  window.addEventListener('beforeinstallprompt', ev => { ev.preventDefault(); angebot = ev; window.dispatchEvent(new Event('hydrolotse-angebot')); });
  window.addEventListener('appinstalled', () => { angebot = null; window.dispatchEvent(new Event('hydrolotse-angebot')); });
  async function installieren() { const a = angebot; angebot = null; if (a) { a.prompt(); await a.userChoice; } }

  // Ohne Internet: sw.js legt alle Dateien der App im Browser ab. Nur über https, auf dem eigenen Rechner mit ?sw=1 zum Testen.
  if (aktiv() && 'serviceWorker' in navigator && (location.protocol === 'https:' || /[?&]sw=1/.test(location.search))) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(e => console.warn('Offline-Betrieb:', e)));
  }
  return { aktiv, ios, android, alsApp, dateiSichern, behalten, zurueckAn, andererTab, installieren, kannInstallieren: () => !!angebot };
})();
