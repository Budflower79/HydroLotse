// EC durch Tausch korrigieren (seit 1.12.0): node tests/ectausch.test.js
const K = require('../js/kern.js'), Dk = require('../js/doktor.js'), M = require('../js/daten.js'), D = JSON.parse(JSON.stringify(M.DATEN || M)), { SALZE, REIHENFOLGE } = require('./kern.faelle');
D.salze = JSON.parse(JSON.stringify(SALZE)); D.reihenfolge = REIHENFOLGE.slice(); // Beispielsalze, die App selbst hat keine
D.wasser = Object.assign({}, D.ecBezug, { Fe: 0, Mn: 0 });
let n = 0, fehler = 0; const pruefe = (ok, t) => { n++; if (!ok) { fehler++; console.log('FEHLER: ' + t); } }, T = (ec, ziel = 1.85, liter = 30, ecWasser = 0.33) => K.ecTausch({ ec, ziel, liter, ecWasser }), nah = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
let t = T(2.2); pruefe(t.liter === 5.6 && nah(t.voll, 30 * 0.35 / 1.87) && t.hoch && t.schritte === 1 && !t.neu, 'Beispiel 30 L, 2,20 auf 1,85: ' + JSON.stringify(t));
t = T(1.55); pruefe(nah(t.voll, 30 * 0.3 / (2.775 - 1.55)) && !t.hoch && nah(t.ecNeu, 2.775), 'EC+: ' + JSON.stringify(t));
pruefe(nah(T(0.6, 0.9).ecNeu, 1.4), 'Obergrenze bei kleinem Ziel: Ziel + 0,5');
for (const x of [T(null), T(0), T(1.85), T(2, 0), T(2, 1.85, 0), T(NaN)]) pruefe(x === null, 'Ohne Angaben oder am Ziel: null');
// Hartes Wasser: nahe am Ziel oder darüber keine Menge, sondern weicheres Wasser. Keine Division durch null, nichts Negatives
for (const w of [0.02, 0.2, 0.37, 0.5, 0.85, 1.2, 2]) for (let ziel = 0.4; ziel < 2.4; ziel += 0.05) for (let ec = 0.1; ec < 3.6; ec += 0.05) { const x = T(ec, ziel, 24.7, w); if (!x) continue; const wo = `Wasser ${w}, Ziel ${ziel.toFixed(2)}, EC ${ec.toFixed(2)}: ` + JSON.stringify(x);
  pruefe([x.liter, x.danach, x.schritte].every(v => Number.isFinite(v) && v >= 0) && (x.voll === null || x.voll >= 0), 'Zahl unbrauchbar: ' + wo); pruefe(!x.hart || (x.neu && w >= ziel * 0.6 - 1e-9 && x.hoch), 'hart: ' + wo); pruefe(!(x.hoch && w >= ziel) || (x.neu && x.liter === 0), 'Wasser über dem Ziel: ' + wo); pruefe(x.hoch || !x.hart, 'EC+ und hart: ' + wo); }
pruefe(!T(3.4, 1.85, 24.7, 0.37).hart && T(3.4, 1.85, 24.7, 0.37).neu && T(1.6, 1.05, 24.7, 0.85).hart && T(1.4, 0.92, 24.7, 0.92).hart, 'Hart nur, wenn das Wasser der Grund ist');
pruefe(T(1.2, 0.3).neu && T(1.2, 0.3).liter === 0, 'Wasser salziger als das Ziel: neu ansetzen');
// Kontrolle durch Salzmengen (EC mal Liter) über viele Tanks
for (const liter of [6, 12.3, 24.7, 45, 120]) for (const ziel of [0.8, 1.2, 1.85, 2.3]) for (let ec = 0.4; ec <= 3.6; ec += 0.1) for (const w of [0.02, 0.33, 0.7]) {
  const x = T(ec, ziel, liter, w); if (!x || x.voll == null) continue; const wo = `${liter} L, EC ${ec.toFixed(1)}, Ziel ${ziel}, Wasser ${w}: ` + JSON.stringify(x);
  pruefe(nah((ec * (liter - x.voll) + x.ecNeu * x.voll) / liter, ziel, 1e-6), 'Volle Menge trifft das Ziel nicht: ' + wo);
  pruefe(nah(x.danach * liter, ec * (liter - x.liter) + x.ecNeu * x.liter, 1e-6), 'EC danach: ' + wo); pruefe(x.liter <= liter / 4 + 1e-9, 'Mehr als ein Viertel: ' + wo);
  pruefe(x.neu === x.voll > liter / 2 + 1e-9, 'Neuansatz: ' + wo); pruefe(x.hoch ? x.danach < ec + 1e-9 && x.danach > ziel - 0.06 * 6 / liter * 6 : x.danach > ec - 1e-9 && x.danach < ziel + 0.06 * 6 / liter * 6, 'Über das Ziel hinaus: ' + wo);
  if (!x.neu) { let e = ec, k = 0; while (Math.abs(e - ziel) >= 0.3 - 1e-9 && k < 12) { e = T(e, ziel, liter, w).danach; k++; } pruefe(Math.max(1, k) === x.schritte, `Schritte ${k}: ` + wo); }
}
// Rezept der Ersatzlösung: Nährstoffe im Tank gehen anteilig auf, Stärke stimmt
for (const phase of ['veg_frueh', 'bluete']) { const z = K.zielEC(D, phase, 'photo', 'normal', false), x = T(z - 0.4, z, 24.7), r = K.rezept(D, { phase, liter: x.liter, ecZiel: x.ecNeu, vorrat: {}, auswahl: {} });
  pruefe(nah(r.ec.gesamt, x.ecNeu, 0.03), `${phase}: Rezept hat EC ${r.ec.gesamt} statt ${x.ecNeu}`); pruefe(r.mengen.some(m => m.calcium) && r.mengen.every(m => (m.gramm || m.ml) > 0), phase + ': Mengen'); }
