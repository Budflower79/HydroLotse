// Korrekturen aus dem Pflanzendoktor in der Oberfläche (seit 3.14.0, erweitert in 3.14.1):
// Widerruf, Tankänderungen, geteilter Behälter.
// Braucht Playwright mit Chromium; die App selbst bleibt ohne Abhängigkeiten.
//   node tests/doktor.ui.js
const { lauf } = require('./ui-hilfe');

lauf(async T => {
  const { p, pruefe, text, zustand, doktorOeffnen, einrichten } = T;

  // Symptom wählen, einschätzen lassen, dann den Vorschlag mit passendem Text klicken
  async function vorschlagKlicken(wo, sym, muster, vorPlanen) {
    await p.click('[data-act="dokModus"][data-wert="sym"]'); await p.waitForTimeout(250);
    await p.click(`[data-act="dokWo"][data-id="${wo}"]`); await p.waitForTimeout(200);
    await p.click(`[data-act="dokSym"][data-id="${sym}"]`); await p.waitForTimeout(300);
    await p.click('[data-act="dokDiagnose"]'); await p.waitForTimeout(400);
    await T.wurzelnGut();
    // genau diesen Vorschlag wählen: andere abwählen, diesen anwählen, einplanen (seit 3.17.2)
    const v = (await T.vorschlaege()).find(x => muster.test(x.text));
    if (!v) return null;
    await T.nurWaehlen(v.id);
    if (vorPlanen) await vorPlanen();
    await p.click('[data-act="doktorPlanen"]'); await p.waitForTimeout(500);
    return v.text;
  }

  // ---------- 1. Widerruf nimmt auch Stärke und Rezept zurück ----------
  await einrichten();
  {
    const vorher = await zustand();
    const staerkeVor = vorher.eimer[0].staerke;
    // "Wurzelfäule" schlägt Stärke "Sanft" vor (setStaerke, forceReset)
    await doktorOeffnen();
    const label = await vorschlagKlicken('wurzeln', 'wurzel_geruch', /Sanft/);
    pruefe(!!label, 'Doktor: kein Vorschlag mit Stärke gefunden');
    if (label) {
      const mit = await zustand();
      pruefe(mit.eimer[0].staerke === 'sanft', `Stärke nicht umgestellt: ${mit.eimer[0].staerke}`);
      pruefe(!!mit.eimer[0].intervention, 'Korrektur: nicht am Tank abgelegt');
      // forceReset führt in die Neuansatz-Ansicht: zurück zum Tank
      await doktorOeffnen();
      const stop = await p.$('[data-act="doktorKorrekturStop"]');
      pruefe(!!stop, 'Widerruf: Knopf zum Beenden fehlt');
      if (stop) {
        await stop.click(); await p.waitForTimeout(500);
        const nach = await zustand();
        pruefe(!nach.eimer[0].intervention, 'Widerruf: Korrektur nicht beendet');
        pruefe(nach.eimer[0].staerke === staerkeVor,
          `Widerruf: Stärke nicht zurückgesetzt (${nach.eimer[0].staerke} statt ${staerkeVor})`);
      }
    }
  }

  // ---------- 2. "Füllhöhe absenken" darf den gemeinsamen Behälter nicht verändern ----------
  await einrichten();
  {
    const vorher = await zustand();
    const geteilt = vorher.einst.behaelter.maxFuell;
    // "Sauerstoffmangel" schlägt mehr Luftspalt vor (luftspaltPlus)
    await doktorOeffnen();
    const label = await vorschlagKlicken('ueberall', 'haengen', /Luftspalt|Füllhöhe/);
    pruefe(!!label, 'Doktor: kein Vorschlag mit Luftspalt gefunden');
    if (label) {
      const nach = await zustand();
      pruefe(nach.einst.behaelter.maxFuell === geteilt,
        `Gemeinsamer Behälter verändert: ${nach.einst.behaelter.maxFuell} statt ${geteilt}`);
      pruefe(!!nach.eimer[0].behaelter, 'Tank hat keinen eigenen Behälter bekommen');
      if (nach.eimer[0].behaelter) {
        pruefe(nach.eimer[0].behaelter.maxFuell < geteilt,
          `Füllhöhe nicht abgesenkt: ${nach.eimer[0].behaelter.maxFuell} statt unter ${geteilt}`);
      }
      // Widerruf: der Tank darf wieder den gemeinsamen Behälter nehmen
      await doktorOeffnen();
      const stop = await p.$('[data-act="doktorKorrekturStop"]');
      if (stop) {
        await stop.click(); await p.waitForTimeout(500);
        const nachWiderruf = await zustand();
        pruefe(!nachWiderruf.eimer[0].behaelter, 'Widerruf: eigener Behälter bleibt erhalten');
        pruefe(nachWiderruf.einst.behaelter.maxFuell === geteilt, 'Widerruf: gemeinsamer Behälter verändert');
      } else pruefe(false, 'Widerruf: Knopf zum Beenden fehlt (Füllhöhe)');
    }
  }

  // ---------- 3. Eine Korrektur ohne Tankänderung verschwindet nach den Nachfüllungen ----------
  await einrichten();
  {
    const ecZiel = (await T.zielEC()).toFixed(2).replace('.', ',');
    await doktorOeffnen();
    // "Eisenmangel" hebt nur das Eisen an (feBoost): rechnerisch, keine Tankänderung.
    // Anheben geht erst nach der Prüfung: ohne frische Messung bleibt der Knopf gesperrt und die App rät zum Messen
    const label = await vorschlagKlicken('oben', 'chlorose_oben_jung', /Eisen/, async () => {
      pruefe(await p.locator('[data-act="doktorPlanen"]').isDisabled() && /pH messen, der letzte Wert ist älter als einen Tag oder fehlt/.test(await text()), 'Prüfung: Eisen lässt sich ohne Messung anheben');
      const ziel = await p.evaluate(() => /passt zum Ziel/.test(document.body.innerText));
      pruefe(!ziel, 'Prüfung: ohne Messung behauptet die App, die EC passe');
      // „Jetzt messen“ führt zum Formular und danach zurück in den Doktor
      await p.click('#korrPlan [data-act="eintragMess"]'); await p.waitForTimeout(300);
      await p.fill('#e_h', '20'); await p.fill('#e_ec', ecZiel); await p.fill('#e_ph', '5,8');
      await p.click('[data-act="eintragSpeichern"]'); await p.waitForTimeout(500);
      pruefe(/pH 5,8 passt\./.test(await text()) && await p.locator('[data-act="doktorPlanen"]').isEnabled(), 'Prüfung: nach passender Messung bleibt das Einplanen gesperrt');
    });
    pruefe(!!label, 'Doktor: kein Vorschlag mit Eisen gefunden');
    if (label) {
      const z = await zustand();
      pruefe(z.eimer[0].intervention && z.eimer[0].intervention.topUpsRemaining > 0, 'Eisen-Korrektur: nicht abgelegt');
      pruefe(!z.eimer[0].intervention.dauer, 'Eisen-Korrektur: fälschlich als dauerhaft markiert');
      pruefe(!!z.eimer[0].intervention.alt, 'Eisen-Korrektur: alter Zustand nicht gesichert');
    }
  }

});
