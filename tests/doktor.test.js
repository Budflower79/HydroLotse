// Korrekturen aus dem Pflanzendoktor (seit 3.14.0): die Korrektur verschiebt das Zielprofil,
// die Ziel-EC oder erzwingt Wasser statt Nährlösung. Ohne die Korrektur muss alles genau so rechnen wie vorher.
const { D, K } = require('./laden');

let n = 0, fehler = 0;
function pruefe(ok, text) { n++; if (!ok) { fehler++; console.log('FEHLER: ' + text); } }
const kopie = x => JSON.parse(JSON.stringify(x));
const mitSaeure = typ => { const d = kopie(D); d.saeure = { typ, konz: typ === 'salpeter' ? 53 : 85, zielPH: 5.8 }; return d; };
const d = mitSaeure('salpeter');
const ecZiel = K.zielEC(d, 'veg_frueh', 'photo', 'normal');

// ---------- 1. Nährstoff-Korrektur in echten mg/L (seit 3.33.0) ----------
// Nur das gewählte Element ändert sich um den genannten Anteil oder bis zur harten Grenze der Phase. Die übrigen fallen nicht ab,
// die EC folgt den Mengen. Gerechnet mit Salpetersäure und dem Grundsatz an Salzen, in jeder Phase und Stärke.
const vorrat = {}; d.salze.forEach(s => { vorrat[s.id] = ['voll_d', 'calcium', 'kno3', 'mgno3', 'bittersalz', 'eisen'].includes(s.id); });
const EL = ['N', 'P', 'K', 'Ca', 'Mg', 'S'];
const ansatz = (phase, staerke, iv) => K.vollansatz(d, { phase, typ: 'photo', staerke, fuellhoehe: 25, vorrat, auswahl: {}, intervention: iv || null });
{
  const heben = [['N', 1.2], ['P', 1.25], ['K', 1.25], ['Mg', 1.3], ['Ca', 1.2]];
  for (const phase of ['wuchsstart', 'veg_frueh', 'bluete_frueh', 'bluete']) for (const st of ['sanft', 'normal']) {
    const b = ansatz(phase, st), g = K.naehrGrenzen(d, phase, b.ecZiel);
    for (const [el, f] of heben) {
      const r = ansatz(phase, st, { ursacheId: 'x', offset: { [el]: f }, topUpsRemaining: 2, topUpsGesamt: 2 }), wo = `${phase}/${st}/${el}`;
      const soll = Math.max(b.ist[el], Math.min(b.ist[el] * f, g[el].oben));
      pruefe(Math.abs(r.ist[el] / soll - 1) < 0.03, `${wo}: ${r.ist[el].toFixed(0)} statt ${soll.toFixed(0)} mg/L`);
      pruefe(EL.every(e => e === el || r.ist[e] > b.ist[e] * 0.93), `${wo}: ein anderer Nährstoff fällt ab`);
      pruefe(r.ec.gesamt >= b.ec.gesamt - 0.02 && r.ec.gesamt < b.ec.gesamt + 0.25, `${wo}: EC ${b.ec.gesamt.toFixed(2)} → ${r.ec.gesamt.toFixed(2)}`);
      pruefe((b.ist[el] * f > g[el].oben) === r.hinweise.some(h => /bis zur Grenze/.test(h)), `${wo}: Hinweis auf die Grenze falsch`);
    }
    const p = ansatz(phase, st, { ursacheId: 'x', offset: { P: 0.75 }, topUpsRemaining: 3, topUpsGesamt: 3 });
    pruefe(p.ist.P <= b.ist.P + 0.01 && p.ist.K > b.ist.K * 0.97, `${phase}/${st}: Phosphor senken`);
  }
  // Kalium in der Hauptblüte bei „Sanft“: bis 3.32.0 still abgelehnt
  const b = ansatz('bluete', 'sanft'), r = ansatz('bluete', 'sanft', { ursacheId: 'k_mangel', offset: { K: 1.25 }, topUpsRemaining: 2, topUpsGesamt: 2 });
  pruefe(r.ist.K > b.ist.K * 1.2, `Kalium in der Hauptblüte: ${b.ist.K.toFixed(0)} → ${r.ist.K.toFixed(0)}`);
}

