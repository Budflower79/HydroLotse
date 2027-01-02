(function (root) {
  const DATEN = {
    salze: [],
    reihenfolge: [],

    ecBezug: { ecGemessen: 0.37, pH: 7.7, alkalitaet: 1.7, NO3: 0, NH4: 0, P: 0, K: 1, Ca: 42, Mg: 3, S: 14, Na: 11, Cl: 13 },

    wasser: { ecGemessen: 0.32, pH: 7.8, alkalitaet: 1.8, NO3: 0, NH4: 0, P: 0, K: 1, Ca: 50, Mg: 3, S: 15, Na: 10, Cl: 14, Fe: 0, Mn: 0 },

    eimer: { form: 'konisch', dUnten: 32, dOben: 36, hoehe: 37.5, maxFuell: 28, zielFuell: 28, anzahl: 3 },

    saeure: { typ: 'phosphor', konz: 85, zielPH: 5.8 },

    wasserglas: { name: 'Kaliwasserglas 28 °Bé', dichte: 1.25, K2O: 8.1, SiO2: 20.65 },

    // Nährstoff-Grenzen je Phase in mg/L (seit 3.53.0): [untere Grenze, gut ab, gut bis, obere Grenze], gültig für Photo mit Stärke „Normal“.
    // Das Ziel steht im Profil der Phase. Sorte und Stärke rechnet nur naehrGrenzen() im Kern über die Ziel-EC um, nie selbst umrechnen.
    // Ausnahme Phosphor: Die obere Grenze ist fest, zu viel kommt dort fast immer aus der Phosphorsäure und nicht aus der Stärke.
    // Ersetzt „grenzen“ (3.29.0). Dort waren die unteren Werte sehr weit (Kalium ab 60 bei Ziel 170), Stärke „Stark“ lag mit dem eigenen Rezept darüber.
    // Anhaltspunkte aus Versuchen mit Cannabis: N 160 im Wuchs am besten, 80 Mangel, 240 schadet (Saloner und Bernstein 2020). N 194 und P 59 in der Blüte
    // rechnerisch am besten, K von 60 bis 340 ohne Unterschied (Bevan u. a. 2021). K 175 gut, 240 je nach Sorte zu viel (Saloner u. a. 2019).
    // Mg 35 bis 70 im Wuchs, bis 20 Mangel, ab 70 erste Schäden (Morad und Bernstein 2023, Blüte 2025). Für Ca und S sind es Richtwerte.
    naehr: {
      keimling:     { N: [30, 45, 75, 95], P: [6, 10, 25, 30], K: [25, 40, 70, 90], Ca: [35, 48, 90, 120], Mg: [10, 16, 32, 45], S: [12, 20, 45, 70] },
      jungpflanze:  { N: [55, 75, 110, 130], P: [8, 13, 27, 30], K: [45, 65, 100, 120], Ca: [50, 68, 110, 130], Mg: [18, 25, 42, 50], S: [18, 26, 55, 70] },
      wuchsstart:   { N: [80, 105, 150, 175], P: [10, 17, 32, 35], K: [65, 90, 135, 160], Ca: [65, 88, 140, 160], Mg: [22, 31, 52, 60], S: [22, 32, 65, 80] },
      veg_frueh:    { N: [110, 135, 185, 200], P: [12, 20, 36, 40], K: [80, 115, 170, 200], Ca: [80, 108, 165, 180], Mg: [30, 39, 62, 70], S: [25, 37, 75, 89] },
      veg_spaet:    { N: [115, 140, 185, 200], P: [14, 25, 43, 48], K: [90, 130, 185, 220], Ca: [85, 112, 168, 185], Mg: [30, 40, 64, 70], S: [25, 38, 75, 95] },
      bluete_frueh: { N: [120, 145, 190, 205], P: [18, 30, 56, 65], K: [100, 140, 205, 240], Ca: [90, 118, 170, 190], Mg: [35, 44, 67, 70], S: [30, 43, 100, 180] },
      bluete:       { N: [115, 140, 190, 205], P: [20, 32, 60, 65], K: [100, 140, 205, 240], Ca: [85, 108, 165, 190], Mg: [35, 42, 65, 70], S: [30, 43, 100, 180] },
      // Abreife: Hier sollen die Werte sinken, deshalb gibt es nur obere Grenzen. Sie gelten für jede Stärke.
      bluete_spaet: { N: [0, 0, 85, 110], P: [0, 0, 38, 40], K: [0, 0, 130, 170], Ca: [0, 0, 130, 170], Mg: [0, 0, 55, 70], S: [0, 0, 90, 120] },
      // Magnesium seit 1.17.0 höchstens 70 (vorher 75): Ab 70 verbrannten in der Blüte die Blattspitzen (Morad und Bernstein 2025).
      // Mehr wird es auch mit „Stark“ nicht: Ab hier schadet der Nährstoff selbst, egal wie hoch die EC sein soll.
      hoechstens: { N: 225, K: 270, Ca: 220, Mg: 70, S: 200 },
      // Spurenelemente: [untere Grenze, gut ab, Ziel, gut bis, obere Grenze]. Sie hängen an der Phase, nicht an der Stärke. Vergleich: Cannabis-Lösungen
      // aus Versuchen haben Fe 0,9 bis 4, Mn 0,2 bis 1, B 0,4 bis 0,5, Zn 0,1 bis 0,4, Cu 0,03 bis 0,25, Mo 0,01 bis 0,03. Giftig wurde es erst beim
      // Vierfachen der stärksten davon oder später; wo genau die Grenzen liegen, ist für Cannabis nicht untersucht, das sind vorsichtige Richtwerte.
      // Zink im Wachstum und in der Blüte seit 1.15.0: Ziel 0,2 (Bugbee und Langenfeld 2024) und gut ab 0,12. In einem Versuch (Shiponi 2026) brachten
      // 0,05 und 0,1 mg/L weniger Ertrag, empfohlen werden dort 0,35. Vorher Ziel 0,1 und 0,12, gut ab 0,05.
      spuren: {
        keimling:     { Fe: [0.3, 0.7, 1.5, 3, 4], Mn: [0.05, 0.1, 0.2, 0.8, 1.5],  B: [0.02, 0.05, 0.1, 0.4, 0.8], Zn: [0.01, 0.02, 0.05, 0.3, 0.6], Cu: [0.01, 0.02, 0.05, 0.35, 0.5], Mo: [0.002, 0.004, 0.01, 0.08, 0.15] },
        jungpflanze:  { Fe: [0.5, 1, 1.5, 3, 4],   Mn: [0.08, 0.13, 0.25, 0.9, 1.5], B: [0.03, 0.07, 0.2, 0.5, 1],   Zn: [0.02, 0.04, 0.1, 0.4, 0.8],   Cu: [0.01, 0.02, 0.05, 0.35, 0.5], Mo: [0.002, 0.005, 0.01, 0.08, 0.15] },
        wuchs:        { Fe: [0.5, 1, 1.5, 3, 4],   Mn: [0.1, 0.15, 0.4, 1, 1.5],     B: [0.04, 0.1, 0.3, 0.5, 1],    Zn: [0.02, 0.12, 0.2, 0.4, 0.8],   Cu: [0.01, 0.03, 0.1, 0.35, 0.5],  Mo: [0.002, 0.005, 0.01, 0.08, 0.15] },
        bluete:       { Fe: [0.5, 1, 1.5, 3, 4],   Mn: [0.1, 0.2, 0.5, 1, 1.5],      B: [0.04, 0.1, 0.3, 0.5, 1],    Zn: [0.02, 0.12, 0.2, 0.4, 0.8],   Cu: [0.01, 0.03, 0.1, 0.35, 0.5],  Mo: [0.002, 0.005, 0.01, 0.08, 0.15] },
        bluete_spaet: { Fe: [0, 0, 1.5, 3, 4],     Mn: [0, 0, 0, 1, 1.5],            B: [0, 0, 0, 0.5, 1],           Zn: [0, 0, 0, 0.4, 0.8],           Cu: [0, 0, 0, 0.35, 0.5],          Mo: [0, 0, 0, 0.08, 0.15] },
      },
      spurenVon: { wuchsstart: 'wuchs', veg_frueh: 'wuchs', veg_spaet: 'wuchs', bluete_frueh: 'bluete', bluete: 'bluete' },
    },

    // Ziel-EC (brutto, inkl. Wasser) Normal: [von, bis]
    phasen: {
      // Acht Phasen (seit 3.30.0, vorher sechs): Jungpflanze und Wuchsstart teilen den Sprung vom Keimling zur Frühen Vegetation
      // in drei etwa gleiche Schritte (Photo 0,88 / 1,20 / 1,53 / 1,85). Ihre Profile liegen auf einem und zwei Dritteln des Wegs.
      // Profile von Jungpflanze bis Früher Vegetation seit 3.35.0 neu (vorher Frühe Vegetation N 170, P 15, K 115, Ca 105, Mg 40, S 55):
      // Die alten verlangten 8 bis 14 % mehr Anionen als Kationen, das ergibt kein Salz. Heraus kamen zu viel Calcium und zu wenig Stickstoff.
      // Autos (seit 3.32.0): eigene gleichmäßige Treppe 0,65 / 0,95 / 1,25 / 1,55 / 1,75 / 1,80 / 1,80 (Blüte seit 3.42.0), in jeder Phase unter Photo.
      // Vorher sprangen sie in Schritten von 0,45 und lagen in der Frühen Vegetation über Photo.
      // EC-Stufen seit 3.20.3 sanfter: Photo/Auto mit gleichmäßigem Anstieg, Deckel lässt Stärke sanft/normal/stark (0,80/1,0/1,20) zu.
      // Profile sind feste Ziele in mg/L (Stärke normal). Die Stärke zieht sie proportional zur Ziel-EC mit (k). Harte Grenzen:
      // siehe naehr weiter oben. Eine Doktor-Korrektur geht höchstens bis dorthin.
      keimling:     { name: 'Keimling',          ecPhoto: [0.75, 1.00], ecAuto: [0.55, 0.75], profil: { N: 55,  P: 15, K: 50,  Ca: 60,  Mg: 22, S: 28 }, deckel: 1.10, deckelAuto: 0.80 },
      jungpflanze:  { name: 'Jungpflanze', ecPhoto: [1.05, 1.35], ecAuto: [0.80, 1.10], profil: { N: 90,  P: 19, K: 79,  Ca: 83,  Mg: 31, S: 35 }, deckel: 1.45, deckelAuto: 1.15 },
      wuchsstart:   { name: 'Wuchsstart', ecPhoto: [1.38, 1.68], ecAuto: [1.10, 1.40], profil: { N: 125, P: 24, K: 109, Ca: 107, Mg: 39, S: 43 }, deckel: 1.85, deckelAuto: 1.50 },
      // Hybrid 3.22: Mg/K angehoben (Mangel unter LED). Nährstoffe aus Salzen, Säuren nur pH.
      // Referenzbereiche (bergrow-Düngerrechner, 21.12.2026): Veg N 160–230, P 15–40, K 60–200, Ca 45–180, Mg 35–75, S 47–89; Blüte N 160–230, P 25–90 (Obergrenze 65), K 60–200, Ca 45–190, Mg 35–75, S 47–180
      veg_frueh:    { name: 'Frühe Vegetation', ecPhoto: [1.70, 2.00], ecAuto: [1.40, 1.70], profil: { N: 160, P: 28, K: 138, Ca: 130, Mg: 48, S: 50 }, deckel: 2.10, deckelAuto: 1.90 },
      veg_spaet:    { name: 'Späte Vegetation', ecPhoto: [1.75, 2.05], ecAuto: [1.60, 1.90], profil: { N: 165, P: 35, K: 155, Ca: 135, Mg: 50, S: 52 }, deckel: 2.30, deckelAuto: 2.10 },
      // Blüte seit 3.42.0 (Besitzer, 26.12.2026): Ziel-EC 1,90 statt 2,05 und 2,15 (Autos 1,80 statt 1,95 und 2,05), beide Phasen gleich hoch,
      // damit die EC zur Hauptblüte nicht wieder sinkt. Hauptblüte vorher N 180, P 45, K 185, Ca 150, Mg 58, S 65.
      // Calcium 130: Darunter ersetzt der Rechner Calcinit durch Volldünger mit viel Ammonium. Schwefel 58: Mit 65 gingen die Ladungen nicht auf (6 % zu viele Anionen).
      bluete_frueh: { name: 'Frühe Blüte', ecPhoto: [1.75, 2.05], ecAuto: [1.65, 1.95], profil: { N: 170, P: 45, K: 170, Ca: 145, Mg: 58, S: 60 }, deckel: 2.50, deckelAuto: 2.35 },
      bluete:       { name: 'Hauptblüte', ecPhoto: [1.75, 2.05], ecAuto: [1.65, 1.95], profil: { N: 170, P: 50, K: 170, Ca: 130, Mg: 52, S: 58 }, deckel: 2.60, deckelAuto: 2.50 },
      // Abreife: die letzten zwei Wochen bis zur Ernte, in drei Stufen (siehe D.abreife). Die App wählt die Stufe nach den Tagen bis zum Ende des Erntefensters.
      bluete_spaet: { name: 'Späte Blüte (Abreife)', ueberWasser: 0.20, ecPhoto: [0.90, 1.20], ecAuto: [0.70, 0.95], profil: { N: 60, P: 30, K: 100, Ca: 90, Mg: 40, S: 45 }, deckel: 1.25, deckelAuto: 1.00 },
    },
    abreife: {
      A: { name: 'Abreife A (10–14 Tage vor Ende)', ueberWasser: 0.20, ecPhoto: [0.90, 1.20], ecAuto: [0.70, 0.95], profil: { N: 60, P: 30, K: 100, Ca: 90, Mg: 40, S: 45 }, deckel: 1.25, deckelAuto: 1.00 },
      B: { name: 'Abreife B (5–9 Tage vor Ende)',  ueberWasser: 0.20, ecPhoto: [0.50, 0.80], ecAuto: [0.40, 0.60], profil: { N: 30, P: 12, K: 40, Ca: 60, Mg: 30, S: 30 }, deckel: 0.85, deckelAuto: 0.65 },
      C: { name: 'Abreife C (0–4 Tage vor Ende)',  ueberWasser: 0.20, ecPhoto: [0.50, 0.65], ecAuto: [0.40, 0.55], profil: { N: 20, P: 8, K: 28, Ca: 45, Mg: 20, S: 22 }, deckel: 0.70, deckelAuto: 0.60 },
    },
    // DLI seit 1.17.0 nach einer eigenen Tabelle, für Photo und Auto gleich: Keimling und Jungpflanze 10 bis 18, Wuchs 20 bis 35,
    // Frühe Blüte 30 bis 45, Hauptblüte 35 bis 50, die letzten zwei Wochen 30 bis 35. 30,24 und 49,68 statt 30 und 50,
    // damit bei 12 Stunden wie in der Tabelle 700 und 1.150 PPFD herauskommen.
    klima: {
      blattKuehler: 1.5, schimmelAb: 60,
      stunden: { photoWuchs: 18, photoBluete: 12, auto: 18 },
      phasen: {
        keimling:     { vpd: [0.4, 0.8], dliPhoto: [10, 18], dliAuto: [10, 18] },
        jungpflanze:  { vpd: [0.6, 1.0], dliPhoto: [10, 18], dliAuto: [10, 18] },
        wuchsstart:   { vpd: [0.8, 1.1], dliPhoto: [20, 35], dliAuto: [20, 35] },
        veg_frueh:    { vpd: [0.8, 1.2], dliPhoto: [20, 35], dliAuto: [20, 35] },
        veg_spaet:    { vpd: [0.9, 1.2], dliPhoto: [20, 35], dliAuto: [20, 35] },
        bluete_frueh: { vpd: [1.0, 1.3], dliPhoto: [30.24, 45], dliAuto: [30.24, 45] },
        bluete:       { vpd: [1.1, 1.5], dliPhoto: [35, 49.68], dliAuto: [35, 49.68] },
        bluete_spaet: { vpd: [1.2, 1.5], dliPhoto: [30.24, 35], dliAuto: [30.24, 35] },
      },
    },
    staerke: { sanft: 0.80, normal: 1.0, stark: 1.20 },
    spar: { faktor: 2 / 3, phasen: ['bluete_frueh', 'bluete'] },

    kalibrierung: {
      ecSalzFaktor: 1.08,
      ecProMmolSaeure: 0.076,
      saeureFaktor: 0.91,
    },
  };
  if (typeof module !== 'undefined') module.exports = DATEN; else root.TANKPILOT_DATEN = DATEN;
})(this);

