// Düngerliste ab Werk und Umrechnen auf Stammlösungen in der Oberfläche.
// Aufruf: node tests/duengerliste.ui.js
const { lauf } = require('./ui-hilfe');
const BILD = process.env.TANKPILOT_BILDER;
lauf(async T => {
  const { p } = T, bild = async name => { if (BILD) await p.screenshot({ path: `${BILD}/${name}.png`, fullPage: true }); };
  const salze = async () => (await T.zustand()).einst.eigeneSalze, wahl = id => T.akt('klWahl', { id: 'liste_' + id }, 200);
  const an = id => p.getAttribute(`[data-act="klWahl"][data-id="liste_${id}"]`, 'aria-checked');
  const suche = async t => { await p.click('#kl_suche'); await p.fill('#kl_suche', ''); await p.type('#kl_suche', t); await p.waitForTimeout(100); };
  // Einrichtung nur mit der Liste
  await T.leer(); await T.weiter(); await T.wasserEintragen(); await T.weiter();
  await T.saeureEintragen(); await T.akt('haftung'); await T.weiter();
  T.pruefe((await salze()).length === 0, 'Ab Werk darf kein Dünger eingetragen sein');
  await T.akt('klAuf', {}, 250); await bild('1-liste');
  T.pruefe(await p.locator('#dListe [aria-checked="true"]').count() === 0, 'Ab Werk ist etwas eingeschaltet');
  T.pruefe(!(await p.locator('[data-act="neuSalz"]').count()), 'In der Liste steht noch das Formular');
  await suche('hakaphos soft');
  T.pruefe(await p.locator('#klTreffer [data-act="klWahl"]').count() === 4, 'Suche nach Hakaphos Soft');
  T.pruefe(await p.evaluate(() => document.activeElement.id) === 'kl_suche', 'Suchfeld verliert beim Tippen den Fokus');
  await wahl('hakaphos_soft_elite');
  T.pruefe(await an('hakaphos_soft_elite') === 'true' && (await salze()).length === 1, 'Soft Elite nicht übernommen'); await bild('2-suche');
  await wahl('hakaphos_soft_elite'); T.pruefe((await salze()).length === 0, 'Ausschalten entfernt nicht');
  await p.click('#toast [data-rueck]'); await p.waitForTimeout(200); T.pruefe((await salze()).length === 1 && (await T.zustand()).einst.haftung === true, 'Rückgängig geht nicht oder nimmt die Bestätigung mit');
  if (!(await p.locator('#kl_suche').count())) await T.akt('klAuf', {}, 200);
  for (const [t, id] of [['calcinit', 'calcinit_yara'], ['kaliumnitrat', 'kaliumnitrat'], ['bittersalz', 'bittersalz']]) { await suche(t); await wahl(id); }
  // Eisen fragt nach der Stärke, nichts ist vorbelegt
  await suche('eisen-lösung'); await wahl('eisen_loesung_fe_edta');
  T.pruefe(await p.inputValue('#kl_g') === '' && (await salze()).length === 4, 'Stärke vorbelegt oder schon übernommen'); await bild('3-staerke');
  await T.akt('klNehmen', { id: 'liste_eisen_loesung_fe_edta' }); // erster Knopf ist „trocken“
  T.pruefe((await salze()).length === 5 && !(await salze())[4].gProL, 'Trocken übernehmen');
  await wahl('eisen_loesung_fe_edta'); await wahl('eisen_loesung_fe_edta');
  await p.click('[data-act="klNehmen"]:not([data-wert])'); await p.waitForTimeout(150);
  T.pruefe(/1 bis 800/.test(await T.text()) && (await salze()).length === 4, 'Leere Stärke angenommen');
  await p.fill('#kl_g', '12,5'); await p.click('[data-act="klNehmen"]:not([data-wert])'); await p.waitForTimeout(150);
  T.pruefe((await salze()).find(x => x.typ === 'eisen').gProL === 12.5, 'Stärke der Eisenlösung');
  // Gesperrt, unsicher und unvollständig
  await suche('fetrilon'); T.pruefe(/zu viel Mangan und Kupfer/.test(await p.innerText('#klTreffer')) && !(await p.locator('#klTreffer [data-act="klWahl"]').count()), 'Fetrilon nicht gesperrt');
  await suche('canna calmag'); T.pruefe(/fehlen hier mit Absicht/.test(await p.innerText('#klTreffer')), 'Hinweis bei leerer Suche fehlt'); await bild('4-gesperrt');
  await suche('solinure orange'); T.pruefe(/ungeprüft/.test(await p.innerText('#klTreffer')) && /Schwefel unsicher/.test(await p.innerText('#klTreffer')) && /SO₃ \?/.test(await p.innerText('#klTreffer')), 'Unsicherer Wert in der Liste nicht erkennbar'); await bild('4b-unsicher');
  await wahl('solinure_orange');
  T.pruefe((await salze()).find(x => /Solinure/.test(x.name)).pruefen === true && (await salze()).find(x => /Solinure/.test(x.name)).unsicher.join() === 'S', 'Ungeprüfter Dünger ohne Vermerk');
  await suche('ballade'); await wahl('poly_feed_ballade');
  T.pruefe(await p.inputValue('#ns_name') === 'Poly-Feed Ballade' && await p.inputValue('#ns_NO3') === '' && await p.inputValue('#ns_P') === '12' && /Nitrat und wie viel Ammonium/.test(await p.innerText('#nsInfo')) && /Eisen/.test(await p.innerText('#nsInfo')), 'Unvollständiger Dünger öffnet das Formular nicht'); await bild('5-formular');
  await p.fill('#ns_NO3', '10'); await p.fill('#ns_NH4', '2'); await T.akt('neuSalzOk'); await T.akt('neuSalzSpeichern'); if (await p.locator('[data-act="neuSalzSpeichern"]').count()) await T.akt('neuSalzSpeichern');
  const ballade = (await salze()).find(x => /Ballade/.test(x.name)); T.pruefe(!!ballade && ballade.unsicher.join() === 'Fe', 'Ballade: nur Eisen bleibt unsicher ' + JSON.stringify(ballade));
  await T.akt('eigenesSalzEdit', { id: ballade.id }); await p.fill('#ns_Fe', '0,1'); await T.akt('neuSalzOk'); await T.akt('neuSalzSpeichern'); if (await p.locator('[data-act="neuSalzSpeichern"]').count()) await T.akt('neuSalzSpeichern');
  T.pruefe(!(await salze()).find(x => /Ballade/.test(x.name)).unsicher, 'Eisen nachgetragen, bleibt aber unsicher');
  await T.akt('eigenesSalzEdit', { id: ballade.id }); await T.akt('eigenesSalzWeg', { id: ballade.id }); await bild('6-meine');
  T.pruefe(/noch nicht mit dem Etikett verglichen/.test(await T.text()) && /Unsicher: Schwefel/.test(await T.text()), 'Vermerk fehlt in der Übersicht');
  // Stammlösung
  await T.akt('stammAuf', { id: 'liste_calcinit_yara' }); await T.akt('stammWahl', { id: 'liste_calcinit_yara', wert: '200' }); await T.akt('stammFlasche', { wert: '500' });
  T.pruefe((await salze()).find(x => x.id === 'liste_calcinit_yara').gProL === 200 && /100 g/.test(await p.innerText('#stammRechnung')) && /5,0 ml/.test(await p.innerText('#stammRechnung')), 'Flasche ansetzen: 20 % in 500 ml sind 100 g'); await bild('7-stamm');
  await p.fill('#st_g', '900'); await T.akt('stammEigen'); T.pruefe(/1 bis 800/.test(await T.text()), 'Stärke über 800 g/L angenommen');
  await T.akt('stammZu'); await T.akt('stammAuf', { id: 'liste_kaliumnitrat' }); await T.akt('stammWahl', { id: 'liste_kaliumnitrat', wert: '250' });
  T.pruefe(/Besser höchstens 150 g/.test(await T.text()), 'Warnung zur Löslichkeit fehlt');
  await T.akt('stammWahl', { id: 'liste_kaliumnitrat', wert: '0' }); T.pruefe(!(await salze()).find(x => x.id === 'liste_kaliumnitrat').gProL, 'Zurück auf trocken'); await T.akt('stammZu');
  // Alles bleibt nach dem Neuladen, die Einrichtung läuft weiter
  await T.neuLaden(); T.pruefe((await salze()).length === 6 && (await salze()).find(x => /Solinure/.test(x.name)).pruefen === true, 'Nach Neuladen verloren');
  T.pruefe(!(await T.zustand()).einst.setup, 'Einrichtung zu früh fertig');
  for (let k = 0; k < 7 && !(await p.locator('[data-act="setupPflanze"]').count()); k++) { if (await p.locator('[data-act="haftung"][aria-checked="false"]').count()) await T.akt('haftung'); await T.weiter(); }
  await T.pflanzeWaehlen(); await T.weiter();
  T.pruefe((await T.zustand()).einst.setup === true, 'Einrichtung nicht abgeschlossen');
  // Mischanleitung: Calcinit in ml, Umrechnung, Vermerk
  const vor = await T.neuAnsetzen(); await bild('8-anleitung');
  T.pruefe(/Calcinit \(Yara\) in ca\. 1 L Wasser verdünnen/.test(vor), 'Calcinit steht nicht als Lösung in der Anleitung');
  const vega = /Solinure Orange/.test(await p.innerText('.schritte'));
  T.pruefe(vega === (await p.locator('#anlPruefen').count() > 0), 'Hinweis auf ungeprüfte Dünger passt nicht zum Rezept');
  T.pruefe(!vega || /Unsicher: Schwefel/.test(await p.innerText('#anlPruefen')), 'Unsicherer Wert fehlt vor dem Mischen');
  await p.fill('#notiz', 'bleibt');
  await T.aufklappen('anlStamm'); await T.akt('anlStammP', { wert: '5' }, 200);
  const zeile = await p.$$eval('.kl-tab > div', l => l.map(d => [d.querySelector('small').textContent, d.querySelector('dd').textContent, d.textContent]));
  const z = zeile.find(x => /ml$/.test(x[1])), wert = t => Number(t.replace(/[^\d,]/g, '').replace(',', '.'));
  T.pruefe(!!z && Math.abs(wert(z[1]) - wert(z[0]) * 20) < 0.11, 'Umrechnung 5 %: ' + JSON.stringify(zeile)); await bild('9-umrechnen');
  T.pruefe(await p.inputValue('#notiz') === 'bleibt', 'Notiz beim Umrechnen verloren');
  // Ein ungeprüfter Dünger im Rezept: Hinweis mit Werten, bis er verglichen ist
  await p.evaluate(k => { const z = JSON.parse(localStorage.getItem(k)); z.einst.eigeneSalze.find(x => x.name === 'Bittersalz').pruefen = true; localStorage.setItem(k, JSON.stringify(z)); }, T.LS);
  await T.neuLaden(); await T.neuAnsetzen();
  T.pruefe(/Bittersalz/.test(await p.innerText('#anlPruefen')) && /MgO 16/.test(await p.innerText('#anlPruefen')), 'Hinweis auf ungeprüften Dünger fehlt');
  await p.fill('#notiz', 'bleibt'); await T.akt('klVerglichen', {}, 250);
  T.pruefe(!(await p.locator('#anlPruefen').count()) && !(await salze()).find(x => x.name === 'Bittersalz').pruefen && await p.inputValue('#notiz') === 'bleibt', 'Verglichen wird nicht vermerkt');
  // Einstellungen: selbst eingetragener Dünger mit demselben Namen wird nicht überschrieben
  await T.einstellungen('salze'); await T.duengerEintragen({ name: 'Monokaliumphosphat (MKP)', typ: 'einzel', werte: { P: 20, K: 28 } });
  await T.akt('klAuf', {}, 200); await suche('mkp'); const anzahl = (await salze()).length; await wahl('monokaliumphosphat_mkp');
  T.pruefe((await salze()).length === anzahl && (await salze()).find(x => /MKP/.test(x.name)).werte.P === 20, 'Eigener Dünger überschrieben'); await bild('10-einstellungen');
  T.pruefe(/deinen eigenen Werten/.test(await p.innerText('#klTreffer')), 'Abweichende eigene Werte nicht genannt');
  // Update von der alten Liste (bis 1.16.0): gewählte und geänderte Dünger bleiben unverändert, auch wenn sie nicht mehr in der Liste stehen
  const alt = [{ id: 'liste_canna_hydro_vega_a', name: 'Canna Hydro Vega A', typ: 'voll', angabe: 'oxid', werte: { NO3: 5, K: 3, Ca: 4 }, pruefen: true, fluessig: 'vol' },
    { id: 'liste_hakaphos_basis_2', name: 'Hakaphos Basis 2', typ: 'voll', angabe: 'oxid', werte: { NO3: 3, P: 3.928, K: 33.2, Mg: 2.4, S: 12, Fe: 0.17, Mn: 0.05 }, gProL: 100 }, { id: 'liste_fetrilon_combi_1', name: 'Fetrilon Combi 1', typ: 'eisen', angabe: 'oxid', werte: { Fe: 4, Mn: 4 }, gProL: 10 }];
  await p.evaluate(([k, a]) => { const z = JSON.parse(localStorage.getItem(k)); z.einst.eigeneSalze = z.einst.eigeneSalze.filter(x => x.id !== 'liste_eisen_loesung_fe_edta').concat(a); z.einst.vorrat = Object.assign({}, z.einst.vorrat, { liste_hakaphos_basis_2: false }); localStorage.setItem(k, JSON.stringify(z)); }, [T.LS, alt]);
  await T.neuLaden(); await T.einstellungen('salze'); const nach = await T.zustand();
  for (const a of alt) { const x = nach.einst.eigeneSalze.find(y => y.id === a.id), ord = o => JSON.stringify(Object.entries(o).sort()); T.pruefe(!!x && ord(x.werte) === ord(a.werte) && x.gProL === a.gProL && x.fluessig === a.fluessig && x.pruefen === a.pruefen, 'Nach dem Update verändert: ' + a.name + ' ' + JSON.stringify(x)); }
  T.pruefe(nach.einst.vorrat.liste_hakaphos_basis_2 === false && /Canna Hydro Vega A/.test(await T.text()), 'Alte Auswahl fehlt in der Übersicht');
  await T.akt('klAuf', {}, 200); await suche('basis 2'); T.pruefe(await an('hakaphos_basis_2') === 'true' && /deinen eigenen Werten/.test(await p.innerText('#klTreffer')), 'Alter Eintrag in der Liste nicht erkannt'); await bild('11-update');
  T.pruefe(!/bergrow/i.test(await p.content()), 'bergrow steht noch in der App');
  await T.akt('klFertig'); T.pruefe(await p.locator('[data-act="klAuf"]').count() === 1, 'Fertig schließt die Liste nicht');
  T.pruefe(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Seite ist breiter als der Bildschirm');
});