// ---------- 2. Nachfüllen: Die Korrektur kommt im ganzen Tank an, verteilt auf die geplanten Nachfüllungen ----------
{
  const opt = { phase: 'veg_spaet', typ: 'photo', staerke: 'normal', hJetzt: 18, ecJetzt: 1.8, vorrat, auswahl: {} };
  const vZ = K.liter(d.eimer, d.eimer.zielFuell), tank = ansatz('veg_spaet', 'normal');
  const o = K.topUp(d, opt), krug = (rest, imTank, x) => K.topUp(d, Object.assign({}, opt, { intervention: Object.assign({ ursacheId: 'x', topUpsRemaining: rest, topUpsGesamt: 2, imTank }, x) }));
  const t = krug(2, false, { offset: { K: 1.25 } }), plus = (t.rezept.ist.K - o.rezept.ist.K) * t.liter / vZ;
  pruefe(t.fall === 'B' && Math.abs(plus / (tank.ist.K * 0.125) - 1) < 0.15, `Krug bringt ${plus.toFixed(1)} mg/L Kalium in den Tank statt ${(tank.ist.K * 0.125).toFixed(1)}`);
  pruefe(t.rezept.ist.K <= o.rezept.ist.K * 2.05, 'Krug zu stark');
  pruefe(Math.abs(t.ecNachfuell - t.rezept.ec.gesamt) < 0.01 && t.ecDanach >= o.ecDanach, 'EC des Krugs passt nicht zu den Mengen');
  const h = krug(2, true, { offset: { K: 1.25 } });
  pruefe(Math.abs(h.rezept.ist.K / o.rezept.ist.K - 1.25) < 0.05, `Nach Neuansatz hält der Krug +25 %: ${(h.rezept.ist.K / o.rezept.ist.K).toFixed(2)}`);
  const f = krug(2, false, { feBoost: 2.5 });
  pruefe(f.rezept.ist.Fe > 2.5 && f.rezept.ist.Fe <= 5.1, `Eisen im Krug ${f.rezept.ist.Fe.toFixed(1)}`);
  const w = K.topUp(d, Object.assign({}, opt, { ecJetzt: 2.6, intervention: { ursacheId: 'x', offset: { K: 1.25 }, topUpsRemaining: 2, topUpsGesamt: 2 } }));
  pruefe(w.fall === 'A' && w.hinweise.some(x => /wartet/.test(x)), 'Nur Wasser: Hinweis, dass die Korrektur wartet, fehlt');
}

// ---------- 3. Eisen anheben ----------
{
  const iv = { ursacheId: 'fe_mangel', feBoost: 2.0, topUpsRemaining: 2 }; // Basis liegt schon bei 1,5 mg/L, der Boost geht darüber
  const korr = K.rezept(d, { phase: 'veg_frueh', liter: 28, ecZiel, intervention: iv });
  const basis = K.rezept(d, { phase: 'veg_frueh', liter: 28, ecZiel });
  pruefe(korr.ist.Fe > basis.ist.Fe, `Eisen ${korr.ist.Fe.toFixed(2)} nicht über Basis ${basis.ist.Fe.toFixed(2)}`);
  pruefe(korr.ist.Fe >= 1.9, `Eisen ${korr.ist.Fe.toFixed(2)} unter dem Boost-Ziel von 2,0 mg/L`);
}

// ---------- 4. Ziel-EC verschieben (Nährstoffbrand) ----------
{
  const iv = { ursacheId: 'brand', ecDelta: -0.2, topUpsRemaining: 1 };
  const t = K.topUp(d, { phase: 'veg_frueh', typ: 'photo', staerke: 'normal', hJetzt: 20, ecJetzt: 1.0, intervention: iv });
  const ohne = K.topUp(d, { phase: 'veg_frueh', typ: 'photo', staerke: 'normal', hJetzt: 20, ecJetzt: 1.0 });
  pruefe(t.ecZiel < ohne.ecZiel, `Ziel-EC ${t.ecZiel} nicht unter ${ohne.ecZiel}`);
  pruefe(Math.abs(t.ecZiel - (ohne.ecZiel - 0.2)) < 0.02, `Ziel-EC ${t.ecZiel} weicht zu weit ab`);
  // Ohne Restauflauf gilt wieder die normale Ziel-EC
  const vorbei = K.topUp(d, { phase: 'veg_frueh', typ: 'photo', staerke: 'normal', hJetzt: 20, ecJetzt: 1.0, intervention: Object.assign({}, iv, { topUpsRemaining: 0 }) });
  pruefe(Math.abs(vorbei.ecZiel - ohne.ecZiel) < 0.01, 'Ziel-EC ohne Restauflauf normal');
}