// Flockt die starke Lösung aus (seit 1.21.0), rechnet der Kern mit einer schwächeren: nie über krugMax, nie am oder unter dem Ziel
{ const g = e => K.ecTausch({ ec: 1.5, ziel: 1.85, liter: 24.7, ecWasser: 0.33, ecStark: e }), alt = T(1.5, 1.85, 24.7);
  pruefe(g(2.4).ecNeu === 2.4 && g(2.4).voll > alt.voll && g(2.4).liter <= 24.7 / 4, 'Schwächere Lösung: ' + JSON.stringify(g(2.4)));
  for (const e of [undefined, null, 1.85, 1.2, 9]) pruefe(JSON.stringify(g(e)) === JSON.stringify(alt), 'ecStark ' + e + ' ändert den Tausch');
  const d = Object.assign({}, D, { saeure: { typ: 'salpeter', konz: 60, zielPH: 5.8 } }), nur = ids => Object.fromEntries(D.salze.map(s => [s.id, ids.includes(s.id)])), r = (ec, v) => K.rezept(d, { phase: 'veg_frueh', liter: 6, ecZiel: ec, vorrat: nur(v), auswahl: {} });
  const v = ['voll_c', 'calcium', 'bittersalz']; pruefe(r(2.775, v).gips === true && r(1.85, v).gips === false, 'gips stimmt nicht');
  for (const x of [r(2.775, v), r(1.85, v)]) pruefe(x.gips === x.hinweise.some(h => /^Fällungsschutz/.test(h)), 'gips und Hinweis widersprechen sich'); }
// Ein Tausch beginnt einen neuen Abschnitt und ist keine Wirkung der Säure
const tag = (h, o) => Object.assign({ datum: new Date(Date.UTC(2026, 0, 1) + h * 36e5).toISOString(), art: 'Messung', h: 28 }, o);
for (const art of ['Tausch Wasser', 'Tausch Nährlösung']) {
  const l = [tag(0, { ec: 2.4, ph: 5.2 }), tag(24, { ec: 2.4, ph: 5.2 }), tag(25, { art, liter: 6, ec: 1.9, ph: 5.9 }), tag(50, { ec: 1.9, ph: 5.9 }), tag(74, { ec: 1.9, ph: 5.9 })], v = Dk.verlauf(l);
  pruefe(v.ec.art === 'static' && !v.ec.sprung && !Dk.verlauf(l.slice(0, 3)).ec.sprung && Dk.phVerlauf(l) === null, art + ' zählt als Schwankung');
  const m = [tag(0, { ph: 6.6 }), tag(1, { art: 'pH korrigiert', ml: 1 }), tag(1.2, { art, liter: 6, ph: 6.0 }), tag(2, { ph: 6.0 })], w = K.phWirkung(m, { richtung: -1, ziel: 5.8, jetzt: new Date(m[3].datum).getTime(), gabe: x => x.art === 'pH korrigiert' ? { r: -1, mmol: 0.1, ml: 1 } : null });
  pruefe(w.letzte === null && !w.offen, art + ' gilt als Wirkung der Säure'); pruefe(K.phUnveraendert(l, new Date(l[1].datum).getTime() + 1) === false, art + ': Literprobe gilt weiter');
}
console.log(`${n} Prüfungen, ${fehler} Fehler.`); process.exit(fehler ? 1 : 0);
