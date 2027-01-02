// Prüft den Download-Weg der Android-Hülle: Die Seite meldet ihre Daten an die App,
// die App schreibt sie in den Download-Ordner.
// Aufruf: node tests/download.ui.js
const path = require('path');
const { browserStarten } = require('./ui-hilfe');

const WURZEL = path.join(__dirname, '..');
const BRUECKE = path.join(WURZEL, 'android', 'app', 'src', 'main', 'assets', 'web', 'android-bridge.js');
const APP = path.join(WURZEL, 'android', 'app', 'build', 'generated', 'webApp', 'web', 'index.html');

(async () => {
  const browser = await browserStarten();
  const seite = await browser.newPage();
  const fehler = [];
  let pruefungen = 0;
  const wahr = (ok, text) => { pruefungen++; if (!ok) { fehler.push(text); console.log('FEHLER ' + text); } };

  await seite.goto('file:///' + APP.replace(/\\/g, '/'));
  await seite.addScriptTag({ path: BRUECKE });

  // ---- Die Brücke fängt Klicks auf <a download> ab ----
  const ergebnis = await seite.evaluate(async () => {
    const empfangen = [];
    window.AndroidBruecke = { uebergeben: d => empfangen.push(d) };
    // Ein Link wie ihn die App beim Sichern erzeugt
    const blob = new Blob([JSON.stringify({ test: 1 })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'tankpilot-sicherung-2026-10-28.json';
    document.body.appendChild(a);
    a.click();
    await new Promise(r => setTimeout(r, 800));
    return empfangen;
  });

  wahr(Array.isArray(ergebnis) && ergebnis.length === 1, 'Die Brücke hat keine Daten bekommen: ' + JSON.stringify(ergebnis));
  if (ergebnis && ergebnis.length) {
    const teile = ergebnis[0].split('|NAME|');
    wahr(teile.length === 2, 'Der Name ist nicht sauber getrennt: ' + ergebnis[0].slice(0, 60));
    const name = teile[0];
    const datenUrl = teile[1] || '';
    wahr(name === 'tankpilot-sicherung-2026-10-28.json', 'Falscher Name: ' + name);
    // Data-URL: data:<typ>[;base64],<daten>. base64 ist optional.
    wahr(/^data:[^,]*;base64,/.test(datenUrl) || /^data:[^,]*,/.test(datenUrl), 'Kein Data-URL: ' + datenUrl.slice(0, 40));
    // Der Inhalt muss wieder auslesbar sein
    const comma = datenUrl.indexOf(',');
    const rohdaten = datenUrl.slice(comma + 1);
    const wieder = datenUrl.indexOf(';base64') >= 0
      ? Buffer.from(rohdaten, 'base64').toString('utf8')
      : decodeURIComponent(rohdaten);
    wahr(JSON.parse(wieder).test === 1, 'Der Inhalt stimmt nicht: ' + wieder);
    console.log('Download übergeben: ' + name + ' (' + wieder.length + ' Zeichen, base64: ' + (datenUrl.indexOf(';base64') >= 0) + ')');
  }

  // ---- Die Zurück-Funktion der App muss antworten ----
  const zurueckTyp = await seite.evaluate(() => typeof (window.TankPilotApp && window.TankPilotApp.zurueck));
  wahr(zurueckTyp === 'function', 'window.TankPilotApp.zurueck fehlt');

  await browser.close();
  console.log(`${pruefungen} Prüfungen, ${fehler.length} Fehler.`);
  process.exit(fehler.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