// ---------- 5. Nur Wasser erzwingen ----------
{
  const iv = { ursacheId: 'brand', nurWasser: true, topUpsRemaining: 1 };
  const t = K.topUp(d, { phase: 'veg_frueh', typ: 'photo', staerke: 'normal', hJetzt: 20, ecJetzt: 1.0, nachfuellen: 'ec', intervention: iv });
  pruefe(t.fall === 'A', `Erzwungenes Wasser: Fall ${t.fall} statt A`);
  pruefe(t.hinweise.some(h => /zu viel Dünger im Tank/.test(h)), 'Hinweis auf den Salzüberschuss fehlt');
  // Ohne die Korrektur wird nach EC gerechnet, dort greift der Zwang nicht
  const ohne = K.topUp(d, { phase: 'veg_frueh', typ: 'photo', staerke: 'normal', hJetzt: 20, ecJetzt: 1.0, nachfuellen: 'ec' });
  pruefe(ohne.fall !== 'A' || ohne.hinweise.every(h => !/zu viel Dünger im Tank/.test(h)), 'Zwang wirkt auch ohne die Korrektur');
}

// ---------- 5a. Der Kern prüft den Zwang selbst, nicht nur der Schalter aus der Oberfläche ----------
// Ohne "nachfuellen: 'wasser_erzwungen'" muss die Korrektur trotzdem greifen – sonst liefe sie beim Aufrufer auf.
{
  const iv = { ursacheId: 'brand', nurWasser: true, topUpsRemaining: 1 };
  const t = K.topUp(d, { phase: 'veg_frueh', typ: 'photo', staerke: 'normal', hJetzt: 20, ecJetzt: 1.0, nachfuellen: 'ec', intervention: iv });
  pruefe(t.fall === 'A', `Kern prüft nurWasser nicht selbst: Fall ${t.fall} statt A`);
  // Auch beim Nachfüllen nach Verbrauch gilt der Zwang
  const tv = K.topUp(d, { phase: 'veg_frueh', typ: 'photo', staerke: 'normal', hJetzt: 20, ecJetzt: 1.0, nachfuellen: 'verbrauch', intervention: iv });
  pruefe(tv.fall === 'A', `Kern prüft nurWasser beim Nachfüllen nach Verbrauch nicht: Fall ${tv.fall} statt A`);
  // Ohne Restauflauf greift der Zwang nicht mehr
  const vorbei = K.topUp(d, { phase: 'veg_frueh', typ: 'photo', staerke: 'normal', hJetzt: 20, ecJetzt: 1.0, nachfuellen: 'ec', intervention: Object.assign({}, iv, { topUpsRemaining: 0 }) });
  pruefe(vorbei.fall !== 'A', 'Zwang wirkt noch ohne Restauflauf');
}

// ---------- 6. Neuansatz mit Korrektur ----------
{
  const iv = { ursacheId: 'n_zuviel', ecDelta: -0.2, topUpsRemaining: 2 };
  const r = K.vollansatz(d, { phase: 'veg_frueh', typ: 'photo', staerke: 'normal', fuellhoehe: 25, intervention: iv });
  const ohne = K.vollansatz(d, { phase: 'veg_frueh', typ: 'photo', staerke: 'normal', fuellhoehe: 25 });
  pruefe(r.ecZiel < ohne.ecZiel, `Neuansatz: Ziel-EC ${r.ecZiel} nicht unter ${ohne.ecZiel}`);
}

