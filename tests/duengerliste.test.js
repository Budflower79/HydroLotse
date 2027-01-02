// Düngerliste ab Werk und Stammlösungen: Aufbau, Grenzen, Sperren, geprüfte Werte, Suche.
// Aufruf: node tests/duengerliste.test.js
const fs = require('fs'), path = require('path'), vm = require('vm');
const L = require('../js/duengerliste.js');
const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const teil = (von, bis) => { const a = html.indexOf(von), b = html.indexOf(bis, a); if (a < 0 || b < 0) throw new Error('Nicht gefunden: ' + von); return html.slice(a, b); };
const { salzSauber } = vm.runInNewContext(`(() => { ${teil('const zahlOk =', '\n')} ${teil('const SALZ_WERTE =', 'function wgSauber')} return { salzSauber }; })()`);
let n = 0, fehler = 0;
const wahr = (ok, text) => { n++; if (!ok) { fehler++; console.log('FEHLER: ' + text); } };
const nah = (a, b, text, rel = 0.01) => wahr(Math.abs((a || 0) - b) <= Math.max(1e-6, b * rel), `${text}: ${a} statt ${b}`);
const KEYS = ['NO3', 'NH4', 'P', 'K', 'Ca', 'Mg', 'S', 'Fe', 'Mn', 'Zn', 'Cu', 'B', 'Mo'];
const alle = L.alle(), finde = name => alle.find(x => x.name === name);

wahr(alle.length === 74 && alle.filter(x => x.gesperrt).length === 6, 'Liste: ' + alle.length);
wahr(new Set(alle.map(x => x.id)).size === alle.length, 'Kennung doppelt');
wahr(new Set(alle.map(x => x.name.toLowerCase())).size === alle.length, 'Name doppelt');
for (const x of alle) {
  wahr(Array.from(x.name).length <= 40, x.name + ': Name zu lang');
  wahr(Object.entries(x.werte).every(([k, v]) => KEYS.includes(k) && v > 0 && v < 100), x.name + ': ungültiger Gehalt');
  wahr(!(x.gesperrt && x.geprueft) && !(x.offen && x.geprueft), x.name + ': geprüft und zugleich gesperrt oder offen');
  if (x.gesperrt) { wahr(typeof x.gesperrt === 'string', x.name + ': Grund fehlt'); continue; }
  if (x.offen) continue;
  const e = salzSauber(L.eintrag(x, x.typ === 'zink' ? 1 : null));
  wahr(!!e, x.name + ': fällt durch die Prüfung der App'); if (!e) continue;
  wahr(e.typ === x.typ && KEYS.every(k => (e.werte[k] || 0) === (x.werte[k] || 0)), x.name + ': Werte verändert');
  wahr((e.pruefen === true) === (!x.geprueft || !!x.unsicher), x.name + ': Vermerk zum Vergleichen falsch');
  wahr(JSON.stringify(e.unsicher || []) === JSON.stringify(x.unsicher || []), x.name + ': unsichere Nährstoffe verloren');
  wahr((e.fluessig === 'vol') === !x.fest, x.name + ': Form falsch');
}
wahr(alle.filter(x => x.geprueft).every(x => x.werte.NO3 !== undefined || x.werte.NH4 !== undefined || x.werte.K || x.werte.Mg || x.werte.Fe || x.werte.P || x.typ === 'zink'), 'geprüfter Eintrag ohne Hauptwert');

