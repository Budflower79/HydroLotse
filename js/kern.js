(function (root) {
  const MAKRO = ['N', 'P', 'K', 'Ca', 'Mg', 'S'];
  const SPUREN = ['Fe', 'Mn', 'Zn', 'Cu', 'B', 'Mo'];
  const GEWICHT = { N: 3, P: 1, K: 3, Ca: 2.5, Mg: 2.8, S: 0.5 };
  const UEBERSCHUSS_MILD = { P: true, S: true, Ca: true, Mg: true };
  let NH4_MAX = 0.20;
  const NH4_OBEN = 0.30; // höchste Ammonium-Grenze von Hand (seit 1.23.0, vorher 50 %): Viel Ammonium kostet Ertrag
  const setNH4Max = v => { if (v >= 0.1 && v <= 0.5) NH4_MAX = Math.min(v, NH4_OBEN); };
  const FE_MAX = 3;
  const FE_LOCKERN = [1, 0.5, 0.25, 0];
  const nh4Anteil = (nh4, n) => n > 0 ? nh4 / n : 0;
  const FE_MIT_LOESUNG = 1.5;
  const FE_TEUER = 0.75;
  const FE_KRUG_MAX = 5; // mg/L: höchstens so viel Eisen im Nachfüll-Krug bei einer Eisen-Korrektur
  const SPUREN_REF = { B: 0.43 / 1.6 }; // mg/L je 100 mg N/L (Cannabis-Lösung: B 40 µM bei 160 mg N/L), nur für Hinweise
  // Ziel, guter Bereich und harte Grenzen je Nährstoff (seit 3.53.0) aus DATEN.naehr. Einzige Stelle, an der sie berechnet werden: Tank-Seite,
  // Mischanleitung, Pflanzendoktor und Rezept-Hinweise fragen alle hier. ecZiel ist die geltende Ziel-EC des Tanks: Sorte, Stärke und Doktor-Korrektur
  // stecken darin schon, deshalb zählt immer der Abstand zur Mitte des Photo-Bandes.
  // Rückgabe je Element { ziel, unten, von, bis, oben } in mg/L. Bringt das Wasser schon viel mit, rücken gut bis und obere Grenze darüber.
  const NAEHR_K = [0.25, 1.8];
  // Bei anderem Wasser steckt in der Ziel-EC ein Aufschlag (ecWasserZuschlag). Er gehört dem Wasser und nicht der Pflanze, deshalb kommt er hier wieder weg:
  // Gleiche Phase und Stärke ergeben mit jedem Wasser dieselben Nährstoff-Ziele.
  // So weit sinkt die obere Grenze höchstens, wenn die Ziel-EC niedrig ist. Bei wenig Abstand zum Wasser (Keimling, „Sanft“) meldete die App sonst ihr eigenes
  // Rezept als „zu viel“, obwohl es dünn ist. Calcium höher, weil Calciumnitrat neben mittelhartem Wasser immer etwas mehr mitbringt.
  const NAEHR_OBEN = { Ca: 0.76, sonst: 0.6 };
  function naehrFaktor(D, phase, ecZiel) {
    const b = D.phasen[phase].ecPhoto, mitte = (b[0] + b[1]) / 2, w = (D.ecBezug || D.wasser).ecGemessen || 0;
    let z = 0; if (D.ecBezug) for (let i = 0; i < 4; i++) z = ecWasserZuschlag(D, phase, ecZiel - z).zuschlag;
    return Math.max(NAEHR_K[0], Math.min(NAEHR_K[1], (ecZiel - z - w) / Math.max(0.15, mitte - w)));
  }
  function naehrGrenzen(D, phase, ecZiel) {
    const k = naehrFaktor(D, phase, ecZiel), t = D.naehr[phase], p = D.phasen[phase].profil, max = D.naehr.hoechstens, reife = phase === 'bluete_spaet', o = {};
    for (const e of MAKRO) {
      const f = reife ? 1 : k, w = (e === 'N' ? (D.wasser.NO3 || 0) + (D.wasser.NH4 || 0) : D.wasser[e]) || 0;
      const oben = e === 'P' ? t.P[3] : Math.max(Math.min(t[e][3] * Math.max(f, NAEHR_OBEN[e] || NAEHR_OBEN.sonst), max[e]), w * 1.5), bis = Math.max(Math.min(t[e][2] * (e === 'P' ? Math.max(1, f) : f), oben * (reife ? 1 : e === 'Mg' ? 0.97 : 0.95)), w * 1.15);
      o[e] = { ziel: Math.min(p[e] * k, bis), unten: t[e][0] * f, von: Math.min(t[e][1] * f, bis), bis, oben };
    }
    const sp = D.naehr.spuren[D.naehr.spurenVon[phase] || phase];
    for (const e of SPUREN) { const [unten, von, ziel, bis, oben] = sp[e]; o[e] = { ziel, unten, von, bis, oben }; }
    return o;
  }
  // Stellen, mit denen ein Wert in der App steht. Geurteilt wird über die gerundete Zahl, damit Anzeige und Urteil zusammenpassen.
  const naehrStellen = e => MAKRO.includes(e) ? 0 : e === 'Fe' ? 1 : e === 'Mo' ? 3 : 2;
  // 'hoch' | 'ueber' | 'gut' | 'unter' | 'tief', wie ecStufe. Untere Grenze 0 (Abreife): zu wenig gibt es nicht
  function naehrStufe(e, wert, g) {
    if (wert == null || !g) return null;
    const m = 10 ** naehrStellen(e), r = x => Math.round(x * m + 1e-6), v = r(wert);
    return v > r(g.oben) ? 'hoch' : v > r(g.bis) ? 'ueber' : v < r(g.unten) ? 'tief' : v < r(g.von) ? 'unter' : 'gut';
  }
  // Stimmt die EC, aber ein Nährstoff liegt außerhalb der Grenzen, ist das Verhältnis verschoben. Dann hilft ein Teiltausch gegen frische Nährlösung in
  // Zielstärke. frisch: mg/L dieser Lösung. Rückgabe { liter, danach, neu, offen }: so viel, dass jeder Ausreißer auf halbem Weg zwischen gutem
  // Bereich und Grenze liegt, also sicher drin. Bis ganz in den guten Bereich wäre es schon bei kleinen Überschreitungen der halbe Tank.
  // neu: mehr als der halbe Tank, dann lohnt der Neuansatz. offen: Elemente, die auch die frische Lösung nicht in die Grenzen bringt.
  const NAEHR_TAUSCH = ['N', 'P', 'K', 'Ca', 'Mg', 'S', 'Fe'];
  function naehrTausch(o) {
    const offen = [], g = o.grenzen; let teil = 0;
    for (const e of NAEHR_TAUSCH) {
      const st = naehrStufe(e, o.ist[e], g[e]); if (st !== 'hoch' && st !== 'tief') continue;
      const f = naehrStufe(e, o.frisch[e], g[e]);
      if (f === st || (st === 'hoch' ? o.frisch[e] >= o.ist[e] : o.frisch[e] <= o.ist[e])) { offen.push(e); continue; }
      // Erreicht die frische Lösung diesen Punkt selbst kaum, bringt sie den Wert wenigstens sicher hinter die Grenze
      const rand = st === 'hoch' ? Math.max((g[e].bis + g[e].oben) / 2, (o.frisch[e] + g[e].oben) / 2) : Math.min((g[e].von + g[e].unten) / 2, (o.frisch[e] + g[e].unten) / 2);
      teil = Math.max(teil, (o.ist[e] - rand) / (o.ist[e] - o.frisch[e]));
    }
    if (!(teil > 0) || !(o.liter > 0)) return { liter: 0, danach: null, neu: false, offen };
    const liter = Math.min(o.liter, Math.ceil(o.liter * teil * 2 - 1e-9) / 2), a = liter / o.liter, danach = {};
    for (const e of MAKRO.concat(SPUREN)) if (o.ist[e] != null && o.frisch[e] != null) danach[e] = o.ist[e] * (1 - a) + o.frisch[e] * a;
    return { liter, danach, neu: teil > 0.5, offen };
  }
  // Ab hier meldet das Rezept „zu viel“. Für kräftige Lösungen (Kanne, Stark) wandert der Wert mit, für dünne bleibt er stehen.
  const grenzeHoch = (D, phase, e, ecZiel) => { const t = D.naehr[phase][e][3]; return phase === 'bluete_spaet' ? t : Math.max(t, naehrGrenzen(D, phase, ecZiel)[e].oben); };
  // Präzise molare Massen (IUPAC / g·mol⁻¹). Für EC und Säure-Rechnung.
  const MOLMASSE = {
    K: 39.0983, Ca: 40.078, Mg: 24.305, N: 14.0067, P: 30.9738, S: 32.065,
    Na: 22.9898, Cl: 35.453, H: 1.00794, O: 15.9994
  };
  const OXID_FAKTOR = {
    P2O5: 0.4364,
    K2O:  0.8301,
    CaO:  0.7147,
    MgO:  0.6030,
    SO3:  0.4005,
    SO4:  0.3338,
    NO3:  0.2260,
  };
  const KSP_GIPS = 2.4e-5;

  function liter(eimer, h) {
    if (h <= 0) return 0;
    if (eimer.form === 'rechteck') return eimer.laenge * eimer.breite * h / 1000;
    if (eimer.form === 'rund') return Math.PI * (eimer.durchmesser / 2) ** 2 * h / 1000;
    if (eimer.form === 'konisch') {
      const r1 = eimer.dUnten / 2;
      const r2 = r1 + (eimer.dOben / 2 - r1) * h / eimer.hoehe;
      return Math.PI * h / 3 * (r1 * r1 + r1 * r2 + r2 * r2) / 1000;
    }
    if (eimer.form === 'tabelle') {
      const t = eimer.tabelle;
      if (h <= t[0][0]) return t[0][1] * h / t[0][0];
      for (let i = 1; i < t.length; i++) if (h <= t[i][0]) {
        const [h0, l0] = t[i - 1], [h1, l1] = t[i];
        return l0 + (l1 - l0) * (h - h0) / (h1 - h0);
      }
      return t[t.length - 1][1];
    }
    throw new Error('Unbekannte Eimerform: ' + eimer.form);
  }

  const DICHTE_H3PO4 = [[0, 0.998], [10, 1.053], [20, 1.114], [30, 1.181], [40, 1.254], [50, 1.335], [60, 1.426], [70, 1.526], [75, 1.579], [80, 1.633], [85, 1.685], [90, 1.746]];
  function dichteH3PO4(konz) {
    for (let i = 1; i < DICHTE_H3PO4.length; i++) if (konz <= DICHTE_H3PO4[i][0]) {
      const [c0, d0] = DICHTE_H3PO4[i - 1], [c1, d1] = DICHTE_H3PO4[i];
      return d0 + (d1 - d0) * (Math.max(konz, c0) - c0) / (c1 - c0);
    }
    return DICHTE_H3PO4[DICHTE_H3PO4.length - 1][1];
  }
  const DICHTE_HNO3 = [[0, 0.998], [3, 1.015], [10, 1.054], [20, 1.115], [30, 1.180], [38, 1.235], [53, 1.330], [65, 1.391]];
  function dichteHNO3(konz) {
    for (let i = 1; i < DICHTE_HNO3.length; i++) if (konz <= DICHTE_HNO3[i][0]) {
      const [c0, d0] = DICHTE_HNO3[i - 1], [c1, d1] = DICHTE_HNO3[i];
      return d0 + (d1 - d0) * (Math.max(konz, c0) - c0) / (c1 - c0);
    }
    return DICHTE_HNO3[DICHTE_HNO3.length - 1][1];
  }
  const DICHTE_H2SO4 = [[0, 0.998], [10, 1.066], [20, 1.139], [30, 1.219], [40, 1.303], [50, 1.395], [60, 1.498], [70, 1.611], [80, 1.727], [90, 1.814], [96, 1.836]];
  function dichteH2SO4(konz) {
    for (let i = 1; i < DICHTE_H2SO4.length; i++) if (konz <= DICHTE_H2SO4[i][0]) {
      const [c0, d0] = DICHTE_H2SO4[i - 1], [c1, d1] = DICHTE_H2SO4[i];
      return d0 + (d1 - d0) * (Math.max(konz, c0) - c0) / (c1 - c0);
    }
    return DICHTE_H2SO4[DICHTE_H2SO4.length - 1][1];
  }
  const hProCO3 = pH => 1 + (1 - 1 / (1 + 10 ** (6.35 - pH)));
  function wasserglasProMl(wg) {
    const g = wg.dichte * 1000 / 1000;
    const K = g * wg.K2O / 100 * 2 * 39.098 / 94.196 * 1000;
    const Si = g * wg.SiO2 / 100 * 28.086 / 60.084 * 1000;
    return { K, Si, hBedarf: K / 39.098 };
  }
  function saeure(wasser, s, kal, extraH) {
    const pH = s.zielPH;
    const hBedarf = wasser.alkalitaet * (1 - 1 / (1 + 10 ** (6.35 - pH))) * kal.saeureFaktor + (extraH || 0);
    if (s.typ === 'phosphor') {
      const hProMol = 1 + 1 / (1 + 10 ** (7.2 - pH));
      const mmol = hBedarf / hProMol;
      const dichte = dichteH3PO4(s.konz);
      const mmolProMl = dichte * (s.konz / 100) / 97.994 * 1000;
      return { mmol, P: mmol * MOLMASSE.P, N: 0, mmolProMl, name: `Phosphorsäure ${s.konz} %` };
    }
    if (s.typ === 'salpeter') {
      const mmol = hBedarf;
      const mmolProMl = dichteHNO3(s.konz) * (s.konz / 100) / 63.01 * 1000;
      return { mmol, P: 0, N: mmol * MOLMASSE.N, mmolProMl, name: `Salpetersäure ${s.konz} %` };
    }
    if (s.typ === 'schwefel') {
      const mmol = hBedarf / 2;
      const mmolProMl = dichteH2SO4(s.konz) * (s.konz / 100) / 98.08 * 1000;
      return { mmol, P: 0, N: 0, S: mmol * MOLMASSE.S, mmolProMl, name: `Schwefelsäure ${s.konz} %` };
    }
    return { mmol: 0, P: 0, N: 0, mmolProMl: 1, name: 'keine Säure' };
  }

  // pH-Korrektur im laufenden Tank (seit 1.7.0). Vorher rechnete der Vorschlag mit dem ganzen Hydrogencarbonat des Wassers,
  // auch wenn frühere Säure es schon verbraucht hatte; so landete der pH unter 5. Jetzt zählt nur, was bei diesem pH sicher noch puffert:
  // Phosphat (pKs 7,2) und der Rest Hydrogencarbonat eines belüfteten Tanks. Das ist die Untergrenze: Kurz nach dem Ansetzen steckt mehr
  // CO2 im Wasser, dann reicht der Schritt nicht ganz und die App rechnet nach dem Messen vom neuen pH aus den nächsten.
  const CO2_BELUEFTET = 0.032; // mmol/L, etwa das Doppelte des Gleichgewichts mit der Luft
  const PH_SCHRITT = 0.8;      // Abschlag, weil der Phosphor im Tank nur geschätzt ist
  // Seit 1.11.0 für beide Richtungen und mit einer Grenze: Selbst wenn der Tank nur halb so viel puffert wie gerechnet (PH_KRAFT_MIN) und
  // jede Messung um 0,1 daneben liegt (PH_FEHLER), geht der pH höchstens um 0,5 über das Ziel hinaus (PH_UEBER) und durch Säure nie unter 5,2.
  // Die gemessene Wirkung zählt höchstens als 1,5-fache Pufferkraft (PH_KRAFT_MAX): Gast nach dem Ansetzen noch Kohlensäure aus, sieht der
  // Tank stärker gepuffert aus, als er beim nächsten Schritt ist. Ab dem 6-Fachen (PH_KRAFT_TIPP) ist eher ein Wert vertippt.
  const PH_FEHLER = 0.1, PH_UEBER = 0.5, PH_TIEF = 5.2, PH_KRAFT_MIN = 0.5, PH_KRAFT_MAX = 1.5, PH_KRAFT_TIPP = 6;
  const phGrenze = (ziel, r) => r > 0 ? ziel + PH_UEBER : Math.min(ziel, Math.max(ziel - PH_UEBER, PH_TIEF));
  const phPuffer = P => pH => CO2_BELUEFTET * 10 ** (pH - 6.35) + Math.max(0, P || 0) / MOLMASSE.P / (1 + 10 ** (7.2 - pH)) - 1000 * 10 ** -pH;
  // Nächste Gabe in mmol Säure oder Lauge je Liter Tank (als H+ oder OH-). o: { ph, ziel, P, letzte } mit P in mg/L.
  // letzte: gemessene Wirkung aus phWirkung() oder null. Sie sagt, wie stark der Tank wirklich puffert, im Verhältnis zur Formel (Kraft).
  // Rückgabe { mmol, quelle }: 'formel', 'wirkung' (aus der letzten Zugabe) oder 'kaum' (sie hat den pH fast nicht bewegt)
  function phGabe(o) {
    const r = o.ziel > o.ph ? 1 : -1, puffer = phPuffer(o.P), weg = (a, b) => Math.max(0, (puffer(b) - puffer(a)) * r);
    // Säure rechnet ohne die freie Säure im Tank, das ist etwas weniger und damit vorsichtiger
    const formel = PH_SCHRITT * Math.max(0, weg(o.ph, o.ziel) - (r < 0 ? 1000 * (10 ** -o.ziel - 10 ** -o.ph) : 0));
    let mmol = formel, kraft = PH_KRAFT_MIN, quelle = 'formel';
    const l = o.letzte, d = l ? (l.nach - l.vor) * r : -1, bewegt = d >= 0.2 - 1e-9;
    if (l && l.mmol > 0 && d >= 0) {
      // Sicher nachgewiesene Pufferkraft: Messfehler zählen gegen uns, und nur die letzte Zugabe zählt
      const sicher = l.mmol / weg(l.vor - r * PH_FEHLER, l.nach + r * PH_FEHLER), gemessen = bewegt ? l.mmol / weg(l.vor, l.nach) : 0;
      if (sicher <= PH_KRAFT_TIPP && gemessen <= PH_KRAFT_TIPP) {
        kraft = Math.max(kraft, Math.min(sicher, PH_KRAFT_MAX));
        // Der größere Wert aus geradlinigem Weg und Formelkurve, höchstens das 2-Fache der letzten Gabe
        if (bewegt) { mmol = Math.min(PH_SCHRITT * Math.max(l.mmol / d * Math.abs(o.ziel - o.ph), gemessen * weg(o.ph, o.ziel)), 2 * l.mmol); quelle = 'wirkung'; }
        else { mmol = 1.5 * l.mmol; quelle = 'kaum'; }
      }
    }
    return { mmol: Math.min(mmol, kraft * weg(o.ph + r * PH_FEHLER, phGrenze(o.ziel, r))), quelle };
  }
  // Ohne Säure (seit 1.22.0): pH, auf den sich ein belüfteter Tank nach dem Ansetzen einstellt. alk in mmol/L (Wasser und Kaliwasserglas),
  // P in mg/L. Vorsichtig, also eher zu hoch gerechnet: saure Anteile der Dünger und das Ammonium zählen nicht mit.
  function phOhne(alk, P) {
    const puffer = phPuffer(P); let a = 4, b = 10;
    for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (puffer(m) < alk) a = m; else b = m; }
    return a;
  }
  const PH_OHNE_MAX = 6.5; // darüber fällt Eisen aus Fe-EDTA aus, und Phosphor kommt schlechter an
  const ohneGrenze = P => phPuffer(P)(PH_OHNE_MAX); // höchste Säurekapazität, mit der es noch geht
  // Wie viel mmol H+ ein ml Säure bei diesem Ziel-pH abgibt
  const saeureProMl = s => { const a = saeure({ alkalitaet: 0 }, s, { saeureFaktor: 1 }, 1); return a.mmol > 0 ? a.mmolProMl / a.mmol : 0; };
  // o: { ph, liter, P, letzte } mit P in mg/L. Rückgabe in ml, abgerundet (unter 0,5 ml auf 0,05 genau); 0 = nichts zu tun
  function phSchritt(s, o) {
    if (!(o.ph > s.zielPH) || !(o.liter > 0) || !(saeureProMl(s) > 0)) return 0;
    const ml = phGabe({ ph: o.ph, ziel: s.zielPH, P: o.P, letzte: o.letzte }).mmol * o.liter / saeureProMl(s), stufe = ml < 0.5 ? 20 : 10;
    return Math.floor(ml * stufe + 1e-9) / stufe;
  }
  // Gemessene Wirkung der letzten Zugabe aus dem Tagebuch eines Tanks (älteste zuerst). Zählt nur, wenn es dieselbe Lösung ist und der pH
  // davor und danach als eigene Messung dasteht, die spätere 20 Minuten bis 24 Stunden nach der Zugabe. Ein „pH danach“ im selben Eintrag
  // hat keine eigene Uhrzeit und zählt deshalb nicht als Wirkung.
  // o: { richtung: -1 Säure, 1 Lauge; ziel; jetzt; gabe(x): null = keine Zugabe, sonst { r, mmol je Liter oder null, ml } }
  // Rückgabe { letzte, offen }: letzte für phGabe() oder null; offen = { t, r } einer Zugabe, nach der noch nicht gültig gemessen wurde
  const PH_WARTE_MS = 20 * 6e4, PH_TAG_MS = 864e5;
  function phWirkung(liste, o) {
    let h = null, ec = null, vor = null, gabe = null, wirkung = null, offen = null;
    const leer = () => { vor = gabe = wirkung = null; };
    for (const x of (liste || []).slice().sort((a, b) => a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0)) {
      const t = new Date(x.datum).getTime(); if (isNaN(t)) continue;
      // Neue oder verdünnte Lösung: neu angesetzt, nachgefüllt, Zusatz gegeben, Pegel gestiegen oder EC gefallen (Wassertausch)
      if (/^(Neuansatz|TOP-UP|Tausch|Spülen)/.test(x.art || '') || (x.h != null && h != null && x.h > h + 0.5)) { leer(); offen = null; }
      if (x.art === 'Zusatz' || (x.ec != null && ec != null && x.ec < ec - 0.1 + 1e-9)) leer();
      if (x.h != null) h = x.h;
      if (x.ec != null) ec = x.ec;
      const g = x.art === 'pH korrigiert' ? o.gabe(x) : null;
      if (g) {
        offen = { t, r: g.r };
        const passt = g.mmol > 0 && vor && t - vor.t <= PH_TAG_MS;
        if (passt && gabe && gabe.r === g.r) gabe = Object.assign({}, gabe, { mmol: gabe.mmol + g.mmol, ml: gabe.ml + g.ml, t });
        else if (passt && !gabe) gabe = { r: g.r, mmol: g.mmol, ml: g.ml, t, vor };
        else leer();
      }
      if (x.ph == null) continue;
      if (x.art === 'pH korrigiert') { gabe = wirkung = offen = null; vor = { ph: x.ph, t }; continue; }
      if (offen && t - offen.t < PH_WARTE_MS) continue; // zu früh gemessen, das zählt noch nicht
      offen = null;
      const messung = { ph: x.ph, t };
      if (gabe && t - gabe.t <= PH_TAG_MS) {
        wirkung = { r: gabe.r, mmol: gabe.mmol, ml: gabe.ml, vor: gabe.vor.ph, nach: x.ph, t };
      } else if (gabe) wirkung = null;
      gabe = null; vor = messung;
    }
    const w = wirkung, gilt = w && w.r === o.richtung && o.jetzt - w.t <= PH_TAG_MS && (o.ziel - w.nach) * w.r > 0;
    return { letzte: gilt ? { mmol: w.mmol, ml: w.ml, vor: w.vor, nach: w.nach } : null, offen };
  }

  // Dichte von Kalilauge bei 20 °C in g/ml, [Gewichts-%, Dichte]. Gerundet auf 0,001; Vergleichswerte: Perry's Chemical Engineers' Handbook,
  // Tabelle Kaliumhydroxid (nach International Critical Tables), und Datenblätter der Hersteller (50 %: 1,51)
  const DICHTE_KOH = [[0, 0.998], [10, 1.090], [20, 1.186], [30, 1.288], [40, 1.396], [50, 1.512]];
  function dichteKOH(konz) {
    for (let i = 1; i < DICHTE_KOH.length; i++) if (konz <= DICHTE_KOH[i][0]) {
      const [c0, d0] = DICHTE_KOH[i - 1], [c1, d1] = DICHTE_KOH[i];
      return d0 + (d1 - d0) * (Math.max(konz, c0) - c0) / (c1 - c0);
    }
    return DICHTE_KOH[DICHTE_KOH.length - 1][1];
  }
  // Wie viel mmol Säure ein ml Lauge aufnimmt (seit 1.11.0). l: { typ: 'k2co3', konz in g/L } oder { typ: 'koh', konz in % }.
  // Kaliumkarbonat (138,2 g/mol) nimmt zwei auf, das CO2 treibt der Luftstein aus; Kalilauge (56,1 g/mol) eins. Je mmol kommt ein mmol Kalium mit.
  function laugeProMl(l) {
    if (!l || !(l.konz > 0)) return 0;
    return l.typ === 'k2co3' ? 2 * l.konz / 138.205 : l.typ === 'koh' ? dichteKOH(l.konz) * l.konz / 100 / 56.106 * 1000 : 0;
  }
  // pH zu niedrig, mit der eigenen Lauge: ml für den nächsten Schritt. o: { ph, ziel, liter, P, letzte }. Abgerundet wie phSchritt,
  // unter 0,05 ml auf 0,01 genau (geht nur verdünnt); 0 = nichts zu tun oder die Stärke ist nicht bekannt
  function phSchrittHoch(l, o) {
    const stark = laugeProMl(l);
    if (!(stark > 0) || !(o.ph < o.ziel) || !(o.liter > 0)) return 0;
    const ml = phGabe(o).mmol * o.liter / stark, stufe = ml < 0.05 ? 100 : ml < 0.5 ? 20 : 10;
    return Math.floor(ml * stufe + 1e-9) / stufe;
  }
  // pH zu niedrig (seit 1.7.0): Liter frisches Wasser, die gegen Tanklösung getauscht werden. Das Hydrogencarbonat darin hebt
  // den pH sanft, auch ohne Lauge. Bedarf aus demselben Puffer wie bei phSchritt, dazu die freie Säure. Vorsichtiger Schritt,
  // danach messen. o: { ph, ziel, liter, P, alkalitaet }. Rückgabe ab 1 L auf halbe Liter, darunter auf
  // 0,05 L genau (hartes Wasser, kleiner Tank), höchstens ein Viertel des Tanks; 0 = nichts zu tun oder das Wasser puffert zu wenig
  const HEBEN_KS_MIN = 0.5; // mmol/L: Osmose- und Regenwasser heben den pH kaum
  // EC nach einem Wassertausch (seit 1.12.0): tausch Liter Nährlösung raus, gleich viel Wasser mit ecWasser hinein
  const ecNachTausch = (ec, liter, tausch, ecWasser) => ec == null || !(ec >= 0) || !(liter > 0) || !(tausch >= 0) ? null : (ec * (liter - Math.min(tausch, liter)) + (ecWasser || 0) * Math.min(tausch, liter)) / liter;
  // Welcher Weg passt bei zu niedrigem pH zur EC (seit 1.12.0)? oben: Grenze der Phase aus ecGrenzen, ab der die EC zu hoch ist.
  // lauge und tausch: ob der Weg möglich ist. Ohne gemessene EC keine Empfehlung.
  function phHebenWahl(o) {
    if (o.ec == null || !(o.zielEC > 0)) return null;
    if (!o.lauge || !o.tausch) return o.lauge ? 'lauge' : o.tausch ? 'tausch' : null;
    return o.ec >= (o.oben != null ? o.oben : o.zielEC + 0.3) ? 'tausch' : 'lauge';
  }
  function phHeben(o) {
    if (!(o.ph < o.ziel) || !(o.liter > 0) || !(o.alkalitaet >= HEBEN_KS_MIN)) return 0;
    const puffer = pH => CO2_BELUEFTET * 10 ** (pH - 6.35) + Math.max(0, o.P || 0) / MOLMASSE.P / (1 + 10 ** (7.2 - pH)) - 1000 * 10 ** -pH;
    const l = (puffer(o.ziel) - puffer(o.ph)) / o.alkalitaet * PH_SCHRITT * o.liter;
    const genau = l < 1 ? Math.max(0.05, Math.floor(l * 20 + 1e-9) / 20) : Math.round(l * 2) / 2;
    return Math.min(genau, Math.max(0.05, o.liter >= 4 ? Math.floor(o.liter / 4 * 2) / 2 : Math.floor(o.liter / 4 * 20) / 20));
  }

  // Literprobe (seit 1.12.0), nur für Säure: Der Nutzer stellt 1 L aus dem Tank mit verdünnter Säure auf den Ziel-pH ein, daraus folgt die
  // Menge für den Tank. Nicht für Lauge: Beim Karbonat gast danach noch Kohlensäure aus und der pH steigt über den Wert der Probe.
  const PROBE_LITER = 1, PROBE_TANK_MIN = 1.5, PROBE_ERST = 0.75, PROBE_VIEL = 3;
  // ml Säure auf 100 ml Verdünnung: starke Säure 1, unter 30 % 10 (gleiche Grenze wie beim Verdünnungs-Hinweis). Unter 2 % ist die Säure schon
  // so dünn wie die Verdünnung einer 20-prozentigen: 100 heißt unverdünnt nehmen. Mit 10 bräuchte ein Liter sonst bis zu 100 ml
  const phProbeAnsatz = konz => konz >= 30 ? 1 : konz >= 2 ? 10 : 100;
  // Abrunden auf das, was eine Spritze hergibt; unter 0,5 ml geht es über die Verdünnung
  const phAbrunden = ml => { const stufe = ml < 0.05 ? 100 : ml < 0.5 ? 20 : 10; return Math.max(0, Math.floor(ml * stufe + 1e-9) / stufe); };
  // s: Säure { typ, konz, zielPH }, o: { ml, liter, ph, P, alkalitaet }. ml = verbrauchte Verdünnung für den einen Liter, P in mg/L.
  // Rückgabe { gesamt, erst, ansatz, viel } in ml Säure: gesamt ungerundet, erst = drei Viertel davon, viel = deutlich mehr als die Formel
  // erwartet (nachfragen). Oder { fehler }: 'tank' (zu wenig im Tank), 'eingabe', 'zuviel' (mehr als das Wasser je puffern kann), 'wenig'
  function phProbe(s, o) {
    if (!(o.liter >= PROBE_TANK_MIN)) return { fehler: 'tank' };
    const stark = saeureProMl(s), ansatz = phProbeAnsatz(s.konz);
    if (typeof o.ml !== 'number' || !isFinite(o.ml) || !(o.ml > 0) || !(stark > 0)) return { fehler: 'eingabe' };
    const jeLiter = o.ml * ansatz / 100 / PROBE_LITER, gesamt = jeLiter * (o.liter - PROBE_LITER); // der entnommene Liter ist abgezogen
    const puffer = phPuffer(o.P), weg = Math.max(0, puffer(o.ph) - puffer(s.zielPH));
    // Obergrenze: die ganze Säurekapazität des Wassers, als hätte noch nie jemand Säure gegeben, und der Puffer im Tank
    if (jeLiter * stark > Math.max(0, o.alkalitaet || 0) + weg) return { fehler: 'zuviel' };
    const erst = phAbrunden(gesamt * PROBE_ERST);
    return erst > 0 ? { gesamt, erst, ansatz, viel: jeLiter * stark > PROBE_VIEL * weg } : { fehler: 'wenig' };
  }
  // Ist es seit dem Zeitpunkt ab noch dieselbe Lösung? Nicht nachgefüllt, neu angesetzt, verdünnt, kein Zusatz, keine andere pH-Korrektur.
  // ausser: Eintrag, der nicht als andere Korrektur zählt
  function phUnveraendert(liste, ab, ausser) {
    let h = null, ec = null;
    for (const x of (liste || []).slice().sort((a, b) => a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0)) {
      if (new Date(x.datum).getTime() >= ab && x !== ausser) {
        if (/^(Neuansatz|TOP-UP|Tausch|Spülen|Zusatz|pH korrigiert)/.test(x.art || '')) return false;
        if ((x.h != null && h != null && x.h > h + 0.5) || (x.ec != null && ec != null && x.ec < ec - 0.1 + 1e-9)) return false;
      }
      if (x.h != null) h = x.h;
      if (x.ec != null) ec = x.ec;
    }
    return true;
  }
  // Rest der Literprobe aus dem Tagebuch eines Tanks. Der Eintrag der Gabe trägt probe: { gesamt, zeit, typ, konz }.
  // o: { jetzt, ziel, schwelle, liter, P }. Rückgabe { ml, typ, gesamt, gegeben, ph } oder null, dann gilt die normale Rechnung.
  // Nie mehr als gesamt minus gegeben, nie mehr als das letzte Viertel und nie mehr als der vorsichtige Schritt nach der Formel:
  // Gast nach der ersten Gabe Kohlensäure aus, fehlt der Puffer, den die Probe noch mitgemessen hat. Der volle Rest führte dann bis pH 4
  function phProbeRest(liste, o) {
    const l = (liste || []).slice().sort((a, b) => a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0), x = l.filter(y => y.art === 'pH korrigiert').pop(), p = x && x.probe;
    if (!p || !(p.gesamt > 0) || !(x.saeureMl > 0) || x.saeureTyp !== p.typ || x.saeureKonz !== p.konz) return null;
    const m = l.filter(y => y.ph != null).pop(), alter = o.jetzt - p.zeit;
    if (!(alter >= 0 && alter <= PH_TAG_MS) || !m || !(new Date(m.datum).getTime() - new Date(x.datum).getTime() >= PH_WARTE_MS) || !(m.ph > o.ziel + o.schwelle)) return null;
    if (!phUnveraendert(l, Math.min(p.zeit, new Date(x.datum).getTime()), x)) return null;
    const vorsichtig = phSchritt({ typ: p.typ, konz: p.konz, zielPH: o.ziel }, { ph: m.ph, liter: o.liter, P: o.P });
    const ml = phAbrunden(Math.min(p.gesamt - x.saeureMl, p.gesamt - phAbrunden(p.gesamt * PROBE_ERST), vorsichtig));
    return ml > 0 ? { ml, typ: p.typ, gesamt: p.gesamt, gegeben: x.saeureMl, ph: m.ph } : null;
  }

  const SAEURE_VORRANG_VEG = ['salpeter', 'schwefel', 'phosphor'];
  const SAEURE_VORRANG_BLUETE = ['phosphor', 'salpeter', 'schwefel'];
  const P_SAEURE_MAX = 1 / 3;
  const ANTEIL_P_MERKER = new Map();
  const saeurenDa = s => ['phosphor', 'salpeter', 'schwefel'].filter(t => s.vorrat ? !!s.vorrat[t] : t === s.typ);
  function saeureKonz(s, t) {
    const k = { phosphor: s.konzPhosphor, salpeter: s.konzSalpeter, schwefel: s.konzSchwefel }[t];
    return k || (t === s.typ && s.konz) || { phosphor: 85, salpeter: 60, schwefel: 37 }[t];
  }
  function saeureWahl(s, phase) {
    const da = saeurenDa(s);
    const bluete = typeof phase === 'string' && phase.indexOf('bluete') === 0;
    let rang;
    if (bluete) rang = SAEURE_VORRANG_BLUETE;
    else rang = SAEURE_VORRANG_VEG;
    const t = rang.find(x => da.includes(x));
    if (!t) return { typ: 'keine', konz: 0, zielPH: s.zielPH };
    const wahl = { typ: t, konz: saeureKonz(s, t), zielPH: s.zielPH };
    const z = bluete && t === 'phosphor' ? ['salpeter', 'schwefel'].find(x => da.includes(x)) : null;
    if (z) wahl.zweit = { typ: z, konz: saeureKonz(s, z) };
    return wahl;
  }

  const SAEURE_EC_GEMESSEN_BIS = 1.5;
  const SAEURE_EC_DARUEBER = { salpeter: 0.027, phosphor: 0, schwefel: 0.071 };
  function ecSaeureFaktor(mmol, typ, kal) {
    if (!(mmol > SAEURE_EC_GEMESSEN_BIS)) return 1;
    return (kal.ecProMmolSaeure * SAEURE_EC_GEMESSEN_BIS + SAEURE_EC_DARUEBER[typ] * (mmol - SAEURE_EC_GEMESSEN_BIS)) / (kal.ecProMmolSaeure * mmol);
  }
  function ecSchaetzung(zugabe, ecWasser, saeureMmol, kal) {
    const meq = zugabe.K / MOLMASSE.K + 2 * zugabe.Ca / MOLMASSE.Ca + 2 * zugabe.Mg / MOLMASSE.Mg + zugabe.NH4 / MOLMASSE.N;
    const ecSalz = kal.ecSalzFaktor * meq / 10;
    const ecSaeure = kal.ecProMmolSaeure * saeureMmol;
    return { gesamt: ecWasser + ecSalz + ecSaeure, salz: ecSalz, saeure: ecSaeure, vorSaeure: ecWasser + ecSalz };
  }

  function zugabe(salze, x) {
    const z = { NO3: 0, NH4: 0, P: 0, K: 0, Ca: 0, Mg: 0, S: 0, Fe: 0, Mn: 0, Zn: 0, Cu: 0, B: 0, Mo: 0 };
    salze.forEach((s, j) => { for (const e in z) z[e] += (s[e] || 0) * 10 * x[j]; });
    z.N = z.NO3 + z.NH4;
    return z;
  }

  const IONEN_GUT = 5, IONEN_PRUEFEN = 10, IONEN_DUENN = 1;
  function ionenbilanz(m, hco3) {
    const v = (k, molmasse, ladung) => (m[k] || 0) / molmasse * ladung;
    const kationen = { K: v('K', MOLMASSE.K, 1), Ca: v('Ca', MOLMASSE.Ca, 2), Mg: v('Mg', MOLMASSE.Mg, 2), NH4: v('NH4', MOLMASSE.N, 1), Na: v('Na', 22.99, 1) };
    const anionen = { NO3: v('NO3', MOLMASSE.N, 1), P: v('P', MOLMASSE.P, 1), S: v('S', MOLMASSE.S, 2), Cl: v('Cl', 35.45, 1), HCO3: Math.max(0, hco3 || 0) };
    return ionenUrteil(kationen, anionen);
  }
  function ionenUrteil(kationen, anionen) {
    const summe = o => Object.keys(o).reduce((a, k) => a + o[k], 0);
    const kat = summe(kationen), an = summe(anionen), gesamt = kat + an;
    const abweichung = gesamt > 0 ? (kat - an) / gesamt * 100 : 0, betrag = Math.abs(abweichung);
    return { kationen, anionen, summeKat: kat, summeAn: an, abweichung,
      stufe: gesamt < IONEN_DUENN ? 'duenn' : betrag <= IONEN_GUT ? 'gut' : betrag <= IONEN_PRUEFEN ? 'knapp' : 'pruefen' };
  }
  const ionenWasser = w => ionenbilanz(w, w.alkalitaet);
  const ionenSalz = s => ionenbilanz({ NO3: (s.NO3 || 0) * 10, NH4: (s.NH4 || 0) * 10, P: (s.P || 0) * 10, K: (s.K || 0) * 10, Ca: (s.Ca || 0) * 10, Mg: (s.Mg || 0) * 10, S: (s.S || 0) * 10 }, 0);
  function ionenLoesung(w, salze, x, z, sa, wgK, zielPH) {
    const ladungP = 1 + 1 / (1 + 10 ** (7.2 - zielPH));
    const saeureN = sa.N / MOLMASSE.N, saeureP = sa.P / MOLMASSE.P * ladungP, saeureS = (sa.S || 0) / MOLMASSE.S * 2;
    let rest = w.alkalitaet + wgK / MOLMASSE.K - saeureN - saeureP - saeureS;
    salze.forEach((s, j) => { if (s.co3) rest += x[j] / 138.205 * 1000 * (2 - hProCO3(zielPH)); });
    const b = ionenbilanz({ NO3: (w.NO3 || 0) + z.NO3 + sa.N, NH4: (w.NH4 || 0) + z.NH4, P: (w.P || 0) + z.P, K: w.K + z.K + wgK, Ca: w.Ca + z.Ca, Mg: w.Mg + z.Mg, S: w.S + z.S + (sa.S || 0), Na: w.Na, Cl: w.Cl }, rest);
    const anionen = Object.assign({}, b.anionen, { P: b.anionen.P + saeureP });
    const erg = ionenUrteil(b.kationen, anionen), plus = erg.abweichung >= 0;
    let staerkster = null;
    const melde = (art, name, d) => { if ((plus ? d : -d) > 0 && (!staerkster || Math.abs(d) > Math.abs(staerkster.differenz))) staerkster = { art, name, differenz: d }; };
    const wb = ionenWasser(w); melde('wasser', 'Wasser', wb.summeKat - wb.summeAn);
    salze.forEach((s, j) => { if (s.co3 || s.eisenLsg || s.zinkLsg) return; const sb = ionenSalz(s); melde('salz', s.name, (sb.summeKat - sb.summeAn) * x[j]); });
    erg.verursacher = staerkster;
    return erg;
  }

  function solver(salze, soll, basis, feMin, start, schnell, korr, vdMin = 0, grundSalz = null) {
    const n = salze.length, feMax = Math.max(FE_MAX, feMin > FE_MAX ? feMin * 1.05 : 0);
    const x = start ? start.slice() : new Array(n).fill(0.1);
    const GR = ['N', 'NH4', 'P', 'K', 'Ca', 'Mg', 'S', 'Fe'], iN = 0, iNH4 = 1, iFe = 7;
    const volld = salze.map(s => grundSalz && s.id === grundSalz ? 1 : 0);
    const beitrag = salze.map(s => GR.map(e => 10 * (e === 'N' ? (s.NO3 || 0) + (s.NH4 || 0) : (s[e] || 0))));
    const makroI = MAKRO.map(e => GR.indexOf(e));
    const teile = MAKRO.map((e, m) => ({ e, i: makroI[m] })).filter(p => !(soll[p.e] <= 0)), nT = teile.length;
    const tI = teile.map(p => p.i), tBasis = teile.map(p => basis[p.e]), tSoll = teile.map(p => soll[p.e]), tGew = teile.map(p => GEWICHT[p.e]);
    const tUeber = teile.map(p => korr ? (korr[p.e] ? 3 : 0.5) : UEBERSCHUSS_MILD[p.e] ? 0.5 : 1), tUnter = teile.map(p => korr ? (korr[p.e] ? 3 : 1.5) : 1);
    const bN = basis.N, bNH4 = basis.NH4, bFe = basis.Fe, nTeiler = Math.max(soll.N, 1), nh4Max = NH4_MAX;
    function ziel(rest, bj, t, quadrate, vd) {
      let f = 0;
      for (let m = 0; m < nT; m++) {
        const i = tI[m], s = tSoll[m];
        let d = (tBasis[m] + (rest[i] + bj[i] * t) - s) / s;
        d *= d < 0 ? tUnter[m] : tUeber[m];
        f += tGew[m] * d * d;
      }
      f += 1e-3 * quadrate;
      const zFe = rest[iFe] + bj[iFe] * t;
      const nh4 = Math.max(0, rest[iNH4] + bj[iNH4] * t + bNH4 - nh4Max * (rest[iN] + bj[iN] * t + bN)) / nTeiler;
      f += 100000 * (nh4 * nh4);
      if (feMin > 0) { const fe = Math.max(0, feMin - zFe - bFe) / feMin; f += 1000 * (fe * fe); }
      if (vdMin > 0) { const v = Math.max(0, vdMin - vd) / vdMin; f += 1000 * (v * v); } // Grundgabe Volldünger für die Spurenelemente
      const zuviel = Math.max(0, zFe + bFe - feMax) / feMax;
      f += 100 * (zuviel * zuviel);
      return f;
    }
    const GOLD = (Math.sqrt(5) - 1) / 2;
    const rest = new Array(GR.length).fill(0);
    for (let runde = 0; runde < (schnell ? 40 : 140); runde++) {
      let maxSchritt = 0;
      for (let j = 0; j < n; j++) {
        rest.fill(0); let quadRest = 0, vdRest = 0;
        for (let k = 0; k < n; k++) {
          if (k === j) continue;
          const bk = beitrag[k], xk = x[k];
          for (let i = 0; i < GR.length; i++) rest[i] += bk[i] * xk;
          quadRest += xk * xk;
          vdRest += volld[k] * xk;
        }
        const bj = beitrag[j];
        const f = t => ziel(rest, bj, t, quadRest + t * t, vdRest + volld[j] * t);
        let a = 0, b = Math.min(60, Math.max(3, (x[j] || 0) * 2));
        let c = b - GOLD * (b - a), d = a + GOLD * (b - a), fc = f(c), fd = f(d);
        for (let i = 0; i < (schnell ? 25 : 40); i++) {
          if (fc < fd) { b = d; d = c; fd = fc; c = b - GOLD * (b - a); fc = f(c); }
          else { a = c; c = d; fc = fd; d = a + GOLD * (b - a); fd = f(d); }
        }
        let neu = (a + b) / 2;
        if (f(0) <= f(neu)) neu = 0;
        maxSchritt = Math.max(maxSchritt, Math.abs(neu - x[j]));
        x[j] = neu;
      }
      if (maxSchritt < (schnell ? 1e-4 : 1e-5)) break;
    }
    return x;
  }

  function runden(g) {
    if (g >= 10) return Math.round(g * 10) / 10;
    return Math.round(g * 100) / 100;
  }

  const EC_WASSER_MAX = 0.40;
  function ecBedarf(D, wasser, profil, k) {
    const kal = D.kalibrierung, sa = saeure(wasser, D.saeure, kal, 0), soll = e => k * profil[e];
    const kation = (e, aeq) => Math.max(0, soll(e) - (wasser[e] || 0)) / aeq;
    let meq = kation('K', MOLMASSE.K) + kation('Ca', MOLMASSE.Ca / 2) + kation('Mg', MOLMASSE.Mg / 2);
    const sZuviel = Math.max(0, (wasser.S || 0) - soll('S')) / (MOLMASSE.S / 2);
    const caMgZuviel = Math.max(0, (wasser.Ca || 0) - soll('Ca')) / (MOLMASSE.Ca / 2) + Math.max(0, (wasser.Mg || 0) - soll('Mg')) / (MOLMASSE.Mg / 2);
    meq += Math.max(0, sZuviel - caMgZuviel);
    return wasser.ecGemessen + kal.ecProMmolSaeure * sa.mmol * ecSaeureFaktor(sa.mmol, D.saeure.typ, kal) + kal.ecSalzFaktor * meq / 10;
  }
  function ecWasserZuschlag(D, phase, ec) {
    if (!D.ecBezug) return { roh: 0, zuschlag: 0, begrenzt: false };
    const profil = D.phasen[phase].profil;
    let lo = 0, hi = 4;
    for (let i = 0; i < 30; i++) { const k = (lo + hi) / 2; if (ecBedarf(D, D.ecBezug, profil, k) > ec) hi = k; else lo = k; }
    let roh = ecBedarf(D, D.wasser, profil, lo) - ecBedarf(D, D.ecBezug, profil, lo);
    if (roh < 0 && D.wasser.ecGemessen >= D.ecBezug.ecGemessen) roh = 0;
    return { roh, zuschlag: Math.min(EC_WASSER_MAX, roh), begrenzt: roh > EC_WASSER_MAX + 0.005 };
  }
  // Ziel-EC ohne Rundung, vor und nach dem Zuschlag für das eigene Wasser
  function zielRoh(D, phase, typ, staerke, spar) {
    const p = D.phasen[phase];
    const band = typ === 'auto' ? p.ecAuto : p.ecPhoto;
    const mitte = (band[0] + band[1]) / 2;
    const deckel = typ === 'auto' && p.deckelAuto ? p.deckelAuto : p.deckel;
    let ec = Math.min(mitte * D.staerke[staerke], deckel);
    const bezug = ec;
    if (spar && D.spar && D.spar.phasen.includes(phase)) { const w = (D.ecBezug || D.wasser).ecGemessen; ec = w + Math.max(0, ec - w) * D.spar.faktor; }
    ec += ecWasserZuschlag(D, phase, ec).zuschlag;
    if (p.ueberWasser) ec = Math.max(ec, D.wasser.ecGemessen + p.ueberWasser);
    return { bezug, ec };
  }
  const zielEC = (D, phase, typ, staerke, spar) => Math.round(zielRoh(D, phase, typ, staerke, spar).ec * 100) / 100;

  const EC_LIMIT = 2.2; // mS/cm: darüber nur noch Wasser, außer das Ziel der Phase liegt selbst in dieser Höhe (siehe topUp)
  // Grenzen der EC je Phase, Sorte und Stärke (seit 1.12.0), aus Band und Deckel in DATEN.phasen. Vorher galt überall Ziel plus/minus 0,3.
  // Band und Deckel gelten für das Bezugswasser. Sie wandern um denselben Betrag mit wie das Ziel bei anderem Wasser (ecWasserZuschlag).
  // ziel: geltende Ziel-EC, auch verschoben (Doktor-Korrektur, Sparen); die Abstände kommen immer vom unverschobenen Ziel der Phase.
  // bandVon/bandBis: grüner Bereich. oben: ab hier EC−. unten: ab hier EC+. Dazwischen nur beobachten.
  // zuHart: Das Wasser allein liegt schon am Ziel oder darüber. Dann gibt es keine untere Grenze (unten 0), denn EC+ hätte dort keinen Sinn.
  function ecGrenzen(D, phase, typ, staerke, ziel) {
    const p = D.phasen[phase], auto = typ === 'auto', band = auto ? p.ecAuto : p.ecPhoto, f = D.staerke[staerke], rund = x => Math.round(x * 100 + 1e-6) / 100;
    const roh = zielRoh(D, phase, typ, staerke, false), basis = zielEC(D, phase, typ, staerke, false), z = ziel == null ? basis : ziel, halb = (band[1] - band[0]) / 2 * f, d = z - basis;
    const deckel = (auto && p.deckelAuto ? p.deckelAuto : p.deckel) * Math.min(1, f) + roh.ec - roh.bezug, oben = Math.max(roh.ec + halb, Math.min(roh.ec + 0.3, deckel));
    const boden = rund((D.wasser.ecGemessen || 0) + 0.05), zuHart = z < boden - 1e-9, bandVon = rund(roh.ec + d - halb), bandBis = rund(roh.ec + d + halb), o = Math.max(bandBis, rund(oben + d)), abstand = rund(o - z);
    return { ziel: z, bandVon: zuHart ? bandVon : Math.max(bandVon, boden), bandBis, oben: o, unten: zuHart ? 0 : Math.max(Math.min(bandVon, rund(z - abstand)), boden), abstand, zuHart };
  }
  // 'hoch' | 'ueber' | 'gut' | 'unter' | 'tief'. Fallen Band und Grenze zusammen, zählt der Randwert noch zum Band
  function ecStufe(ec, g) {
    if (ec == null || !g) return null; const e = 1e-9;
    if (ec >= g.bandVon - e && ec <= g.bandBis + e) return 'gut';
    return ec > g.bandBis ? ec >= g.oben - e ? 'hoch' : 'ueber' : ec <= g.unten + e ? 'tief' : 'unter';
  }
  // Ab dieser Abweichung in derselben Lösung erst nachmessen
  const ecSprungAb = g => Math.min(0.3, Math.max(0.15, g.abstand));
  const EC_LIMIT_ABSTAND = 0.3; // so weit darf der Tank über einem hohen Ziel liegen, bevor es nur noch Wasser gibt
  function ecMitKorrektur(ecZiel, ecDelta, ecWasser) {
    return Math.round(Math.max(ecWasser + 0.2, Math.min(Math.max(EC_LIMIT, ecZiel), ecZiel + ecDelta)) * 100) / 100;
  }

  function fehlendeNaehrstoffe(D, opt) {
    const profil = D.phasen[opt.phase].profil, w = D.wasser, sa = saeure(w, D.saeure, D.kalibrierung, 0), salpeter = D.saeure.typ === 'salpeter';
    const da = { N: (w.NO3 || 0) + (w.NH4 || 0) + sa.N, P: (w.P || 0) + sa.P, K: w.K || 0, Ca: w.Ca || 0, Mg: w.Mg || 0 };
    const salze = D.salze.filter(s => !(s.nurMitSalpeter && !salpeter) && !(opt.vorrat && opt.vorrat[s.id] === false) && (opt.auswahl && opt.auswahl[s.id] !== undefined ? opt.auswahl[s.id] : s.aktiv !== false));
    return Object.keys(da).filter(e => da[e] < profil[e] * 0.5 && !salze.some(s => (e === 'N' ? (s.NO3 || 0) + (s.NH4 || 0) : s[e] || 0) >= (s.fluessig ? 0.1 : 1)));
  }

  // Grundgabe Volldünger: Säuert nur Phosphorsäure an, deckt sie den Phosphor allein. Der Solver ließ den Volldünger dann ganz weg und
  // die Spurenelemente standen auf 0. Deshalb kommt so viel hinein, dass rund 0,2 mg/L Mangan da sind, aber höchstens die Mengen in
  // GRUND_MAX (mg/L), damit auch dünne oder ammoniumreiche Dünger nichts verschieben. In der Abreife bleibt es ohne Grundgabe.
  const GRUND_MN = 0.225, GRUND_MAX = { N: 20, P: 13.1, K: 40, NH4: 3 }, GRUND_EC = 0.6, GRUND_MN_MIN = 0.05;
  function grundGabe(D, phase, ecZiel, salze, ohneNH4) {
    if (D.saeure.typ !== 'phosphor' || D.saeure.zweit || phase === 'bluete_spaet') return null;
    const anteil = Math.min(1, Math.max(0, ecZiel - D.wasser.ecGemessen) / GRUND_EC);
    let beste = null;
    for (const s of salze) {
      if (s.gruppe !== 'volldünger' || !(s.Mn > 0)) continue;
      const je = { N: (s.NO3 || 0) + (s.NH4 || 0), P: s.P || 0, K: s.K || 0, NH4: s.NH4 || 0 };
      let gL = GRUND_MN / (10 * s.Mn);
      for (const e in je) if (je[e] > 0 && !(ohneNH4 && e === 'NH4')) gL = Math.min(gL, GRUND_MAX[e] / (10 * je[e]));
      const mn = gL * 10 * s.Mn;
      if (mn >= GRUND_MN_MIN && (!beste || mn > beste.mn)) beste = { salz: s, gL: gL * anteil, mn };
    }
    return beste && beste.gL > 0 ? beste : null;
  }

  // Kein Mangan im Rezept, obwohl ein Volldünger mit Mangan da ist (seit 1.11.0): Dann hilft Nachtragen nicht. Ob die Ammonium-Grenze
  // schuld ist, zeigt dieselbe Rechnung ohne Grenze. Am Rezept ändert das nichts. null = es ist wirklich kein solcher Dünger da
  function spurenGrund(D, opt) {
    const wahl = opt.auswahlVorher || opt.auswahl || {};
    const da = D.salze.filter(s => s.gruppe === 'volldünger' && s.Mn > 0 && !(opt.vorrat && opt.vorrat[s.id] === false) && (wahl[s.id] !== undefined ? wahl[s.id] : s.aktiv !== false));
    if (!da.length) return null;
    const namen = da.map(s => `„${s.name}“`).join(' und '), mehrere = da.length > 1, grenze = NH4_MAX;
    // Erst der schnelle Weg: Ohne die Ammonium-Grenze käme er als kleine Grundgabe für die Spurenelemente hinein
    let ammonium = !grundGabe(D, opt.phase, opt.ecZiel, da) && !!grundGabe(D, opt.phase, opt.ecZiel, da, true);
    if (!ammonium && da.some(s => s.NH4 > 0)) {
      NH4_MAX = 1;
      try { ammonium = rezept(D, Object.assign({}, opt, { auswahl: opt.auswahlVorher || opt.auswahl, ohneWinzig: false, ohneUrsache: true })).ist.Mn >= 0.02; } finally { NH4_MAX = grenze; }
    }
    const kopf = 'Es fehlen Spurenelemente: ' + namen + (mehrere ? ' enthalten' : ' enthält') + ' sie zwar, ';
    if (ammonium) return kopf + `${mehrere ? 'würden' : 'würde'} aber zu viel Ammonium mitbringen. Deshalb plant die App ${mehrere ? 'sie' : 'ihn'} hier nicht oder nur in winziger Menge ein. Nachtragen musst du nichts. Es hilft ein Volldünger mit weniger Ammonium oder ein Dünger nur mit Spurenelementen.`;
    return kopf + `${mehrere ? 'passen' : 'passt'} aber mit deinen anderen Düngern nicht oder nur in winziger Menge in dieses Rezept. Es hilft ein Volldünger mit anderem Verhältnis oder ein Dünger nur mit Spurenelementen.`;
  }

  function wahlWert(ist, anteilNH4, fe, profil, feMin) {
    let sIst = 0, sSoll = 0, form = 0;
    for (const e of MAKRO) { sIst += ist[e]; sSoll += profil[e]; }
    for (const e of MAKRO) { const p = ist[e] / sIst, q = profil[e] / sSoll; form += GEWICHT[e] * (p - q) * (p - q) / q; }
    const nh4Zuviel = Math.max(0, anteilNH4 - NH4_MAX) / NH4_MAX;
    const feZuwenig = feMin > 0 ? Math.max(0, feMin - fe) / feMin : 0;
    return form + nh4Zuviel * nh4Zuviel + feZuwenig * feZuwenig;
  }

  // Korrektur aus dem Pflanzendoktor (offset je Element, seit 3.33.0 in echten mg/L statt im Verhältnis):
  // vor = Rezept ohne Korrektur im vollen Tank, nach = gewünschter Wert. Harte Grenzen der Phase gelten für die echten Mengen;
  // die Korrektur geht bis an die Grenze, statt ganz auszufallen. Beide wandern mit der Ziel-EC (naehrGrenzen).
  function korrZiele(D, phase, r0, offset) {
    const grenzen = naehrGrenzen(D, phase, r0.ecZiel), o = {};
    for (const el of Object.keys(offset)) {
      const vor = r0.ist[el], f = offset[el], g = grenzen[el];
      if (!(vor > 0)) continue;
      let nach = vor * f, grenze = null;
      if (g && f > 1 && nach > g.oben) { nach = Math.max(vor, g.oben); grenze = g.oben; }
      if (g && f < 1) { const u = g.unten; if (nach < u) { nach = Math.min(vor, u); grenze = u; } }
      o[el] = { vor, nach, grenze };
    }
    return o;
  }
  const korrAktiv = iv => !!(iv && iv.topUpsRemaining > 0);
  function korrAnteile(iv) {
    if (iv.imTank) return { fertig: 1, teil: 0 };
    const n = Math.max(1, iv.topUpsGesamt || iv.topUpsRemaining);
    return { fertig: Math.max(0, n - iv.topUpsRemaining) / n, teil: 1 / n };
  }
  function rezeptKorrigiert(D, opt) {
    const iv = opt.intervention, ohne = Object.assign({}, opt, { intervention: iv.feBoost ? Object.assign({}, iv, { offset: null }) : null, korrTank: undefined });
    const r0 = rezept(D, ohne), tank = opt.korrTank, ziele = korrZiele(D, opt.phase, tank ? tank.r : r0, iv.offset);
    const soll = {}, korr = {}, hinweise = [];
    for (const e of MAKRO) soll[e] = r0.ist[e];
    for (const el of Object.keys(ziele)) {
      const z = ziele[el];
      if (z.grenze != null) hinweise.push(`${el}: Die Korrektur geht nur bis zur Grenze dieser Phase (${z.grenze.toFixed(0)} mg/L im Tank).`);
      if (Math.abs(z.nach / z.vor - 1) < 0.01) continue;
      korr[el] = true;
      if (!tank) { soll[el] = z.nach; continue; }
      const a = korrAnteile(iv), roh = r0.ist[el] * (1 + a.fertig * (z.nach / z.vor - 1)) + a.teil * (z.nach - z.vor) * tank.faktor;
      soll[el] = Math.min(r0.ist[el] * KRUG_KORR[1], Math.max(r0.ist[el] * KRUG_KORR[0], roh));
    }
    if (!Object.keys(korr).length) { r0.hinweise.unshift(...hinweise); return Object.assign(r0, { korrZiele: ziele }); }
    const r = rezept(D, Object.assign({}, ohne, { festSoll: soll, festK: r0.faktorK, korrElemente: korr }));
    r.hinweise.unshift(...hinweise);
    return Object.assign(r, { korrZiele: ziele });
  }
  const KRUG_KORR = [0.4, 2];

  function rezept(D, opt) {
    if (korrAktiv(opt.intervention) && opt.intervention.offset && !opt.festSoll) return rezeptKorrigiert(D, opt);
    const kal = D.kalibrierung, w = D.wasser;
    if (D.saeure.typ === 'phosphor' && D.saeure.zweit && opt.saeureAnteilP === undefined) {
      const schluessel = JSON.stringify([opt.phase, opt.ecZiel, opt.auswahl, opt.vorrat, opt.wasserglas,
        opt.intervention, opt.festSoll, opt.korrTank && opt.korrTank.faktor, opt.feMin, w, D.saeure, kal, NH4_MAX, D.salze, D.phasen[opt.phase]]);
      let anteil = ANTEIL_P_MERKER.get(schluessel);
      if (anteil === undefined) {
        const r0 = rezept(D, Object.assign({}, opt, { saeureAnteilP: 1 }));
        const wgH = opt.wasserglas > 0 && D.wasserglas ? wasserglasProMl(D.wasserglas).hBedarf * opt.wasserglas : 0;
        const aP = saeure(w, D.saeure, kal, wgH);
        const grenze = P_SAEURE_MAX * r0.soll.P;
        anteil = aP.P > grenze ? grenze / aP.P : 1;
        if (ANTEIL_P_MERKER.size >= 60) ANTEIL_P_MERKER.delete(ANTEIL_P_MERKER.keys().next().value);
        ANTEIL_P_MERKER.set(schluessel, anteil);
        if (anteil >= 1) return r0;
      }
      return rezept(D, Object.assign({}, opt, { saeureAnteilP: anteil }));
    }
    const salpeter = D.saeure.typ === 'salpeter';
    let salze = D.salze.filter(s => {
      if (s.nurMitSalpeter && !salpeter) return false;
      if (opt.vorrat && opt.vorrat[s.id] === false) return false;
      if (opt.auswahl && opt.auswahl[s.id] !== undefined) return opt.auswahl[s.id];
      return s.aktiv !== false;
    }).map(s => {
      if (!s.co3) return s;
      return Object.assign({}, s, { NO3: hProCO3(D.saeure.zielPH) * 14.007 / 138.205 * 100 });
    });
    // Zink-Lösung (seit 1.15.0): nimmt an der Rechnung nicht teil, füllt am Ende nur das Zink bis zum Ziel auf
    const zinkLsg = salze.find(s => s.zinkLsg) || null;
    if (zinkLsg) salze = salze.filter(s => !s.zinkLsg);
    const ph = D.phasen[opt.phase];
    const basisProfil = ph.profil;
    const profil = Object.assign({}, opt.festSoll || basisProfil);
    const iv = opt.intervention;
    const wgDosis = opt.wasserglas > 0 && D.wasserglas ? opt.wasserglas : 0;
    const wg = wgDosis ? wasserglasProMl(D.wasserglas) : { K: 0, Si: 0, hBedarf: 0 };
    const fP = opt.saeureAnteilP !== undefined ? Math.min(1, Math.max(0, opt.saeureAnteilP)) : 1;
    const misch = D.saeure.typ === 'phosphor' && !!D.saeure.zweit && fP < 1;
    const saeureBerechne = extraH => {
      if (!misch) return saeure(w, D.saeure, kal, extraH);
      const aP = saeure(w, D.saeure, kal, extraH);
      const aN = saeure(w, { typ: D.saeure.zweit.typ, konz: D.saeure.zweit.konz, zielPH: D.saeure.zielPH }, kal, extraH);
      const mP = aP.mmol * fP, mN = aN.mmol * (1 - fP);
      return {
        mmol: mP + mN, P: aP.P * fP, N: aN.N * (1 - fP), S: (aN.S || 0) * (1 - fP), mmolProMl: (mP + mN) / (mP / aP.mmolProMl + mN / aN.mmolProMl),
        name: aP.name + ' und ' + aN.name,
        teile: [{ typ: 'phosphor', name: aP.name, mmol: mP, mmolProMl: aP.mmolProMl }, { typ: D.saeure.zweit.typ, name: aN.name, mmol: mN, mmolProMl: aN.mmolProMl }],
      };
    };
    const sa = saeureBerechne(wg.hBedarf * wgDosis);
    const basis = { N: w.NO3 + w.NH4 + sa.N, NH4: w.NH4, P: w.P + sa.P, K: w.K + wg.K * wgDosis, Ca: w.Ca, Mg: w.Mg, S: w.S + (sa.S || 0), Fe: 0 };
    let feMin = opt.feMin !== undefined ? opt.feMin : Math.min(0.8, Math.max(0.25, 0.5 * (opt.ecZiel - w.ecGemessen)));
    if (opt.feMin === undefined && salze.some(s => s.eisenLsg)) feMin = Math.max(feMin, FE_MIT_LOESUNG);
    if (korrAktiv(iv) && iv.feBoost) {
      const ziel = salze.some(s => s.eisenLsg) ? iv.feBoost : Math.min(iv.feBoost, FE_MIT_LOESUNG), plus = Math.max(0, ziel - feMin);
      const a = korrAnteile(iv), anteil = opt.korrTank ? a.fertig + a.teil * opt.korrTank.faktor : 1;
      feMin = Math.min(Math.max(feMin, FE_KRUG_MAX), feMin + plus * anteil);
    }
    const hinweise = D.ohne && D.ohne.hinweis ? [D.ohne.hinweis] : [], gabe = grundGabe(D, opt.phase, opt.ecZiel, salze), grund = gabe ? gabe.salz : null;
    const vdMin = liste => grund && liste.includes(grund) ? gabe.gL : 0, gId = grund ? grund.id : null;
    if (misch) hinweise.push(`Die Phosphorsäure bringt nur etwa ${sa.P.toFixed(0)} mg/L Phosphor (höchstens ein Drittel vom Ziel). Den Rest der pH-Senkung macht die ${D.saeure.zweit.typ === 'schwefel' ? 'Schwefelsäure' : 'Salpetersäure'}, damit die Nährstoffe vor allem aus den Salzen kommen.`);

    const saBasis = saeureBerechne(0);
    saBasis.ecFaktor = ecSaeureFaktor(saBasis.mmol, misch && fP < 0.5 ? D.saeure.zweit.typ : D.saeure.typ, kal);
    function loese(liste, schnell, fe = feMin) {
      if (opt.festSoll) {
        const x = solver(liste, profil, basis, fe, null, schnell, opt.korrElemente, vdMin(liste), gId), z = zugabe(liste, x), ist = {};
        const ec = ecSchaetzung(Object.assign({}, z, { K: z.K + wg.K * wgDosis }), w.ecGemessen, saBasis.mmol * (saBasis.ecFaktor || 1), kal);
        let f = 0; for (const e of MAKRO) { ist[e] = basis[e] + z[e]; const d = (ist[e] - profil[e]) / profil[e]; f += GEWICHT[e] * d * d; }
        return { x, k: opt.festK, ec, z, soll: Object.assign({}, profil), guete: f, wahl: wahlWert(ist, nh4Anteil(z.NH4 + basis.NH4, z.N + basis.N), z.Fe + basis.Fe, profil, feMin) };
      }
      let lo = 0.05, hi = 2.5, x = null, k = 1, ec = null, z = null;
      for (let i = 0; i < (schnell ? 12 : 22); i++) {
        k = (lo + hi) / 2;
        const soll = {}; for (const e of MAKRO) soll[e] = profil[e] * k;
        x = solver(liste, soll, basis, fe, null, schnell, undefined, vdMin(liste), gId);
        z = zugabe(liste, x);
        ec = ecSchaetzung(Object.assign({}, z, { K: z.K + wg.K * wgDosis }), w.ecGemessen, saBasis.mmol * (saBasis.ecFaktor || 1), kal);
        if (ec.gesamt > opt.ecZiel) hi = k; else lo = k;
      }
      const soll = {}; for (const e of MAKRO) soll[e] = profil[e] * k;
      let f = 0; for (const e of MAKRO) { let d = ((basis[e] + z[e]) - soll[e]) / soll[e]; if (d > 0 && UEBERSCHUSS_MILD[e]) d *= 0.5; f += GEWICHT[e] * d * d; }
      const ist = {}; for (const e of MAKRO) ist[e] = basis[e] + z[e];
      const wahl = wahlWert(ist, nh4Anteil(z.NH4 + basis.NH4, z.N + basis.N), z.Fe + basis.Fe, profil, feMin);
      return { x, k, ec, z, soll, guete: f, wahl };
    }

    const gruppen = {};
    salze.forEach(s => { if (s.gruppe) (gruppen[s.gruppe] = gruppen[s.gruppe] || []).push(s); });
    for (const g in gruppen) {
      if (gruppen[g].length < 2) continue;
      const andere = salze.filter(s => s.gruppe !== g);
      let bester = null;
      gruppen[g].forEach(s => {
        if (g === 'volldünger' && grund && s !== grund) return; // die Grundgabe ist gesetzt, ein zweiter darf unten dazukommen
        const r = loese(andere.concat([s]), true);
        if (!bester || r.wahl < bester.wahl - 1e-9) bester = { guete: r.guete, wahl: r.wahl, s };
      });
      let zweiter = null, besteGuete = bester.wahl;
      gruppen[g].forEach(s => {
        if (s === bester.s) return;
        const r = loese(andere.concat([bester.s, s]), true);
        if (r.wahl < besteGuete * 0.9) { besteGuete = r.wahl; zweiter = s; }
      });
      const genommen = zweiter ? [bester.s, zweiter] : [bester.s];
      const raus = gruppen[g].filter(s => !genommen.includes(s));
      salze = andere.concat(genommen).sort((a, b) => D.salze.indexOf(a) - D.salze.indexOf(b));
      hinweise.push(`Von deinen Volldüngern passt ${genommen.map(s => s.name).join(' zusammen mit ')} hier am besten.` +
        (raus.length ? ` ${raus.map(s => s.name).join(' und ')} ${raus.length > 1 ? 'werden' : 'wird'} in dieser Phase nicht eingeplant.` : ''));
    }

    const erg = loese(salze, false);
    const x = erg.x, k = erg.k, ec = erg.ec, z = erg.z, soll = erg.soll;
    const feKnapp = feMin > 0 && opt.feMin === undefined && z.Fe + basis.Fe < feMin * 0.8;
    const feTeuer = feMin > 0 && opt.feMin === undefined && !feKnapp && k > 0.1 && z.Fe + basis.Fe < feMin * 1.05 &&
      k < FE_TEUER * loese(salze, true, 0).k;
    if (feKnapp || feTeuer) {
      const bewerte = r => wahlWert(r.ist, r.ist.NH4anteil, r.ist.Fe, profil, feMin);
      const kandidaten = FE_LOCKERN.map(f => ({ f, r: rezept(D, Object.assign({}, opt, { feMin: feMin * f })) }));
      const kMax = Math.max(...kandidaten.map(c => c.r.faktorK));
      let beste = null;
      for (const c of kandidaten) {
        if (c.r.faktorK < kMax * (feTeuer ? FE_TEUER : 0.5)) continue;
        const w = bewerte(c.r);
        if (!beste || w < beste.w - 1e-9) beste = Object.assign({ w }, c);
      }
      if (beste.f < 1) beste.r.hinweise.push('Mit den vorrätigen Salzen reicht das Eisen nicht, ohne zu viel Ammonium oder zu wenig von anderem einzuplanen. Ein Volldünger mit mehr Eisen oder ein Eisenchelat (Mehr › Salze) würde helfen.');
      return beste.r;
    }

    const ecOhneSalz = w.ecGemessen + kal.ecProMmolSaeure * saBasis.mmol * (saBasis.ecFaktor || 1) + kal.ecSalzFaktor * wg.K * wgDosis / 39.098 / 10;
    if (ecOhneSalz >= opt.ecZiel) hinweise.push(`Wasser und Säure ergeben schon EC ${ecOhneSalz.toFixed(2)} – Ziel ${opt.ecZiel.toFixed(2)} ist damit nicht erreichbar.`);
    else if (opt.ecZiel - ecOhneSalz < 0.35) hinweise.push(`Von der Ziel-EC ${opt.ecZiel.toFixed(2)} bleiben nach Leitungswasser und Säure nur ${(opt.ecZiel - ecOhneSalz).toFixed(2)} für Nährstoffe. Die Lösung wird dünn, Stickstoff und Eisen bleiben knapp. Besser: eine höhere Ziel-EC fahren (Stärke hochstellen), weniger stark ansäuern oder mit Regen- oder Osmosewasser mischen.`);

    // Zink ergänzen, erst jetzt: Alle anderen Mengen bleiben so wie ohne Zink-Lösung. In der Abreife ist das Ziel 0, dann kommt nichts dazu.
    const zinkG = (D.naehr.spuren[D.naehr.spurenVon[opt.phase] || opt.phase] || {}).Zn || [0, 0, 0, 0, 0], zinkZiel = zinkG[2];
    if (zinkLsg && zinkLsg.Zn > 0 && zinkZiel > z.Zn) {
      const gL = (zinkZiel - z.Zn) / (zinkLsg.Zn * 10);
      salze = salze.concat([zinkLsg]); x.push(gL); z.Zn = zinkZiel;
    }

    const ist = {};
    for (const e of MAKRO) ist[e] = basis[e] + z[e];
    ist.NH4anteil = nh4Anteil(z.NH4 + basis.NH4, ist.N);
    for (const e of SPUREN) ist[e] = z[e];
    ist.Si = wg.Si * wgDosis;

    for (const e of MAKRO) {
      const abw = (ist[e] - soll[e]) / soll[e];
      const wasserAnteil = e === 'Ca' ? w.Ca : e === 'Mg' ? w.Mg : e === 'S' ? w.S : 0;
      if (wasserAnteil >= soll[e]) hinweise.push(`${e}: Das Wasser deckt den Bedarf schon (${wasserAnteil.toFixed(0)} mg/L im Wasser, Soll ${soll[e].toFixed(0)}).`);
      else if (e === 'P' && gabe && abw > 0.3 && ist.P > grenzeHoch(D, opt.phase, e, opt.ecZiel) && z.P > 0 && sa.P <= grenzeHoch(D, opt.phase, e, opt.ecZiel)) hinweise.push(`Phosphor liegt mit ${ist.P.toFixed(0)} mg/L etwas über dem Ziel (${soll.P.toFixed(0)}). ${sa.P.toFixed(0)} mg/L bringt die Phosphorsäure, der Rest steckt im Volldünger, der wegen der Spurenelemente dabei ist. Mit Salpeter- oder Schwefelsäure wäre es weniger.`);
      else if (abw > 0.3 && ist[e] > grenzeHoch(D, opt.phase, e, opt.ecZiel)) hinweise.push(`${e} liegt bei ${ist[e].toFixed(0)} mg/L, das ist zu viel (Ziel ${soll[e].toFixed(0)}, höchstens ${Math.round(grenzeHoch(D, opt.phase, e, opt.ecZiel))}).` + (e === 'P' && sa.P > soll.P ? ` ${sa.P.toFixed(0)} mg/L davon bringt die Phosphorsäure. Besser: Salpetersäure oder Schwefelsäure zum pH-Senken nehmen oder das Wasser mit Osmose- oder Regenwasser mischen.` : ''));
      else if (abw < -0.15) hinweise.push(`${e} liegt ${(-abw * 100).toFixed(0)} % unter Soll – mit den vorrätigen Salzen nicht besser erreichbar.`);
    }
    const vielNH4 = salze.filter(s => s.gruppe && (s.NH4 || 0) > 0.3 * ((s.NO3 || 0) + (s.NH4 || 0))).map(s => s.name);
    if (vielNH4.length && ist.NH4anteil > NH4_MAX - 0.03) {
      hinweise.push(`${vielNH4.join(' und ')}: viel Ammonium. Die App begrenzt NH₄ auf ${Math.round(NH4_MAX * 100)} % des Stickstoffs – dadurch wird der Volldünger gedrosselt, und N, K, Mg sowie Eisen können knapp werden. Die Grenze steht unter Mehr › Säure und pH. Alternativ: ein Volldünger mit weniger Ammonium und Stickstoff aus Kaliumnitrat, Calciumnitrat und Magnesiumnitrat.`);
    }
    if (sa.N > 15 && ist.N > 0 && sa.N / ist.N > 0.35) {
      hinweise.push('Ein großer Teil des Stickstoffs kommt aus der Salpetersäure (pH-Korrektur). Die Hauptmenge sollte aus den Salzen kommen (Kaliumnitrat, Calciumnitrat, Magnesiumnitrat). Prüfe, ob diese aktiv und vorrätig sind.');
    }
    if (D.saeure && D.saeure.typ === 'salpeter' && (D.saeure.konz || 0) > 0 && (D.saeure.konz || 0) < 10) {
      hinweise.push(`Salpetersäure mit ${String(D.saeure.konz).replace('.', ',')} % ist stark verdünnt, deshalb brauchst du davon viel mehr Milliliter. Das ist in Ordnung, wenn dieser Wert auf der Flasche steht. Sonst bitte unter Mehr › Säure und pH ändern.`);
    }
    if (ist.Mg < soll.Mg * 0.75 && !salze.some(s => (s.Mg || 0) >= (s.fluessig ? 1 : 5))) hinweise.push('Für mehr Magnesium fehlt ein Salz, zum Beispiel Bittersalz. Eintragen unter Mehr → Dünger.');
    if (ist.P < soll.P * 0.75 && !salze.some(s => (s.P || 0) >= (s.fluessig ? 1 : 5))) hinweise.push('Für mehr Phosphor fehlt ein Salz mit viel P, zum Beispiel ein phosphorbetonter Volldünger oder Monokaliumphosphat. Eintragen unter Mehr → Dünger.');
    const ersatzK = salze.some(s => s.co3);
    const fehlend = D.salze.filter(s => !s.zinkLsg && opt.vorrat && opt.vorrat[s.id] === false && s.aktiv !== false && !(s.nurMitSalpeter && !salpeter))
      .filter(s => !(s.id === 'kno3' && ersatzK)).map(s => s.name);
    if (fehlend.length) {
      const fehlendeSalze = D.salze.filter(s => !s.zinkLsg && opt.vorrat && opt.vorrat[s.id] === false && s.aktiv !== false && !(s.nurMitSalpeter && !salpeter));
      const liefert = e => fehlendeSalze.some(s => (e === 'N' ? (s.NO3 || 0) + (s.NH4 || 0) : (s[e] || 0)) > 0.5);
      let schlimmstes = null, abwMin = 0;
      for (const e of ['N', 'P', 'K', 'Ca', 'Mg']) { if (!liefert(e)) continue; const a = (ist[e] - soll[e]) / soll[e]; if (a < abwMin) { abwMin = a; schlimmstes = e; } }
      hinweise.push(`Nicht vorrätig: ${fehlend.join(', ')}.` + (schlimmstes ? ` Dadurch fehlt vor allem ${schlimmstes} (${(abwMin * 100).toFixed(0)} % gegenüber dem Verhältnis).` : ''));
    }
    if (w.Na > 50) hinweise.push(`Natrium im Wasser ${w.Na.toFixed(0)} mg/L (über 50). Die Pflanze nimmt es kaum auf, es reichert sich im Tank an. Öfter neu ansetzen oder Osmose- bzw. Regenwasser beimischen.`);
    if (w.Cl > 100) hinweise.push(`Chlorid im Wasser ${w.Cl.toFixed(0)} mg/L (über 100). Es reichert sich im Tank an und kann die Wurzeln schädigen. Öfter neu ansetzen oder Osmose- bzw. Regenwasser beimischen.`);
    const iapGips = (ist.Ca / (MOLMASSE.Ca * 1000)) * (ist.S / (MOLMASSE.S * 1000));
    if (iapGips > KSP_GIPS) {
      hinweise.push(`Fällungsschutz: Calcium (${ist.Ca.toFixed(0)} mg/L) und Sulfat (${ist.S.toFixed(0)} mg/L) überschreiten zusammen das Löslichkeitsprodukt von Gips (${(iapGips * 1e5).toFixed(1)} × 10⁻⁵ mol²/L², Grenze 2,4). Ein Teil fällt aus und steht der Pflanze nicht mehr zur Verfügung. Das fällt vor allem bei hartem Wasser mit viel Sulfat auf.`);
    }
    if (ist.NH4anteil > NH4_MAX + 0.01) hinweise.push(`Ammonium-Anteil ${(ist.NH4anteil * 100).toFixed(0)} % (Ziel höchstens ${Math.round(NH4_MAX * 100)} %).`);
    // Unter der harten Grenze der Phase eine klare Warnung (seit 1.21.0), die Oberfläche zeigt sie in einem eigenen Kasten. In der Abreife ist die Grenze 0.
    const feG = (D.naehr.spuren[D.naehr.spurenVon[opt.phase] || opt.phase] || {}).Fe || [0, 0, 0], feText = v => String(v).replace('.', ',');
    if (ist.Fe < feG[0]) hinweise.push(`Zu wenig Eisen: nur ${feText(ist.Fe.toFixed(2))} mg/L, mindestens ${feText(feG[0])} sind nötig (Ziel ${feText(feG[2])}). So werden die jungen Blätter gelb. ` +
      (salze.some(s => s.eisenLsg) ? 'Prüfe die Werte der Eisen-Lösung unter Mehr → Dünger.' : 'Nimm vor dem Mischen eine Eisen-Lösung dazu: Mehr → Dünger.'));
    else if (ist.Fe < 0.5) hinweise.push(`Eisen nur ${ist.Fe.toFixed(2)} mg/L – eher knapp.`);
    if (ist.Fe > Math.max(3, feMin * 1.05)) hinweise.push(`Eisen ${ist.Fe.toFixed(1)} mg/L – über 3 mg/L.`);
    if (ist.Si > 40) hinweise.push(`Silizium ${ist.Si.toFixed(0)} mg/L – über 40 mg/L, das ist zu viel. Weniger Kaliwasserglas nehmen.`);
    else if (ist.Si > 25) hinweise.push(`Silizium ${ist.Si.toFixed(0)} mg/L – im sicheren Bereich bis 40, aber bei länger stehender Lösung (DWC) sind 15 bis 25 besser.`);
    const borSoll = SPUREN_REF.B * ist.N / 100;
    if (ist.B < borSoll * 0.25) hinweise.push(`Bor nur ${ist.B.toFixed(2)} mg/L aus den Salzen – knapp (gut wären etwa ${borSoll.toFixed(2)}). Leitungswasser bringt oft etwas mit (steht im Wasserbericht). Sonst hilft ein Spurenelement-Dünger mit Bor.`);
    // Zink (seit 1.15.0): gemessen am Ziel der Phase, dafür gibt es die Zink-Lösung
    if (!zinkLsg && ist.Zn < zinkG[1] - 1e-9) hinweise.push(`Zink nur ${ist.Zn.toFixed(2).replace('.', ',')} mg/L, das Ziel ist ${zinkZiel.toFixed(2).replace('.', ',')}. Mit einer Zink-Lösung füllt die App das auf. Du findest sie unter Mehr → Dünger in der Düngerliste.`);
    if (opt.phase !== 'bluete_spaet' && ist.Mn < 0.02 && !opt.ohneUrsache) hinweise.push(spurenGrund(D, opt) || 'Es fehlen Spurenelemente: In diesem Rezept ist kein Mangan, und Bor, Zink, Kupfer und Molybdän fehlen dann meist auch. Steht Mangan auf dem Etikett deines Volldüngers, trag es unter Mehr → Dünger nach. Sonst hilft ein Volldünger mit Spurenelementen.');
    if (!opt.festSoll && Math.abs(ec.gesamt - opt.ecZiel) > 0.15) hinweise.push(`Geschätzte EC ${ec.gesamt.toFixed(2)} weicht mehr als 0,15 vom Ziel ab.`);

    if (!opt.ohneWinzig) {
      const winzig = salze.filter((s, j) => s !== grund && x[j] * opt.liter > 0.005 && x[j] * opt.liter < 0.25 && !s.co3 && !s.loesungGProL);
      if (winzig.length) {
        const auswahl = Object.assign({}, opt.auswahl);
        winzig.forEach(s => auswahl[s.id] = false);
        const r2 = rezept(D, Object.assign({}, opt, { auswahl, ohneWinzig: true, auswahlVorher: opt.auswahl || {} }));
        const guete = r => MAKRO.reduce((f, e) => f + GEWICHT[e] * ((r.ist[e] - r.soll[e]) / r.soll[e]) ** 2, 0);
        const r1guete = MAKRO.reduce((f, e) => f + GEWICHT[e] * (((basis[e] + z[e]) - soll[e]) / soll[e]) ** 2, 0);
        if (guete(r2) <= r1guete * 1.15 + 0.01) return r2;
      }
    }

    const ionen = ionenLoesung(w, salze, x, z, sa, wg.K * wgDosis, D.saeure.zielPH);
    if (ionen.stufe === 'pruefen') hinweise.push(`Ionenbilanz: ${ionen.abweichung > 0 ? 'Kationen' : 'Anionen'} überwiegen um ${Math.abs(ionen.abweichung).toFixed(0)} %. In einer echten Lösung geht das nicht, also ist ein eingetragener Wert falsch oder fehlt.` +
      (ionen.verursacher ? (ionen.verursacher.art === 'wasser' ? ' Am meisten trägt das Wasser bei: Bitte die Werte mit der Wasseranalyse vergleichen.' : ` Am meisten trägt „${ionen.verursacher.name}“ bei: Bitte die Gehalte mit dem Etikett vergleichen. Enthält es Chlorid, Natrium oder Carbonat, ist die Abweichung normal, denn danach fragt die App nicht.`) : ''));

    const mengen = [];
    let extraMmolH = 0;
    const reihe = D.reihenfolge;
    salze.map((s, j) => ({ s, gL: x[j] }))
      .filter(m => m.gL * opt.liter >= (m.s.zinkLsg ? 0.0003 * m.s.loesungGProL : 0.005)) // Zink ab 0,3 ml, sonst fiele es in kleinen Kannen weg
      .sort((a, b) => reihe.indexOf(a.s.id) - reihe.indexOf(b.s.id))
      .forEach(m => {
        const g = m.gL * opt.liter;
        const gr = runden(g);
        const eintrag = { id: m.s.id, name: m.s.name, gProL: m.gL, gramm: gr, calcium: (m.s.Ca || 0) > 0 };
        if (m.s.loesungGProL) eintrag.ml = Math.round(g / m.s.loesungGProL * 1000 * 10) / 10;
        if (m.s.fluessig) eintrag.fluessig = true;
        if (m.s.co3) eintrag.co3 = true;
        if (m.s.co3) extraMmolH += g / 138.205 * 1000 * hProCO3(D.saeure.zielPH);
        mengen.push(eintrag);
        if (g < 0.3 && !m.s.loesungGProL) hinweise.push(`${m.s.name}: nur ${gr.toFixed(2)} g – kleine Menge, Waage ist hier ungenau.`);
        if (m.s.fluessig && eintrag.ml < 1) hinweise.push(`${m.s.name}: nur ${eintrag.ml.toFixed(1)} ml – kleine Menge, am besten mit einer Spritze oder Pipette abmessen.`);
      });
    const hProSaeure = D.saeure.typ === 'phosphor' ? 1 + 1 / (1 + 10 ** (7.2 - D.saeure.zielPH)) : 1;
    let saeureMl = (sa.mmol * opt.liter + extraMmolH / hProSaeure) / sa.mmolProMl;
    let saeureTeile = null;
    if (sa.teile) {
      saeureTeile = sa.teile.map(t => { const ml = Math.round(t.mmol * opt.liter / t.mmolProMl * 10) / 10; return { name: t.name, ml, zuerstMl: Math.round(ml * 0.75 * 10) / 10 }; });
      saeureMl = sa.teile.reduce((a, t) => a + t.mmol * opt.liter / t.mmolProMl, 0);
    }

    // Säure dieser Mischung in mmol je Liter, je Sorte und ungerundet (seit 1.17.2, für die Beobachtung). Ohne Säure leer.
    const saeureMmol = (sa.teile ? sa.teile.map(t => ({ typ: t.typ, mmolProL: t.mmol }))
      : [{ typ: D.saeure.typ, mmolProL: D.saeure.typ === 'keine' ? 0 : sa.mmol + extraMmolH / hProSaeure / opt.liter }]).filter(t => t.mmolProL > 0);

    return Object.assign(D.ohne && D.ohne.ok ? { phOhne: phOhne(w.alkalitaet + wg.hBedarf * wgDosis, ist.P) } : {}, {
      liter: opt.liter, ecZiel: opt.ecZiel, faktorK: k,
      mengen,
      wasserglasMl: wgDosis ? Math.round(wgDosis * opt.liter * 10) / 10 : 0,
      saeure: { name: sa.name, ml: Math.round(saeureMl * 10) / 10, zuerstMl: Math.round(saeureMl * 0.75 * 10) / 10, teile: saeureTeile, mmol: saeureMmol },
      ec: { vorSaeure: ec.vorSaeure, gesamt: ec.gesamt, saeure: ec.gesamt - ec.vorSaeure },
      soll, ist, ionen, hinweise,
      gips: iapGips > KSP_GIPS, // Calcium und Sulfat flocken aus (seit 1.21.0 auch als Wert, für die Tauschlösung)
    });
  }

  function vollansatz(D, opt) {
    const h = Math.min(opt.fuellhoehe, D.eimer.maxFuell);
    let ecZiel = zielEC(D, opt.phase, opt.typ, opt.staerke, opt.spar);
    const iv = opt.intervention;
    if (iv && iv.topUpsRemaining > 0 && iv.ecDelta) {
      ecZiel = ecMitKorrektur(ecZiel, iv.ecDelta, D.wasser.ecGemessen);
    }
    const r = rezept(D, { phase: opt.phase, liter: liter(D.eimer, h), ecZiel, vorrat: opt.vorrat, auswahl: opt.auswahl, wasserglas: opt.wasserglas, intervention: opt.intervention });
    if (opt.fuellhoehe > D.eimer.maxFuell) r.hinweise.unshift(`Füllhöhe auf ${D.eimer.maxFuell} cm begrenzt – Luftspalt unter dem Netztopf.`);
    r.fuellhoehe = h;
    return r;
  }

  const VERBRAUCH_EC_HOCH = 1.25, VERBRAUCH_EC_NIEDRIG = 0.6;

  const PH_WURZELN = 'Behalte den pH im Blick und sieh dir die Wurzeln an: hell und fest ist gut.';
  function schemaAuswertung(opt, ecZiel, ecW, umsatz, ballastStufe) {
    const tEc = opt.trendEc || 'static', tPh = opt.trendPh || 'static';
    const konfidenz = umsatz < 1 ? 'hoch' : umsatz < 2.2 ? 'mittel' : 'niedrig';
    const unsicherheit = Math.round((0.05 + Math.min(0.25, umsatz * 0.07)) * 100) / 100;
    const basis = { konfidenz, unsicherheit, ecZiel: null, hinweis: '', stufe: '' };
    if (ballastStufe === 2) {
      return Object.assign(basis, { stufe: 'Ballast-Limit erreicht',
        hinweis: 'Im Tank sammelt sich seit dem letzten Neuansatz zu viel Ballast (Natrium, Chlorid). Weiteres Nachfüllen häuft ihn nur an: Lieber einen Teil der Lösung wechseln oder neu ansetzen.' });
    }
    if (tEc === 'rising' && tPh === 'falling') {
      return Object.assign(basis, { stufe: 'EC steigt, pH fällt', nurWasser: true, ecZiel: Math.max(ecW + 0.3, Math.round((ecZiel - 0.2) * 100) / 100),
        hinweis: 'Die EC steigt, während der pH fällt: Die Pflanze verdunstet mehr Wasser, als Salze aufnimmt, und nimmt dabei Ammonium auf. Nur mit Wasser nachfüllen und den Tank bald wechseln.' });
    }
    if (tEc === 'rising') {
      return Object.assign(basis, { stufe: 'EC steigt', ecZiel: Math.max(ecW + 0.3, Math.round((ecZiel - 0.15) * 100) / 100),
        hinweis: 'Die EC steigt: Die Pflanze verdunstet mehr Wasser, als Salze aufnimmt. Deshalb etwas schwächer nachfüllen.' });
    }
    if (tEc === 'falling' && tPh === 'rising') {
      return Object.assign(basis, { stufe: 'EC fällt, pH steigt', ecZiel: Math.max(ecZiel, Math.min(2.3, Math.round((ecZiel + 0.1) * 100) / 100)),
        hinweis: 'Die EC fällt, während der pH steigt: Die Pflanze nimmt mehr Nährstoffe auf, als nachkommen. Etwas kräftiger nachfüllen.' });
    }
    if (tEc === 'falling' && tPh === 'falling') {
      // EC und pH fallen: die Pflanze zehrt stark, und das Ammonium wirkt sauer.
      // Bis 1.11.0 stand hier „kräftiger nachfüllen“, gerechnet wurde aber mit der normalen Stärke.
      return Object.assign(basis, { stufe: 'EC fällt, pH fällt', ecZiel: Math.max(ecZiel, Math.min(2.3, Math.round((ecZiel + 0.1) * 100) / 100)),
        hinweis: 'EC und pH fallen: Die Pflanze nimmt mehr Nährstoffe auf, als nachkommen. Etwas kräftiger nachfüllen.', dazu: PH_WURZELN });
    }
    if (tEc === 'falling') {
      return Object.assign(basis, { stufe: 'EC fällt', ecZiel: Math.max(ecZiel, Math.min(2.3, Math.round((ecZiel + 0.1) * 100) / 100)),
        hinweis: 'Die EC fällt: Die Pflanze nimmt mehr Nährstoffe auf, als nachkommen. Etwas kräftiger nachfüllen.' });
    }
    if (tPh === 'falling') {
      // EC gleich, pH fällt (seit 1.12.0): Menge bleibt, nur beobachten
      return Object.assign(basis, { stufe: 'EC stabil, pH fällt', dazu: 'Der pH fällt bei gleicher EC. Das kann harmlos sein, zum Beispiel wenn die Pflanze Ammonium aufnimmt. Die Menge bleibt gleich. ' + PH_WURZELN });
    }
    return Object.assign(basis, { stufe: 'EC stabil', hinweis: '' });
  }
  // Stärkste Lösung, die nachgefüllt oder getauscht wird
  const krugMax = ecZiel => Math.max(ecZiel * 1.5, ecZiel + 0.5);
  // EC durch einen Tausch auf das Ziel bringen (seit 1.12.0): Nährlösung raus, gleich viel Wasser (EC zu hoch) oder kräftigere Lösung (EC zu
  // niedrig) hinein. Höchstens ein Viertel auf einmal. schritte: so viele, bis
  // die EC wieder zwischen unten und oben liegt (aus ecGrenzen, ohne Angabe 0,3 neben dem Ziel). Wäre insgesamt mehr als die halbe Tankmenge nötig, lohnt der Neuansatz (neu: true).
  // o.ecStark (seit 1.21.0): schwächere Lösung als krugMax, falls die starke ausflocken würde. Muss über dem Ziel liegen.
  // o: { ec, ziel, ecWasser, liter }. Rückgabe { hoch, ecNeu, voll, liter, danach, schritte, neu } oder null, wenn nichts zu tun oder etwas unbekannt ist
  function ecTausch(o) {
    const { ec, ziel, liter } = o, w = o.ecWasser || 0, oben = o.oben != null ? o.oben : ziel + 0.3, unten = o.unten != null ? o.unten : ziel - 0.3;
    if (ec == null || !(ec > 0) || !(ziel > 0) || !(liter > 0) || Math.abs(ec - ziel) < 1e-9) return null;
    const hoch = ec > ziel, ecNeu = hoch ? w : o.ecStark > ziel ? Math.min(o.ecStark, krugMax(ziel)) : krugMax(ziel);
    const weich = 0.05, hart = hoch && w >= ziel * 0.6 && (ec - ziel) <= (ec - weich) / 2 + 1e-9; // Wasser nah am Ziel; mit weichem wäre es höchstens der halbe Tank
    if (hoch && w >= ziel - 1e-9) return { hoch, ecNeu, voll: null, liter: 0, danach: ec, schritte: 0, neu: true, hart };
    const voll = liter * (ziel - ec) / (ecNeu - ec), menge = v => Math.min(Math.floor(liter * 2.5 + 1e-9), Math.round(v * 10)) / 10;
    const x = menge(voll), danach = ecNachTausch(ec, liter, x, ecNeu);
    let schritte = 0; for (let e = ec; schritte < 12 && (hoch ? e >= oben - 1e-9 : e <= unten + 1e-9); schritte++) e = ecNachTausch(e, liter, Math.max(0.1, menge(liter * (ziel - e) / (ecNeu - e))), ecNeu);
    return { hoch, ecNeu, voll, liter: x, danach, schritte: Math.max(1, schritte), neu: voll > liter / 2 + 1e-9, hart: hart && voll > liter / 2 + 1e-9 };
  }
  function topUp(D, opt) {
    const hZielRoh = opt.hZiel !== undefined ? opt.hZiel : D.eimer.zielFuell;
    const hZiel = Math.min(hZielRoh, D.eimer.maxFuell);
    const vJetzt = liter(D.eimer, opt.hJetzt), vZiel = liter(D.eimer, hZiel);
    const fehlt = vZiel - vJetzt;
    let ecZiel = zielEC(D, opt.phase, opt.typ, opt.staerke, opt.spar);
    const iv = opt.intervention;
    if (iv && iv.topUpsRemaining > 0 && iv.ecDelta) {
      ecZiel = ecMitKorrektur(ecZiel, iv.ecDelta, D.wasser.ecGemessen);
    }
    const ecW = D.wasser.ecGemessen;
    const hinweise = [];
    if (hZielRoh > D.eimer.maxFuell) hinweise.push(`Ziel auf ${D.eimer.maxFuell} cm begrenzt – Luftspalt unter dem Netztopf.`);
    if (opt.hJetzt > D.eimer.maxFuell) hinweise.push(`Füllhöhe ${opt.hJetzt} cm liegt über der Obergrenze ${D.eimer.maxFuell} cm – Luftspalt zu klein.`);
    if (fehlt < 0.2) return { fall: '–', text: 'Tank ist voll genug, nichts nachfüllen.', liter: 0, hinweise, ecZiel };

    const ecGrenze = Math.max(EC_LIMIT, Math.round((ecZiel + EC_LIMIT_ABSTAND) * 100) / 100);
    const ecPhase = ecZiel; // Ziel vor der Verschiebung durch das Schema
    // Obere Grenze der Phase (seit 1.12.0): Schon ab hier nur Wasser, auch unter 2,2
    const grenzen = ecGrenzen(D, opt.phase, opt.typ, opt.staerke, ecZiel), ecOben = Math.min(ecGrenze, grenzen.oben);
    // In der Abreife darf die EC sinken, eine fallende EC hebt das Ziel dort nicht an (seit 1.12.0)
    const schema = schemaAuswertung(opt.phase === 'bluete_spaet' && opt.trendEc === 'falling' ? Object.assign({}, opt, { trendEc: 'static' }) : opt, ecZiel, ecW, opt.ballastUmsatz || 0, opt.ballastStufe || 0);
    if (schema.ecZiel != null) ecZiel = schema.ecZiel;
    const schemaWasser = !!schema.nurWasser && opt.ecJetzt >= ecPhase * VERBRAUCH_EC_NIEDRIG;
    if (schema.nurWasser && !schemaWasser) schema.hinweis = 'Die EC steigt, während der pH fällt, liegt aber noch weit unter dem Ziel. Deshalb eine schwächere Nährlösung statt nur Wasser. Den pH im Blick behalten und den Tank bald wechseln.';
    if (schema.hinweis) hinweise.push(schema.hinweis);
    // Gilt auch, wenn nur Wasser nachkommt. phHinweis: „nachmessen“ oder „Tankwechsel“ aus dem pH-Verlauf (seit 1.12.0), geht vor
    if (opt.ecHinweis) hinweise.push(opt.ecHinweis); // unbestätigter EC-Sprung (seit 1.12.0)
    if (opt.phHinweis || schema.dazu) hinweise.push(opt.phHinweis || schema.dazu);

    const ecNurWasser = (opt.ecJetzt * vJetzt + ecW * fehlt) / vZiel;
    function krugRezept(ecK) {
      const o = { phase: opt.phase, liter: fehlt, ecZiel: ecK, vorrat: opt.vorrat, auswahl: opt.auswahl, wasserglas: opt.wasserglas, intervention: opt.intervention };
      const mitKorr = korrAktiv(iv) && (iv.offset || iv.feBoost);
      if (mitKorr) o.korrTank = { faktor: vZiel / fehlt, r: iv.offset ? rezept(D, Object.assign({}, o, { liter: vZiel, ecZiel: ecPhase, intervention: null })) : null };
      const r = rezept(D, o);
      r.ecKrug = mitKorr && iv.offset ? Math.round(r.ec.gesamt * 100) / 100 : ecK;
      return r;
    }
    function nurWasser(grund) {
      const wegen = hinweise.indexOf(schema.hinweis);
      if (wegen >= 0 && !schema.nurWasser && opt.ballastStufe !== 2) hinweise.splice(wegen, 1);
      if (korrAktiv(iv) && (iv.offset || iv.feBoost)) hinweise.push('Die Korrektur aus dem Pflanzendoktor wartet: Diesmal passt nur Wasser, sie wirkt beim nächsten Nachfüllen mit Nährlösung.');
      const wgDosis = opt.wasserglas > 0 && D.wasserglas ? opt.wasserglas : 0;
      const sa = saeure(D.wasser, D.saeure, D.kalibrierung, wgDosis ? wasserglasProMl(D.wasserglas).hBedarf * wgDosis : 0);
      return {
        fall: 'A', wasserglasMl: wgDosis ? Math.round(wgDosis * fehlt * 10) / 10 : 0,
        text: grund === 'reicht'
          ? `Im Tank ist noch genug Dünger. Mit ${fehlt.toFixed(1)} L Wasser liegt die EC danach bei etwa ${ecNurWasser.toFixed(2)}, das reicht (Ziel ${ecZiel.toFixed(2)}).`
          : `Diesmal kommen ${fehlt.toFixed(1)} L Wasser ohne Dünger nach. Die EC liegt danach bei etwa ${ecNurWasser.toFixed(2)}.`,
        liter: fehlt, ecDanach: ecNurWasser, ecZiel, konfidenz: schema.konfidenz, ecUnsicherheit: schema.unsicherheit, schema,
        saeureMl: Math.round(sa.mmol * fehlt / sa.mmolProMl * 10) / 10, hinweise,
      };
    }
    // Sicherheitsgrenze: Ab dieser EC wird nur noch Wasser gegeben. Das steht vor allen anderen Regeln,
    // denn ein Salzüberschuss schadet der Pflanze schneller, als eine zu geringe Nachfüllung schadet.
    // Zwischen der Grenze der Phase und dem festen Limit gilt eine Ausnahme: Ein fast leerer Tank wird nicht unter 60 % des Ziels verdünnt.
    if (opt.ecJetzt >= ecGrenze || (ecStufe(opt.ecJetzt, grenzen) === 'hoch' && ecNurWasser >= ecPhase * VERBRAUCH_EC_NIEDRIG)) {
      hinweise.push(`Die EC ist mit ${opt.ecJetzt.toFixed(2)} zu hoch (Grenze ${ecOben.toFixed(2)}). Deshalb diesmal kein Dünger, nur Wasser. Zu viel Salz schadet den Wurzeln.`);
      return nurWasser();
    }
    if (opt.nachfuellen === 'wasser_erzwungen' || (iv && iv.topUpsRemaining > 0 && iv.nurWasser)) {
      hinweise.push('Der Pflanzendoktor hat zu viel Dünger im Tank erkannt: Deshalb diesmal nur Wasser mit passendem pH, das verdünnt die Lösung.');
      return nurWasser();
    }
    if (schemaWasser) return nurWasser();
    if (opt.nachfuellen === 'verbrauch') {
      if (opt.ecJetzt > ecZiel * VERBRAUCH_EC_HOCH) {
        hinweise.push(`EC ${opt.ecJetzt.toFixed(2)} liegt deutlich über dem Ziel ${ecZiel.toFixed(2)}: Im Tank reichern sich Salze an. Diesmal nur Wasser. Passiert das öfter, einen Teil der Lösung wechseln.`);
        return nurWasser();
      }
      if (opt.nurArt) return { fall: 'B', liter: fehlt, ecZiel };
      const r = krugRezept(ecZiel), ecKrug = r.ecKrug;
      const ecDanach = (opt.ecJetzt * vJetzt + ecKrug * fehlt) / vZiel;
      if (opt.ecJetzt < ecZiel * VERBRAUCH_EC_NIEDRIG) hinweise.push(`EC im Tank niedrig (${opt.ecJetzt.toFixed(2)}). Bei „Immer Nährlösung“ ist das oft normal: Die Pflanzen nehmen gut auf. Nur wenn Mangelzeichen auftreten, neu ansetzen.`);
      return {
        fall: 'B', text: `Es kommen ${fehlt.toFixed(1)} L Nährlösung mit EC ${ecKrug.toFixed(2)} nach, weil „Immer Nährlösung“ eingestellt ist. Im Tank liegt die EC danach bei etwa ${ecDanach.toFixed(2)}.`,
        liter: fehlt, ecNachfuell: ecKrug, ecDanach, ecZiel, konfidenz: schema.konfidenz, ecUnsicherheit: schema.unsicherheit, schema, rezept: r, hinweise: hinweise.concat(r.hinweise),
      };
    }
    if (ecNurWasser >= ecZiel - 0.05) return nurWasser('reicht');
    if (opt.nurArt) return { fall: 'B', liter: fehlt, ecZiel };
    let ecNachfuell = (ecZiel * vZiel - opt.ecJetzt * vJetzt) / fehlt;
    // Obergrenze für die Konzentration des Nachfüll-Krugs. Sie richtet sich nach dem Ziel, nicht nach dem
    // Sicherheitslimit: die Pflanze erlebt die EC im Tank, nicht die im Krug. Wäre die nötige Konzentration zu hoch,
    // weil nur wenig Wasser fehlt, ist "Besser bald Wechsel" die richtige Antwort – nicht eine zu schwache Lösung,
    // die das Ziel verfehlt und die Pflanze aushungern ließe.
    const obergrenze = krugMax(ecZiel);
    if (ecNachfuell > obergrenze) {
      hinweise.push(`Um das Ziel auf einmal zu erreichen, müsste die Nährlösung sehr stark sein (EC ${ecNachfuell.toFixed(2)}). Deshalb mischst du sie nur mit EC ${obergrenze.toFixed(2)}, und der Tank bleibt vorerst unter dem Ziel. Ist die EC beim nächsten Messen immer noch niedrig, setz den Tank neu an.`);
      ecNachfuell = obergrenze;
    }
    const r = krugRezept(ecNachfuell);
    ecNachfuell = r.ecKrug;
    const ecDanach = (opt.ecJetzt * vJetzt + ecNachfuell * fehlt) / vZiel;
    if (ecNachfuell < ecZiel) r.hinweise = r.hinweise.filter(x => !/^(Von der Ziel-EC|Ein großer Teil des Stickstoffs)/.test(x));
    return {
      fall: 'B', text: `Nur Wasser würde die EC auf etwa ${ecNurWasser.toFixed(2)} senken, das ist zu wenig (Ziel ${ecZiel.toFixed(2)}). Deshalb kommen ${fehlt.toFixed(1)} L Nährlösung mit EC ${ecNachfuell.toFixed(2)} nach. Im Tank liegt die EC danach bei etwa ${ecDanach.toFixed(2)}.`,
      liter: fehlt, ecNachfuell, ecDanach, ecZiel, konfidenz: schema.konfidenz, ecUnsicherheit: schema.unsicherheit, schema, rezept: r, hinweise: hinweise.concat(r.hinweise),
    };
  }

  function abreifeStufe(tageBisEnde) {
    if (!Number.isFinite(tageBisEnde)) return "A";
    if (tageBisEnde >= 10) return "A";
    if (tageBisEnde >= 5) return "B";
    return "C";
  }

  const dampfdruck = t => 0.6108 * Math.exp(17.27 * t / (t + 237.3));
  function vpd(luft, feuchte, blatt) { return dampfdruck(blatt) - dampfdruck(luft) * feuchte / 100; }
  function feuchteFuer(luft, blatt, band) {
    const rf = v => Math.max(0, Math.min(100, (dampfdruck(blatt) - v) / dampfdruck(luft) * 100));
    return [rf(band[1]), rf(band[0])];
  }
  function dli(ppfd, stunden) { return ppfd * stunden * 0.0036; }
  function ppfdFuer(dliWert, stunden) { return dliWert / (stunden * 0.0036); }
  // Passender PPFD-Bereich zum DLI-Band, auf 10 gerundet, und das Urteil dazu (seit 1.17.0). Geurteilt wird am angezeigten Bereich.
  function ppfdBereich(band, stunden) { return band.map(b => Math.round(ppfdFuer(b, stunden) / 10) * 10); }
  function lichtLage(ppfd, band, stunden) { const [von, bis] = ppfdBereich(band, stunden); return ppfd < von ? -1 : ppfd > bis ? 1 : 0; }
  // Die Bereiche sind Richtwerte, keine Grenzen: Erst mehr als 10 % daneben gibt es einen Hinweis
  function lichtHinweis(ppfd, band, stunden) { const [von, bis] = ppfdBereich(band, stunden); return ppfd < von * 0.9 - 1e-9 ? -1 : ppfd > bis * 1.1 + 1e-9 ? 1 : 0; }

  const KERN = { NH4_OBEN, phOhne, ohneGrenze, PH_OHNE_MAX, naehrGrenzen, naehrStufe, naehrStellen, naehrTausch, vpd, feuchteFuer, dli, ppfdFuer, ppfdBereich, lichtLage, lichtHinweis, saeureWahl, saeurenDa, saeureKonz, liter, saeure, phSchritt, phSchrittHoch, phGabe, phWirkung, saeureProMl, laugeProMl, phHeben, phProbe, phProbeAnsatz, phProbeRest, ecNachTausch, phHebenWahl, ecTausch, ecGrenzen, ecStufe, ecSprungAb, phUnveraendert, wasserglasProMl, ecSchaetzung, ionenbilanz, ionenWasser, ionenSalz, zugabe, rezept, vollansatz, topUp, zielEC, ecWasserZuschlag, fehlendeNaehrstoffe, ecMitKorrektur, abreifeStufe, runden, MOLMASSE, setNH4Max, nh4Max: () => NH4_MAX };
  if (typeof module !== 'undefined') module.exports = KERN; else root.TankPilotKern = KERN;
})(this);
