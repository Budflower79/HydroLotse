// Dünger-Datei: speichern, laden, Konflikte, kaputte und bösartige Dateien. Alle Dünger hier sind frei erfunden.
// Aufruf: node tests/duenger.test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const U = require('../js/duenger.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
// Die echte Prüfung aus index.html nehmen, nicht nachbauen
const teil = (von, bis) => { const a = html.indexOf(von), b = html.indexOf(bis, a); if (a < 0 || b < 0) throw new Error('Nicht gefunden: ' + von); return html.slice(a, b); };
const { salzSauber, esc } = vm.runInNewContext(`(() => { ${teil('const zahlOk =', '\n')} ${teil('const SALZ_WERTE =', 'function wgSauber')} ${teil('const esc =', '\n')} return { salzSauber, esc }; })()`);
let n = 0, fehler = 0;
const wahr = (ok, text) => { n++; if (!ok) { fehler++; console.log('FEHLER: ' + text); } };
const gleich = (a, b, text) => wahr(JSON.stringify(a) === JSON.stringify(b), `${text}: ${JSON.stringify(a)} statt ${JSON.stringify(b)}`);
let z = 0; const neueId = () => 'eigen_t' + (++z);
const datei = (duenger, mehr) => JSON.stringify(Object.assign({ art: U.ART, version: 1, duenger }, mehr));
const lies = t => U.lesen(t, salzSauber);

const MEINE = [
  { id: 'eigen_1', name: 'Pulver Eins', typ: 'voll', angabe: 'oxid', werte: { NO3: 8.123456789, NH4: 2, P: 5 * 0.4364, K: 20 * 0.8301, Mg: 1.2, S: 3, Fe: 0.12, Mo: 0.001 } },
  { id: 'eigen_2', name: 'Flasche Gew', typ: 'voll', angabe: 'element', werte: { NO3: 4.6, K: 2.6, Ca: 4.9 }, fluessig: 'gew', dichte: 1.18 },
  { id: 'eigen_3', name: 'Flasche Vol', typ: 'einzel', angabe: 'element', werte: { NO3: 2.6, Mg: 2.26 }, fluessig: 'vol' },
  { id: 'eigen_4', name: 'Eisen Stamm', typ: 'eisen', angabe: 'oxid', werte: { Fe: 6 }, gProL: 10 },
  { id: 'eigen_5', name: 'Pottasche', typ: 'einzel', angabe: 'element', werte: { K: 56 }, co3: true },
].map(salzSauber);
wahr(MEINE.every(Boolean), 'Beispieldünger gültig');

// Speichern und wieder laden
const text = U.schreiben(MEINE), roh = JSON.parse(text);
gleich(Object.keys(roh), ['art', 'version', 'duenger'], 'Nur Dünger in der Datei');
wahr(roh.duenger.every(x => Object.keys(x).every(k => ['name', 'typ', 'angabe', 'werte', 'fluessig', 'dichte', 'gProL', 'co3'].includes(k))), 'Keine Kennung und nichts Fremdes je Dünger');
const hin = lies(text);
gleich(hin.kaputt, [], 'Nichts übersprungen');
const frisch = U.anwenden([], U.planen(hin.liste, []), neueId);
gleich([frisch.neu, frisch.ersetzt], [5, 0], 'Alle neu');
gleich(frisch.liste.map(x => Object.assign({}, x, { id: 0 })), MEINE.map(x => Object.assign({}, x, { id: 0 })), 'Speichern und Laden ergibt genau dieselben Werte');
wahr(frisch.liste.every(x => /^eigen_t\d+$/.test(x.id)), 'Kennungen sind selbst erzeugt');
wahr(!lies('\ufeff' + text).fehler, 'Datei mit BOM');

// Doppelt: gleiche Werte
const doppelt = U.planen(hin.liste, MEINE);
wahr(doppelt.every(p => p.lage === 'gleich' && p.wahl === 'lassen'), 'Gleiche Dünger sind „schon vorhanden“ und nicht gewählt');
gleich(U.anwenden(MEINE, doppelt, neueId), { liste: MEINE, neu: 0, ersetzt: 0 }, 'Doppelte ändern nichts');
wahr(U.planen(lies(datei([Object.assign({}, roh.duenger[0], { name: '  pulver   EINS ' })])).liste, MEINE)[0].lage === 'gleich', 'Name ohne Rücksicht auf Groß/Klein und Leerraum');