// ---------- 7. Ohne Korrektur ändert sich nichts ----------
{
  const basis = K.rezept(d, { phase: 'veg_frueh', liter: 28, ecZiel });
  const leer = K.rezept(d, { phase: 'veg_frueh', liter: 28, ecZiel, intervention: null });
  pruefe(JSON.stringify(basis.mengen) === JSON.stringify(leer.mengen), 'Leere Korrektur ändert das Rezept');
}

// ---------- 8. Eine abgelaufene Korrektur wirkt nicht mehr ----------
// topUpsRemaining 0 heißt: die Nachfüllungen sind vorbei, das Grundrezept gilt wieder.
{
  const iv = { ursacheId: 'n_mangel', offset: { N: 1.2 }, topUpsRemaining: 0 };
  const korr = K.rezept(d, { phase: 'veg_frueh', liter: 28, ecZiel, intervention: iv });
  const basis = K.rezept(d, { phase: 'veg_frueh', liter: 28, ecZiel });
  pruefe(Math.abs(korr.soll.N - basis.soll.N) < 0.01, `Abgelaufene Korrektur wirkt noch (Soll-N ${korr.soll.N.toFixed(0)} statt ${basis.soll.N.toFixed(0)})`);
}

// ---------- Spitze oder Rand: gleiche Rückfrage, dann getrennte Einschätzung ----------
{
  const Dk = require('../js/doktor.js'), k = { ph: 5.8, ec: 1.9, ecZiel: 1.85, tageSeitMessung: 0 };
  for (const ort of ['unten', 'ueberall']) for (const sym of ['spitzen', 'braun_rand']) {
    const wo = `${ort}/${sym}`, r = Dk.diagnose([ort], [sym], k, {});
    pruefe(r.frage && r.frage.id === 'spitze_rand' && r.frage.bilder.every(b => Dk.bild(b)), `${wo}: Rückfrage mit Bildern fehlt`);
    const id = i => { const x = Dk.diagnose([ort], [sym], k, { spitze_rand: i }); return x.ursachen[0] && x.ursachen[0].id; };
    pruefe(id(0) === 'brand', `${wo}: nur Spitze ergibt ${id(0)}`);
    pruefe(id(1) === 'k_mangel', `${wo}: Rand entlang ergibt ${id(1)}`);
    pruefe(id(2) === 'ca_mangel', `${wo}: Flecken ergibt ${id(2)}`);
  }
  const brand = ec => Dk.diagnose(['oben'], ['spitzen'], Object.assign({}, k, { ec }), { spitze_rand: 0 }).ursachen.find(u => u.id === 'brand');
  pruefe(!brand(1.9).rezeptAktion, 'Passende EC: trotzdem „nur Wasser“');
  pruefe(brand(2.4).rezeptAktion && brand(2.4).rezeptAktion.nurWasser, 'Hohe EC: „nur Wasser“ fehlt');
}

