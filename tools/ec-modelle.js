// Prüfwerkzeug für die EC-Modelle (Arbeit zu Fassung 3.15.0, Punkt 3 der Liste).
//
// Frage: Welches EC-Modell sagt die gemessene EC am besten voraus?
//   A) das jetzige: Kationenladung mal 1,08
//   B) echte Ionenleitfähigkeit nach Kohlrausch (λ je Ion, Kationen UND Anionen)
//   C) B) mit Konzentrationskorrektur (Ionenpaarung)
//
// Zwei Wege, die Modelle zu prüfen:
//   1. Gegen Referenzlösungen mit publiziertem Leitwert. Das sind die Lösungen, mit denen
//      EC-Messgeräte kalibriert werden – die Werte stehen in jedem Handbuch.
//   2. Gegen eigene Messreihen (JSON-Datei als Argument). Das ist der Weg für die Praxisphase.
//
// Aufruf: node tools/ec-modelle.js [messreihe.json]
const fs = require('fs');
const path = require('path');

// ---------- Konstanten ----------
const MOL = {
  K: 39.098, Ca: 40.078, Mg: 24.305, N: 14.007, S: 32.06,
  NO3: 62.004, NH4: 18.039, Na: 22.990, Cl: 35.453, H: 1.008,
};
// Spezifische Ionenleitfähigkeiten λ nach Kohlrausch (S·cm²/mol) bei 25 °C, verdünnte Lösung.
// CRC Handbook of Chemistry and Physics (Eigenleitfähigkeit bei 25 °C);
// Wagner, "Die Messung der Leitfähigkeit der Elektrolyte" (1917); IUPAC (1972).
const LAMBDA = {
  K: 73.5, Ca: 59.5, Mg: 53.0, NH4: 73.5, Na: 50.1, Cl: 76.3,
  NO3: 71.4, SO4: 80.0, H: 349.6, OH: 198.6,
};
// Wertigkeit (Ladungszahl) der Ionen für die meq-Summe
const LADUNG = { K: 1, Ca: 2, Mg: 2, NH4: 1, Na: 1 };

// ---------- Modelle ----------
// Eingabe: Ionenmengen in mmol/L (als Ion, nicht als Ladung).
function modellA(ionen) {
  // Das jetzige Modell der App: Summe der Kationenladung, mal 1,08, geteilt durch 10.
  let meq = 0;
  for (const [ion, mmol] of Object.entries(ionen)) if (LADUNG[ion]) meq += mmol * LADUNG[ion];
  return { ec: 1.08 * meq / 10, name: 'A: Kationenladung ×1,08' };
}
function modellB(ionen) {
  // Echte Ionenleitfähigkeit nach Kohlrausch.
  // EC[mS/cm] = Σ λ_i [S·cm²/mol] × c_i [mmol/L] / 1000
  // (c wird von mol/L auf mol/cm³ umgerechnet, κ in S/cm, dann in mS/cm)
  let summe = 0;
  for (const [ion, mmol] of Object.entries(ionen)) {
    const lam = LAMBDA[ion];
    if (lam == null) continue;
    summe += lam * mmol;
  }
  return { ec: summe / 1000, name: 'B: Kohlrausch (echte λ)' };
}
function modellC(ionen) {
  // Kohlrausch mit Konzentrationskorrektur: bei endlicher Konzentration liegt die molare
  // Leitfähigkeit unter dem Grenzwert λ° (Ionenpaarung, erniedrigte Aktivität).
  // Korrektur nach Debye-Hückel-Onsager: Λ = Λ° − (A + B·Λ°)·√I
  // Für 1:1-Elektrolyte gilt A ≈ 60,3 und B ≈ 0,229 (Wagner 1917, in S·cm²/mol und
  // (S·cm²/mol)^(-1/2)·mol^(1/2)·L^(-1/2)). I ist die Ionenstärke in mol/L.
  const b = modellB(ionen);
  let meq = 0, summeLadung = 0;
  for (const [ion, mmol] of Object.entries(ionen)) {
    if (!LADUNG[ion]) continue;
    meq += mmol * LADUNG[ion];
    summeLadung += LAMBDA[ion] * mmol * LADUNG[ion];
  }
  const I = meq / 2 / 1000; // Ionenstärke in mol/L (einfache Näherung: halbe Kationensumme)
  const lamMittel = meq > 0 ? summeLadung / meq : 0; // λ je Äquivalent
  const A = 60.3, B = 0.229;
  const lam = Math.max(0, lamMittel - (A + B * lamMittel) * Math.sqrt(I));
  // Faktor auf den Leitwert anwenden: EC_neu = EC_alt × (λ_korrigiert / λ°)
  const faktor = lamMittel > 0 ? lam / lamMittel : 1;
  return { ec: b.ec * faktor, name: 'C: Kohlrausch + Korrektur' };
}
const MODELLE = [modellA, modellB, modellC];

