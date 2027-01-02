// Beobachtungsschnittstelle (seit 3.15.0): Die App merkt sich bei jeder Mischung, was sie an EC vorausgesagt
// hat, und stellt das neben die gemessene EC. Damit lässt sich später prüfen, welches EC-Modell besser ist.
// Braucht Playwright mit Chromium; die App selbst bleibt ohne Abhängigkeiten.
//   node tests/beobachtung.ui.js
const fs = require('fs'), path = require('path'), { lauf, WURZEL } = require('./ui-hilfe');

lauf(async T => {
  const { p, pruefe, text, zustand, beob, einrichten } = T;

  // Einen Neuansatz anlegen und die EC danach eintragen.
  let schritte = '', liter = 0;
  async function neuansatzUndMessen(ec) {
    // Unter der Mischanleitung stehen die Felder für die gemessenen Werte.
    await T.neuAnsetzen();
    schritte = await p.innerText('ol.schritte');
    liter = Number(/([\d,]+) L\s+im Tank/.exec(await text())[1].replace(',', '.'));
    await p.fill('#ec', String(ec));
    await p.fill('#ph', '5,8');
    await p.click('[data-act="eintragen"]');
    await p.waitForTimeout(500);
  }

  // ---------- 1. Ohne Messung gibt es keine Beobachtung ----------
  await einrichten();
  pruefe((await beob()).length === 0, 'Beobachtung: nach dem Einrichten darf noch nichts gespeichert sein');

  // ---------- 2. Nach einer Mischung mit Messung steht ein Eintrag drin ----------
  await neuansatzUndMessen(1.72);
  {
    const liste = await beob();
    pruefe(liste.length === 1, `Beobachtung: erwartet 1 Eintrag, gefunden ${liste.length}`);
    const e = liste[0] || {};
    pruefe(e.ecGemessen === 1.72, `Beobachtung: gemessene EC falsch (${e.ecGemessen})`);
    pruefe(e.ecErwartet != null && e.ecErwartet > 0, `Beobachtung: vorausgesagte EC fehlt (${e.ecErwartet})`);
    pruefe(e.wasserEc === 0.4, `Beobachtung: Wasser-EC falsch (${e.wasserEc})`);
    pruefe(e.salzIonen && Object.keys(e.salzIonen).length > 0, 'Beobachtung: die Ionen der Salze fehlen');
    pruefe(e.v === 2, 'Beobachtung: neue Einträge tragen nicht Fassung 2 (seit 1.17.2)');
    pruefe(!!e.datum, 'Beobachtung: das Datum fehlt');
    pruefe(!!e.name, 'Beobachtung: der Name der Mischung fehlt');
  }

  // ---------- 3. Die Ionen kommen aus den eigenen Düngern ----------
  {
    const e = (await beob())[0] || {};
    const ionen = e.salzIonen || {};
    // Der Neuansatz bringt einen Volldünger (Kalium, Phosphor, Magnesium), Calciumnitrat (Calcium) und Kaliumnitrat.
    pruefe(ionen.K > 0, 'Beobachtung: Kalium fehlt in den Ionen');
    pruefe(ionen.Ca > 0, 'Beobachtung: Calcium fehlt in den Ionen');
    pruefe(ionen.Mg > 0, 'Beobachtung: Magnesium fehlt in den Ionen');
    pruefe(ionen.NO3 > 0, 'Beobachtung: Nitrat fehlt in den Ionen');
    // Die Wasser-Ionen stehen getrennt, damit die Wasser-EC nicht doppelt gezählt wird.
    pruefe(!!e.wasserIonen, 'Beobachtung: die Ionen des Wassers fehlen');
    pruefe(e.wasserIonen.Ca !== e.salzIonen.Ca, 'Beobachtung: Wasser-Ionen und Salz-Ionen sind nicht getrennt');
    // Bis 1.17.1 stand hier „das Wasser bringt mehr Calcium als das Salz“. Das war falsch und verdeckte, dass die Salze zehnmal zu klein gespeichert
    // wurden. Wasser: 45 mg/L / 40,078 = 1,123 mmol/L. Die Salze rechnet Abschnitt 7 von Hand nach.
    pruefe(Math.abs(e.wasserIonen.Ca - 45 / 40.078) < 0.01, 'Beobachtung: Calcium des Wassers falsch (' + e.wasserIonen.Ca + ')');
  }

  // ---------- 4. Der Eintrag landet in den Einstellungen ----------
  {
    // Seit 1.6.0 heißt der Bereich „EC-Genauigkeit“ und zählt Neuansätze; Voraussage und Export stecken unter „Messdaten“
    await T.einstellungen('geraete');
    const t = await T.aufklappen('beobMehr'), erwartet = (await beob())[0].ecErwartet.toFixed(2).replace('.', ',');
    pruefe(/EC-Genauigkeit/.test(t), 'Beobachtung: der Bereich fehlt in den Einstellungen');
    pruefe(/1 von 4 Neuansätzen/.test(t), 'Beobachtung: die Zahl der Messungen wird nicht genannt');
    pruefe(t.includes(`Zuletzt vorausgesagt ${erwartet}, gemessen 1,72`), 'Beobachtung: die letzte Voraussage wird nicht oder falsch gezeigt');
    pruefe(/Als Datei speichern/.test(t) && await p.locator('[data-act="beobExport"]').isVisible(), 'Beobachtung: der Export-Knopf fehlt');
  }

  // ---------- 5. Export liefert eine Datei, die das Prüfwerkzeug lesen kann ----------
  {
    // Ein Nachfüll-Eintrag mit Messung kommt dazu: Er steht in der Anzeige, gehört aber nicht in die Datei
    // (gemessen wird im Tank, die Ionen sind nur die der Kanne; seit 3.15.2).
    await p.evaluate(() => {
      const l = JSON.parse(localStorage.getItem('tankpilot-beobachtung-v1'));
      const k = JSON.parse(JSON.stringify(l[l.length - 1]));
      k.art = 'TOP-UP Nährlösung'; k.name = 'TOP-UP Nährlösung – Leitungswasser'; k.ecGemessen = 1.11;
      l.push(k); localStorage.setItem('tankpilot-beobachtung-v1', JSON.stringify(l));
    });
    await T.neuLaden(); await T.einstellungen('geraete');
    const t = await T.aufklappen('beobMehr');
    pruefe(/gemessen 1,11/.test(t), 'Beobachtung: der Nachfüll-Eintrag fehlt in der Anzeige');
    pruefe(/1 von 4 Neuansätzen/.test(t), 'Beobachtung: eine Nachfüllung zählt fälschlich als Neuansatz');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="beobExport"]')]);
    const datei = JSON.parse(require('fs').readFileSync(await dl.path(), 'utf8'));
    pruefe(Array.isArray(datei) && datei.length === 1, 'Beobachtung: der Export enthält ' + (datei && datei.length) + ' statt 1 Eintrag (nur der Neuansatz gehört hinein)');
    pruefe(datei[0] && datei[0].ecGemessen === 1.72, 'Beobachtung: im Export fehlt die gemessene EC des Neuansatzes');
    pruefe(datei[0] && Object.keys(datei[0].ionenDirekt || {}).length > 0, 'Beobachtung: im Export fehlen die Ionen');
  }

  // ---------- 6. Löschen leert die Beobachtung, das Tagebuch bleibt ----------
  {
    // Der Dialog muss abgefangen werden, bevor geklickt wird – sonst blockiert das Fensterfenster.
    p.once('dialog', d => d.accept());
    await p.click('[data-act="beobWeg"]'); await p.waitForTimeout(400);
    pruefe((await beob()).length === 0, 'Beobachtung: nach dem Löschen ist noch etwas drin');
    pruefe((await zustand()).log.length >= 1, 'Beobachtung: das Löschen hat das Tagebuch mitgenommen');
  }

  // ---------- 7. Jede Dünger-Form und jede Säure von Hand nachgerechnet (seit 1.17.2) ----------
  // Prozent des Elements × Dünger je Liter Tank × 10 = mg/L, geteilt durch die Molmasse. Dünger je Liter aus der Mischanleitung:
  // Pulver: g / Liter. Stammlösung: ml × g/L der Stammlösung / 1000. Flüssig, Gewicht in Prozent: ml × Dichte. Flüssig, g je 100 ml: ml.
  // Säure je ml: Dichte × Anteil / Molmasse. Phosphorsäure 75 %: 1,579 × 0,75 / 98,0 = 12,08 mmol. Salpetersäure 60 %: 1,367 × 0,60 / 63,0 = 13,0.
  // Schwefelsäure 37 %: 1,277 × 0,37 / 98,08 = 4,82.
  const JE_ML = { phosphor: 12.08, salpeter: 13.0, schwefel: 4.82 }, NAME = { phosphor: 'Phosphorsäure', salpeter: 'Salpetersäure', schwefel: 'Schwefelsäure' };
  const { SALZE } = require('./kern.faelle'), aus = (id, mehr) => { const s = SALZE.find(x => x.id === id), werte = {}; for (const k of ['NO3', 'NH4', 'P', 'K', 'Ca', 'Mg', 'S', 'Fe', 'Mn', 'Zn', 'Cu', 'B', 'Mo']) if (s[k] > 0) werte[k] = s[k]; return Object.assign({ id, name: 'Test ' + id, typ: id === 'voll_b' ? 'voll' : 'einzel', angabe: 'element', werte }, mehr); };
  const FEST = [aus('voll_b'), aus('calcium'), aus('kno3'), aus('bittersalz')];
  // Dieselben Salze als Stammlösung, 200 bis 400 g/L
  const STAMM = [aus('voll_b'), aus('calcium', { gProL: 400 }), aus('kno3', { gProL: 200 }), aus('bittersalz', { gProL: 300 })];
  // Frei erfundene Flüssigdünger, gerundete Gehalte. Beim ersten nennt niemand den Schwefel sicher.
  const flGew = [{ id: 'fa', name: 'Test Flüssig A', typ: 'voll', angabe: 'element', fluessig: 'gew', dichte: 1.2, werte: { NO3: 3, NH4: 0.3, P: 1, K: 5, Mg: 0.5, Fe: 0.03, Mn: 0.01, B: 0.005, Zn: 0.004 }, unsicher: ['S'] }, { id: 'fc', name: 'Test Flüssig Ca', typ: 'einzel', angabe: 'element', fluessig: 'gew', dichte: 1.4, werte: { NO3: 8, Ca: 11 } }];
  const flVol = flGew.map(x => { const o = Object.assign({}, x, { fluessig: 'vol' }); delete o.dichte; return o; });
  const stand = (phase, vorrat, salze, alk) => ({ version: 3, geaendert: 1, eimer: [{ name: 'Tank 1', phase, typ: 'photo', staerke: 'normal' }], log: [], aufgaben: [], einst: { modus: process.env.TANKPILOT_MODUS || 'einsteiger', vorrat: {}, auswahl: {}, eigeneSalze: salze, haftung: true, profil: true, setup: true,
    wasser: { ecGemessen: 0.4, pH: 7.5, alkalitaet: alk == null ? 1.7 : alk, NO3: 0, NH4: 0, P: 0, K: 0, Ca: 45, Mg: 5, S: 13.4 },
    saeure: Object.assign({ typ: Object.keys(vorrat)[0], konz: { phosphor: 75, salpeter: 60, schwefel: 37 }[Object.keys(vorrat)[0]], zielPH: 5.8, vorrat, konzPhosphor: 75, konzSalpeter: 60, konzSchwefel: 37 }) } });
  const laden = async (z, b) => { await p.evaluate(([z, b]) => { localStorage.clear(); localStorage.setItem('tankpilot-zustand-v1', JSON.stringify(z)); if (b) localStorage.setItem('tankpilot-beobachtung-v1', JSON.stringify(b)); }, [z, b || null]); await T.neuLaden(); };
  const wert = m => m ? Number(m[1].replace(',', '.')) : 0;
  for (const [fall, phase, vorrat, salze, typ, alk] of [
    ['Pulver, Phosphorsäure', 'veg_frueh', { phosphor: true }, FEST, 'phosphor'], ['Pulver, Salpetersäure', 'veg_frueh', { salpeter: true }, FEST, 'salpeter'], ['Pulver, Schwefelsäure', 'veg_frueh', { schwefel: true }, FEST, 'schwefel'],
    ['Pulver, Phosphor- und Salpetersäure', 'bluete', { phosphor: true, salpeter: true }, FEST, 'gemischt'], ['Pulver, Phosphor- und Schwefelsäure', 'bluete', { phosphor: true, schwefel: true }, FEST, 'gemischt'],
    ['Wasser ohne Karbonat, keine Säure nötig', 'veg_frueh', { phosphor: true }, FEST, 'keine', 0], ['Stammlösungen', 'veg_frueh', { phosphor: true }, STAMM, 'phosphor'], ['Flüssig, Gewicht in Prozent', 'veg_frueh', { phosphor: true }, flGew, 'phosphor'], ['Flüssig, g je 100 ml', 'veg_frueh', { phosphor: true }, flVol, 'phosphor']]) {
    await laden(stand(phase, vorrat, salze, alk)); await neuansatzUndMessen('1,7');
    if (!(await beob()).length && await p.locator('[data-act="eintragen"]').count()) { await p.click('[data-act="eintragen"]'); await p.waitForTimeout(500); } // Rückfrage „weicht stark ab“ bestätigen
    const e = (await beob())[0]; if (!e) { pruefe(false, fall + ': kein Eintrag gespeichert'); continue; }
    const soll = { K: 0, Ca: 0, Mg: 0, NH4: 0, NO3: 0, SO4: 0 }, spiel = { K: 0, Ca: 0, Mg: 0, NH4: 0, NO3: 0, SO4: 0 }; let gefunden = 0;
    for (const s of salze) {
      const m = new RegExp('([\\d,]+) (g|ml)\\s+' + s.name + '(?![\\w])').exec(schritte); if (!m) continue; gefunden++;
      const jeEinheit = m[2] === 'g' ? 1 : s.fluessig === 'gew' ? s.dichte : s.fluessig === 'vol' ? 1 : s.gProL / 1000, gL = wert(m) * jeEinheit / liter;
      pruefe((m[2] === 'ml') === !!(s.fluessig || s.gProL), `${fall}: ${s.name} in ${m[2]}`);
      for (const [ion, el, mol] of [['K', 'K', 39.098], ['Ca', 'Ca', 40.078], ['Mg', 'Mg', 24.305], ['NH4', 'NH4', 14.007], ['NO3', 'NO3', 14.007], ['SO4', 'S', 32.06]]) { const f = (s.werte[el] || 0) * 10 / mol; soll[ion] += f * gL; spiel[ion] += f * 0.06 * jeEinheit / liter; }
    }
    pruefe(gefunden >= 2, `${fall}: Dünger in der Mischanleitung nicht gefunden (${gefunden})`);
    for (const ion of Object.keys(soll)) pruefe(Math.abs((e.salzIonen[ion] || 0) - soll[ion]) <= 0.01 * soll[ion] + spiel[ion] + 1e-6, `${fall}: ${ion} ${(e.salzIonen[ion] || 0).toFixed(3)} statt ${soll[ion].toFixed(3)} mmol/L`);
    pruefe(JSON.stringify(e.unsicher || null) === (salze[0].unsicher ? '["S"]' : 'null'), `${fall}: unbekannte Nährstoffe ${JSON.stringify(e.unsicher)}`);
    // Säure: erste Gabe plus Rest am Ende
    const rest = (/Rest der Säure \(ca\. ([^)]+)\)/.exec(schritte) || [])[1] || '', mmol = {}; let summe = 0;
    for (const t of Object.keys(vorrat)) {
      const ml = wert(new RegExp('([\\d,]+) ml\\s+' + NAME[t]).exec(schritte)) + wert((typ === 'gemischt' ? new RegExp('([\\d,]+) ml ' + NAME[t]) : /([\d,]+) ml/).exec(rest));
      mmol[t] = ml * JE_ML[t] / liter; summe += mmol[t];
    }
    if (typ === 'gemischt') pruefe(Array.isArray(e.saeureTeile) && e.saeureTeile.length === 2 && e.saeureTeile.every(t => mmol[t.typ] > 0 && Math.abs(t.mmol - mmol[t.typ]) <= 0.02 * mmol[t.typ] + 0.11 * JE_ML[t.typ] / liter), `${fall}: ${JSON.stringify(e.saeureTeile)} statt ${JSON.stringify(mmol)}`);
    else pruefe(!('saeureTeile' in e), fall + ': Teile bei nur einer Säure');
    pruefe(e.saeureTyp === typ && (typ === 'keine' ? e.saeureMmol === 0 && summe === 0 : summe > 0.5 && Math.abs(e.saeureMmol - summe) <= 0.1 * summe), `${fall}: ${e.saeureTyp} ${e.saeureMmol} statt ${typ} ${summe.toFixed(2)} mmol/L`);
  }

  // ---------- 8. Alte und neue Messungen gemischt: nichts wird gelöscht oder umgerechnet, in der Datei stehen die alten getrennt ----------
  {
    const alt = k => Object.assign({ datum: new Date(Date.now() - (9 - k) * 864e5).toISOString(), salzIonen: { K: 0.31, Ca: 0.25 }, wasserIonen: { Ca: 1.2 }, wasserEc: 0.33, saeureMmol: 0, saeureTyp: 'phosphor', pH: 5.8, ecErwartet: 1.5, ecGemessen: 1.62, name: 'alt ' + k, faktor: 1, art: 'Neuansatz' }, k % 2 ? { v: 1 } : {});
    const neu = k => Object.assign(alt(k), { v: 2, name: 'neu ' + k, salzIonen: { K: 3.1, Ca: 2.5 }, saeureMmol: 1.2 });
    const liste = [alt(0), alt(1), neu(2), alt(3), neu(4)];
    await laden(stand('veg_frueh', { phosphor: true }, FEST), liste);
    pruefe(JSON.stringify(await beob()) === JSON.stringify(liste), 'Gemischt: Einträge beim Start verändert');
    const zuApp = async () => { await T.einstellungen('geraete'); await T.aufklappen('beobMehr'); };
    await zuApp(); const t1 = await text();
    pruefe(/Bei 3 älteren Messungen sind Salz- und Säurewerte falsch gespeichert/.test(t1), 'Gemischt: der Hinweis auf alte Messungen fehlt');
    // Rechnung anpassen: (1,62 − 0,33) / (1,5 − 0,33) = 1,103, also etwa 10 % höher, aus allen fünf Neuansätzen
    pruefe(/letzten 5 Neuansätzen lag die EC im Schnitt etwa 10 % höher/.test(t1), 'Gemischt: die EC-Genauigkeit zählt alte und neue nicht zusammen');
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-act="beobExport"]')]), datei = await dl.path(), d = JSON.parse(fs.readFileSync(datei, 'utf8'));
    pruefe(d.map(x => x.name).join() === 'neu 2,neu 4,alt 0,alt 1,alt 3', 'Gemischt: Reihenfolge in der Datei: ' + d.map(x => x.name).join());
    pruefe(d.slice(0, 2).every(x => x.v === 2 && x.ionenDirekt.K === 3.1 && x.saeureMmol === 1.2 && !x.hinweis), 'Gemischt: neue Messungen falsch in der Datei');
    pruefe(d.slice(2).every(x => x.v === 1 && !('ionenDirekt' in x) && !('saeureMmol' in x) && x.hinweis === 'alte Fassung, Salz- und Säurewerte falsch' && x.alteWerte.salzIonen.K === 0.31 && x.ecGemessen === 1.62), 'Gemischt: alte Messungen nicht getrennt oder nicht gekennzeichnet');
    const kopie = path.join(fs.mkdtempSync(path.join(require('os').tmpdir(), 'beob-')), 'b.json'); fs.copyFileSync(datei, kopie);
    const aus = String(require('child_process').execFileSync(process.execPath, [path.join(WURZEL, 'tools', 'ec-modelle.js'), kopie]));
    pruefe(/3 Messungen übersprungen/.test(aus) && /neu 2/.test(aus) && !/alt \d/.test(aus), 'Gemischt: das Prüfwerkzeug rechnet mit alten Messungen');
    // Modell A von Hand: (3,1 + 2 × 2,5) × 0,108 = 0,875, dazu Wasser 0,33 und Säure 1,2 × 0,076 = 0,091, zusammen 1,296
    pruefe(/neu 2\s+1\.620\s+1\.296/.test(aus), 'Gemischt: das Prüfwerkzeug rechnet anders als von Hand:\n' + aus);
    // Anpassen und die Sicherung hin und zurück: v bleibt, Einträge ohne v bleiben ohne v
    await p.click('[data-act="ecAnpassen"]'); await p.waitForTimeout(300);
    pruefe((await p.evaluate(() => JSON.parse(localStorage.getItem('tankpilot-zustand-v1')).einst.ecFaktor)) === 1.1, 'Gemischt: Anpassen geht nicht');
    await T.einstellungen('app');
    const [sl] = await Promise.all([p.waitForEvent('download'), p.locator('[data-act="export"]').first().click()]), sicherung = kopie.replace('b.json', 's.json'); fs.copyFileSync(await sl.path(), sicherung);
    pruefe(JSON.stringify(JSON.parse(fs.readFileSync(sicherung, 'utf8')).beobachtung) === JSON.stringify(liste), 'Gemischt: Sicherung enthält andere Messungen');
    await laden(stand('veg_frueh', { phosphor: true }, FEST)); p.once('dialog', x => x.accept());
    await p.setInputFiles('#datei', sicherung); await p.waitForTimeout(500);
    pruefe(JSON.stringify(await beob()) === JSON.stringify(liste), 'Gemischt: nach dem Laden der Sicherung sind die Messungen verändert');
  }

  // ---------- 9. Eine Mischanleitung, die noch 1.17.1 gerechnet hat und nach dem Update gespeichert wird, zählt als alt ----------
  {
    await laden(stand('veg_frueh', { phosphor: true }, FEST));
    await T.neuAnsetzen();
    await p.locator('ol.schritte [data-act="haken"]').first().click().catch(() => {}); await p.waitForTimeout(200);
    if (!(await p.evaluate(() => { const a = JSON.parse(localStorage.getItem('tankpilot-anleitung-v1') || 'null'); if (!a) return false; delete a.anl.beob.v; delete a.anl.beob.saeureTeile; a.anl.beob.saeureMmol = 0; a.anl.beob.saeureTyp = 'phosphor'; localStorage.setItem('tankpilot-anleitung-v1', JSON.stringify(a)); return true; }))) pruefe(false, 'Alte Anleitung: nicht geparkt');
    await p.reload(); await p.waitForTimeout(400);
    await p.click('.nav [data-act="tankTab"][data-i="0"]'); await p.waitForTimeout(250);
    await p.locator('[data-act="anlFortsetzen"]').first().click({ timeout: 4000 }).catch(e => pruefe(false, 'Alte Anleitung: Knopf zum Weitermachen fehlt')); await p.waitForTimeout(300);
    await p.fill('#ec', '1,6'); await p.fill('#ph', '5,8'); await p.click('[data-act="eintragen"]'); await p.waitForTimeout(400);
    const e = (await beob())[0]; pruefe(e && e.v === 1, 'Alte Anleitung: der Eintrag trägt nicht die alte Fassung');
  }
});
