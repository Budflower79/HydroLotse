// EC-Grenzen je Phase, Sorte und Stärke (seit 1.12.0): node tests/ecgrenzen.test.js
const K = require('../js/kern.js'), Dk = require('../js/doktor.js'), M = require('../js/daten.js'), D0 = JSON.parse(JSON.stringify(M.DATEN || M)), { WASSER } = require('./korrektur-hilfe.js');
D0.wasser = Object.assign({}, D0.ecBezug, { Fe: 0, Mn: 0 }); // Mit dem Bezugswasser gelten die Bänder unverschoben
let n = 0, fehler = 0; const pruefe = (ok, t) => { n++; if (!ok) { fehler++; console.log('FEHLER: ' + t); } }, nah = (a, b) => Math.abs(a - b) < 0.0051;
const mit = st => Object.assign({}, D0, { phasen: Object.assign({}, D0.phasen, { bluete_spaet: D0.abreife[st] }) });
// Photo, Normal: untere Grenze, Band, obere Grenze
for (const [ph, ...w] of [['keimling', 0.66, 0.75, 1, 1.1], ['jungpflanze', 0.95, 1.05, 1.35, 1.45], ['wuchsstart', 1.23, 1.38, 1.68, 1.83], ['veg_frueh', 1.6, 1.7, 2, 2.1], ['veg_spaet', 1.6, 1.75, 2.05, 2.2], ['bluete_frueh', 1.6, 1.75, 2.05, 2.2], ['bluete', 1.6, 1.75, 2.05, 2.2], ['bluete_spaet', 0.85, 0.9, 1.2, 1.25]]) {
  const g = K.ecGrenzen(D0, ph, 'photo', 'normal'); pruefe([g.unten, g.bandVon, g.bandBis, g.oben].every((x, i) => Math.abs(x - w[i]) < 1e-9), ph + ': ' + JSON.stringify(g)); }