// ---------- Ionen aus einer Mischung ----------
// ansatz: { wasser: {ecGemessen, Ca, Mg, SO4, Na, Cl, K, NO3, NH4}, salze: [{gehalt, gProL}],
//           saeureMmol, saeureTyp, pH } – bei zwei Säuren zusätzlich saeureTeile: [{ typ, mmol }]
// Die Gehalte der Salze sind Elementangaben in % (wie in DATEN.salze): NO3, NH4, P, K, Ca, Mg, S.
// Oder: ionenDirekt mit den Ionenmengen in mmol/L (das liefert die Beobachtung aus der App).
function ionenAus(ansatz) {
  const ionen = {};
  const add = (ion, mmol) => { ionen[ion] = (ionen[ion] || 0) + mmol; };
  // Direkt angegebene Ionen (für Referenzlösungen und für die Beobachtungsdaten der App)
  if (ansatz.ionenDirekt) for (const [ion, mmol] of Object.entries(ansatz.ionenDirekt)) add(ion, mmol);
  const w = ansatz.wasser || {};
  // Wasser: die Werte stehen als Element bzw. Ion in mg/L
  if (w.K != null) add('K', w.K / MOL.K);
  if (w.Ca != null) add('Ca', w.Ca / MOL.Ca);
  if (w.Mg != null) add('Mg', w.Mg / MOL.Mg);
  if (w.NO3 != null) add('NO3', w.NO3 / MOL.NO3);
  if (w.NH4 != null) add('NH4', w.NH4 / MOL.NH4);
  if (w.S != null || w.SO4 != null) add('SO4', (w.S != null ? w.S : w.SO4) / MOL.S); // 1 S je 1 SO4
  if (w.Na != null) add('Na', w.Na / MOL.Na);
  if (w.Cl != null) add('Cl', w.Cl / MOL.Cl);
  // Salze: Gehalt in % Element, Menge in g/L
  for (const s of ansatz.salze || []) {
    const g = s.gehalt || {}, proL = s.gProL / 100; // % -> Anteil, mal g/L -> mg/L
    if (g.K) add('K', g.K * proL * 10 / MOL.K);
    if (g.Ca) add('Ca', g.Ca * proL * 10 / MOL.Ca);
    if (g.Mg) add('Mg', g.Mg * proL * 10 / MOL.Mg);
    if (g.NH4) add('NH4', g.NH4 * proL * 10 / MOL.NH4);
    if (g.NO3) add('NO3', g.NO3 * proL * 10 / MOL.NO3);
    if (g.S) add('SO4', g.S * proL * 10 / MOL.S);
  }
  // Die Säure: sie liefert H+ und den zugehörigen Anionen
  for (const { typ, mmol: s } of ansatz.saeureTeile || [{ typ: ansatz.saeureTyp, mmol: ansatz.saeureMmol || 0 }]) {
    if (!(s > 0)) continue;
    if (typ === 'phosphor') {
      // H3PO4: bei Ziel-pH ist der Anteil HPO4²- = 1/(1+10^(7,2-pH)), sonst H2PO4-.
      const pH = ansatz.pH || 5.8;
      const anteilHPO4 = 1 / (1 + 10 ** (7.2 - pH));
      add('H', s * (1 + anteilHPO4));   // H+ und H2PO4- (je mol H3PO4 ein mol H+)
      add('HPO4', s * anteilHPO4);
      add('H2PO4', s * (1 - anteilHPO4));
    } else if (typ === 'schwefel') {
      add('H', s * 2); add('SO4', s);
    } else {
      add('H', s); add('NO3', s);
    }
  }
  return ionen;
}