// Gleicher Name, andere Werte
const anders = lies(datei([Object.assign({}, roh.duenger[1], { dichte: 1.25 }), { name: 'Ganz Neu', typ: 'einzel', angabe: 'element', werte: { NO3: 13, K: 38 } }]));
const vorher = JSON.stringify(MEINE), plan = U.planen(anders.liste, MEINE);
gleich(plan.map(p => [p.lage, p.wahl]), [['anders', 'lassen'], ['neu', 'nehmen']], 'Voreinstellung: meinen behalten');
gleich(U.anwenden(MEINE, plan, neueId).liste.slice(0, 5), MEINE, 'Behalten lässt vorhandene unverändert');
plan[0].wahl = 'ersetzen'; let e = U.anwenden(MEINE, plan, neueId);
gleich([e.neu, e.ersetzt, e.liste.length, e.liste[1].id, e.liste[1].dichte], [1, 1, 6, 'eigen_2', 1.25], 'Ersetzen behält die Kennung');
plan[0].wahl = 'zusatz'; e = U.anwenden(MEINE, plan, neueId);
gleich([e.neu, e.liste.length, e.liste[1].dichte, e.liste[5].name], [2, 7, 1.18, 'Flasche Gew (2)'], 'Beide behalten mit neuem Namen');
const lang = { id: 'x', name: 'L'.repeat(40), typ: 'einzel', angabe: 'element', werte: { K: 10 } }, langPlan = U.planen([Object.assign({}, lang, { werte: { K: 12 } })], [lang]); langPlan[0].wahl = 'zusatz';
wahr(U.anwenden([lang], langPlan, neueId).liste[1].name.length <= 40, 'Neuer Name bleibt kurz genug');
gleich(JSON.stringify(MEINE), vorher, 'Vorschau und Rechnung verändern die eigene Liste nie (Abbrechen ändert nichts)');

// Kaputte und falsche Dateien
for (const [t, wort] of [['', 'leer'], ['{"art":', 'beschädigt'], ['null', 'keine Dünger-Datei'], ['[]', 'keine Dünger-Datei'], ['{"art":"anderes","version":1,"duenger":[]}', 'keine Dünger-Datei'], [datei([]), 'kein Dünger'],
  [datei([roh.duenger[0]], { version: 2 }), 'anderen Fassung'], [JSON.stringify({ eimer: [{}], einst: {}, log: [] }), 'Sicherung'], [JSON.stringify({ eimer: [], einst: {}, log: Array(9000).fill('Beispieleintrag im Tagebuch') }), 'Sicherung'], [' '.repeat(U.MAX_ZEICHEN + 1) + text, 'zu groß'], [datei(Array(U.MAX_EINTRAEGE + 1).fill(roh.duenger[0])), 'zu viele'],
  [datei([null, 5, 'x', {}, { name: 'Leer', werte: {} }]), 'kein brauchbarer']]) { const f = lies(t); wahr(f.fehler && f.fehler.includes(wort) && !f.liste, `Falsche Datei (${wort}): ${JSON.stringify(f).slice(0, 120)}`); }
const teils = lies(datei([roh.duenger[0], { name: 'Zu viel', typ: 'voll', werte: { NO3: 90, K: 90 } }, { name: 'Minus', typ: 'voll', werte: { NO3: -3 } }, { name: 'Als Text', typ: 'voll', werte: { NO3: '8' } }, { name: 'Ohne Dichte', typ: 'voll', werte: { NO3: 5 }, fluessig: 'gew' },
  { name: 'Flockt', typ: 'einzel', werte: { Ca: 10, S: 10 }, gProL: 100 }, { name: 'Falsche Pottasche', typ: 'einzel', werte: { K: 30, NO3: 5 }, co3: true }, roh.duenger[0]]));
gleich([teils.liste.length, teils.kaputt.map(k => k.name)], [1, ['Zu viel', 'Minus', 'Als Text', 'Ohne Dichte', 'Flockt', 'Falsche Pottasche', 'Pulver Eins']], 'Ungültige werden mit Namen genannt und übersprungen');

// Bösartiger Text
const boese = lies(datei([{ id: '"><script>alert(1)</script>', name: '<img src=x onerror=alert(1)>\u202e\u0000\n"\'&', typ: '<b>', angabe: '<i>', werte: { K: 10, __proto__: { NO3: 1 }, '<x>': 5 }, extra: '<script>' }, { name: 'A'.repeat(5000), typ: 'einzel', werte: { K: 10 } }]));
gleich(Object.keys(boese.liste[0]).sort(), ['angabe', 'id', 'name', 'typ', 'werte'], 'Fremde Felder fallen weg');
gleich([boese.liste[0].typ, boese.liste[0].angabe, boese.liste[0].werte], ['einzel', 'oxid', { K: 10 }], 'Nur bekannte Arten und Werte');
wahr(!/[<>"']/.test(esc(boese.liste[0].name)) && !/[\u0000\u202e\n]/.test(boese.liste[0].name), 'Name wird maskiert, Steuerzeichen fallen weg');
wahr(boese.liste[1].name.length === 40, 'Name wird gekürzt');
wahr(U.anwenden([], U.planen(boese.liste, []), neueId).liste.every(x => /^eigen_t\d+$/.test(x.id)), 'Kennung aus der Datei wird nie übernommen');

// Höchstzahl
const viele = Array.from({ length: U.MAX_GESAMT }, (_, i) => Object.assign({}, MEINE[0], { id: 'v' + i, name: 'V' + i }));
wahr(!!U.anwenden(viele, U.planen(hin.liste, viele), neueId).fehler, 'Höchstzahl eigener Dünger');
// Kein Freischalttext mehr (seit 1.18.0)
wahr(!/freischaltPanel|Kein Abo|einen neuen Code|lebenslang/i.test(html), 'Freischalttext ist noch da');
console.log(`${n} Prüfungen, ${fehler} Fehler.`);
process.exit(fehler ? 1 : 0);