// ---------- Verlauf, Aufnahme, Kälte und Fehlversuche (seit 3.46.0) ----------
{
  const Dk = require('../js/doktor.js');
  const M = (datum, ec, h, x) => Object.assign({ datum, art: 'Messung', ec, h }, x);
  // Echter Fall vom 14.12.: EC 1,72 → 1,74 → 1,82, dann Neuansatz mit 1,73. Das ist kein Verbrauch.
  const fall = [M('01', 1.72, 14, { art: 'TOP-UP Nährlösung' }), M('02', 1.74, null), M('03', 1.82, 13.5), M('04', 1.73, 12, { art: 'Neuansatz' })];
  let v = Dk.verlauf(fall);
  pruefe(v.ec.art === 'static' && v.ecVorher === 'rising', `Neuansatz: Trend ${v.ec.art}, davor ${v.ecVorher}`);
  pruefe(Dk.verlauf(fall.slice(0, 3)).ec.art === 'rising', 'Steigende EC nicht erkannt');
  // Was der Rechenkern beim Nachfüllen bekommt (seit 3.46.1): nur der letzte Schritt, nie über einen Neuansatz hinweg
  pruefe(v.ec.letzter === 'static' && Dk.verlauf(fall.slice(0, 3)).ec.letzter === 'rising', 'Letzter Schritt für das Nachfüllen falsch');
  pruefe(Dk.verlauf([M('01', 1.8, 14), M('02', 1.75, 13), M('03', 1.7, 12)]).ec.letzter === 'static', 'Schleichender Trend verändert das Nachfüllen');
  v = Dk.verlauf([M('01', 2.09, 12.5), M('02', 1.88, 13.5)]);
  pruefe(v.ec.art === 'static', 'Nachgegossenes Wasser gilt als Verbrauch');
  pruefe(Dk.verlauf([M('01', 1.8, 14), M('02', 1.75, 13), M('03', 1.7, 12)]).ec.art === 'falling', 'Schleichend fallende EC nicht erkannt');
  v = Dk.verlauf([M('01', 1.8, 14, { ph: 6.8 }), { datum: '02', art: 'pH korrigiert', ph: 5.8 }, M('03', 1.8, 14, { ph: 5.8 })]);
  pruefe(v.ph.art === 'static', 'Säuregabe gilt als fallender pH');
  pruefe(Dk.verlauf([]).ec.art === 'static' && Dk.verlauf(null).vol.art === 'static', 'Leeres Tagebuch');

  const wo = ['unten', 'ueberall'], sym = ['gelb_ganz', 'gelb_adern', 'braun_rand'], k = { ph: 5.9, ec: 1.73, ecZiel: 1.7, tageSeitMessung: 0 };
  const dia = (x, ant, s, o) => Dk.diagnose(o || wo, s || sym, Object.assign({}, k, x), ant || {}), u = (r, id) => r.ursachen.find(y => y.id === id);
  let r = dia({ ecVorher: 'rising', fehlversuche: { k_mangel: 2 } }, { spitze_rand: 1 });
  pruefe(r.ursachen[0].id === 'aufnahme' && !r.ursachen[0].rezeptAktion, `Fall 14.12.: vorn steht ${r.ursachen[0].id}`);
  pruefe(!u(r, 'k_mangel') || (!u(r, 'k_mangel').rezeptAktion && u(r, 'k_mangel').konfidenz !== 'hoch'), 'Kalium trotz zwei Fehlversuchen vorgeschlagen');
  r = dia({ trendEc: 'rising' }, { spitze_rand: 1 });
  pruefe(r.ursachen[0].id === 'aufnahme' && r.ursachen.every(y => !/_mangel$/.test(y.id) || y.konfidenz !== 'hoch'), 'Steigende EC: Mangel mit hoher Sicherheit');
  // Ein echter Hunger bleibt ein Mangel
  r = dia({ ec: 1.2, trendEc: 'falling', trendVol: 'falling' }, { spitze_rand: 1 });
  pruefe(r.ursachen[0].id === 'k_mangel' && r.ursachen[0].rezeptAktion && !u(r, 'aufnahme'), 'Echter Mangel wird nicht mehr erkannt');
  r = dia({ wurzeln: 'schlecht' }, { spitze_rand: 1 });
  pruefe(['aufnahme', 'wurzel'].includes(r.ursachen[0].id), `Kranke Wurzeln: vorn steht ${r.ursachen[0].id}`);
  r = dia({ ec: 2.4 }, { spitze_rand: 1 }, ['braun_rand'], ['ueberall']);
  pruefe(r.ursachen[0].id === 'brand', `Brauner Rand bei hoher EC: ${r.ursachen[0].id}`);
  r = dia({ wtemp: 13 }, {}, ['stagnation'], ['ueberall']);
  pruefe(r.ursachen[0].id === 'kaelte' && !u(r, 'pythium_risiko'), 'Kaltes Wasser: „Wurzelstress durch Wärme“ oder Kälte fehlt');
  pruefe(!u(dia({ wtemp: 19 }, {}, ['stagnation'], ['ueberall']), 'kaelte'), 'Kälte bei 19 °C');
  pruefe(u(dia({ wtemp: 23 }, {}, ['stagnation'], ['ueberall']), 'pythium_risiko'), 'Warmes Wasser: Wurzelstress fehlt');

  const w = x => { const y = Dk.warnung(Object.assign({ ph: 5.8, ecZiel: 1.8, wtemps: [20, 20], tageSeitMessung: 0, verlauf: Dk.verlauf([]) }, x)); return y && y.id; };
  const steigt = Dk.verlauf([M('01', 1.75, 13), M('02', 1.77, 13), M('03', 1.93, 13)]);
  pruefe(w({}) === null, 'Meldung ohne Grund');
  pruefe(w({ verlauf: steigt }) === 'ec_steigt' && w({ verlauf: steigt, tageSeitMessung: 5 }) === null, 'Steigende EC: Meldung falsch');
  pruefe(w({ verlauf: steigt, ecZiel: 2.4 }) === null, 'Steigende EC weit unter dem Ziel sollte nicht warnen');
  pruefe(w({ wtemps: [22, 22] }) === 'warm' && w({ wtemps: [20, 22] }) === null && w({ wtemps: [25] }) === 'warm', 'Warmes Wasser: Meldung falsch');
  pruefe(w({ wtemps: [16, 15.4] }) === 'kalt' && w({ wtemps: [19, 16] }) === null && w({ wtemps: [] }) === null, 'Kaltes Wasser: Meldung falsch');
  pruefe(w({ ph: 6.7 }) === 'ph_hoch' && w({ ph: 5.0 }) === 'ph_tief', 'pH: Meldung falsch');
}