// Alle Dünger aus der Dünger-Datei stehen mit denselben Werten in der Liste
const vorlage = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'Dünger-Datei', 'tankpilot-duenger-vorlage.json'), 'utf8')).duenger;
wahr(vorlage.length === 10, 'Vorlage hat nicht 10 Dünger');
for (const v of vorlage) {
  const x = finde(v.name); wahr(!!x && x.geprueft, v.name + ' fehlt in der Liste'); if (!x) continue;
  KEYS.forEach(k => nah(x.werte[k], v.werte[k], `${v.name} ${k}`, 0));
  wahr(x.typ === v.typ && !!x.co3 === !!v.co3 && !!x.frageStaerke === !!v.gProL, v.name + ': Art oder Stammlösung');
}
wahr(alle.filter(x => x.frageStaerke).every(x => x.typ === 'eisen' || x.typ === 'zink' || x.co3) && L.eintrag(finde('Eisen-Lösung (Fe-EDTA)'), null).gProL === undefined, 'Stärke darf nie vorbelegt sein');
// Zink-Lösung (seit 1.15.0): nur Zink, nie ohne Stärke der Stammlösung
{
  const zi = finde('Zink-EDTA 15 % (FOLICIN-Zn)'), s = m => salzSauber(Object.assign({ id: 'x', name: 'Zink', typ: 'zink', angabe: 'oxid', werte: { Zn: 15 }, gProL: 1 }, m));
  wahr(!!zi && zi.typ === 'zink' && zi.werte.Zn === 15 && zi.frageStaerke === true && L.eintrag(zi, null).gProL === undefined && salzSauber(L.eintrag(zi, null)) === null, 'Zink-Lösung in der Liste');
  wahr(!!s({}) && s({ gProL: 0.5 }).gProL === 0.5 && !!s({ gProL: 10 }) && !s({ gProL: 0.4 }) && !s({ gProL: 11 }) && !s({ gProL: undefined }), 'Zink: Grenzen der Stammlösung');
  wahr(!s({ werte: { Zn: 4 } }) && !s({ werte: { Zn: 41 } }) && !s({ werte: { Fe: 5 } }) && !s({ werte: { Zn: 15, Fe: 5 } }), 'Zink: Gehalt');
  wahr(!!s({ gProL: undefined, fluessig: 'vol', werte: { Zn: 1 } }), 'Zink flüssig');
}

// Etikettwerte, von Hand aus den Datenblättern abgeschrieben (P₂O₅, K₂O, MgO, CaO)
const OX = { P: 0.4364, K: 0.8301, Mg: 0.6030, Ca: 0.7147 };
const etikett = { 'Hakaphos Soft Ultra': { NO3: 10, NH4: 8, P: 8, K: 18, Mg: 3 }, 'Hakaphos Basis 2': { NO3: 3, P: 6, K: 40, Mg: 4 }, 'Hakaphos Blau': { NO3: 4, NH4: 11, P: 10, K: 15, Mg: 2 },
  'Hakaphos Soft Novell': { NO3: 7.6, NH4: 3.4, P: 11, K: 30, Mg: 3 }, 'Kristalon Rot': { NO3: 10.1, NH4: 1.9, P: 12, K: 36, Mg: 1 }, 'Kristalon Scarlet': { NO3: 7.5, P: 12, K: 36, Mg: 4.5, Fe: 0.15 },
  'Peters Prof. Blossom Booster': { NO3: 5.2, NH4: 4.8, P: 30, K: 20, Mg: 2, Fe: 0.12, Mn: 0.06, Zn: 0.015, Cu: 0.015, B: 0.02, Mo: 0.01 },
  'Peters Prof. Combi-Sol': { NO3: 6, P: 18, K: 36, Mg: 3, Fe: 0.25, Mn: 0.06, Zn: 0.015, Cu: 0.015, B: 0.02, Mo: 0.01 },
  'Micromax WS TE-Mix': { Fe: 7.8, Mn: 2.6, Zn: 1.3, Cu: 0.5, B: 0.7, Mo: 0.32 } };
for (const [name, w] of Object.entries(etikett)) { const x = finde(name); wahr(!!x && x.geprueft, name + ' nicht geprüft'); for (const k in w) nah(x && x.werte[k], w[k] * (OX[k] || 1), `${name} ${k}`); }
nah(finde('Hakaphos Soft Spezial').werte.Fe, 0.15, 'Soft Spezial Eisen', 0);
for (const [k, v] of [['B', 0.03], ['Zn', 0.02], ['Mo', 0.005]]) nah(finde('Hakaphos Soft Spezial').werte[k], v, 'Soft Spezial ' + k, 0);

