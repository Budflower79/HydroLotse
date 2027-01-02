// EC-Grenzen je Phase in der Oberfläche (seit 1.12.0): Alle Seiten müssen zu jeder EC dasselbe sagen.
//   node tests/ecgrenzen.ui.js [photo|auto|rest]     ohne Angabe alles. BILDER=ordner legt Bildschirmfotos ab
const { korrLauf } = require('./korrektur-hilfe');
korrLauf(async H => {
  const { p, pruefe, akt, text, zustand, neuLaden, bild, breit, meldung, setze, tankSeite, karte, nur, messung, LS, fs } = H;

  let t, e;
  const teil = process.argv[2], TAG = 1440;
  await setze('z.log = []'); await tankSeite();
  // Durchlauf in der Seite selbst: __innen führt Code dort aus, wo die Funktionen der App liegen
  for (const typ of ['photo', 'auto'].filter(x => !teil || teil === x)) {
    const r = await p.evaluate(typ => window.__innen('(' + function (typ) {
      const aus = [], zaehl = {}, e = Z.eimer[0], soll = (ok, wo) => { zaehl.n = (zaehl.n || 0) + 1; if (!ok && aus.length < 12) aus.push(wo); };
      const zeit = m => new Date(Date.now() - m * 6e4).toISOString(); UI.eimer = 0; UI.dok = Object.assign(UI.dok || {}, { wurzeln: 'gut' });
      for (const phase of Object.keys(BASIS.phasen)) for (const staerke of Object.keys(BASIS.staerke)) {
        Object.assign(e, { typ, phase, staerke }); const g = ecGrenzen(e);
        for (let c = Math.round(g.unten * 100) - 14; c <= g.oben * 100 + 16; c += 2) for (const h of [28, 26]) {
          const ec = c / 100; if (ec <= 0.35) continue;
          Z.log = [4400, 1500, 5].map((m, k) => ({ id: 't' + k, eimer: 0, datum: zeit(m), art: k ? 'Messung' : 'Neuansatz', h, ec, ph: 5.8 })); UI.ecWurzeln = 'gut';
          let st = K.ecStufe(ec, g); if (phase === 'bluete_spaet' && (st === 'tief' || st === 'unter')) st = 'abreife';
          const o = lageBasis(0), l = ecLage(0), farbe = tankWerte(0).ec.farbe, seite = vEcKorr(), wo = [phase, typ, staerke, 'EC ' + ec, 'h ' + h, st, '| ' + o.titel, o.grund, '| ' + l.stufe, farbe].join(' ');
          soll(farbe === { hoch: 'rot', gut: 'gut', abreife: 'gut' }[st] || (farbe === 'gelb' && ['tief', 'unter', 'ueber'].includes(st)), 'Kachel: ' + wo);
          soll(/tauschen<\/strong>/.test(seite) === (h === 28 && ['hoch', 'tief'].includes(st) && !l.t.neu), 'Menge: ' + wo); soll(!/undefined|NaN|null/.test(seite + o.titel + o.grund), 'Text: ' + wo);
          const an = korrPruefung([{ offset: { N: 1.2 } }]), ok = !JSON.stringify(an).includes('"id":"ec","ok":false'); soll(ok === ['gut', 'ueber', 'unter'].includes(st), 'Vor dem Anheben: ' + wo + JSON.stringify(an).slice(0, 300));
          const k = kontext(), d = Dk.diagnose(['oben'], ['spitzen'], k), t = JSON.stringify(d); soll(/lag deutlich über dem Ziel/.test(t) === (st === 'hoch'), 'Doktor hoch: ' + wo); soll(/lag deutlich unter dem Ziel/.test(JSON.stringify(Dk.diagnose(['unten'], ['gelb_gleich', 'gelb'], k))) ? st === 'tief' : true, 'Doktor tief: ' + wo);
          if (h === 28) { soll({ hoch: /^EC zu hoch$/, tief: /Hunger/, ueber: /^EC beobachten$/, unter: /^EC beobachten$/, gut: /grünen Bereich/, abreife: /^EC darf sinken$/ }[st].test(o.titel), 'Karte: ' + wo); soll(l.stufe === { hoch: 'hoch', tief: 'tief', ueber: 'beob', unter: 'beob', gut: 'passt', abreife: 'abreife' }[st], 'EC korrigieren: ' + wo); }
          else { soll(/nachfüllen/.test(o.titel) && (st !== 'hoch' || /^Nur Wasser/.test(o.titel)), 'Nachfüllen: ' + wo); if (l.t && l.t.hart) { soll(st === 'hoch' && /Osmose/.test(seite) && !/Entnimm/.test(seite), 'Hartes Wasser: ' + wo); continue; }
            soll(l.stufe === { hoch: 'voll', tief: 'voll', ueber: 'beob', unter: 'beob', gut: 'passt', abreife: 'abreife' }[st], 'EC korrigieren, Wasser fehlt: ' + wo); }
          soll(!(phase === 'bluete_spaet' && /kräftiger|Hunger|zu niedrig/.test(o.titel + o.grund + l.titel + l.text)), 'Abreife: ' + wo);
        }
      }
      return { n: zaehl.n, aus };
    } + ')(' + JSON.stringify(typ) + ')'), typ);
    console.log(typ, r.n, 'Vergleiche'); r.aus.forEach(x => pruefe(false, x)); pruefe(r.n > 5000, 'Zu wenig Vergleiche: ' + r.n);
  }
  if (!teil || teil === 'rest') {
    const L = (ec, wechsel, mehr = []) => [{ art: 'Neuansatz', alter: 6 * TAG, h: 28, ec, ph: 5.8 }, messung(5 * TAG, 5.8, { ec })].concat(wechsel ? [Object.assign({ art: 'Phase gewechselt', h: null, ec: null, ph: null }, wechsel)] : [], mehr, messung(5, 5.8, { ec }));
    const phase = (ph, mehr = {}) => setze('Object.assign(z.eimer[0], a)', Object.assign({ typ: 'photo', staerke: 'normal', phase: ph, spuelen: false }, mehr)).then(() => tankSeite());
    const korrSeite = async () => { if (await p.locator('.tk-jetzt [data-act="ecKorr"]').count()) await p.click('.tk-jetzt [data-act="ecKorr"]'); else { await akt('eintragWahl'); await akt('eintragTyp', { t: 'ec' }); } await p.waitForTimeout(200); return text(); };
    // Anzeige
    await phase('keimling'); t = await nur(L(0.88)); t = await text(); pruefe(/Ziel 0,88, gut 0,75 bis 1,00, höchstens 1,10/.test(t), 'Grenzen auf der Tank-Seite: ' + t.slice(0, 700)); pruefe(await breit(), 'Tank-Seite zu breit'); await bild('g-keimling-gut');
    t = await nur(L(1.05)); pruefe(/EC beobachten/.test(t) && /etwas über/.test(t), 'Beobachten: ' + t); await bild('g-keimling-beobachten'); t = await korrSeite(); pruefe(/Ziel 0,88, gut 0,75 bis 1,00, höchstens 1,10/.test(t) && !/tauschen\n/.test(t), 'EC korrigieren, beobachten: ' + t); await bild('g-korr-beobachten');
    t = await nur(L(1.12)); pruefe(/EC zu hoch/.test(t) && /höchstens 1,10/.test(t), 'Keimling 1,12: ' + t); await korrSeite(); pruefe(await breit(), 'EC korrigieren zu breit'); await bild('g-korr-hoch');
    // Phasenwechsel
    const w = (von, nach, tage) => ({ alter: tage * TAG, von, nach });
    for (const [name, ph, l, muster] of [
      ['jung auf Wuchsstart', 'wuchsstart', L(1.2, w('jungpflanze', 'wuchsstart', 1)), /Neue Phase, neues Ziel 1,53\. Die EC wird beim nächsten Nachfüllen oder Neuansatz angepasst/], ['nach 5 Tagen', 'wuchsstart', L(1.2, w('jungpflanze', 'wuchsstart', 4.1)), /EC zu niedrig|Hunger/], ['knapp 4 Tage', 'wuchsstart', L(1.2, w('jungpflanze', 'wuchsstart', 3.9)), /Neue Phase/],
      ['Blüte auf Abreife', 'bluete_spaet', L(1.9, w('bluete', 'bluete_spaet', 1)), /Neue Phase, neues Ziel 1,05/], ['über beiden Grenzen', 'bluete_spaet', L(2.3, w('bluete', 'bluete_spaet', 1)), /EC zu hoch/], ['unter beiden', 'wuchsstart', L(0.9, w('jungpflanze', 'wuchsstart', 1)), /Hunger/],
      ['danach neu angesetzt', 'wuchsstart', L(1.2, w('jungpflanze', 'wuchsstart', 3), [{ art: 'Neuansatz', alter: 2 * TAG, h: 28, ec: 1.2, ph: 5.8 }]), /Hunger/], ['passt schon', 'wuchsstart', L(1.5, w('jungpflanze', 'wuchsstart', 1)), /grünen Bereich/]]) {
      await phase(ph); t = await nur(l); pruefe(muster.test(t), 'Phasenwechsel ' + name + ': ' + t); if (/Neue Phase/.test(t)) { pruefe(!/EC korrigieren|neu ansetzen/i.test(t.replace('Neuansatz', '')), name + ': fordert auf: ' + t); if (name === 'Blüte auf Abreife') await bild('g-phase'); t = await korrSeite(); pruefe(/Neue Phase, neues Ziel/.test(t) && !/jetzt nötig|Besser neu ansetzen/.test(t), name + ', EC korrigieren: ' + t); } }
    await phase('wuchsstart', { staerke: 'stark' }); t = await nur(L(1.5)); pruefe(/Hunger/.test(t), 'Andere Stärke ist kein Phasenwechsel: ' + t);
    // Abreife und Spülen
    await phase('bluete_spaet'); t = await nur(L(0.7)); pruefe(/In der Abreife darf die EC sinken, nichts anheben/.test(t), 'Abreife: ' + t); await bild('g-abreife'); t = await korrSeite(); pruefe(/In der Abreife darf die EC sinken, nichts anheben/.test(t) && !/jetzt nötig/.test(t), 'Abreife, EC korrigieren: ' + t);
    t = await nur(L(1.5)); pruefe(/EC zu hoch/.test(t), 'Abreife hoch: ' + t); await phase('bluete_spaet', { spuelen: true }); t = await nur(L(1.5)); pruefe(/Spülen ist an/.test(t) && !/EC korrigieren/.test(t), 'Spülen: ' + t);
    await neuLaden(); await tankSeite(); pruefe(/Spülen ist an/.test(await karte()), 'Nach dem Neuladen');
  }
});