// Alle Phasen samt Abreife A bis C, Sorten, Stärken: Formel, Reihenfolge, jede EC gehört zu genau einer Stufe
for (const st of ['A', 'B', 'C']) for (const ph of Object.keys(D0.phasen)) for (const typ of ['photo', 'auto']) for (const sk of Object.keys(D0.staerke)) for (const art of Object.keys(WASSER)) {
  const D = mit(st); D.wasser = Object.assign({}, D0.wasser, WASSER[art]); const wasser = D.wasser.ecGemessen;
  const p = D.phasen[ph], b = typ === 'auto' ? p.ecAuto : p.ecPhoto, f = D.staerke[sk], z = K.zielEC(D, ph, typ, sk, false), halb = (b[1] - b[0]) / 2 * f, dk = typ === 'auto' && p.deckelAuto ? p.deckelAuto : p.deckel, plus = z - Math.min((b[0] + b[1]) / 2 * f, dk), deckel = dk * Math.min(1, f) + plus, g = K.ecGrenzen(D, ph, typ, sk, z), boden = wasser + 0.05, wo = [st, ph, typ, sk, art].join(' ') + ' ' + JSON.stringify(g);
  pruefe(Math.abs(g.bandVon - (g.zuHart ? z - halb : Math.max(z - halb, boden))) < 0.0151 && Math.abs(g.bandBis - z - halb) < 0.0151 && Math.abs(g.oben - Math.max(z + halb, Math.min(z + 0.3, deckel))) < 0.0151, 'Formel: ' + wo);
  pruefe(g.unten <= g.bandVon && g.bandVon <= z && z < g.bandBis && g.bandBis <= g.oben && g.oben <= z + 0.3051, 'Reihenfolge: ' + wo);
  pruefe(g.zuHart ? g.unten === 0 && z < boden : g.unten >= wasser + 0.0499, 'Unter dem Wasser: ' + wo);
  const folge = ['tief', 'unter', 'gut', 'ueber', 'hoch']; let letzte = 0; for (let ec = 0; ec < 3.6; ec += 0.01) { const k = folge.indexOf(K.ecStufe(Math.round(ec * 100) / 100, g)); pruefe(k >= letzte, 'Stufen springen zurück: ' + wo); letzte = k; }
  pruefe(letzte === 4 && K.ecStufe(z, g) === 'gut' && K.ecStufe(g.bandVon, g) === 'gut' && K.ecStufe(g.bandBis, g) === 'gut' && (g.oben === g.bandBis || K.ecStufe(g.oben, g) === 'hoch') && (g.unten === g.bandVon || g.zuHart || K.ecStufe(g.unten, g) === 'tief'), 'Ränder: ' + wo);
  pruefe(Object.values(g).every(x => typeof x === 'boolean' || (Number.isFinite(x) && x >= 0)), 'Unbrauchbare Zahl: ' + wo);
  // Verschobenes Ziel behält die Abstände, nach unten nur bis knapp über das Wasser
  const v = K.ecGrenzen(D, ph, typ, sk, Math.round((z - 0.1) * 100) / 100); pruefe(nah(v.oben, g.oben - 0.1) && (nah(v.bandVon, g.bandVon - 0.1) || nah(v.bandVon, boden) || v.zuHart || g.bandVon === Math.round(boden * 100) / 100) && nah(v.bandBis, g.bandBis - 0.1), 'Verschoben: ' + wo + JSON.stringify(v));
  const s = K.ecSprungAb(g); pruefe(s >= 0.15 && s <= 0.3, 'Sprung ab ' + s);
  // Nachfüllen: ab der oberen Grenze nur Wasser, solange der Tank nicht fast leer ist
  const T = (ec, h) => K.topUp(Object.assign({}, D, { saeure: { typ: 'phosphor', konz: 75, zielPH: 5.8 } }), { phase: ph, typ, staerke: sk, hJetzt: h, ecJetzt: ec, vorrat: {}, auswahl: {}, nurArt: true });
  for (const ec of [g.oben + 0.01, g.oben + 0.2, 3]) pruefe(T(ec, 24).fall === 'A', `Nachfüllen über der Grenze, EC ${ec}: ` + wo);
}
// Schritte beim Tausch zählen bis in die Grenzen, Sprungschwelle im Verlauf, Empfehlung bei zu niedrigem pH, Doktor
const g = K.ecGrenzen(D0, 'keimling', 'photo', 'normal');
for (let ec = 1.1; ec < 1.6; ec += 0.05) { const t = K.ecTausch({ ec, ziel: g.ziel, oben: g.oben, unten: g.unten, ecWasser: 0.33, liter: 24.7 }); let e = ec, k = 0; while (e >= g.oben - 1e-9 && k < 12) { e = K.ecTausch({ ec: e, ziel: g.ziel, ecWasser: 0.33, liter: 24.7 }).danach; k++; } pruefe(t.schritte === Math.max(1, k), `Keimling EC ${ec}: ${t.schritte} statt ${k}`); }
const V = (l, s) => Dk.verlauf(l.map((ec, i) => ({ datum: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(), art: 'Messung', h: 28, ec })), s).ec;
pruefe(V([0.9, 1.15], K.ecSprungAb(g)).sprung && !V([0.9, 1.1], K.ecSprungAb(g)).sprung && !V([0.9, 1.15]).sprung && V([0.9, 1.15, 0.9], K.ecSprungAb(g)).letzter === 'static', 'Sprungschwelle beim Keimling');
pruefe(K.phHebenWahl({ ec: 1.12, zielEC: 0.88, oben: g.oben, lauge: true, tausch: true }) === 'tausch' && K.phHebenWahl({ ec: 1.05, zielEC: 0.88, oben: g.oben, lauge: true, tausch: true }) === 'lauge', 'pH-Weg');
const vm = u => Dk.vorMischen({ art: 'nach', ecNurWasser: 0.7, ecZiel: 0.88, ecUnten: u, verlauf: { ec: V([0.9, 1, 1.1]) }, tageSeitMessung: 0 }); pruefe(vm(0.66).nurWasser && !vm(0.75).nurWasser, 'Vor dem Mischen');
// Abreife: fallende EC hebt das Ziel nicht an
{ const r = K.topUp(D0, { phase: 'bluete_spaet', typ: 'photo', staerke: 'normal', hJetzt: 24, ecJetzt: 0.8, trendEc: 'falling', vorrat: {}, auswahl: {}, nurArt: true }); pruefe(r.ecZiel === 1.05, 'Abreife: ' + r.ecZiel); }
console.log(`${n} Prüfungen, ${fehler} Fehler.`); process.exit(fehler ? 1 : 0);