// Gesperrt, unsicher und unvollständig
for (const name of ['Mangan-EDTA 13 % (FOLICIN-Mn)', 'Kupfer-EDTA 15 % (FOLICIN-Cu)', 'Molybdän 39,6 % (FOLICIN-Mo)', 'Fetrilon Combi 1', 'Microfol Combi', 'FOLICIN-Mix']) wahr(finde(name) && !!finde(name).gesperrt, name + ' müsste gesperrt sein');
const unsicher = el => alle.filter(x => (x.unsicher || []).includes(el)).map(x => x.name);
wahr(alle.filter(x => x.unsicher).length === 27 && unsicher('S').length === 20 && unsicher('Fe').length === 6 && unsicher('Fe').every(x => x.startsWith('Poly-Feed')) && unsicher('NH4').join() === 'Poly-Feed Ballade,Solinure GTR' && unsicher('B').join() === 'FOLICIN-Mix', 'Unsichere Werte');
wahr(alle.every(x => (x.unsicher || []).every(k => !(x.werte[k] > 0))), 'Unsicherer Nährstoff hat trotzdem einen Wert');
wahr(finde('Poly-Feed Ballade').offen && finde('Poly-Feed Ballade').nGesamt === 12, 'Ballade: Stickstoffform ist nicht bekannt');
{ // Trägt der Nutzer den Wert nach, ist er nicht mehr unsicher; Unfug aus einer Datei fällt weg
  const x = L.eintrag(finde('Kristalon Gelb'), null);
  wahr(!salzSauber(Object.assign({}, x, { werte: Object.assign({}, x.werte, { S: 1 }) })).unsicher && !salzSauber(Object.assign({}, x, { unsicher: ['<b>', 7] })).unsicher, 'unsicher nach dem Nachtragen');
}
// Spurendünger, die wählbar sind, bleiben im Rezept unter den harten Grenzen
{
  const { D, K } = require('./laden');
  for (const x of alle.filter(x => x.typ === 'eisen' && !x.gesperrt)) for (const ph of Object.keys(D.phasen)) {
    const d = JSON.parse(JSON.stringify(D)); KEYS.forEach(k => d.salze.find(s => s.eisenLsg)[k] = x.werte[k] || 0);
    const ec = K.zielEC(d, ph, 'photo', 'normal'), r = K.rezept(d, { phase: ph, liter: 38, ecZiel: ec }), g = K.naehrGrenzen(d, ph, ec);
    for (const k of ['Fe', 'Mn', 'Zn', 'Cu', 'B', 'Mo']) if (g[k]) wahr(!(r.ist[k] > g[k].oben), `${x.name}/${ph}: ${k} ${r.ist[k]} über ${g[k].oben}`);
  }
}
// Suche
wahr(L.suche('hakaphos soft').length === 4 && L.suche('polyfeed').length === 6 && L.suche('yara').length === 12 && L.suche('  ').length === 0 && L.suche('gibtsnicht').length === 0, 'Suche');
wahr(L.suche('grün').length === 2 && L.suche('gruen').length === 2, 'Suche mit Umlaut');

// Stammlösungen
const calcinit = finde('Calcinit (Yara)'), g = name => L.stammGrenze(finde(name));
nah(L.stammGramm(100, 500), 50, '10 % in 500 ml', 0); nah(L.stammGramm(250, 2000), 500, '25 % in 2 L', 0);
wahr(L.stammGeht(L.eintrag(calcinit, null)) && !L.stammGeht({ werte: { Ca: 10, S: 5 } }) && !L.stammGeht({ werte: { Ca: 10, P: 5 } }) && !L.stammGeht({ fluessig: 'vol', werte: { K: 5 } }), 'Was als Stammlösung geht');
wahr(g('Kaliumnitrat') === 150 && g('Hakaphos Soft Elite') === 175 && g('Eisen-Lösung (Fe-EDTA)') === 50 && g('Calcinit (Yara)') === 500 && g('Kaliumsulfat (Haifa SOP Bio)') === 80, 'Löslichkeit');
console.log(`${n} Prüfungen, ${fehler} Fehler.`);
process.exit(fehler ? 1 : 0);