// ---------- Auswertung ----------
function auswerten(reihen, kal) {
  const k = kal || { ecProMmolSaeure: 0.076 };
  const zeilen = [];
  for (const r of reihen) {
    // Die Säure zählt hier nur über saeureEc: Ihr H+ verbraucht das Hydrogencarbonat des Wassers und leitet nicht frei. Bis 1.17.1 stand
    // sie immer mit 0 in den Messdaten, deshalb fiel nicht auf, dass sie sonst doppelt gezählt würde.
    const ionen = ionenAus(Object.assign({}, r, { saeureMmol: 0, saeureTeile: null }));
    const wasserEc = (r.wasser && r.wasser.ecGemessen) || 0;
    const saeureEc = k.ecProMmolSaeure * (r.saeureMmol || 0);
    const z = { name: r.name, gemessen: r.ecGemessen, wasserEc, saeureEc, salzEc: {} };
    for (const mod of MODELLE) {
      const m = mod(ionen);
      const vorhersage = m.ec + wasserEc + saeureEc;
      z[mod.name] = vorhersage;
      z[mod.name + ' abw'] = vorhersage - r.ecGemessen;
      z[mod.name + ' abw%'] = (vorhersage - r.ecGemessen) / r.ecGemessen * 100;
    }
    zeilen.push(z);
  }
  return zeilen;
}

function ausgabe(zeilen, titel) {
  const namen = MODELLE.map(m => m.name);
  let out = (titel || '') + '\n\n';
  out += 'Mischung'.padEnd(30) + 'gemessen'.padStart(10) + namen.map(n => ('  ' + n).padStart(26)).join('') + '\n';
  out += '-'.repeat(30 + 10 + 26 * namen.length) + '\n';
  for (const z of zeilen) {
    const l = [z.name.slice(0, 29).padEnd(30), z.gemessen.toFixed(3).padStart(10)];
    for (const n of namen) {
      l.push((z[n].toFixed(3) + ' (' + (z[n + ' abw%'] >= 0 ? '+' : '') + z[n + ' abw%'].toFixed(1) + '%)').padStart(26));
    }
    out += l.join('') + '\n';
  }
  out += '\nGüte der Modelle:\n';
  for (const n of namen) {
    const mae = zeilen.reduce((s, z) => s + Math.abs(z[n + ' abw']), 0) / zeilen.length;
    const bias = zeilen.reduce((s, z) => s + z[n + ' abw'], 0) / zeilen.length;
    const rms = Math.sqrt(zeilen.reduce((s, z) => s + z[n + ' abw'] ** 2, 0) / zeilen.length);
    out += `  ${n.padEnd(30)} MAE ${mae.toFixed(4)}   Bias ${(bias >= 0 ? '+' : '') + bias.toFixed(4)}   RMSE ${rms.toFixed(4)}\n`;
  }
  return out;
}

// ---------- Referenzlösungen mit publiziertem Leitwert ----------
// Das sind die Lösungen, mit denen EC-Messgeräte kalibriert werden. Die Werte gelten für 25 °C.
// Quelle: Handbook of Chemistry and Physics, "Solutions of Conductivity"; die 1,413-mS-KCl-Lösung
// ist die Kalibrierlösung für EC-Messgeräte (Hanna, Milwaukee, etc.).
const REFERENZ = [
  // 0,01 mol/L KCl: 0,7455 g/L. K+ 0,01 mol/L, Cl- 0,01 mol/L
  { name: '0,01 M KCl', ecGemessen: 1.412, ionenDirekt: { K: 10, Cl: 10 } },
  // 0,01 mol/L NaCl: 0,5844 g/L. Na+ 0,01 mol/L, Cl- 0,01 mol/L
  { name: '0,01 M NaCl', ecGemessen: 1.185, ionenDirekt: { Na: 10, Cl: 10 } },
  // 0,001 mol/L KCl: 0,07455 g/L
  { name: '0,001 M KCl', ecGemessen: 0.150, ionenDirekt: { K: 1, Cl: 1 } },
];

// ---------- Ausgabe ----------
const datei = process.argv[2];
if (datei) {
  const gelesen = JSON.parse(fs.readFileSync(path.resolve(datei), 'utf8'));
  // Messungen bis 1.17.1 tragen falsche Salz- und Säurewerte (Salze ein Zehntel, Säure 0) und taugen nicht für den Modellvergleich.
  // Ganz alte Dateien haben noch gar kein v.
  const reihen = gelesen.filter(r => Number(r.v) >= 2), alt = gelesen.length - reihen.length;
  if (alt) process.stdout.write(`${alt} ${alt === 1 ? 'Messung' : 'Messungen'} übersprungen: alte Fassung, Salz- und Säurewerte falsch\n\n`);
  if (!reihen.length) { process.stdout.write('Keine auswertbaren Messungen.\n'); process.exit(0); }
  process.stdout.write(ausgabe(auswerten(reihen), 'Eigene Messreihen: ' + path.basename(datei)));
} else {
  process.stdout.write(ausgabe(auswerten(REFERENZ), 'Referenzlösungen (publizierte Leitwerte bei 25 °C)'));
}