// ---------- Phase, Nährstoffangebot, Luft und Licht, Erfahrungen (seit 3.47.0) ----------
{
  const Dk = require('../js/doktor.js'), soll = { N: 170, P: 50, K: 170, Ca: 130, Mg: 52 };
  const k = { ph: 5.8, ec: 1.85, ecZiel: 1.9, tageSeitMessung: 0, phase: 'bluete', istAusTank: true, soll, istWerte: Object.assign({}, soll) };
  const dia = (o, s, x, ant) => Dk.diagnose(o, s, Object.assign({}, k, x), ant || {}), u = (r, id) => r.ursachen.find(y => y.id === id), pos = (r, id) => r.ursachen.findIndex(y => y.id === id);
  const tank = x => ({ istWerte: Object.assign({}, soll, x) });
  // Ist gegen Ziel der Phase
  const arm = dia(['unten'], ['gelb_adern'], tank({ Mg: 25 })), voll = dia(['unten'], ['gelb_adern']);
  pruefe(u(arm, 'mg_mangel').punkte > u(voll, 'mg_mangel').punkte && /25 mg\/L Magnesium/.test(u(arm, 'mg_mangel').gruende.join()), 'Magnesium knapp im Tank zählt nicht');
  pruefe(u(voll, 'mg_mangel').konfidenz !== 'hoch', 'Genug Magnesium im Tank, trotzdem hohe Sicherheit');
  pruefe(!u(dia(['unten'], ['dunkel_matt', 'lila']), 'p_mangel').rezeptAktion, 'Phosphor wird bei 50 mg/L noch angehoben');
  pruefe(u(dia(['unten'], ['dunkel_matt', 'lila'], tank({ P: 12 })), 'p_mangel').rezeptAktion, 'Echter Phosphormangel ohne Korrektur');
  pruefe(u(dia(['unten'], ['gelb_adern'], tank({ K: 300 })), 'k_zuviel') && !u(voll, 'k_zuviel'), 'Kaliumüberschuss falsch erkannt');
  pruefe(!u(dia(['oben'], ['verformt', 'flecken']), 'p_blockade') && u(dia(['oben'], ['verformt', 'flecken'], tank({ P: 90 })), 'p_blockade'), 'Phosphor-Überschuss ohne Blick auf den Tankwert');
  // Ohne Tankwerte bleibt alles wie bisher
  pruefe(!/geschätzt/.test(JSON.stringify(dia(['unten'], ['gelb_adern'], { istAusTank: false, soll: null }))), 'Rezeptwerte gelten als Tankwerte');
  // Phase
  let r = dia(['unten'], ['gelb_ganz'], { phase: 'bluete_spaet' });
  pruefe(!u(r, 'n_mangel').rezeptAktion && /normal/.test(u(r, 'n_mangel').hinweis), 'Abreife: Stickstoff wird angehoben');
  pruefe(!u(dia(['unten'], ['gelb_ganz'], { restTage: 8 }), 'n_mangel').rezeptAktion && u(dia(['unten'], ['gelb_ganz'], { restTage: 30 }), 'n_mangel').rezeptAktion, 'Tage bis zur Ernte zählen nicht');
  pruefe(!u(dia(['unten'], ['gelb_ganz'], { phase: 'keimling' }), 'n_mangel').rezeptAktion, 'Keimling: Stickstoff wird angehoben');
  r = dia(['unten'], ['gelb_ganz'], { ec: 1.5, ecZiel: 1.9, ecZielVor: 1.55, soll, istAusTank: false });
  pruefe(!/lag deutlich unter/.test(JSON.stringify(r)) && /erst vor Kurzem/.test(r.warnungen.join()), 'Nach Phasenwechsel gilt die alte Lösung als zu schwach');
  pruefe(/lag deutlich unter/.test(JSON.stringify(dia(['unten'], ['gelb_ganz'], { ec: 1.5, ecZiel: 1.9 }))), 'Zu niedrige EC wird nicht mehr erkannt');
  pruefe(u(dia(['unten'], ['flecken']), 'ca_mangel') && !u(dia(['unten'], ['flecken'], { phase: 'veg_frueh' }), 'ca_mangel'), 'Calcium in der Blüte unten: Phase zählt nicht');
  // Luft und Licht
  const luft = (lage, x) => ({ luft: Object.assign({ vpd: [0.6, 1.3, 2.1][lage + 1], lage, band: [1.1, 1.5], rf: 55, ltemp: 25 }, x) });
  r = dia(['oben'], ['flecken'], luft(-1));
  pruefe(r.ursachen[0].id === 'ca_mangel' && !r.ursachen[0].rezeptAktion && /zu feucht/.test(r.ursachen[0].gruende.join()), 'Feuchte Luft: Calciummangel nicht vorn oder mit Dünger behandelt');
  pruefe(u(dia(['oben'], ['flecken'], luft(0)), 'ca_mangel').punkte < u(r, 'ca_mangel').punkte, 'Passende Luft zählt nicht gegen Calciummangel');
  pruefe(/Licht & Luft messen/.test(dia(['oben'], ['flecken']).warnungen.join()), 'Fehlende Luftwerte werden nicht genannt');
  const licht = lage => ({ licht: { dli: [20, 42, 60][lage + 1], lage, band: [38, 48] } });
  pruefe(u(dia(['oben'], ['nach_oben'], licht(1)), 'hitze').punkte > u(dia(['oben'], ['nach_oben'], Object.assign(licht(0), luft(0))), 'hitze').punkte, 'Lichtwert zählt nicht');
  pruefe(u(dia(['ueberall'], ['stagnation'], licht(-1)), 'licht_wenig') && !u(dia(['ueberall'], ['stagnation']), 'licht_wenig'), 'Zu wenig Licht falsch erkannt');
  // Spurenelemente: nie sicher, nie mit Rezeptänderung, Häufiges bei Gleichstand zuerst
  const sp = (B, Zn, Fe) => ({ spuren: { Fe: { name: 'Eisen', ist: Fe == null ? 1.5 : Fe, von: 1.5, bis: 2.5 }, B: { name: 'Bor', ist: B, von: 0.2, bis: 0.5 }, Zn: { name: 'Zink', ist: Zn, von: 0.1, bis: 0.3 } }, spurenAusTank: true });
  r = dia(['oben'], ['spitze_tot', 'verformt'], sp(0.05, 0.15));
  pruefe(r.ursachen[0].id === 'b_mangel' && r.ursachen[0].konfidenz !== 'hoch' && !r.ursachen[0].rezeptAktion && /Blattanalyse/.test(r.warnungen.join()), 'Bormangel falsch eingeschätzt');
  pruefe(dia(['oben'], ['zahnrand_gelb'], sp(0.3, 0.04)).ursachen[0].id === 'zn_mangel', 'Zinkmangel nicht erkannt');
  pruefe(dia(['oben'], ['gelb_adern'], Object.assign({ ph: 6.6 }, sp(0.05, 0.04))).ursachen[0].id === 'fe_mangel', 'Eisen steht nicht vor den seltenen Mängeln');
  pruefe(dia(['oben'], ['gelb_ganz']).ursachen[0].id !== 's_mangel', 'Schwefel steht vor dem Häufigeren');
  pruefe(u(dia(['unten'], ['braun_rand'], { ph: 4.6 }), 'spuren_zuviel') && !u(dia(['unten'], ['braun_rand']), 'spuren_zuviel'), 'Spuren-Überschuss falsch erkannt');
  for (const x of Dk.URSACHEN) {
    pruefe(x.erkennen && x.tun.length && (!x.selten || !x.rezeptAktion), `${x.id}: Text fehlt oder seltener Mangel mit Rezeptänderung`);
    for (const id of Object.keys(x.s)) pruefe(Dk.SYMPTOME.some(y => y[0] === id) && Dk.bild(id), `${x.id}: Zeichen ${id} ohne Text oder Bild`);
  }
  for (const f of Dk.FRAGEN) for (const [, p] of f.antworten) for (const id of Object.keys(p)) pruefe(Dk.URSACHEN.some(x => x.id === id), `Frage ${f.id}: Ursache ${id} gibt es nicht`);
  // Erfahrungen: nur Hinweis, auch aus anderen Tanks
  const E = (status, geholfen, x) => Object.assign({ wo: ['unten'], sym: ['stagnation', 'lila'], status, geholfen, aktion: false, titel: 'Wasser zu kalt', datum: '2026-11-0' + (E.n = (E.n || 0) + 1), ort: 'Tank 2' }, x);
  let er = Dk.erfahrungen([E('besser', 'waermer'), E('besser', 'waermer'), E('gleich', null, { aktion: true, titel: 'Kaliummangel' })], ['unten'], ['stagnation', 'lila']);
  pruefe(er.gut.length === 1 && er.gut[0].text === 'wärmeres Wasser' && er.gut[0].mal === 2 && /Kalium/.test(er.schlecht[0].text), 'Erfahrungen falsch zusammengefasst');
  er = Dk.erfahrungen([E('besser', 'waermer')], ['oben'], ['gelb_adern']);
  pruefe(!er.gut.length && !Dk.erfahrungen([E('besser', 'unbekannt'), E('besser')], ['unten'], ['lila', 'stagnation']).gut.length, 'Erfahrung bei anderem Bild oder ohne Antwort');
  // Vor dem Mischen
  const M = (d, ec) => ({ datum: d, art: 'Messung', ec, h: 13 }), auf = Dk.verlauf([M('01', 1.75), M('02', 1.9)]), w = x => Dk.vorMischen(Object.assign({ art: 'nach', verlauf: auf, ecZiel: 1.9, tageSeitMessung: 0 }, x));
  pruefe(w().id === 'ec_steigt' && w().nurWasser && !w({ art: 'neu' }).nurWasser, 'Steigende EC: keine Warnung vor dem Mischen');
  pruefe(w({ verlauf: Dk.verlauf([]) }) === null && w({ tageSeitMessung: 5 }) === null && w({ ecZiel: 2.4 }) === null, 'Warnung vor dem Mischen ohne Grund');
  pruefe(!w({ ecNurWasser: 1.3 }).nurWasser && /zu stark verdünnen/.test(w({ ecNurWasser: 1.3 }).text) && w({ ecNurWasser: 1.7 }).nurWasser, 'Rat „nur Wasser“ widerspricht der Rechnung');
  pruefe(w({ hebtAn: 'Kaliummangel' }).stopp && /Kaliummangel/.test(w({ hebtAn: 'Kaliummangel' }).text), 'Aktive Korrektur fehlt in der Warnung');
  pruefe(w({ verlauf: Dk.verlauf([]), wurzeln: 'schlecht' }).id === 'wurzeln' && w({ verlauf: Dk.verlauf([]), hebtAn: 'X', fehlversuche: { k_mangel: 2 } }).id === 'erfolglos', 'Wurzeln oder Fehlversuche fehlen in der Warnung');
}

console.log(`${n} Prüfungen, ${fehler} Fehler.`);
if (fehler) process.exit(1);
