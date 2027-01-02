// Design-Elemente in der Oberfläche (seit 3.14.3; Sensor-Raster und Mini-Pills fielen mit 3.20.0 weg):
// Stepper für die Einhand-Bedienung, Doppelsparkline (EC und pH) und die Glas-Leiste.
// Braucht Playwright mit Chromium; die App selbst bleibt ohne Abhängigkeiten.
//   node tests/design.ui.js
const { lauf } = require('./ui-hilfe');

lauf(async T => {
  const { p, pruefe, text, einrichten } = T;

  // Zwei Messungen mit EC, pH, Höhe und Wassertemperatur in den Tank legen
  async function messen(messungen) {
    await p.evaluate(m => {
      const z = JSON.parse(localStorage.getItem('tankpilot-zustand-v1'));
      const jetzt = Date.now();
      m.forEach((x, k) => z.log.push(Object.assign({ id: 'm' + k, eimer: 0, datum: new Date(jetzt - (m.length - k) * 10000).toISOString(), art: k ? 'Messung' : 'Neuansatz' }, x)));
      localStorage.setItem('tankpilot-zustand-v1', JSON.stringify(z));
    }, messungen);
    await p.reload(); await p.waitForTimeout(300);
  }

  // Mini-Pills und 2×2-Sensor-Raster sind seit 3.20.0 aus der Oberfläche entfernt (Übersichtskarte mit Diagramm statt Kacheln); in 3.20.7 auch aus dem Code.
  await einrichten();
  await messen([{ h: 12, liter: 5, ec: 2.6, ph: 4.9, wtemp: 24.5 }]);
  // Über den Kopf der Tankseite: Von dort kommt immer das Formular, auch mit frischer Messung
  await T.tankSeite(); await T.akt('oeffne', { i: 0 }, 300);

  // ---------- 4. Der Stepper verändert das Feld ----------
  await p.click('[data-act="gehe"][data-v="topup"]'); await p.waitForTimeout(300);
  {
    // Erst einen Wert eintragen, damit der Schritt von ihm ausgeht und die Rückkehr prüfbar ist
    await p.fill('#hj', '20');
    const vor = await p.inputValue('#hj');
    await p.click('[data-act="step"][data-id="hj"][data-d="0.5"]'); await p.waitForTimeout(200);
    const nach = await p.inputValue('#hj');
    pruefe(nach !== vor, `Stepper: Füllhöhe unverändert (${vor})`);
    pruefe(/^\d+,\d$/.test(nach), `Stepper: Füllhöhe falsch formatiert (${nach})`);
    pruefe(Math.abs(parseFloat(nach.replace(',', '.')) - 20.5) < 0.001, `Stepper: Füllhöhe springt nicht um 0,5 (${nach})`);
    // Ein Schritt zurück bringt genau den Ausgangswert (der Stepper schreibt ihn mit einer Nachkommastelle)
    await p.click('[data-act="step"][data-id="hj"][data-d="-0.5"]'); await p.waitForTimeout(200);
    const zurueck = await p.inputValue('#hj');
    pruefe(Math.abs(parseFloat(zurueck.replace(',', '.')) - 20) < 0.001, `Stepper: zurück geht nicht auf den Ausgangswert (${zurueck} statt 20)`);
    // Die EC lässt sich in 0,05-Schritten stellen
    await p.click('[data-act="step"][data-id="ecj"][data-d="0.05"]'); await p.waitForTimeout(200);
    const ec = await p.inputValue('#ecj');
    pruefe(/,\d\d$/.test(ec), `Stepper: EC falsch formatiert (${ec})`);
    // Und zurück auf 0,05 genau
    await p.click('[data-act="step"][data-id="ecj"][data-d="-0.05"]'); await p.waitForTimeout(200);
    const ec2 = await p.inputValue('#ecj');
    pruefe(ec2 !== ec, `Stepper: EC-Schritt zurück bringt nichts (${ec2})`);
    pruefe(/,\d\d$/.test(ec2), `Stepper: EC zurück falsch formatiert (${ec2})`);
  }

  // ---------- 5. Doppelsparkline: EC und pH im Tagebuch ----------
  await einrichten();
  await messen([
    { h: 25, liter: 20, ec: 1.30, ph: 5.9 },
    { h: 24, liter: 20, ec: 1.45, ph: 5.7 },
    { h: 23, liter: 20, ec: 1.60, ph: 5.4 },
  ]);
  await p.click('[data-act="tab"][data-v="verlauf"]'); await p.waitForTimeout(350);
  {
    const svgs = await p.$$eval('.kurve svg', l => l.length);
    pruefe(svgs === 2, `Doppelsparkline: ${svgs} Kurven statt 2 (EC und pH)`);
    const t = await text();
    pruefe(/pH-Verlauf/.test(t), 'Doppelsparkline: keine pH-Beschriftung');
    pruefe(/EC, letzte 3 Messungen/.test(t), 'Doppelsparkline: EC-Beschriftung fehlt');
  }

  // ---------- 6. Die Glas-Leiste ----------
  {
    const glas = await p.$eval('.nav', el => getComputedStyle(el).backdropFilter || getComputedStyle(el).webkitBackdropFilter);
    pruefe(/blur/.test(glas), `Glas-Leiste: kein Blur-Effekt (${glas})`);
  }

  // ---------- 7. Die neuen Elemente ändern die Rechnung nicht ----------
  {
    const t = await T.neuAnsetzen();
    pruefe(/\d,\d+ g\s+Calciumnitrat/.test(t), 'Rezept: Mengen fehlen (die Gestaltung hat die Rechnung verändert)');
  }

});
