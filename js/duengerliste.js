// Düngerliste ab Werk (seit 1.14.0): zum Ankreuzen statt Abtippen. Ab Werk ist nichts eingeschaltet.
// Seit 1.17.0 eine eigene Liste mit 74 Einträgen, die frühere von bergrow ist ganz ersetzt. Werte von den Seiten und Datenblättern der Hersteller,
// sonst vom Händler duengerexperte.de, abgerufen am 29.12.2026.
// Organische Dünger und Dünger mit Harnstoff stehen bewusst nicht in der Liste: Sie passen nicht ins Hydrosystem.
// Zeile: Name|g = Pulver, f = flüssig|Art|Stand|Gehalte|Hinweis|unsichere Nährstoffe. Eine Zeile mit # nennt die Gruppe.
//   Gehalte in % als Element, bei flüssigen in g je 100 ml. Stickstoff getrennt nach Nitrat und Ammonium.
//   Art: v Volldünger, n Einzeldünger, e Eisen und Spuren, c Kaliumcarbonat, z Zinkchelat (seit 1.15.0)
//   Stand: p Angaben des Herstellers (Seite, Datenblatt oder Etikett), u nur vom Händler,
//          o Angaben unvollständig (Hinweis "n 7.2" = nur Gesamt-Stickstoff bekannt), x… = gesperrt, mit Grund
//   Unsicher: Der Dünger enthält den Nährstoff wohl, die Menge ist nicht oder widersprüchlich angegeben. Gerechnet wird ohne ihn.
const DUENGERLISTE = (() => {
  'use strict';
  const DATEN = `
# Einzelsalze
Calcinit (Yara)|g|n|p|NO3 14.4 NH4 1.1 Ca 18.8
Kaliumnitrat|g|n|p|NO3 13.86 K 38.67
Kaliumcarbonat-Lösung|g|c|p|K 56.58|Gehalt des Pulvers
Bittersalz|g|n|p|Mg 9.65 S 13
Magnesiumnitrat|g|n|p|NO3 10.9 Mg 9.5
Monokaliumphosphat (MKP)|g|n|u|P 22.69397 K 28.22481|Zum Beispiel von Haifa oder Yara
Nova PeKacid|g|n|p|P 26.18535 K 16.60283|Stark sauer, senkt den pH deutlich.
Monoammoniumphosphat (MAP)|g|n|u|NH4 12 P 26.62178|Stickstoff nur als Ammonium, in Hydro sparsam verwenden.
Kaliumsulfat (Haifa SOP Bio)|g|n|u|K 42.33721 S 18.42068
Calciumnitrat (Haifa Cal GG)|g|n|u|NO3 14.4 NH4 1.1 Ca 18.93944
# Eisen und Spuren
Eisen-Lösung (Fe-EDTA)|g|e|p|Fe 13|Gehalt des Pulvers
Eisen-DTPA 7 % (FOLICIN-DP)|g|e|u|Fe 7
Eisen-EDDHA 6 % (FOLICIN-DD)|g|e|u|Fe 6
Eisen-EDDHA 6 % (HaiFer 55)|g|e|u|Fe 6|5,5 % davon ortho-ortho
Eisen-EDDHA 6 % (Basafer Plus)|g|e|u|Fe 6|5 % davon ortho-ortho
Eisen-HBED 6 % (Tenso Iron 58)|g|e|u|Fe 6|4 % HBED, 1,8 % EDDHMA
Eisen-EDDHA 6 % (Micromax WS Iron)|g|e|u|Fe 6|Enthält zusätzlich ein Biostimulans.
Zink-EDTA 15 % (FOLICIN-Zn)|g|z|u|Zn 15
Mangan-EDTA 13 % (FOLICIN-Mn)|g|e|xspur|Mn 13
Kupfer-EDTA 15 % (FOLICIN-Cu)|g|e|xspur|Cu 15
Molybdän 39,6 % (FOLICIN-Mo)|g|e|xspur|Mo 39.6
Micromax WS TE-Mix|g|e|p|Fe 7.8 Mn 2.6 Zn 1.3 Cu 0.5 B 0.7 Mo 0.32|Bor über 0,3 %: Die Abgabe an Privatleute ist eingeschränkt.|S
Fetrilon Combi 1|g|e|xviel|Mg 1.99004 Fe 4 Mn 4 Zn 1.5 Cu 1.5 B 0.5 Mo 0.1||S
Microfol Combi|g|e|xviel|Mg 5.42738 S 9.01012 Fe 4 Mn 4 Zn 1.5 Cu 1.5 B 0.5 Mo 0.1
FOLICIN-Mix|g|e|xviel|Mg 2.53278 S 10.81214 Fe 0.5 Mn 4 Zn 0.5 Cu 0.15 Mo 0.01||B
# Ferty (Hauert)
Ferty EcoPhos 1 Mega|g|v|p|NO3 12 NH4 11 P 1.74569 K 9.13156 Mg 1.80913 S 4.0045 Fe 0.075 Mn 0.05 Zn 0.01 Cu 0.03 B 0.02 Mo 0.001
Ferty EcoPhos 2 Mega|g|v|p|NO3 10.3 NH4 5.7 P 1.74569 K 20.75354 Mg 2.11065 S 5.00562 Fe 0.075 Mn 0.05 Zn 0.01 Cu 0.03 B 0.02 Mo 0.001
Ferty EcoPhos 3 Mega|g|v|p|NO3 10 NH4 8 P 2.61854 K 14.94255 Mg 1.80913 S 5.00562 Fe 0.075 Mn 0.05 Zn 0.01 Cu 0.03 B 0.02 Mo 0.001
Ferty EcoPhos 4 Mega|g|v|u|NO3 5.6 NH4 4.4 P 2.18211 K 24.90424 Mg 1.80913 S 5.00562 Fe 0.075 Mn 0.05 Zn 0.01 Cu 0.03 B 0.02 Mo 0.001|Der Schwefel passt nicht ganz zu den übrigen Werten, es ist wohl mehr.
# Hakaphos (COMPO EXPERT)
Hakaphos Amarillo|g|v|p|NO3 7.2 NH4 9.8 P 2.18211 K 15.77269 S 9.21034 Fe 0.05 Mn 0.05 Zn 0.02 Cu 0.02 B 0.01 Mo 0.001
Hakaphos Basis 2|g|v|p|NO3 3 P 2.61854 K 33.20566 Mg 2.41217 S 12.53407 Fe 0.15 Mn 0.05 Zn 0.02 Cu 0.02 B 0.01 Mo 0.001
Hakaphos Basis 3|g|v|p|NO3 3 P 6.546 K 29.884 Mg 2.41 S 9 Fe 0.2 Mn 0.05 Zn 0.015 Cu 0.02 B 0.02 Mo 0.001
Hakaphos Basis 5|g|v|p|NO3 4 NH4 1 P 8.728 K 24.903 Mg 3 S 6.53 Fe 0.2 Mn 0.1 Zn 0.025 Cu 0.06 B 0.03 Mo 0.003
Hakaphos Blau|g|v|p|NO3 4 NH4 11 P 4.36423 K 12.45212 Mg 1.20608 S 12.01349 Fe 0.05 Mn 0.05 Zn 0.02 Cu 0.02 B 0.01 Mo 0.001
Hakaphos Grün|g|v|p|NO3 7 NH4 13 P 2.18211 K 8.30141 Mg 1.20608 S 10.81214 Fe 0.05 Mn 0.05 Zn 0.02 Cu 0.02 B 0.01 Mo 0.001
Hakaphos Naranja|g|v|p|NO3 10.2 NH4 4.8 P 2.18211 K 24.90424 Mg 1.20608 S 4.0045 Fe 0.05 Mn 0.05 Zn 0.02 Cu 0.02 B 0.01 Mo 0.001
Hakaphos Rot|g|v|p|NO3 3 NH4 5 P 5.23707 K 19.92339 Mg 2.41217 S 12.41394 Fe 0.05 Mn 0.05 Zn 0.02 Cu 0.02 B 0.01 Mo 0.001
Hakaphos Soft Elite|g|v|p|NO3 13.2 NH4 10.8 P 2.618 K 9.961 Mg 1.206 S 1.6 Fe 0.08 Mn 0.05 Zn 0.02 Cu 0.02 B 0.01 Mo 0.001
Hakaphos Soft Novell|g|v|p|NO3 7.6 NH4 3.4 P 4.80065 K 24.90424 Mg 1.80913 S 5.20585 Fe 0.1 Mn 0.05 Zn 0.02 Cu 0.02 B 0.01 Mo 0.001
Hakaphos Soft Spezial|g|v|p|NO3 9.7 NH4 6.3 P 3.491 K 18.262 Mg 1.81 S 5.01 Fe 0.15 Mn 0.05 Zn 0.02 Cu 0.02 B 0.03 Mo 0.005
Hakaphos Soft Ultra|g|v|p|NO3 10 NH4 8 P 3.49138 K 14.94255 Mg 1.80913 S 2.60292 Fe 0.1 Mn 0.05 Zn 0.02 Cu 0.02 B 0.01 Mo 0.001
# Kristalon (Yara)
Kristalon Azur Spezial|g|v|p|NO3 9.1 NH4 6.9 P 4.80065 K 13.28226 Mg 2.41217 S 5.00562 Fe 0.07 Mn 0.04 Zn 0.025 Cu 0.01 B 0.025 Mo 0.004|Den Schwefel nennt nur der Händler, nicht der Hersteller.
Kristalon Azur|g|v|p|NO3 7.9 NH4 12.1 P 2.18211 K 8.30141 Mg 1.20608 S 10.01124 Fe 0.07 Mn 0.04 Zn 0.025 Cu 0.01 B 0.025 Mo 0.004
Kristalon Blaumarke|g|v|p|NO3 11.9 NH4 7.1 P 2.61854 K 16.60283 Mg 1.80913 S 3.00337 Fe 0.07 Mn 0.04 Zn 0.025 Cu 0.01 B 0.025 Mo 0.004|Manche Händler nennen andere Werte für Nitrat und Ammonium. Hier stehen die von Yara.
Kristalon Braun|g|v|p|NO3 3 P 4.80065 K 31.54537 Mg 2.41217 S 11.01237 Fe 0.07 Mn 0.04 Zn 0.025 Cu 0.01 B 0.025 Mo 0.004
Kristalon Gelb|g|v|p|NO3 4.4 NH4 8.6 P 17.4569 K 10.79184 Fe 0.07 Mn 0.04 Zn 0.025 Cu 0.01 B 0.025 Mo 0.004||S
Kristalon Grünmarke|g|v|p|NO3 9.8 NH4 8.2 P 7.85561 K 14.94255 Fe 0.14 Mn 0.08 Zn 0.05 Cu 0.02 B 0.05 Mo 0.008||S
Kristalon Orange|g|v|p|NO3 4.5 NH4 1.5 P 5.23707 K 29.88509 Mg 1.80913 S 8.00899 Fe 0.07 Mn 0.04 Zn 0.025 Cu 0.01 B 0.025 Mo 0.004
Kristalon Rot Calcium|g|v|p|NO3 11.4 NH4 0.1 P 4.80065 K 19.92339 Ca 6.93255 Mg 0.60304 Fe 0.07 Mn 0.04 Zn 0.025 Cu 0.01 B 0.025 Mo 0.004||S
Kristalon Rot|g|v|p|NO3 10.1 NH4 1.9 P 5.23707 K 29.88509 Mg 0.60304 S 1.00112 Fe 0.07 Mn 0.04 Zn 0.025 Cu 0.01 B 0.025 Mo 0.004
Kristalon Scarlet|g|v|p|NO3 7.5 P 5.23707 K 29.88509 Mg 2.71369 S 4.0045 Fe 0.15 Mn 0.06 Zn 0.027 Cu 0.004 B 0.027 Mo 0.004|Manche Händler nennen 4 % MgO und 0,07 % Eisen. Hier stehen die Werte von Yara.
Kristalon Weißmarke|g|v|p|NO3 11.3 NH4 3.7 P 2.18211 K 24.90424 Mg 1.80913 S 2.4027 Fe 0.07 Mn 0.04 Zn 0.025 Cu 0.01 B 0.025 Mo 0.004
# Peters (ICL)
Peters Prof. Blossom Booster|g|v|p|NO3 5.2 NH4 4.8 P 13.09268 K 16.60283 Mg 1.20608 Fe 0.12 Mn 0.06 Zn 0.015 Cu 0.015 B 0.02 Mo 0.01||S
Peters Prof. Combi-Sol|g|v|p|NO3 6 P 7.85561 K 29.88509 Mg 1.80913 Fe 0.25 Mn 0.06 Zn 0.015 Cu 0.015 B 0.02 Mo 0.01||S
# Poly-Feed (Haifa)
Poly-Feed Allegro|g|v|u|NO3 7.1 NH4 13.1 P 2.18211 K 8.30141 Mg 1.20608 S 10.57187 Mn 0.05 Zn 0.025 Cu 0.01 B 0.025 Mo 0.0025|Beim Eisen nennt der Händler 0,01 %, Haifa allgemein 0,1 %.|Fe
Poly-Feed Ballade|g|v|o|P 5.23707 K 29.88509 Mg 0.60304 S 0.76085 Mn 0.05 Zn 0.025 Cu 0.01 B 0.025 Mo 0.0025|n 12|NO3 NH4 Fe
Poly-Feed Concerto|g|v|u|NO3 8 NH4 9.6 P 7.85561 K 14.94255 Mg 1.20608 S 1.1613 Mn 0.05 Zn 0.025 Cu 0.01 B 0.025 Mo 0.0025|Beim Eisen nennt der Händler 0,01 %, Haifa allgemein 0,1 %. Nitrat und Ammonium ergeben beim Händler nur 17,6 statt 18 %.|Fe
Poly-Feed Libretto|g|v|u|NO3 4.2 NH4 10.8 P 4.36423 K 12.45212 Mg 1.20608 S 11.89335 Mn 0.05 Zn 0.025 Cu 0.01 B 0.025 Mo 0.0025|Beim Eisen nennt der Händler 0,01 %, Haifa allgemein 0,1 %.|Fe
Poly-Feed Polka|g|v|u|NO3 9.1 P 4.36423 K 31.54537 Mg 1.80913 S 2.52283 Mn 0.05 Zn 0.025 Cu 0.01 B 0.025 Mo 0.0025|Beim Eisen nennt der Händler 0,01 %, Haifa allgemein 0,1 %.|Fe
Poly-Feed Tardo|g|v|u|NO3 2 NH4 6 P 5.23707 K 19.92339 Mg 2.41217 S 13.5352 Mn 0.05 Zn 0.025 Cu 0.01 B 0.025 Mo 0.0025|Beim Eisen nennt der Händler 0,01 %, Haifa allgemein 0,1 %.|Fe
# Solinure (ICL)
Solinure Blau|g|v|u|NO3 10.9 NH4 8.1 P 3.05496 K 16.60283 Mg 1.20608 Fe 0.08 Mn 0.02 Zn 0.028 Cu 0.015 B 0.02 Mo 0.004||S
Solinure GT 2|g|v|p|NO3 7 P 8.29203 K 31.54537 Mg 1.20608 Fe 0.04 Mn 0.01 Zn 0.002 Cu 0.002 B 0.01 Mo 0.002||S
Solinure GT 4|g|v|p|NO3 6.1 NH4 7.9 P 2.61854 K 19.09325 Mg 1.20608 Fe 0.04 Mn 0.01 Zn 0.002 Cu 0.002 B 0.01 Mo 0.002|In einem älteren Faltblatt des Herstellers könnten die 7,9 % Ammonium auch Harnstoff sein. Harnstoff passt nicht in ein Hydrosystem, bitte aufs Etikett schauen.|S
Solinure GTR|g|v|u|NO3 8.3 K 34.0358 Mg 1.20608 Fe 0.04 Mn 0.01 Zn 0.002 Cu 0.002 B 0.01 Mo 0.002|0,7 % Stickstoff sind nicht aufgeteilt und fehlen in der Rechnung.|NH4 S
Solinure Orange|g|v|u|NO3 4.5 NH4 1.5 P 5.23707 K 29.88509 Mg 1.80913 Fe 0.07 Mn 0.04 Zn 0.025 Cu 0.01 B 0.02 Mo 0.004||S
Solinure Rot|g|v|u|NO3 10.1 NH4 1.9 P 5.23707 K 29.88509 Fe 0.07 Mn 0.04 Zn 0.025 Cu 0.01 B 0.05 Mo 0.004||S
Solinure Weiß|g|v|u|NO3 11.6 NH4 3.4 P 2.18211 K 24.90424 Mg 1.80913 Fe 0.07 Mn 0.04 Zn 0.02 Cu 0.009 B 0.02 Mo 0.004||S
# Universol (ICL)
Universol Basis|g|v|p|NO3 4 P 8.29203 K 29.05495 Mg 2.47247 S 6.20697 Fe 0.12 Mn 0.08 Zn 0.02 Cu 0.02 B 0.02 Mo 0.002|Den Schwefel nennt nur der Händler, nicht der Hersteller.
Universol Lime|g|v|p|NO3 13.3 NH4 9.7 P 2.18211 K 9.13156 Mg 1.80913 Fe 0.1 Mn 0.04 Zn 0.01 Cu 0.01 B 0.01 Mo 0.001|Manche Händler nennen andere Werte. Hier stehen die vom Hersteller ICL.|S
Universol Soft Water 213R|g|v|u|NO3 11.7 NH4 2.3 P 3.05496 K 18.26311 Ca 3.57348 Mg 1.20608 Fe 0.12 Mn 0.04 Zn 0.01 Cu 0.01 B 0.01 Mo 0.001||S
Universol Special 127|g|v|p|NO3 5 P 4.36423 K 29.88509 Mg 3.01521 Fe 0.12 Mn 0.08 Zn 0.02 Cu 0.02 B 0.02 Mo 0.002||S
Universol White|g|v|p|NO3 13.3 NH4 1.6 K 15.77269 Ca 6.43226 Mg 1.20608 Fe 0.1 Mn 0.04 Zn 0.01 Cu 0.01 B 0.01 Mo 0.001||S
# Weitere Volldünger
Agriplant 3S|g|v|u|NO3 11.3 NH4 7.7 P 2.61854 K 16.60283 Mg 1.80913 Fe 0.07 Mn 0.05 Zn 0.01 Cu 0.01 B 0.03 Mo 0.001||S
Agrolution pHLow 114|g|v|u|NO3 10 P 4.36423 K 33.20566 Fe 0.16 Mn 0.06 Zn 0.01 Cu 0.01 B 0.01 Mo 0.006||S
`;
  // Was die App nach dem Eisen dosiert, braucht genug Eisen: Bei 1:1 mit Mangan und Kupfer käme davon mehr in den Tank als die harte Grenze erlaubt
  const GRUND = {
    xspur: 'Enthält kein Eisen. Die App dosiert Spurenelemente nach dem Eisen und kann diesen Dünger nicht einplanen.',
    xviel: 'Enthält im Verhältnis zum Eisen zu viel Mangan und Kupfer. Nach dem Eisen dosiert käme davon zu viel in den Tank.',
  };
  const TYP = { v: 'voll', n: 'einzel', e: 'eisen', c: 'einzel', z: 'zink' };
  // Andere Namen (seit 1.22.0): auch = steht in der Liste mit dabei, such = wird nur bei der Suche gefunden
  const ANDERE = [
    [/^(Calcinit|Calciumnitrat)/, ['Calciumnitrat', 'Kalksalpeter'], 'Ca(NO3)2 CaNO3'],
    [/^Kaliumnitrat/, ['Kalisalpeter'], 'KNO3'],
    [/^Kaliumcarbonat/, ['Pottasche'], 'K2CO3'],
    [/^Bittersalz/, ['Magnesiumsulfat'], 'MgSO4 Epsom'],
    [/^Magnesiumnitrat/, [], 'Mg(NO3)2 MgNO3 Magnesiumsalpeter'],
    [/^Monokaliumphosphat/, ['Kaliumdihydrogenphosphat'], 'KH2PO4'],
    [/^Monoammoniumphosphat/, ['Ammoniumdihydrogenphosphat'], 'NH4H2PO4'],
    [/^Kaliumsulfat/, [], 'K2SO4 schwefelsaures Kali'],
    [/^Eisen-/, [], 'Eisenchelat Fe'],
    [/^Zink-/, [], 'Zinkchelat Zn'],
  ];
  const kennung = name => 'liste_' + name.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  let fertig = null;
  // Erst beim ersten Öffnen zerlegen, der Start der App bleibt so schnell wie vorher
  function alle() {
    if (fertig) return fertig;
    let hersteller = '';
    fertig = [];
    for (const zeile of DATEN.trim().split('\n')) {
      if (zeile.startsWith('# ')) { hersteller = zeile.slice(2); continue; }
      const [name, form, art, stand, gehalte, notiz = '', offen = ''] = zeile.split('|'), werte = {}, teile = gehalte ? gehalte.split(' ') : [];
      for (let i = 0; i < teile.length; i += 2) werte[teile[i]] = Number(teile[i + 1]);
      const o = { id: kennung(name), name, hersteller, typ: TYP[art], fest: form === 'g', werte, geprueft: stand === 'p' };
      if (art === 'c') o.co3 = true;
      const an = ANDERE.find(a => a[0].test(name));
      if (an) { const auch = an[1].filter(n => !name.includes(n)); if (auch.length) o.auch = auch; o.such = an[1].join(' ') + ' ' + an[2]; }
      if (offen) o.unsicher = offen.split(' ');
      if (stand[0] === 'x') o.gesperrt = GRUND[stand];
      else if (stand === 'o') { o.offen = true; if (notiz.startsWith('n ')) o.nGesamt = Number(notiz.slice(2)); }
      else if (notiz) o.hinweis = notiz;
      // Eisen, Zink und Kaliumcarbonat werden als Stammlösung benutzt, ihre Stärke kennt nur der Nutzer
      if (!o.gesperrt && !o.offen && o.fest && (art === 'e' || art === 'c' || art === 'z')) o.frageStaerke = true;
      fertig.push(o);
    }
    return fertig;
  }
  const finde = id => alle().find(x => x.id === id);
  const glatt = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, ' ').trim();
  // Jedes Wort muss vorkommen, auch ohne Leerzeichen („pk1314“, „calmag“)
  function suche(text) {
    const gleich = s => glatt(s).replace(/kalzium/g, 'calcium').replace(/karbonat/g, 'carbonat'); // beide Schreibweisen
    const worte = gleich(text).split(' ').filter(Boolean);
    if (!worte.length) return [];
    return alle().filter(x => { const t = gleich(x.hersteller + ' ' + x.name + ' ' + (x.such || '')), eng = t.replace(/ /g, ''); return worte.every(w => t.includes(w) || eng.includes(w)); });
  }
  // Fertiger Eintrag für die eigenen Dünger. pruefen: Eintrag, den der Nutzer noch mit dem Etikett vergleichen soll (ungeprüft oder mit unsicherem Wert)
  function eintrag(x, gProL) {
    const o = { id: x.id, name: x.name, typ: x.typ, angabe: 'oxid', werte: Object.assign({}, x.werte) };
    if (!x.geprueft || x.unsicher) o.pruefen = true;
    if (x.unsicher) o.unsicher = x.unsicher.slice();
    if (!x.fest) o.fluessig = 'vol'; else if (gProL) o.gProL = gProL;
    if (x.co3) o.co3 = true;
    return o;
  }

  // ---------- Stammlösungen ----------
  // 10 % heißt hier wie im Düngerrechner: 10 g Dünger in 100 ml fertiger Lösung, also 100 g pro Liter
  const PROZENT = [1, 2, 5, 10, 20, 25];
  // Was sich bei kühlem Raum noch sicher löst, in g pro Liter. Grob und eher vorsichtig, denn auskristallisierter Dünger fehlt im Tank.
  // Kaliumnitrat 180 g/L bei 10 °C, Monokaliumphosphat 226 g/L bei 20 °C (Yara), Volldünger höchstens 17,5 % (Compo)
  function stammGrenze(x) {
    const w = x.werte, hat = k => w[k] > 0, n = (w.NO3 || 0) + (w.NH4 || 0);
    if (x.co3) return 800;
    if (x.typ === 'eisen') return 50;
    if (x.typ === 'zink') return 10;
    if (x.typ === 'voll') return 175;
    if (hat('K') && hat('S') && !n) return 80;
    if (hat('K') && n && !hat('Ca')) return 150;
    if (hat('K') && hat('P')) return 175;
    if (hat('P')) return 250;
    return 500;
  }
  // Calcium flockt mit Sulfat oder Phosphat in der Flasche aus
  const stammGeht = x => !x.fluessig && !(x.werte.Ca > 0 && (x.werte.S > 0 || x.werte.P > 0));
  const stammGramm = (gProL, ml) => gProL * ml / 1000;
  return { alle, finde, suche, eintrag, PROZENT, stammGrenze, stammGeht, stammGramm };
})();
if (typeof window !== 'undefined') window.TankPilotDuengerliste = DUENGERLISTE;
if (typeof module !== 'undefined') module.exports = DUENGERLISTE;
