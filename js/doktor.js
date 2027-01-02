(function (root) {
  const ORTE = [
    ['unten', 'Untere, ältere Blätter'],
    ['oben', 'Obere, neue Blätter'],
    ['ueberall', 'Ganze Pflanze'],
    ['blueten', 'Blüten'],
    ['wurzeln', 'Wurzeln'],
  ];
  const L = ['unten', 'oben', 'ueberall'];
  const SYMPTOME = [
    ['gelb_ganz', 'Blatt wird gleichmäßig hellgrün bis gelb', L],
    ['gelb_adern', 'Gelb zwischen den Adern, Adern bleiben grün', L],
    ['spitzen', 'Nur die äußerste Spitze ist gelb oder braun, der Rand ist grün', L],
    ['braun_rand', 'Der Rand ist am ganzen Blatt entlang braun, wie verbrannt', L],
    ['flecken', 'Braune oder rostige Flecken auf der Fläche', L],
    ['dunkel_kralle', 'Sehr dunkelgrün, Spitzen krallen nach unten', L],
    ['dunkel_matt', 'Dunkel, matt, leicht bläulich', L],
    ['lila', 'Lila oder rote Stiele und Blattunterseiten', ['unten', 'ueberall']],
    ['nach_oben', 'Blattränder rollen sich nach oben', ['oben', 'ueberall']],
    ['verformt', 'Neue Blätter klein, verdreht oder verkrüppelt', ['oben']],
    // Zeichen, die Bor und Zink vom Rest trennen (Cockson u. a. 2019, Applied Sciences 9:4432)
    ['zahnrand_gelb', 'Neue Blätter: nur der gezackte Rand wird gelb', ['oben']],
    ['spitze_tot', 'Triebspitze wird braun oder stirbt ab', ['oben']],
    ['haengen', 'Blätter hängen schlaff, obwohl Wasser da ist', ['ueberall', 'wurzeln']],
    ['punkte_hell', 'Viele winzige helle Pünktchen, wie gesprenkelt', L],
    ['gespinst', 'Feine Gespinste an Triebspitzen oder Blüten', ['oben', 'ueberall', 'blueten']],
    ['silber', 'Silbrig glänzende Stellen, dazu schwarze Pünktchen', L],
    ['klebrig', 'Klebrige Blätter, kleine Tierchen an Trieben', ['oben', 'ueberall']],
    ['weisse_fliegen', 'Winzige weiße Fliegen, fliegen beim Anstupsen auf', L],
    ['fliegen', 'Kleine schwarze Mücken am Netztopf', ['ueberall', 'wurzeln']],
    ['weiss_belag', 'Weißer, mehliger Belag, lässt sich abwischen', ['unten', 'oben', 'ueberall', 'blueten']],
    ['knospe_grau', 'Graubraune, matschige Stellen in der Blüte', ['blueten']],
    ['wurzeln_braun', 'Wurzeln braun, schleimig oder riechen muffig', ['wurzeln']],
    ['chlorose_oben_jung', 'Neue Triebe fast weiß oder hellgelb, Wuchs staucht', ['oben']],
    ['stagnation', 'Wuchs steht still, kaum neue Wurzelspitzen', ['ueberall', 'wurzeln']],
    ['wurzel_geruch', 'Wasser oder Wurzeln riechen muffig oder faulig', ['wurzeln']],
    ['weiss_belag_wurzel', 'Belag an den Wurzeln, sie wirken verschleimt', ['wurzeln']],
  ];


  const URSACHEN = [
    { id: 'n_mangel', titel: 'Stickstoffmangel', w: { unten: 2 }, s: { gelb_ganz: 3, stagnation: 1 },
      erkennen: 'Die untersten Blätter werden von unten nach oben gleichmäßig gelb und fallen ab. Die Pflanze wirkt insgesamt blasser.',
      tun: ['EC messen. Liegt sie deutlich unter dem Ziel, beim nächsten Nachfüllen Nährlösung nehmen statt nur Wasser.', 'Passt die EC und es wird trotzdem weiter gelb: Die Korrektur im Pflanzendoktor hebt gezielt den Stickstoff an. Calcium geht etwas mit, weil Calciumnitrat beides enthält. Die Stärke höher zu stellen, würde alle Nährstoffe anheben.'],
      reife: 'In den letzten Blütewochen ist das normal: Die Pflanze zieht Stickstoff aus den alten Blättern. Dann nichts tun.',
      rezeptAktion: { label: 'Stickstoff für 2 Nachfüllungen um 20 % anheben', offset: { N: 1.2 }, topUps: 2 } },
    { id: 'n_zuviel', titel: 'Zu viel Stickstoff', w: { ueberall: 1, oben: 1 }, s: { dunkel_kralle: 3 },
      erkennen: 'Die Blätter sind auffallend dunkelgrün und glänzend, die Spitzen biegen sich wie Krallen nach unten.',
      tun: ['EC messen. Liegt sie über dem Ziel, beim nächsten Nachfüllen nur Wasser nehmen.', 'Passt die EC: Die Korrektur im Pflanzendoktor senkt gezielt den Stickstoff. Eine Stufe weniger Stärke würde alle Nährstoffe senken.'],
      rezeptAktion: { label: 'Stickstoff um 25 % senken', offset: { N: 0.75 }, topUps: 2 } },
    { id: 'brand', titel: 'Nährstoffbrand (EC zu hoch)', w: { oben: 1, ueberall: 1 }, s: { spitzen: 3, braun_rand: 1, dunkel_kralle: 1 },
      erkennen: 'Die äußersten Spitzen werden gelb, dann braun und trocken. Es beginnt meist an den oberen, jüngeren Blättern.',
      tun: ['EC messen. Liegt sie über der oberen Grenze deiner Phase (steht auf der Tank-Seite): nur mit Wasser nachfüllen, bis sie wieder passt.', 'Stärke eine Stufe herunter.'],
      rezeptAktion: { label: 'Beim nächsten Nachfüllen nur Wasser geben', nurWasser: true, ecDelta: -0.2, topUps: 1 } },
    { id: 'p_mangel', titel: 'Phosphormangel', w: { unten: 2, oben: 1, ueberall: 1 }, s: { dunkel_matt: 2, lila: 2, flecken: 1, stagnation: 1 },
      erkennen: 'Ältere Blätter werden dunkel und matt, bekommen bronzefarbene Flecken, Stiele färben sich lila.',
      tun: ['pH prüfen: Über 6,5 wird Phosphor schlecht aufgenommen.', 'Lila Stiele allein sind oft Sorte oder Kälte, kein Mangel. Nachttemperatur prüfen.'],
      rezeptAktion: { label: 'Phosphor im Rezept um 25 % anheben', offset: { P: 1.25 }, topUps: 2 } },
    { id: 'k_mangel', titel: 'Kaliummangel', w: { unten: 2, ueberall: 1 }, s: { braun_rand: 3, flecken: 1, gelb_ganz: 1 },
      erkennen: 'Die Blattränder älterer Blätter werden gelb, dann braun und trocken, während die Mitte grün bleibt.',
      tun: ['Unter „Mehr“ → Dünger prüfen, ob eine Kaliumquelle eingeplant ist (Kaliumnitrat oder Kaliumcarbonat mit Salpetersäure).', 'Viel hilft hier nicht viel: Zwischen 60 und 340 mg/L Kalium änderte sich in einem Versuch der Blütenertrag nicht, zu viel bremst Magnesium und Calcium.'],
      rezeptAktion: { label: 'Kalium im Rezept um 25 % erhöhen', offset: { K: 1.25 }, topUps: 2 } },
    { id: 'mg_mangel', titel: 'Magnesiummangel', w: { unten: 2 }, s: { gelb_adern: 3, flecken: 1 },
      erkennen: 'Zwischen den Adern der mittleren und unteren Blätter wird es gelb, die Adern bleiben grün. Später braune Flecken.',
      tun: ['pH prüfen: Unter 5,5 wird Magnesium schlecht aufgenommen.', 'Wenn pH und EC stimmen, hebt die Korrektur im Pflanzendoktor gezielt das Magnesium an. Die Stärke höher zu stellen, würde auch das Kalium anheben, und das bremst die Magnesiumaufnahme.'],
      rezeptAktion: { label: 'Magnesium um 30 % erhöhen', offset: { Mg: 1.3 }, topUps: 2 } },
    { id: 'ca_mangel', titel: 'Calciummangel', w: { oben: 2, ueberall: 1, unten: 1 }, s: { flecken: 2, verformt: 2, braun_rand: 1, spitze_tot: 2 },
      erkennen: 'Braune, rostige Flecken zwischen den Adern, später braune Ränder. Meist zuerst an jungen Blättern, neue Triebe können verkrüppelt wachsen. In der Blüte im Wassertank können die Flecken auch unten anfangen und nach oben wandern.',
      // Unten zuerst: Llewellyn u. a. 2023 (Plants 12:422), blühendes Cannabis in Tiefwasserkultur ohne Calcium.
      // Calcium wandert nur mit dem Transpirationsstrom und lässt sich nicht aus alten Blättern umlagern: Mangel entsteht oft trotz
      // genug Calcium in der Lösung, wenn die Pflanze wenig verdunstet (hohe Luftfeuchte, niedriges VPD, stehende Luft)
      // (Cannabis Business Times, „The Dangers of Calcium Deficiency in Cannabis Crops“).
      tun: ['pH prüfen: Unter 5,5 wird Calcium schlecht aufgenommen.', 'Für Luftbewegung sorgen: Ein Ventilator, der die Blätter leicht bewegt, und nicht zu feuchte Luft helfen der Pflanze, Calcium bis in die jungen Triebe zu bringen.', 'Hartes Leitungswasser bringt schon viel Calcium mit, dann ist ein echter Mangel selten. Meist ist es der pH, zu hohe Luftfeuchte oder stehende Luft.'],
      rezeptAktion: { label: 'Calcium um 20 % erhöhen', offset: { Ca: 1.2 }, topUps: 2 } },
    { id: 'fe_mangel', titel: 'Eisenmangel', w: { oben: 3 }, s: { gelb_adern: 3, gelb_ganz: 1, chlorose_oben_jung: 4 },
      erkennen: 'Die jüngsten Blätter werden zwischen den Adern hellgelb bis fast weiß, die Adern bleiben grün.',
      tun: ['pH prüfen: Schon ab 6,3 wird Eisen deutlich schlechter aufgenommen. Das ist die häufigste Ursache.', 'Eisen kommt aus dem Eisenchelat und etwas aus dem Volldünger. Fe-EDTA hält das Eisen nur bis etwa pH 6,5 gelöst und zerfällt im Licht. Steigt der pH im Tank darüber, fällt Eisen aus.', 'Hilft das nicht: auf Fe-DTPA umstellen (Mehr → Dünger), das hält bis etwa pH 7.'],
      rezeptAktion: { label: 'Eisen im Rezept anheben', feBoost: 2.5, topUps: 2 } },
    // Seltene Mängel. Bilder nach Cockson u. a. 2019 (Applied Sciences 9:4432)
    // und dem Hanf-Leitfaden von OMAFRA (Ontario, 2023). selten: zählt weniger und nie mit hoher Sicherheit. Ohne Rezeptänderung,
    // weil sich Spurenelemente nur zusammen mit dem Volldünger ändern und bei Bor zwischen genug und zu viel wenig liegt.
    { id: 's_mangel', titel: 'Schwefelmangel', selten: true, w: { oben: 1, ueberall: 1 }, s: { gelb_ganz: 3 },
      erkennen: 'Junge und mittlere Blätter werden als Ganzes hellgrün bis gelb, am stärksten am Blattansatz. Bei Stickstoffmangel beginnt das Gelb dagegen ganz unten.',
      tun: ['Selten: Bittersalz, Volldünger und Leitungswasser bringen Schwefel mit.', 'pH messen und auf 5,8 bringen.', 'Prüfen, ob Bittersalz oder ein anderer Dünger mit Schwefel unter Mehr → Dünger eingetragen und eingeschaltet ist.'] },
    { id: 'zn_mangel', titel: 'Zinkmangel', selten: true, el: 'Zn', w: { oben: 2 }, s: { zahnrand_gelb: 4, verformt: 2, gelb_adern: 1 },
      erkennen: 'Neue Blätter bleiben klein und schmal. Der gezackte Rand wird gelb, später braun. Die Abstände zwischen den Trieben sind kurz.',
      tun: ['pH prüfen: Über 6,5 kommt Zink schlecht an.', 'Der Volldünger bringt oft nur wenig Zink mit, mit Phosphorsäure allein besonders wenig. Eine Zink-Lösung (Mehr → Dünger → Düngerliste) füllt es bis zum Ziel auf.', 'Nichts nach Gefühl zugeben. Sicher ist nur eine Blattanalyse im Labor.'] },
    { id: 'b_mangel', titel: 'Bormangel', selten: true, el: 'B', w: { oben: 2 }, s: { spitze_tot: 4, verformt: 2 },
      erkennen: 'Es trifft zuerst die Triebspitzen: Neue Blätter sind klein, dick und verdreht, am Ende stirbt die Spitze ab.',
      tun: ['Luft prüfen: Bor kommt wie Calcium nur mit dem Wasserstrom nach oben. Bei feuchter, stehender Luft fehlt es in den Spitzen.', 'pH prüfen, Ziel ist 5,8.', 'Bor kommt aus dem Volldünger oder einem Spurendünger. Nie nach Gefühl zugeben: Zwischen genug und zu viel liegt wenig.'] },
    { id: 'mn_mangel', titel: 'Manganmangel', selten: true, el: 'Mn', w: { oben: 1, ueberall: 1 }, s: { gelb_adern: 2, flecken: 1 },
      erkennen: 'Junge und mittlere Blätter bekommen ein gelbes Netz, das an der Mittelrippe beginnt. Später kommen kleine hellbraune Punkte dazu.',
      tun: ['pH prüfen: Ein hoher pH ist die häufigste Ursache.', 'Selten: In einem Versuch blühte Cannabis ganz ohne Mangan im Wasser ohne sichtbare Zeichen und ohne weniger Ertrag.', 'Mangan kommt aus dem Volldünger oder einem Spurendünger.'] },
    { id: 'cu_mangel', titel: 'Kupfermangel', selten: true, el: 'Cu', w: { oben: 2 }, s: { dunkel_matt: 2, verformt: 1, haengen: 1 },
      erkennen: 'Junge Blätter werden dunkel blaugrün, wirken schlaff und verdrehen sich. Erst spät werden sie gelblich.',
      tun: ['Sehr selten. Erst pH, Wurzeln und Wassertemperatur prüfen.', 'Kupfer kommt aus dem Volldünger, meist reichlich.'] },
    // nurNachschlagen: steht unter „Alle Probleme“, wird aber nie als Ergebnis gezeigt, weil Bilder dafür nicht reichen
    { id: 'mo_mangel', titel: 'Molybdänmangel', nurNachschlagen: true, w: { unten: 1 }, s: { gelb_ganz: 1, braun_rand: 1 },
      erkennen: 'Am Blatt kaum zu erkennen. Beschrieben sind blasse ältere und mittlere Blätter mit eingerollten, trockenen Rändern. In einem Versuch mit Cannabis war gar nichts zu sehen.',
      tun: ['pH prüfen: Unter 5,5 wird Molybdän knapp.', 'Kommt aus dem Volldünger oder einem Spurendünger. Nichts nach Gefühl zugeben.'] },
    { id: 'cl_info', titel: 'Chlor: zu wenig oder zu viel', nurNachschlagen: true, w: { ueberall: 1 }, s: { braun_rand: 1 },
      erkennen: 'Mangel und Überschuss sehen ähnlich aus: bronzefarbene Blätter mit verbrannten Rändern.',
      tun: ['Ein Mangel ist mit Leitungswasser praktisch ausgeschlossen, mit Osmose- oder Regenwasser sehr selten.', 'Zu viel sammelt sich an, wenn lange nur nachgefüllt wird. Dann den Tank neu ansetzen.'] },
    { id: 'p_blockade', titel: 'Phosphor-Überschuss (Spurenelement-Sperre)', w: { oben: 2, ueberall: 1 }, s: { flecken: 2, verformt: 2, chlorose_oben_jung: 2 },
      erkennen: 'Obwohl reichlich gedüngt wird, zeigen die oberen Blätter gleichzeitig Zeichen von Zink-, Eisen- und Calciummangel.',
      tun: ['Zu viel Phosphorsäure im Wasser drückt den Phosphorwert oft über 65 mg/L.', 'Phosphat verbindet sich im Tank mit Calcium und Eisen zu unlöslichen Salzen.', 'Zum Ansäuern Salpetersäure statt Phosphorsäure verwenden.', 'Die Korrektur im Pflanzendoktor senkt gezielt den Phosphor.'],
      rezeptAktion: { label: 'Phosphor im Rezept um 25 % senken', offset: { P: 0.75 }, topUps: 3 } },
    // Überschüsse. Kalium und Spurenelemente erscheinen nur, wenn Tankwerte oder pH dafür sprechen.
    { id: 'k_zuviel', titel: 'Zu viel Kalium', w: { unten: 1, oben: 1, ueberall: 1 }, s: { gelb_adern: 3, flecken: 1, braun_rand: 1 },
      erkennen: 'Es sieht aus wie Magnesium- oder Calciummangel. Beides ist im Tank, aber das viele Kalium drängt sich an der Wurzel vor.',
      tun: ['Kein Kalium und keinen Blühbooster dazugeben.', 'Beim nächsten Neuansatz stimmt das Verhältnis wieder. Eile hat es nur, wenn neue Blätter betroffen sind.'] },
    { id: 'spuren_zuviel', titel: 'Zu viele Spurenelemente', w: { unten: 2, ueberall: 1 }, s: { braun_rand: 2, flecken: 2, gelb_ganz: 1 },
      erkennen: 'Untere Blätter werden vom Rand her gelb und braun (Bor, Mangan) oder bronzefarben (Eisen). Das wandert nach oben.',
      tun: ['pH messen: Unter 5 nimmt die Pflanze zu viel Eisen und Mangan auf. Auf 5,8 anheben, mit pH-Plus oder einem Wassertausch. Die Tank-Seite nennt beide Wege.', 'Tank neu ansetzen und keine zusätzlichen Spurendünger verwenden.'] },
    { id: 'ca_zuviel', titel: 'Zu viel Calcium', nurNachschlagen: true, w: { ueberall: 1 }, s: { gelb_adern: 1 },
      erkennen: 'Kein eigenes Bild. Es zeigt sich als Mangel an Magnesium, Kalium oder Eisen, weil Calcium sie verdrängt.',
      tun: ['Kommt vor allem bei hartem Wasser vor. Die App zieht das Calcium im Wasser vom Rezept ab.', 'pH auf 5,8 halten.'] },
    { id: 'mg_zuviel', titel: 'Zu viel Magnesium', nurNachschlagen: true, w: { ueberall: 1 }, s: { dunkel_matt: 1 },
      erkennen: 'Selten und am Blatt kaum zu erkennen. Die Pflanze ist dunkel, wächst schwächer und kann Calciummangel zeigen.',
      tun: ['Kein zusätzliches Bittersalz geben.', 'Beim nächsten Neuansatz stimmt der Wert wieder.'] },
    { id: 's_zuviel', titel: 'Zu viel Schwefel', nurNachschlagen: true, w: { ueberall: 1 }, s: { braun_rand: 1 },
      erkennen: 'Kein eigenes Bild. Es wirkt wie zu viel Salz: kleine, dunkle Blätter, später braune Spitzen und Ränder.',
      tun: ['EC messen. Liegt sie über dem Ziel, nur mit Wasser nachfüllen.'] },
    { id: 'ph', titel: 'pH-Sperre', w: {}, s: { gelb_adern: 1, flecken: 1, verformt: 1, stagnation: 2 },
      erkennen: 'Mehrere Mangelsymptome gleichzeitig, obwohl genug Dünger im Tank ist. Die Nährstoffe sind da, die Wurzeln kommen nur nicht dran.',
      tun: ['pH messen und auf 5,8 bringen. Das zuerst, bevor du am Dünger etwas änderst. Zu hoch: Säure in kleinen Schritten. Zu niedrig: pH-Plus oder Wassertausch, die Tank-Seite nennt beide Wege.', 'pH-Meter prüfen: Wann wurde es zuletzt kalibriert?'] },
    // Genug im Tank, kommt aber nicht an: Ein Mangelbild entsteht auch bei Salzstau, falschem pH oder kranken Wurzeln.
    // Verbrannte Blattränder nennt Penn State Extension ausdrücklich als Zeichen von zu viel Salz („Hydroponics Systems and Principles of
    // Plant Nutrition“). Erscheint nur, wenn Messwerte, Wurzeln oder frühere Versuche dafür sprechen (siehe diagnose()).
    { id: 'aufnahme', titel: 'Genug im Tank, kommt aber nicht an', w: { unten: 1, oben: 1, ueberall: 1 }, s: { braun_rand: 3, gelb_adern: 2, gelb_ganz: 1, flecken: 1, stagnation: 1 },
      erkennen: 'Es sieht aus wie ein Mangel, oft wie Kalium oder Magnesium. Im Tank ist aber genug, die Wurzeln nehmen es nur schlecht auf.',
      tun: ['Nichts anheben. Noch mehr Dünger macht die Lösung salziger und die Aufnahme schwerer.', 'Wurzeln ansehen: Hell und fest ist gut. Braun oder schleimig heißt, zuerst die Wurzeln behandeln.', 'pH auf 5,8 bringen und halten. Kommt dir ein Wert komisch vor, prüfe das Messgerät mit Eichlösung.', 'Steigt die EC von selbst, beim Nachfüllen nur Wasser nehmen, bis sie wieder zum Ziel passt.', 'Wasser bei etwa 18 bis 20 °C halten und kräftig belüften.', 'Alte braune Stellen bleiben. Entscheidend ist, ob die neuen Blätter gesund wachsen.'] },
    // Belege gemischt: Gurke nahm bei 10 statt 20 °C an der Wurzel weniger N, P und K in den Spross auf (Yan u. a. 2012), Gerste zeigte zwischen
    // 10 und 25 °C keinen Unterschied. Deshalb vorsichtig formuliert und ohne Rezeptänderung.
    { id: 'kaelte', titel: 'Wasser zu kalt', w: { wurzeln: 1, unten: 1, ueberall: 1 }, s: { stagnation: 3, lila: 2, dunkel_matt: 1, gelb_ganz: 1, haengen: 1 },
      erkennen: 'Die Pflanze wächst langsam, manchmal färben sich Stiele lila. Das Wasser im Tank ist kühler als 17 °C.',
      tun: ['Wasser langsam auf 18 bis 20 °C bringen: Tank vom kalten Boden abheben, isolieren oder einen Heizstab mit Regler nehmen.', 'Vorher nichts am Dünger ändern.', 'Wie stark Kälte bremst, ist von Pflanze zu Pflanze verschieden. Wird es nach einer Woche mit wärmerem Wasser nicht besser, liegt es an etwas anderem.'] },
    { id: 'wurzel', titel: 'Wurzelfäule', w: { wurzeln: 3 }, s: { wurzeln_braun: 4, wurzel_geruch: 4, weiss_belag_wurzel: 3, haengen: 2 }, tage: 2,
      erkennen: 'Die Wurzeln sind braun statt weiß, schleimig und riechen muffig. Die Pflanze hängt, obwohl sie im Wasser steht.',
      tun: ['Luftpumpe und Sprudelstein prüfen: Blubbert es kräftig im ganzen Tank?', 'Wassertemperatur messen: Über 21,5 °C fehlt Sauerstoff und Fäule breitet sich aus.', 'Tank lichtdicht halten. Bei starkem Befall: Lösung komplett wechseln.'],
      rezeptAktion: { label: 'Neuansatz auf Stärke „Sanft“ vorbereiten', setStaerke: 'sanft', forceReset: true, topUps: 1 } },
    { id: 'sauerstoff', titel: 'Sauerstoffmangel an den Wurzeln', w: { ueberall: 1, wurzeln: 1 }, s: { haengen: 3, stagnation: 2 },
      erkennen: 'Die ganze Pflanze hängt schlaff, obwohl genug Wasser da ist. Die Wurzeln sehen noch gut aus.',
      tun: ['Luftpumpe prüfen. Im DWC ist das die häufigste Ursache für hängende Blätter.', 'Füllhöhe prüfen: Steht das Wasser bis in den Netztopf, ersticken die oberen Wurzeln. Unter dem Netztopf muss ein Luftspalt bleiben.'],
      rezeptAktion: { label: 'Füllhöhe um 2 cm absenken (mehr Luftspalt)', luftspaltPlus: 2, topUps: 1 } },
    { id: 'pythium_risiko', titel: 'Wurzelstress durch Wärme (Pythium-Gefahr)', w: { wurzeln: 2, ueberall: 1 }, s: { stagnation: 3, haengen: 1 },
      erkennen: 'Die Wurzeln sind noch hell, aber das Wasser ist zu warm. Warmes Wasser hält deutlich weniger gelösten Sauerstoff, das ist die Vorstufe zur Fäule.',
      tun: ['Wassertemperatur unter 20,5 °C bringen (Tank isolieren, kalte Flaschen dazustellen).', 'Belüftung prüfen: Der Sprudelstein muss kräftig blubbern.', 'Vorbeugen: Wasserstoffperoxid oder Hypochlorsäure, nur eins von beiden und nur so viel, wie auf der Packung steht. Nie mit unverdünnter Säure zusammenbringen.'],
      rezeptAktion: { label: 'Stärke auf „Sanft“ stellen und Luftspalt vergrößern', setStaerke: 'sanft', luftspaltPlus: 2, topUps: 2 } },
    { id: 'hitze', titel: 'Hitze oder zu viel Licht', w: { oben: 2 }, s: { nach_oben: 3, gelb_ganz: 1, spitzen: 1, haengen: 1 },
      erkennen: 'Die Blätter direkt unter der Lampe rollen sich nach oben oder bleichen aus. Weiter unten ist alles normal.',
      tun: ['Abstand zur Lampe vergrößern oder dimmen.', 'Temperatur an der Pflanzenspitze messen, nicht nur im Raum.'] },
    { id: 'licht_wenig', titel: 'Zu wenig Licht', w: { ueberall: 1, unten: 1 }, s: { stagnation: 3, gelb_ganz: 1 },
      erkennen: 'Die Pflanze wächst langsam und streckt sich, untere Blätter im Schatten werden gelb und fallen ab.',
      tun: ['PPFD an der Pflanzenspitze messen und unter „Licht & Luft messen“ eintragen.', 'Lampe in kleinen Schritten höher drehen oder näher hängen, über mehrere Tage.', 'Mehr Dünger ersetzt kein Licht.'] },
    // ---- Schädlinge und Schimmel ----
    { id: 'spinnmilben', titel: 'Spinnmilben', w: { unten: 1, oben: 1, ueberall: 1, blueten: 1 }, s: { punkte_hell: 3, gespinst: 3, gelb_ganz: 1 }, tage: 2, schaedling: true,
      erkennen: 'Viele winzige helle Saugstellen auf der Blattoberseite. Auf der Unterseite mit Lupe winzige Pünktchen, die sich bewegen, später feine Gespinste.',
      tun: ['Blattunterseiten mit einer Lupe kontrollieren, auch bei den Nachbarpflanzen.', 'Stark befallene Blätter abschneiden und in einer Tüte entsorgen.', 'Raubmilben (Phytoseiulus persimilis) einsetzen, das ist der zuverlässigste Weg im Zelt.', 'Spinnmilben lieben warme, trockene Luft. In der Wachstumsphase die Luftfeuchte etwas anheben.'] },
    { id: 'thripse', titel: 'Thripse', w: { unten: 1, oben: 1, ueberall: 1 }, s: { silber: 4, punkte_hell: 1 }, tage: 3, schaedling: true,
      erkennen: 'Silbrig glänzende, ausgesaugte Flecken, dazu schwarze Kotpünktchen. Mit Lupe schlanke, längliche Tierchen auf der Unterseite.',
      tun: ['Blautafeln aufhängen, dann siehst du, wie stark der Befall ist.', 'Raubmilben (Amblyseius cucumeris oder swirskii) einsetzen.', 'Befallene Blätter entfernen.'] },
    { id: 'blattlaeuse', titel: 'Blattläuse', w: { oben: 2, ueberall: 1 }, s: { klebrig: 4, verformt: 1 }, tage: 3, schaedling: true,
      erkennen: 'Kleine grüne, schwarze oder weiße Tierchen, oft in Gruppen an Triebspitzen und Blattunterseiten. Die Blätter werden klebrig.',
      tun: ['Kleine Kolonien mit lauwarmem Wasser abspülen oder mit dem Finger abstreifen.', 'Nützlinge wie Florfliegenlarven einsetzen.', 'In der Blüte nichts auf die Blüten sprühen.'] },
    { id: 'weisse_fliege', titel: 'Weiße Fliege', w: { unten: 1, oben: 1, ueberall: 1 }, s: { weisse_fliegen: 4, klebrig: 1 }, tage: 3, schaedling: true,
      erkennen: 'Winzige weiße Fliegen sitzen auf der Blattunterseite und flattern auf, wenn du die Pflanze bewegst.',
      tun: ['Gelbtafeln aufhängen.', 'Schlupfwespen (Encarsia formosa) einsetzen.', 'Blattunterseiten regelmäßig kontrollieren.'] },
    { id: 'trauermuecken', titel: 'Trauermücken', w: { ueberall: 1, wurzeln: 2 }, s: { fliegen: 4 }, tage: 3, schaedling: true,
      erkennen: 'Kleine schwarze Mücken laufen und fliegen um den Netztopf. Ihre Larven leben im feuchten Blähton oder Anzuchtwürfel und können Wurzeln anfressen.',
      tun: ['Gelbtafeln direkt über den Netztöpfen aufstellen.', 'Oberfläche des Blähtons möglichst trocken halten und lichtdicht abdecken.', 'Bei starkem Befall Nematoden (Steinernema feltiae) in den Netztopf geben.'] },
    { id: 'mehltau', titel: 'Echter Mehltau', w: { unten: 1, oben: 1, ueberall: 1, blueten: 1 }, s: { weiss_belag: 4 }, tage: 2, schimmel: true,
      erkennen: 'Weißer, mehliger Belag auf den Blättern, zuerst in kleinen runden Flecken, die sich ausbreiten. Er lässt sich abwischen.',
      tun: ['Befallene Blätter abschneiden und in einer Tüte entsorgen.', 'Luftfeuchte senken, für Luftbewegung sorgen, Pflanzen nicht zu dicht stellen.', 'Befallene Blüten nicht konsumieren.', 'Vorbeugen: Kaliwasserglas (Silizium) in der Nährlösung macht die Blätter widerstandsfähiger. Einschalten unter Mehr → Dünger.'] },
    { id: 'botrytis', titel: 'Knospenfäule (Grauschimmel)', w: { blueten: 3 }, s: { knospe_grau: 5, weiss_belag: 1 }, tage: 1, schimmel: true,
      erkennen: 'Graubraune, matschige Stellen im Inneren der Blüte. Oft fällt zuerst ein einzelnes Blatt auf, das mitten aus der Blüte heraus welkt.',
      tun: ['Sofort handeln: die befallene Blüte großzügig herausschneiden, mit Abstand zum sichtbaren Schimmel, und direkt in eine Tüte stecken.', 'Schere danach reinigen, nicht über andere Blüten schütteln.', 'Luftfeuchte in der späten Blüte unter 50 % halten, für Luftbewegung sorgen.', 'Ab jetzt täglich alle Blüten kontrollieren. Befallenes Material nicht konsumieren.'] },
  ];


  const F = { gruen: '#5DA35D', ader: '#3E7C43', dunkel: '#2F5E3A', gelb: '#DCCB52', gelbgruen: '#C4C65C', braun: '#8A5A2B', lila: '#8A4A9C', weiss: '#EEF1EA', grau: '#8A8076', silber: '#C9D3D2', schwarz: '#222' };
  const BLATT = 'M24 4 C34 12 37 28 24 43 C11 28 14 12 24 4 Z';
  const ADERN = 'M24 43 L24 7 M24 15 L30.5 11 M24 15 L17.5 11 M24 23 L32.5 18 M24 23 L15.5 18 M24 31 L31.5 26 M24 31 L16.5 26';
  const blatt = (fill, ader, extra, aderBreite) => `<path d="${BLATT}" fill="${fill}"/><path d="${ADERN}" stroke="${ader}" stroke-width="${aderBreite || 1.2}" fill="none" stroke-linecap="round"/><path d="M24 43 L24 47" stroke="${ader}" stroke-width="2"/>${extra || ''}`;
  const punkte = (liste, r, farbe) => liste.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${farbe}"/>`).join('');
  const BILD = {
    gelb_ganz: () => blatt(F.gelbgruen, '#A9AB4C'),
    gelb_adern: () => blatt(F.gelb, F.ader, '', 2.2),
    spitzen: () => blatt(F.gruen, F.ader, `<path d="M24 4 C27.5 6.8 29.6 9.4 30.6 12 L17.4 12 C18.4 9.4 20.5 6.8 24 4 Z" fill="${F.braun}"/>`),
    braun_rand: () => blatt(F.gelb, F.ader, `<path d="M24 11 C30 17 32 28 24 38 C16 28 18 17 24 11 Z" fill="${F.gruen}"/><path d="M24 38 L24 12 M24 20 L28 17 M24 20 L20 17 M24 28 L28.5 25 M24 28 L19.5 25" stroke="${F.ader}" stroke-width="1.2" fill="none"/><path d="${BLATT}" fill="none" stroke="${F.braun}" stroke-width="3.2"/>`),
    flecken: () => blatt(F.gruen, F.ader, punkte([[20, 17], [29, 21], [19, 29], [28, 32], [25, 12]], 1.9, F.braun)),
    dunkel_kralle: () => `<path d="M24 10 C34 16 36 29 24 43 C12 29 14 16 24 10 Z" fill="${F.dunkel}"/><path d="M24 43 L24 12 M24 22 L31 18 M24 22 L17 18 M24 31 L31 26 M24 31 L17 26" stroke="#1F4228" stroke-width="1.2" fill="none"/><path d="M24 10 C26 4 33 3 33 10" stroke="${F.dunkel}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M24 43 L24 47" stroke="#1F4228" stroke-width="2"/>`,
    dunkel_matt: () => blatt('#3C6763', '#2A4A47'),
    lila: () => blatt(F.gruen, F.ader, `<path d="M24 47 L24 20" stroke="${F.lila}" stroke-width="3" stroke-linecap="round"/>`),
    nach_oben: () => `<path d="M6 14 C9 36 39 36 42 14 C35 24 13 24 6 14 Z" fill="${F.gruen}"/><path d="M6 14 C13 24 35 24 42 14" stroke="${F.ader}" stroke-width="1.4" fill="none"/><path d="M24 31 L24 46" stroke="${F.ader}" stroke-width="2"/>`,
    verformt: () => `<path d="M24 12 C33 17 27 25 31 33 C25 31 21 37 18 31 C21 25 14 18 24 12 Z" fill="#8FC47F"/><path d="M24 12 C22 20 26 26 23 33" stroke="${F.ader}" stroke-width="1.2" fill="none"/><path d="M23 33 L23 46" stroke="${F.ader}" stroke-width="2"/>`,
    zahnrand_gelb: () => blatt(F.gruen, F.ader, `<path d="${BLATT}" fill="none" stroke="${F.gelb}" stroke-width="4" stroke-dasharray="3 1.6"/>`),
    spitze_tot: () => `<path d="M24 46 L24 14" stroke="${F.ader}" stroke-width="3"/><path d="M24 32 C14 30 9 23 7 16 C16 17 22 23 24 29 Z M24 32 C34 30 39 23 41 16 C32 17 26 23 24 29 Z" fill="${F.gruen}"/><path d="M24 18 C18 15 19 8 24 3 C29 8 30 15 24 18 Z" fill="${F.braun}"/><path d="M24 19 C20 20 17 17 16 13 M24 19 C28 20 31 17 32 13" stroke="${F.braun}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
    haengen: () => `<path d="M24 46 L24 8" stroke="${F.ader}" stroke-width="2.4"/><path d="M24 12 C16 12 10 20 9 31 C14 24 19 18 24 16 Z" fill="${F.gruen}"/><path d="M24 12 C32 12 38 20 39 31 C34 24 29 18 24 16 Z" fill="${F.gruen}"/><path d="M24 24 C17 25 13 33 13 41 C17 35 20 30 24 28 Z" fill="${F.gruen}"/><path d="M24 24 C31 25 35 33 35 41 C31 35 28 30 24 28 Z" fill="${F.gruen}"/>`,
    punkte_hell: () => blatt(F.gruen, F.ader, punkte([[20, 14], [23, 18], [27, 15], [19, 22], [29, 20], [22, 26], [26, 24], [30, 28], [18, 30], [25, 33], [21, 35], [28, 36], [26, 11], [31, 23]], 0.9, '#EAF2D8')),
    gespinst: () => blatt(F.gruen, F.ader, `<path d="M10 8 L38 30 M38 8 L10 30 M24 2 L24 36 M8 19 L40 19 M14 10 C20 16 28 16 34 10 M14 28 C20 22 28 22 34 28" stroke="${F.weiss}" stroke-width="0.6" fill="none" opacity="0.9"/>`),
    silber: () => blatt(F.gruen, F.ader, `<ellipse cx="20" cy="18" rx="4" ry="2.2" fill="${F.silber}"/><ellipse cx="29" cy="26" rx="4.5" ry="2.4" fill="${F.silber}"/><ellipse cx="21" cy="31" rx="3.5" ry="2" fill="${F.silber}"/>` + punkte([[19, 18], [22, 17], [30, 26], [28, 27], [21, 31]], 0.6, F.schwarz)),
    klebrig: () => `<path d="M24 47 L24 6" stroke="${F.ader}" stroke-width="3"/><path d="M24 20 C30 14 38 14 42 18 C36 20 30 21 24 24 Z" fill="${F.gruen}"/>` + [[22, 12], [26, 15], [22, 19], [26, 23], [22, 27], [26, 31], [23, 35]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="1.4" fill="#9ACD32" stroke="#5B7F1E" stroke-width="0.5"/>`).join(''),
    weisse_fliegen: () => blatt(F.gruen, F.ader, [[19, 16], [29, 20], [22, 29], [30, 32]].map(([x, y]) => `<path d="M${x} ${y} l-3 -2 l0 4 z M${x} ${y} l3 -2 l0 4 z" fill="${F.weiss}"/>`).join('')),
    fliegen: () => `<path d="M12 22 L36 22 L32 44 L16 44 Z" fill="#4A4A4A"/>` + punkte([[18, 26], [22, 30], [27, 27], [30, 33], [20, 37], [26, 38]], 1.6, '#9B8B6E') + [[14, 10], [24, 14], [33, 8]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.2" ry="1.3" fill="${F.schwarz}"/><path d="M${x} ${y} l-2.5 -2.5 M${x} ${y} l2.5 -2.5" stroke="#999" stroke-width="0.8"/>`).join(''),
    weiss_belag: () => blatt(F.gruen, F.ader, `<ellipse cx="21" cy="17" rx="4" ry="3" fill="${F.weiss}" opacity="0.9"/><ellipse cx="29" cy="24" rx="5" ry="3.5" fill="${F.weiss}" opacity="0.9"/><ellipse cx="20" cy="30" rx="3.5" ry="2.5" fill="${F.weiss}" opacity="0.9"/>`),
    knospe_grau: () => `<path d="M24 46 L24 30" stroke="${F.ader}" stroke-width="3"/>` + [[24, 10, 6, 7], [18, 18, 6, 7], [30, 18, 6, 7], [24, 22, 7, 8], [19, 28, 5, 5], [29, 28, 5, 5]].map(([x, y, rx, ry], i) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${i === 2 || i === 3 ? '#7C6E62' : '#7FB069'}"/>`).join('') + punkte([[20, 12], [27, 9], [17, 20], [25, 26], [21, 29]], 0.9, F.weiss) + `<path d="M31 14 C35 16 36 22 33 24" stroke="#5E5248" stroke-width="1.5" fill="none"/>`,
    wurzeln_braun: () => `<rect x="10" y="4" width="28" height="7" rx="2" fill="#4A4A4A"/>` + ['M17 11 C15 20 18 28 14 44', 'M22 11 C22 22 20 30 22 45', 'M27 11 C28 20 26 32 29 44', 'M32 11 C34 20 31 26 35 40'].map(d => `<path d="${d}" stroke="${F.braun}" stroke-width="2.4" fill="none" stroke-linecap="round"/>`).join('') + `<path d="M19 24 C23 26 25 24 28 27" stroke="#5C3A1A" stroke-width="3" fill="none"/>`,
    chlorose_oben_jung: () => `<path d="M24 4 C34 12 37 28 24 43 C11 28 14 12 24 4 Z" fill="#F3F5C8"/><path d="M24 43 L24 7" stroke="#7FA868" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M24 16 L29 13 M24 16 L19 13 M24 24 L30 20 M24 24 L18 20 M24 32 L30 28 M24 32 L18 28" stroke="#7FA868" stroke-width="1.1" fill="none" stroke-linecap="round"/><path d="M24 43 L24 47" stroke="#7FA868" stroke-width="2"/>`,
    stagnation: () => blatt('#6E8B74', '#4B6350', `<line x1="13" y1="24" x2="35" y2="24" stroke="#EF8177" stroke-width="3" stroke-linecap="round"/>`),
    wurzel_geruch: () => `<rect x="9" y="27" width="30" height="17" rx="3" fill="#3B4E4B"/>` + ['M16 22 C14 16 18 12 16 6', 'M24 22 C22 16 26 12 24 6', 'M32 22 C30 16 34 12 32 6'].map(d => `<path d="${d}" stroke="#EF8177" stroke-width="2" fill="none" stroke-linecap="round"/>`).join(''),
    weiss_belag_wurzel: () => `<rect x="10" y="4" width="28" height="7" rx="2" fill="#4A4A4A"/>` + ['M17 11 C15 20 18 28 14 44', 'M24 11 C24 22 22 30 24 45', 'M31 11 C33 20 30 26 34 40'].map(d => `<path d="${d}" stroke="#E8E4DA" stroke-width="3" fill="none" stroke-linecap="round"/>`).join('') + `<ellipse cx="22" cy="20" rx="4" ry="3" fill="${F.weiss}" opacity="0.9"/><ellipse cx="28" cy="30" rx="5" ry="3.5" fill="${F.weiss}" opacity="0.9"/>`,
  };
  function bild(id) { return BILD[id] ? `<svg viewBox="0 0 48 48" width="52" height="52" aria-hidden="true">${BILD[id]()}</svg>` : ''; }

  // Ganze Pflanze, die betroffene Stelle ist gelb: zone 'unten' (ältere Blätter), 'oben' (junge Blätter) oder 'ueberall'
  function pflanze(zone) {
    const paar = (y, w, farbe) => [-1, 1].map(r => `<path d="M40 ${y} C${40 + r * w * 0.4} ${y - 13} ${40 + r * w * 0.8} ${y - 11} ${40 + r * w} ${y - 3} C${40 + r * w * 0.7} ${y + 5} ${40 + r * w * 0.3} ${y + 4} 40 ${y} Z" fill="${farbe}" stroke="${F.ader}" stroke-width="0.8"/>`).join('');
    const f = z => zone === z || zone === 'ueberall' ? F.gelb : F.gruen;
    return `<svg viewBox="0 0 80 100" width="80" height="100" aria-hidden="true"><path d="M40 84 L40 14" stroke="${F.ader}" stroke-width="3"/>${paar(74, 32, f('unten'))}${paar(56, 30, f('unten'))}${paar(38, 23, F.gruen)}${paar(24, 15, f('oben'))}<path d="M40 22 C34 16 36 9 40 4 C44 9 46 16 40 22 Z" fill="${f('oben')}" stroke="${F.ader}" stroke-width="0.8"/><path d="M26 84 L54 84 L51 97 L29 97 Z" fill="#4A4A4A"/></svg>`;
  }

  // Rückfragen: werden gestellt, wenn zwei der vorderen Ursachen nah beieinander liegen
  const FRAGEN = [
    // Spitze oder Rand: Die Bilder ähneln sich, der Rat ist entgegengesetzt (nur Wasser oder mehr Kalium). Deshalb kommt diese Frage
    // immer, sobald eines der beiden gewählt ist, auch wenn eine Ursache klar vorn liegt.
    { id: 'spitze_rand', frage: 'Schau ein Blatt genau an: Wie weit geht das Braune?', immer: ['spitzen', 'braun_rand'], fuer: ['brand', 'k_mangel', 'ca_mangel', 'aufnahme'], bilder: ['spitzen', 'braun_rand', 'flecken'],
      antworten: [['Nur die äußerste Spitze, wenige Millimeter', { brand: 3, k_mangel: -4, aufnahme: -4 }], ['Von der Spitze am Rand entlang, oft mit gelbem Saum', { k_mangel: 4, brand: -2, aufnahme: 2 }], ['Einzelne Flecken mitten im Blatt', { ca_mangel: 4, brand: -2, k_mangel: -2 }]] },
    { id: 'wo_beginnt', frage: 'Wo auf dem einzelnen Blatt fängt es an?', fuer: ['k_mangel', 'mg_mangel', 'n_mangel', 'fe_mangel', 'brand', 'ca_mangel'],
      antworten: [['Am Rand und an der Spitze', { k_mangel: 3, brand: 2 }], ['Zwischen den Adern, in der Fläche', { mg_mangel: 3, fe_mangel: 3, mn_mangel: 1 }], ['Gleichmäßig über das ganze Blatt', { n_mangel: 3 }], ['Als einzelne Flecken', { ca_mangel: 3 }]] },
    { id: 'farbe', frage: 'Wie wirkt der Rest der Pflanze?', fuer: ['brand', 'n_zuviel', 'k_mangel', 'n_mangel', 'hitze'],
      antworten: [['Kräftig bis sehr dunkelgrün', { brand: 2, n_zuviel: 3 }], ['Normal grün', { k_mangel: 1, hitze: 1 }], ['Eher blass', { n_mangel: 3, k_mangel: 1 }]] },
    { id: 'form_neu', frage: 'Wachsen die neuen Blätter normal geformt?', fuer: ['fe_mangel', 'mn_mangel', 'zn_mangel', 'b_mangel', 'ca_mangel', 'blattlaeuse'],
      antworten: [['Ja, nur heller', { fe_mangel: 3 }], ['Nein, klein und schmal, der Rand wird gelb', { zn_mangel: 3, blattlaeuse: 1 }], ['Nein, mit braunen Flecken', { ca_mangel: 3 }], ['Nein, dick und verdreht, die Triebspitze stirbt ab', { b_mangel: 3, ca_mangel: 1 }]] },
    { id: 'lampe', frage: 'Ist es nur an den Blättern direkt unter der Lampe?', fuer: ['hitze', 'brand', 'n_mangel'],
      antworten: [['Ja, nur ganz oben', { hitze: 4 }], ['Nein, auch weiter unten', { brand: 1, n_mangel: 1 }]] },
    { id: 'wurzeln', frage: 'Wie sehen die Wurzeln aus, wenn du den Deckel anhebst?', fuer: ['wurzel', 'sauerstoff', 'pythium_risiko'],
      antworten: [['Weiß und fest', { sauerstoff: 3, pythium_risiko: 2, wurzel: -3 }], ['Braun, schleimig oder riechen muffig', { wurzel: 4, pythium_risiko: 1 }], ['Noch nicht nachgeschaut', {}]] },
    { id: 'temperatur', frage: 'Wie warm ist das Wasser im Tank?', fuer: ['wurzel', 'sauerstoff', 'pythium_risiko', 'kaelte'],
      antworten: [['Kühl, 17 bis 20 °C', { pythium_risiko: -3, wurzel: -2 }], ['Warm, über 21,5 °C', { pythium_risiko: 4, wurzel: 1 }], ['Dazwischen oder weiß ich nicht', {}], ['Kalt, unter 17 °C', { kaelte: 3, pythium_risiko: -4, wurzel: -2 }]] },
    { id: 'lupe', frage: 'Was siehst du mit einer Lupe auf der Blattunterseite?', fuer: ['spinnmilben', 'thripse', 'weisse_fliege', 'blattlaeuse'],
      antworten: [['Winzige runde Pünktchen, evtl. Gespinst', { spinnmilben: 4 }], ['Schlanke, längliche Tierchen, schwarze Kotpunkte', { thripse: 4 }], ['Weiße Fliegen oder ihre Eier', { weisse_fliege: 4 }], ['Grüne oder schwarze Läuse', { blattlaeuse: 4 }], ['Nichts zu sehen', { spinnmilben: -2, thripse: -2 }]] },
    { id: 'belag', frage: 'Wie sieht der Belag genau aus?', fuer: ['mehltau', 'botrytis'],
      antworten: [['Weiß, mehlig, abwischbar', { mehltau: 4 }], ['Grau-braun, matschig, fault innen', { botrytis: 5 }]] },
  ];

  // ---------- Verlauf ----------
  // Trends nur innerhalb derselben Lösung: Nach Neuansatz, Nachfüllen oder Spülen beginnt ein neuer Abschnitt, ebenso wenn der Wasserstand zwischen
  // zwei Messungen steigt (Wasser nachgegossen, ohne es einzutragen).
  // eintraege: Tagebuch eines Tanks, älteste zuerst. Ergebnis: ec, ph, vol = { art, letzter (nur der letzte Schritt, für den Rechenkern), von, bis, n } und ecVorher = EC-Trend im Abschnitt davor.
  const GEFUELLT = /^(Neuansatz|TOP-UP|Tausch|Spülen)/;
  // sprungAb: ab dieser Abweichung gilt ein EC-Wert erst nach einer zweiten Messung (ecSprungAb im Kern, seit 1.12.0)
  function verlauf(eintraege, sprungAb) {
    const grenze = sprungAb > 0 ? sprungAb : 0.3;
    const teile = [[]], phTeile = [[]]; let hVor = null;
    for (const x of eintraege || []) {
      const korr = x.art === 'pH korrigiert', neu = GEFUELLT.test(x.art || '') || (x.h != null && hVor != null && x.h > hVor + 0.5);
      if (neu) { teile.push([]); phTeile.push([]); }
      if (korr) phTeile.push([]);
      if (x.ph != null) phTeile[phTeile.length - 1].push(x.ph);
      if (!korr && (x.ec != null || x.h != null)) teile[teile.length - 1].push(x);
      if (x.h != null) hVor = x.h;
    }
    // Schritt zur letzten Messung oder schleichend über höchstens vier Messungen, sofern der letzte Schritt nicht dagegen läuft
    const art = (alle, s) => {
      const w = alle.slice(-4), n = w.length; if (n < 2) return { art: 'static', letzter: 'static', n, von: n ? w[0] : null, bis: n ? w[0] : null };
      const bis = w[n - 1], schritt = bis - w[n - 2], ganz = bis - w[0], e = 1e-9;
      const auf = schritt >= s - e || (ganz >= s - e && schritt >= -s / 4 - e), ab = -schritt >= s - e || (-ganz >= s - e && schritt <= s / 4 + e);
      return { art: auf ? 'rising' : ab ? 'falling' : 'static', letzter: schritt >= s - e ? 'rising' : -schritt >= s - e ? 'falling' : 'static', n, von: Math.abs(ganz) >= s - e ? w[0] : w[n - 2], bis };
    };
    // EC-Sprünge (seit 1.12.0): Ein einzelner Wert, der mehr als die Grenze abweicht, kann ein Messfehler sein. Er zählt erst, wenn die nächste
    // Messung ihn bestätigt; liegt sie wieder beim alten Wert, fällt er ganz heraus. sprung = { von, bis }, solange die Bestätigung fehlt.
    const ecArt = alle => {
      const w = [], weit = (x, y) => Math.abs(x - y) > grenze + 1e-9; let sprung = null;
      alle.forEach((x, i) => { const vor = w[w.length - 1]; if (!w.length || !weit(x, vor)) return w.push(x);
        if (i === alle.length - 1) sprung = { von: vor, bis: x };
        else if ((alle[i + 1] - vor) * (x - vor) > 0 && weit(alle[i + 1], vor)) w.push(x); });
      const o = art(w, 0.08), n = w.length;
      // Gerade bestätigt: Der letzte Schritt ist klein, für das Nachfüllen zählt aber der Sprung davor
      if (!sprung && n >= 3 && w[n - 1] === alle[alle.length - 1] && weit(w[n - 2], w[n - 3])) { const s = w[n - 1] - w[n - 3]; o.letzter = o.art = s > 0 ? 'rising' : 'falling'; o.von = w[n - 3]; }
      // Wie oft ging es zuletzt spürbar nach oben? (seit 1.23.0, für „steigt immer wieder“)
      const l = w.slice(-4); o.anstiege = l.filter((x, i) => i && x - l[i - 1] >= 0.03 - 1e-9).length;
      return Object.assign(o, { sprung });
    };
    const von = (t, k) => t.map(x => x[k]).filter(v => v != null);
    const jetzt = teile[teile.length - 1], davor = teile.slice(0, -1).filter(t => von(t, 'ec').length >= 2).pop();
    return { ec: ecArt(von(jetzt, 'ec')), ph: art(phTeile[phTeile.length - 1], 0.2), vol: art(von(jetzt, 'h'), 0.5), ecVorher: davor ? ecArt(von(davor, 'ec')).art : 'static' };
  }
  // Steigt die EC immer wieder? Zweimal in derselben Lösung oder schon vor dem letzten Füllen (seit 1.23.0)
  const ecSteigtWieder = v => !!v && v.ec.art === 'rising' && !v.ec.sprung && (v.ec.anstiege >= 2 || v.ecVorher === 'rising');
  // pH-Verlauf in derselben Lösung (seit 1.12.0): null | { stufe: 'beobachten' | 'nachmessen' | 'wechseln', von, bis }
  // Neuansatz, Nachfüllen, gestiegener Wasserstand und eigene Säure oder Lauge beginnen einen neuen Abschnitt, dessen erste 24 Stunden nicht
  // zählen: Dann gast Kohlensäure aus und der pH steigt von allein. Ein Anstieg aus dem Bereich unter 5,2 zählt auch nicht, dort rät die App
  // zum Wassertausch, und den trägt nicht jeder ein (seit 1.12.0 als „Tausch Wasser“ möglich).
  // Auffällig: mehr als 0,5 Schwankung oder ab drei Messungen 0,4 Abfall. Ein einzelner Wert kann ein Messfehler sein, deshalb erst nachmessen
  // und den Wechsel nur empfehlen, wenn eine zweite Messung ihn bestätigt.
  function phVerlauf(eintraege) {
    let w = [], ab = null, hVor = null;
    for (const x of eintraege || []) {
      const t = new Date(x.datum).getTime();
      if (x.art === 'pH korrigiert' || GEFUELLT.test(x.art || '') || (x.h != null && hVor != null && x.h > hVor + 0.5)) { w = []; ab = t + 864e5; }
      if (x.h != null) hVor = x.h;
      if (x.ph != null && (ab == null || t >= ab)) w.push(x.ph);
    }
    const n = w.length, e = 1e-9; if (n < 2) return null;
    const bis = w[n - 1]; let fund = null;
    w.forEach((r, i) => {
      if (i && !w.some((v, j) => j !== i && Math.abs(v - r) <= 0.3 + e)) return; // einzelner Ausreißer ist kein Vergleichswert
      const nach = w.slice(i + 1), pruefe = (weg, muss) => {
        const z = nach.filter(weg).length; if (!z || (muss && !weg(bis))) return;
        const stufe = z >= 2 ? 'wechseln' : weg(bis) ? 'nachmessen' : null;
        if (stufe && (!fund || (stufe === 'wechseln' && fund.stufe !== 'wechseln'))) fund = { stufe, von: r, bis: weg(bis) ? bis : nach.filter(weg).pop() };
      };
      if (r >= 5.2) pruefe(v => v - r > 0.5 + e);
      pruefe(v => r - v > 0.5 + e);
      if (n >= 3) pruefe(v => r - v >= 0.4 - e, true);
    });
    if (fund) return fund;
    const v = w.slice(-4), s = bis - v[v.length - 2], ganz = bis - v[0];
    return (-s >= 0.2 - e && -ganz >= 0.1 - e) || (-ganz >= 0.2 - e && s <= 0.05 + e) ? { stufe: 'beobachten', von: -ganz >= 0.2 - e ? v[0] : v[v.length - 2], bis } : null;
  }
  const WURZELN_ANSEHEN = 'Sieh dir die Wurzeln an: hell und fest ist gut.';
  function phVerlaufText(p) {
    if (!p) return '';
    const z = x => x.toFixed(1).replace('.', ','), faellt = p.bis < p.von, weg = `Der pH ist in derselben Lösung von ${z(p.von)} auf ${z(p.bis)} ${faellt ? 'gefallen' : 'gestiegen'}`;
    return p.stufe === 'nachmessen' ? `${weg}. Das kann ein Messfehler sein. Prüfe das Messgerät, miss noch einmal nach und trag den Wert ein.`
      : p.stufe === 'wechseln' ? `${weg}, eine zweite Messung bestätigt es. Am besten den Tank wechseln, also neu ansetzen. ${WURZELN_ANSEHEN}`
        : `${weg}. Beobachte ihn weiter. Das kann harmlos sein, zum Beispiel wenn die Pflanze Ammonium aufnimmt. ${WURZELN_ANSEHEN}`;
  }
  // Meldet der Doktor sich von selbst? Höchstens ein Hinweis, das Dringendste zuerst. null = nichts Auffälliges. Ändert nie etwas am Rezept.
  // k: { ph, ec, ecZiel, wtemps (letzte Messungen, älteste zuerst), tageSeitMessung, verlauf, phZweifel (dann steht „pH nachmessen“ schon auf der Karte) }
  function warnung(k) {
    if (!k || k.tageSeitMessung == null || k.tageSeitMessung > 3) return null;
    const z = (n, d) => Number(n).toFixed(d).replace('.', ','), v = k.verlauf || verlauf([]), t = (k.wtemps || []).slice(-2), t1 = t[t.length - 1];
    if (!k.phZweifel && k.ph != null && k.ph > 6.5) return { id: 'ph_hoch', text: 'pH über 6,5: Phosphor und Eisen werden schlechter aufgenommen.' };
    if (!k.phZweifel && k.ph != null && k.ph < 5.2) return { id: 'ph_tief', text: 'pH unter 5,2: Calcium und Magnesium werden schlechter aufgenommen. Erst den pH anheben, keinen Dünger zugeben.' };
    if (t1 > 24) return { id: 'warm', text: `Das Wasser ist ${z(t1, 1)} °C warm. Kühlen und kräftig belüften, sonst droht Wurzelfäule.` };
    if (!k.phGezeigt && v.ph.art === 'falling' && v.ph.n >= 3 && v.ph.von - v.ph.bis >= 0.4 && k.ph < 5.5) return { id: 'ph_faellt', text: `Der pH fällt seit mehreren Messungen (${z(v.ph.von, 1)} auf ${z(v.ph.bis, 1)}). Schau dir die Wurzeln an: Sind sie hell und fest?` };
    if (v.ec.art === 'rising' && v.ec.n >= 3 && v.ec.bis - v.ec.von >= 0.1 - 1e-9 && k.ecZiel != null && v.ec.bis >= k.ecZiel - 0.15)
      return { id: 'ec_steigt', text: `Die EC steigt von selbst (${z(v.ec.von, 2)} auf ${z(v.ec.bis, 2)}). Die Pflanze nimmt mehr Wasser als Dünger. Jetzt nichts anheben, auch wenn Blätter nach Mangel aussehen.` };
    if (t.length === 2 && t[0] > 21.5 && t1 > 21.5) return { id: 'warm', text: `Das Wasser ist seit zwei Messungen wärmer als 21,5 °C (zuletzt ${z(t1, 1)} °C). Besser kühlen, die Wurzeln brauchen Sauerstoff.` };
    if (t1 < 14 || (t.length === 2 && t[0] < 17 && t1 < 17)) return { id: 'kalt', text: `Das Wasser ist mit ${z(t1, 1)} °C kalt. Das kann Wachstum und Aufnahme bremsen. Gut sind 18 bis 20 °C.` };
    return null;
  }

  // Zusätzlich: ecVorher (EC-Trend vor dem letzten Füllen), wurzeln ('gut' | 'schlecht'), fehlversuche { ursacheId: Anzahl }
  // kontext: { ph, ec, ecZiel, wtemp, trendEc, trendPh, trendVol, istWerte, tageSeitMessung, phase, spuelen, sparSpaet, saeure, kaliumQuelle }
  // Dazu: istAusTank (istWerte stammen aus dem Tank, nicht aus dem Rezept), soll und sollVor (Ziele der Phase in mg/L, vor und nach einem
  // Phasenwechsel in den letzten Tagen), ecZielVor, phasenTage, restTage (bis zum Erntefenster), phaseHinweis, spuren { B: { name, ist, von, bis } },
  // luft { vpd, lage, band, rf, ltemp }, licht { dli, lage, band }. Alles freiwillig: Was fehlt, zählt nicht.
  // trendEc/trendPh/trendVol: 'rising' | 'falling' | 'static' – aus den letzten beiden Messungen abgeleitet.
  // istWerte: die aktuellen Nährstoffwerte im Tank (N, P, K, Ca, Mg …) für die Antagonismus-Prüfung.
  function diagnose(wo, symptome, kontext, antworten) {
    const orte = Array.isArray(wo) ? wo : wo ? [wo] : [];
    const k = kontext || {}, ant = antworten || {}, ist = k.istWerte || {};
    const phNied = k.ph != null && k.ph < 5.5, phHoch = k.ph != null && k.ph > 6.5, phLeicht = k.ph != null && k.ph > 6.2;
    // Kurz nach einem Phasenwechsel zählt die EC nur, wenn sie zu beiden Zielen nicht passt: Die Lösung ist noch für die alte Phase gemischt.
    const zielMax = Math.max(k.ecZiel, k.ecZielVor != null ? k.ecZielVor : k.ecZiel), zielMin = Math.min(k.ecZiel, k.ecZielVor != null ? k.ecZielVor : k.ecZiel);
    // ecOrt: Stufe aus den Grenzen der Phase (seit 1.12.0), kennt auch Phasenwechsel und Abreife. Ohne sie gilt 0,3 neben dem Ziel
    const ecHoch = k.ec != null && k.ecZiel != null && (k.ecOrt ? k.ecOrt === 'hoch' : k.ec > zielMax + 0.3);
    const ecNied = k.ec != null && k.ecZiel != null && (k.ecOrt ? k.ecOrt === 'tief' : k.ec < zielMin - 0.3);
    // Wassertemperatur: über 21,5 °C steigt das Pythium-Risiko, ab 24 °C ist es akut
    const tempWarm = k.wtemp != null && k.wtemp > 21.5, tempHeiss = k.wtemp != null && k.wtemp > 24;
    const kCa = ist.K / (ist.Ca || 1), kMg = ist.K / (ist.Mg || 1), pHoch = (ist.P || 0) > 65;
    const zahl = (n, d) => Number(n).toFixed(d).replace('.', ',');
    const fehl = k.fehlversuche || {}, ecSteigt = k.trendEc === 'rising', ecStieg = !ecSteigt && k.trendEc !== 'falling' && k.ecVorher === 'rising';
    const kalt = (k.wtemp != null && k.wtemp < 17) || (k.wtemp == null && ant.temperatur === 3);
    const MANGEL = ['n_mangel', 'k_mangel', 'mg_mangel', 'ca_mangel', 'p_mangel', 'fe_mangel'];
    // Ist gegen Ziel der Phase (seit 3.47.0). Mit k.grenzen (seit 3.53.0) dieselben Grenzen wie Tank-Seite und Mischanleitung: unter dem guten Bereich
    // knapp, über der oberen Grenze viel. Ohne sie gilt 75 und 140 % vom Ziel. Vier Tage nach einem Wechsel zählt die günstigere der beiden Phasen.
    const ELEMENT = { n_mangel: 'N', p_mangel: 'P', k_mangel: 'K', mg_mangel: 'Mg', ca_mangel: 'Ca', n_zuviel: 'N', p_blockade: 'P', k_zuviel: 'K' };
    const ELNAME = { N: 'Stickstoff', P: 'Phosphor', K: 'Kalium', Mg: 'Magnesium', Ca: 'Calcium' }, vers = {};
    if (k.istAusTank && k.soll) for (const el of Object.keys(ELNAME)) {
      const a = k.soll[el], b = k.sollVor ? k.sollVor[el] : a; if (!(a > 0) || ist[el] == null) continue;
      const g = k.grenzen && k.grenzen[el], h = g && k.grenzenVor && k.grenzenVor[el] || g;
      const von = g ? Math.min(g.von, h.von) : Math.min(a, b) * 0.75, bis = g ? Math.max(g.oben, h.oben) : Math.max(a, b) * 1.4, r = g ? Math.round : x => x;
      vers[el] = { ist: ist[el], soll: a, von: g && g.von, bis: g && g.bis, lage: r(ist[el]) < r(von) ? 'knapp' : r(ist[el]) > r(bis) ? 'viel' : 'passt' };
    }
    const inBluete = typeof k.phase === 'string' && k.phase.indexOf('bluete') === 0;
    const reife = k.phase === 'bluete_spaet' || (inBluete && k.restTage != null && k.restTage <= 14), keimling = k.phase === 'keimling';
    const luft = k.luft || null, licht = k.licht || null, feucht = !!luft && luft.lage < 0, trocken = !!luft && luft.lage > 0;
    const erfolglos = MANGEL.reduce((s, id) => s + (fehl[id] || 0), 0);

    const liste = URSACHEN.filter(u => !u.nurNachschlagen).map(u => {
      let p = 0, gruende = [], keineAktion = false, tankPasst = false, tankKnapp = false;
      const symTreffer = symptome.reduce((s, id) => s + (u.s[id] || 0), 0);
      p += symTreffer + (symTreffer > 0 || u.id === 'ph' ? Math.max(0, ...orte.map(o => u.w[o] || 0)) : 0);
      if (u.id === 'ph') {
        if (phNied || phHoch) { p += 4 + (symptome.length ? 1 : 0); gruende.push(`Zuletzt gemessen: pH ${zahl(k.ph, 1)}, außerhalb von 5,5 bis 6,5.`); }
        else p = 0;
      }
      if (['mg_mangel', 'ca_mangel'].includes(u.id) && phNied && symTreffer) { p += 2; gruende.push('Der letzte pH war unter 5,5.'); }
      if (['p_mangel', 'zn_mangel', 'b_mangel', 'mn_mangel', 'cu_mangel'].includes(u.id) && phHoch && symTreffer) { p += 2; gruende.push('Der letzte pH war über 6,5.'); }
      if (u.id === 'fe_mangel' && phLeicht && symTreffer) { p += 2; gruende.push('Der letzte pH war über 6,2, da wird Eisen knapp.'); }
      if (['brand', 'n_zuviel'].includes(u.id) && symTreffer) {
        if (ecHoch) { p += 3; gruende.push(`Die letzte EC (${zahl(k.ec, 2)}) lag deutlich über dem Ziel (${zahl(k.ecZiel, 2)}).`); }
        else if (ecNied) p -= 2;
      }
      if (['n_mangel', 'k_mangel', 'mg_mangel'].includes(u.id) && symTreffer) {
        if (ecNied) { p += 2; gruende.push(`Die letzte EC (${zahl(k.ec, 2)}) lag deutlich unter dem Ziel.`); }
        else if (ecHoch) p -= 3; // deutlich über dem Ziel: eher zu viel als zu wenig
      }
      if (k.trendEc === 'rising' && k.trendVol === 'falling' && symTreffer) {
        if (['brand', 'n_zuviel'].includes(u.id)) { p += 2; gruende.push('Die EC steigt, während der Pegel fällt: Die Pflanze verdunstet mehr Wasser, als Salze aufnimmt.'); }
      }
      // Steigt die EC, ist im Tank nicht zu wenig (auch ohne sinkenden Pegel und auch, wenn sie vor dem letzten Füllen stieg)
      let gegen = false;
      if (['n_mangel', 'k_mangel', 'mg_mangel'].includes(u.id) && symTreffer && (ecSteigt || ecStieg)) {
        p -= ecSteigt ? 3 : 2; gegen = true; gruende.push(ecSteigt ? 'Dagegen spricht: Die EC steigt von selbst, es ist also genug Dünger im Tank.' : 'Dagegen spricht: Vor dem letzten Füllen stieg die EC von selbst.');
      }
      // Geschätzte Werte stufen ein passendes Bild zurück, lassen es aber nicht verschwinden
      const zurueck = n => { p = Math.max(Math.min(p, 3), p - n); };
      // Nährstoffangebot: Was liegt im Tank, was will die Phase? Die Tankwerte sind geschätzt, deshalb zählen sie weniger als eine Messung.
      const v = vers[ELEMENT[u.id]], mg = x => zahl(x, 0) + ' mg/L';
      if (v && symTreffer) {
        const n = ELNAME[ELEMENT[u.id]], text = `Im Tank sind geschätzt ${mg(v.ist)} ${n}, das Ziel deiner Phase ist ${mg(v.soll)}${v.von > 0 ? ` (gut ${zahl(v.von, 0)} bis ${zahl(v.bis, 0)})` : ''}.`;
        if (MANGEL.includes(u.id)) {
          if (v.lage === 'knapp') { p += 3; tankKnapp = true; gruende.push(text); }
          else { zurueck(v.lage === 'viel' ? 3 : 1); tankPasst = true; gruende.push(u.id === 'ca_mangel' && feucht ? text : 'Dagegen spricht: ' + text + ' Es ist also genug da.'); if (v.lage === 'viel') keineAktion = true; }
        } else if (u.id === 'n_zuviel') { if (v.lage === 'viel') { p += 2; gruende.push(text); } else if (v.lage === 'knapp') p -= 2; }
      }
      // Phosphor: In Versuchen reichten 15 bis 30 mg/L für vollen Ertrag, mehr anheben bringt dann nichts (Shiponi und Bernstein 2021; Bugbee-Gruppe 2022, 2025)
      if (u.id === 'p_mangel' && k.istAusTank && ist.P >= 30 && symTreffer) { if (!(v && v.lage === 'viel')) zurueck(1); keineAktion = true; gruende.push('Ab etwa 30 mg/L brachte mehr Phosphor in Versuchen mit Cannabis nichts mehr. Prüfe eher pH und Wassertemperatur.'); }
      if (u.id === 'p_blockade' && !pHoch) p -= ist.P != null ? 4 : 2;
      if (u.id === 'k_zuviel') {
        if (symTreffer && ((v && v.lage === 'viel') || kMg > 4.5 || kCa > 2.2)) { p += 2; gruende.push(v && v.lage === 'viel' ? `Im Tank sind geschätzt ${mg(v.ist)} Kalium, das Ziel deiner Phase ist ${mg(v.soll)}.` : `Kalium überwiegt: ${zahl(kMg, 1)} zu 1 gegen Magnesium, ${zahl(kCa, 1)} zu 1 gegen Calcium.`); }
        else p = 0;
      }
      // Spurenelemente: Der Richtwert ist kein Beweis. Ohne Eisen oder Mangan im Wasser blühte Cannabis in einem Versuch ohne Ertragsverlust (Llewellyn u. a. 2023).
      const sp = u.el && k.spuren ? k.spuren[u.el] : u.id === 'fe_mangel' && k.spuren ? k.spuren.Fe : null;
      if (u.selten && symTreffer) p -= 1;
      if (sp && symTreffer) {
        const st = sp.stellen, d = x => zahl(x, st != null ? st : x < 0.1 || x === 0.25 ? 2 : 1), t = `${k.spurenAusTank ? 'Im Tank' : 'Im Rezept'} sind rechnerisch ${zahl(sp.ist, st != null ? st : 2)} mg/L ${sp.name}, der Richtwert ist ${d(sp.von)} bis ${d(sp.bis)}.`;
        if (sp.ist < sp.von * 0.98) { p += sp.ist < sp.von / 2 ? 2 : 1; tankKnapp = true; gruende.push(t + ' Das allein beweist noch keinen Mangel.'); }
        else { p -= u.selten ? 2 : 0; tankPasst = true; gruende.push('Dagegen spricht: ' + t + (u.id === 'fe_mangel' ? ' Fehlt es trotzdem am Blatt, liegt es fast immer am pH.' : '')); }
      }
      if (u.id === 'spuren_zuviel') {
        const viel = Object.values(k.spuren || {}).filter(x => x.ist > (x.oben || x.bis * 2));
        if (!symTreffer || !(viel.length || (k.ph != null && k.ph < 5))) p = 0;
        else { p += 2; if (viel.length) gruende.push(`Rechnerisch sehr viel im Tank: ${viel.map(x => x.name).join(', ')}.`); if (k.ph != null && k.ph < 5) gruende.push(`Der pH ist ${zahl(k.ph, 1)}. Unter 5 nimmt die Pflanze zu viel Eisen und Mangan auf.`); }
      }
      // Wo Calciummangel anfängt, hängt von der Phase ab (siehe Eintrag)
      if (u.id === 'ca_mangel' && inBluete && symptome.includes('flecken') && orte.includes('unten')) { p += 1; gruende.push('Du bist in der Blüte: Bei Cannabis im Wassertank fingen die Flecken in einem Versuch an den unteren Blättern an.'); }
      // Luft und Licht: Calcium und Bor kommen nur mit dem verdunsteten Wasser nach oben
      if (['ca_mangel', 'b_mangel'].includes(u.id) && symTreffer && luft) {
        const wert = `VPD ${zahl(luft.vpd, 2)} kPa, gut sind ${zahl(luft.band[0], 1)} bis ${zahl(luft.band[1], 1)}`;
        if (feucht) { p += u.id === 'ca_mangel' ? 3 : 1; if (!tankKnapp) keineAktion = true; gruende.push(`Die Luft ist zu feucht (${wert}). Die Pflanze verdunstet wenig, dann fehlt ${u.id === 'ca_mangel' ? 'Calcium' : 'Bor'} in den Trieben, auch wenn genug im Tank ist. Zuerst entfeuchten und für Luftbewegung sorgen.`); }
        else if (!trocken && u.id === 'ca_mangel') { zurueck(1); gruende.push(`Dagegen spricht: Die Luft passt (${wert}).`); }
      }
      if (['brand', 'aufnahme'].includes(u.id) && trocken && symTreffer && (symptome.includes('spitzen') || symptome.includes('braun_rand'))) { p += 1; gruende.push(`Die Luft ist trocken (VPD ${zahl(luft.vpd, 2)} kPa). Die Pflanze verdunstet viel, und Salz sammelt sich an Spitzen und Rändern.`); }
      if (u.id === 'hitze' && symTreffer) {
        if (luft && luft.ltemp > 30) { p += 3; gruende.push(`Die Luft hat ${zahl(luft.ltemp, 1)} °C. Am besten arbeitet Cannabis bei 25 bis 30 °C.`); }
        if (licht && licht.lage > 0) { p += 2; gruende.push(`Mehr Licht als für deine Phase gedacht (DLI ${zahl(licht.dli, 1)}, Richtwert ${zahl(licht.band[0], 0)} bis ${zahl(licht.band[1], 0)}). Cannabis verträgt viel Licht, braucht dann aber passende Luft und Zeit zum Gewöhnen.`); }
        if (trocken && symptome.includes('haengen')) { p += 2; gruende.push(`Die Luft ist zu trocken (VPD ${zahl(luft.vpd, 2)} kPa): Die Pflanze verdunstet mehr, als nachkommt.`); }
        if (licht && licht.lage <= 0 && luft && luft.ltemp <= 28) { zurueck(2); gruende.push('Dagegen spricht: Licht und Lufttemperatur liegen im guten Bereich.'); }
      }
      if (u.id === 'licht_wenig') { if (licht && licht.lage < 0 && symTreffer) { p += 2; gruende.push(`Wenig Licht für deine Phase (DLI ${zahl(licht.dli, 1)}, Richtwert ${zahl(licht.band[0], 0)} bis ${zahl(licht.band[1], 0)}).`); } else p = 0; }
      if (u.schimmel && symTreffer && luft && luft.rf > 60 && inBluete) { p += 1; gruende.push(`${zahl(luft.rf, 0)} % Luftfeuchte sind in der Blüte zu viel, das fördert Schimmel.`); }
      if (u.id === 'spinnmilben' && symTreffer && luft && luft.ltemp > 26 && luft.rf < 45) { p += 1; gruende.push('Warme, trockene Luft: Darin vermehren sich Spinnmilben schnell.'); }
      // Phase: Keimlinge brauchen kaum Dünger, in den letzten zwei Wochen wandern Nährstoffe aus alten Blättern in die Blüten
      if ((reife || keimling) && MANGEL.includes(u.id)) keineAktion = true;
      if (u.id === 'brand' && keimling && symTreffer && k.ec != null && k.ecZiel != null && k.ec > k.ecZiel + 0.15) { p += 2; gruende.push('Keimlinge vertragen wenig Salz.'); }
      // Was vor Kurzem nicht stimmte, kann das Bild noch erklären, auch wenn die Werte jetzt passen (seit 1.14.0)
      const fph = k.rueck && !phNied && !phHoch ? k.rueck.ph : null, fec = k.rueck && !ecHoch && !ecNied ? k.rueck.ec : null, her = d => d < 0.75 ? 'heute' : d < 1.5 ? 'gestern' : `vor ${Math.round(d)} Tagen`;
      if (fph && symTreffer && (fph.hoch ? ['fe_mangel', 'p_mangel', 'zn_mangel', 'b_mangel', 'mn_mangel', 'cu_mangel'] : ['mg_mangel', 'ca_mangel']).includes(u.id)) { p += 1; gruende.push(`Der pH lag bis ${her(fph.tage)} bei ${zahl(fph.wert, 1)}. Das Bild kann noch davon stammen.`); }
      if (fec && symTreffer && (fec.hoch ? ['brand', 'n_zuviel'] : ['n_mangel', 'k_mangel', 'mg_mangel']).includes(u.id)) { p += fec.hoch ? 2 : 1; gruende.push(`Die EC lag bis ${her(fec.tage)} bei ${zahl(fec.wert, 2)}, also zu ${fec.hoch ? 'hoch' : 'niedrig'}. Das Bild kann noch davon stammen.`); }
      if (k.rueck && k.rueck.laeuft && k.rueck.laeuft.seit != null && k.rueck.laeuft.ursachen.includes(u.id) && symTreffer) gruende.push('Dagegen läuft schon eine Korrektur von dir.');
      // Was schon versucht wurde und nicht half, rutscht nach hinten
      if (fehl[u.id] && symTreffer) { p -= fehl[u.id] >= 2 ? 6 : 3; gegen = true; gruende.push(`Dagegen spricht: Das hat laut deiner Nachkontrolle schon ${fehl[u.id] >= 2 ? fehl[u.id] + '-mal' : 'einmal'} nicht geholfen.`); }
      if (k.wurzeln === 'schlecht' && symTreffer && (MANGEL.includes(u.id) || u.selten)) { p -= 3; gegen = true; gruende.push('Dagegen spricht: Kranke Wurzeln nehmen auch vorhandene Nährstoffe schlecht auf.'); }
      if (u.id === 'brand' && ecHoch && (symptome.includes('braun_rand') || ant.spitze_rand === 1)) { p += 3; gruende.push('Bei so hoher EC können auch die Blattränder verbrennen.'); }
      if (u.id === 'aufnahme') {
        let belege = 0; const plus = (n, t) => { p += n; belege++; if (t) gruende.push(t); };
        if (symTreffer) {
          if (ecSteigt) plus(3, 'Die EC steigt von selbst: Die Pflanze nimmt mehr Wasser als Dünger auf.');
          else if (ecStieg) plus(3, 'Vor dem letzten Füllen stieg die EC von selbst: Die Pflanze nahm mehr Wasser als Dünger auf.');
          else if (k.ec != null && k.ecZiel != null && k.ec >= k.ecZiel - 0.15 && !ecHoch && k.trendEc !== 'falling') plus(1, `Die EC (${zahl(k.ec, 2)}) passt zum Ziel (${zahl(k.ecZiel, 2)}), im Tank ist also Dünger da.`);
          if (erfolglos) plus(Math.min(6, 3 * erfolglos), 'Mehr Dünger hat laut deiner Nachkontrolle schon nicht geholfen.');
          if (k.wurzeln === 'schlecht') plus(4, 'Die Wurzeln sind braun oder schleimig.');
          if (fph) plus(1, `Der pH lag bis ${her(fph.tage)} bei ${zahl(fph.wert, 1)}, da kommen Nährstoffe schlecht an.`);
          if (phNied) plus(1, 'Der letzte pH war unter 5,5.'); else if (phHoch) plus(1, 'Der letzte pH war über 6,5.');
          if (['N', 'K', 'Mg'].every(el => vers[el] && vers[el].lage !== 'knapp') && !ecNied) plus(belege ? 0 : 1, 'Stickstoff, Kalium und Magnesium erreichen im Tank geschätzt das Ziel deiner Phase.');
          if (kalt) plus(1, 'Das Wasser ist kalt, das kann die Aufnahme bremsen.');
        }
        if (!belege || (ecNied && !ecSteigt && !erfolglos && k.wurzeln !== 'schlecht')) { p = 0; gruende = []; }
      }
      if (u.id === 'kaelte') {
        if (!kalt) p = 0;
        else if (symTreffer) { p += k.wtemp != null ? 3 : 0; if (k.wtemp != null) gruende.push(`Das Wasser ist nur ${zahl(k.wtemp, 1)} °C warm.`); }
      }
      if (k.trendEc === 'falling' && k.trendVol === 'falling' && symTreffer) {
        if (['n_mangel', 'k_mangel', 'mg_mangel'].includes(u.id)) { p += 2; gruende.push('Die EC fällt, während der Pegel sinkt: Die Pflanze nimmt mehr Nährstoffe auf, als nachkommen.'); }
      }
      if (u.id === 'n_zuviel' && k.trendPh === 'falling' && (ist.NH4anteil || 0) > 0.12 && symTreffer) {
        p += 1; gruende.push('Der pH fällt bei erhöhtem Ammonium-Anteil: Die Pflanze nimmt Ammonium auf.');
      }
      if (u.id === 'mg_mangel' && symTreffer && kMg > 4.5) {
        p += 2; gruende.push(`Im Rezept ist das Verhältnis Kalium zu Magnesium ${zahl(kMg, 1)} zu 1. Kalium bremst die Magnesiumaufnahme.`);
      }
      if (u.id === 'ca_mangel' && symTreffer && kCa > 2.2) {
        p += 2; gruende.push(`Im Rezept ist das Verhältnis Kalium zu Calcium ${zahl(kCa, 1)} zu 1. Kalium konkurriert mit Calcium.`);
      }
      if (u.id === 'k_mangel' && symTreffer && k.kaliumQuelle === false) { p += 1; gruende.push('Gerade ist keine eigene Kaliumquelle eingeplant (weder Kaliumnitrat noch Kaliumcarbonat).'); }
      if (['p_blockade', 'fe_mangel'].includes(u.id) && symTreffer && pHoch) {
        p += 3; gruende.push(`Im Rezept liegen ${zahl(ist.P, 0)} mg/L Phosphor im Tank. Über 65 mg/L bindet er Eisen und Calcium.`);
      }
      if (u.id === 'p_mangel' && k.saeure === 'phosphor' && symTreffer) { p -= 2; gruende.push('Mit Phosphorsäure ist eher zu viel als zu wenig Phosphor im Tank.'); }
      if (u.id === 'botrytis' && symTreffer && (typeof k.phase === 'string' && k.phase.indexOf('bluete') === 0)) { p += 1; gruende.push('Die Pflanze ist in der Blüte, da ist Knospenfäule die größte Gefahr.'); }
      if (u.id === 'pythium_risiko' && tempWarm) {
        p += 3; gruende.push(`Das Wasser ist ${zahl(k.wtemp, 1)} °C warm. Ab 21,5 °C steigt das Risiko für Wurzelfäule deutlich.`);
      }
      if (u.id === 'sauerstoff' && tempWarm && symTreffer) {
        p += 2; gruende.push(`Bei ${zahl(k.wtemp, 1)} °C hält das Wasser deutlich weniger gelösten Sauerstoff.`);
      }
      if (u.id === 'wurzel') {
        if (tempWarm && symTreffer) { p += 2; gruende.push(`${zahl(k.wtemp, 1)} °C begünstigen Fäulniserreger stark.`); }
        if (tempHeiss && symTreffer) p += 2;
        if (k.trendPh === 'falling' && symTreffer) { p += 2; gruende.push('Der pH fällt weiter: Das ist ein Warnsignal bei beginnender Wurzelfäule.'); }
      }
      if (u.id === 'wurzel' && k.wurzeln === 'schlecht') { p += 5; gruende.push('Du hast die Wurzeln als braun oder schleimig eingetragen.'); }
      if (u.id === 'wurzel' && k.wurzeln === 'gut') p -= 3;
      // Antworten auf Rückfragen
      for (const f of FRAGEN) if (ant[f.id] != null && f.antworten[ant[f.id]]) p += (u.id === 'aufnahme' && !p) ? 0 : f.antworten[ant[f.id]][1][u.id] || 0;
      // „Wurzelstress durch Wärme“ nur, wenn das Wasser nicht nachweislich kühl ist
      if (u.id === 'pythium_risiko' && ((k.wtemp != null && k.wtemp <= 20.5) || kalt)) p = 0;
      // Braune Spitzen bei passender EC: kein Überschuss messbar, also nicht verdünnen
      const ecPasst = u.id === 'brand' && k.ec != null && k.ecZiel != null && !ecHoch;
      if (ecPasst && symTreffer) gruende.push(`Die letzte EC (${zahl(k.ec, 2)}) liegt nicht deutlich über dem Ziel (${zahl(k.ecZiel, 2)}). Ändere erst mal nichts. Kommen neue braune Spitzen dazu, stell die Stärke eine Stufe herunter.`);
      const spaetHinweis = reife && orte.includes('unten') && ['k_mangel', 'mg_mangel', 'p_mangel'].includes(u.id) ? 'Kurz vor der Ernte wandern Nährstoffe aus den alten Blättern in die Blüten. Das ist normal, jetzt nichts mehr anheben.'
        : keimling && MANGEL.includes(u.id) ? 'Keimlinge leben zuerst von eigenen Reserven, und die runden Keimblätter werden nach einer Weile von selbst gelb. Jetzt nichts anheben, erst pH und EC prüfen.' : null;
      const hinweis = u.id !== 'n_mangel' ? spaetHinweis : k.spuelen ? 'Du spülst gerade: Gelbe Blätter sind jetzt normal. Nichts tun.' : k.sparSpaet ? 'Sparmodus ist an: Gelbe untere Blätter sind jetzt normal. Die Pflanze holt sich das Futter aus den alten Blättern. Solange oben alles grün ist, nichts tun.' : reife ? u.reife : spaetHinweis;
      // Sicherheit der Einschätzung: viele Punkte und eine frische Messung ergeben hohe Sicherheit
      const frischeMessung = k.ph != null && (k.tageSeitMessung == null || k.tageSeitMessung <= 3);
      // „Hoch“ braucht einen Beleg aus den Messwerten: Passt die EC zum Ziel und fällt sie nicht, bleibt ein Mangel bei „mittel“.
      // Umgekehrt braucht „kommt nicht an“ steigende EC, kranke Wurzeln oder einen erfolglosen Versuch.
      const ohneBeleg = ['n_mangel', 'k_mangel', 'mg_mangel'].includes(u.id) ? k.ec != null && k.ecZiel != null && !ecNied && k.trendEc !== 'falling' && !tankKnapp
        : u.id === 'aufnahme' ? !(ecSteigt || ecStieg || erfolglos || k.wurzeln === 'schlecht') : u.selten || (tankPasst && !phNied && !phHoch && !feucht);
      const konfidenz = gegen || ohneBeleg ? (p >= 7 ? 'mittel' : 'niedrig') : p >= 7 && frischeMessung ? 'hoch' : p >= 5 ? 'mittel' : 'niedrig';
      return { id: u.id, titel: u.titel, punkte: p, erkennen: u.erkennen, tun: u.tun, gruende, hinweis, tage: u.tage || 3,
        rezeptAktion: ecPasst || keineAktion || fehl[u.id] >= 2 ? null : u.rezeptAktion || null, konfidenz, selten: !!u.selten, art: u.schaedling ? 'schaedling' : u.schimmel ? 'schimmel' : 'naehrstoff' };
    }).filter(x => x.punkte >= 3).sort((a, b) => b.punkte - a.punkte || a.selten - b.selten);
    const top = liste.slice(0, 3);
    if (top.length) {
      const max = top[0].punkte;
      top.forEach(x => x.stufe = x.punkte >= max - 1 ? 'wahrscheinlich' : 'möglich');
    }
    let frage = null;
    const beantwortet = Object.keys(ant).length;
    const alsFrage = f => ({ id: f.id, frage: f.frage, antworten: f.antworten.map(a => a[0]), bilder: f.bilder || null });
    const pflicht = FRAGEN.find(f => f.immer && ant[f.id] == null && f.immer.some(s => symptome.includes(s)));
    if (pflicht) frage = alsFrage(pflicht);
    else if (top.length >= 2 && beantwortet < 2 && top[0].punkte - top[1].punkte <= 2) {
      const ids = top.map(x => x.id);
      const [a, b] = ids;
      // Frage muss die beiden vorderen Ursachen wirklich unterscheiden
      const f = FRAGEN.find(f => ant[f.id] == null && !f.immer && !(f.id === 'temperatur' && k.wtemp != null) && !(f.id === 'wurzeln' && k.wurzeln) && !(f.id === 'wo_beginnt' && ant.spitze_rand != null) && f.fuer.includes(a) && f.fuer.includes(b) && f.antworten.some(([, p]) => (p[a] || 0) !== (p[b] || 0)));
      if (f) frage = alsFrage(f);
    }
    const warnungen = [];
    const nurSchaedling = top.length && top.every(x => x.art !== 'naehrstoff');
    if (top.some(x => x.id === 'botrytis')) warnungen.push('Knospenfäule breitet sich in wenigen Tagen durch die ganze Blüte aus. Nicht abwarten.');
    if (tempWarm && !nurSchaedling) warnungen.push(`Das Wasser ist ${zahl(k.wtemp, 1)} °C warm: Ab 21,5 °C steigt das Risiko für Wurzelfäule deutlich an. Kühlen und Belüftung prüfen.`);
    if (nurSchaedling) {  }
    else if (k.ph == null) warnungen.push('Für diesen Tank ist noch kein pH und keine EC eingetragen. Miss beides zuerst, das macht die Einschätzung deutlich sicherer.');
    else if (k.tageSeitMessung > 3) warnungen.push(`Die letzte Messung ist ${Math.round(k.tageSeitMessung)} Tage alt. Miss pH und EC am besten neu.`);
    if (!nurSchaedling) {
      if (k.phaseHinweis) warnungen.push(k.phaseHinweis);
      if (k.ecZielVor != null && k.ecZielVor !== k.ecZiel) warnungen.push('Die Phase wurde erst vor Kurzem umgestellt. Die Lösung im Tank ist noch für die alte Phase gemischt, eine Abweichung vom neuen Ziel ist deshalb normal.');
      const fehlt = [top.some(x => ['ca_mangel', 'b_mangel', 'hitze'].includes(x.id)) && !luft ? 'Temperatur und Luftfeuchte' : '', top.some(x => x.id === 'hitze') && !licht ? 'PPFD' : ''].filter(Boolean);
      if (fehlt.length) warnungen.push(`Für diese Einschätzung ${fehlt.length > 1 || !/PPFD/.test(fehlt[0]) ? 'fehlen' : 'fehlt'} ${fehlt.join(' und ')}. Trag es auf der Tank-Seite unter „Licht & Luft messen“ ein, dann wird sie genauer.`);
      if (top[0] && top[0].selten) warnungen.push('Solche Bilder allein reichen für eine sichere Aussage nicht. Prüfe zuerst pH, Luft und Wurzeln. Sicher ist nur eine Blattanalyse im Labor.');
    }
    return { ursachen: top, warnungen, frage, entscheidung: entscheide(top, k, { phNied, phHoch, ecHoch, ecNied }) };
  }

  // ---------- Rückblick (seit 1.14.0) ----------
  // Was wurde an diesem Tank zuletzt gemacht, und was davon wirkt noch? Der Doktor schaut zuerst hierhin und entscheidet dann (siehe entscheide).
  // k: { eintraege (Tagebuch eines Tanks im laufenden Anbau, älteste zuerst), korrektur (Z.eimer[i].intervention), ecGrenzen { oben, unten }, jetzt (ms) }
  const WARTE_TAGE = 3, RUECK_TAGE = 14, FRUEHER_TAGE = 10, TAG = 864e5;
  const NAEHR_GEFUELLT = /^(Neuansatz|TOP-UP Nährlösung|Tausch Nährlösung)/;
  function tatText(x) {
    const z = (n, d) => Number(n).toFixed(d).replace('.', ','), L = x.liter > 0 ? z(x.liter, 1) + ' L ' : '', ml = v => v > 0 ? ' (' + z(v, v < 1 ? 2 : 1).replace(/(,\d)0$/, '$1') + ' ml)' : '';
    const dk = x.doktor, titel = dk && Array.isArray(dk.ursachen) ? dk.ursachen.map(u => u.titel) : [];
    if (x.art === 'Neuansatz') return 'Tank neu angesetzt';
    if (x.art === 'Spülen') return 'Gespült';
    if (x.art === 'TOP-UP Wasser') return L + 'Wasser nachgefüllt';
    if (x.art === 'TOP-UP Nährlösung') return L + 'Nährlösung nachgefüllt';
    if (x.art === 'Tausch Wasser') return L + 'gegen Wasser getauscht';
    if (x.art === 'Tausch Nährlösung') return L + 'gegen frische Nährlösung getauscht';
    if (x.art === 'pH korrigiert') return x.laugeTyp || x.laugeMl > 0 ? 'pH angehoben' + ml(x.laugeMl) : x.saeureMl > 0 ? 'pH gesenkt' + ml(x.saeureMl) : 'pH korrigiert';
    if (x.art === 'Phase gewechselt') return 'Phase gewechselt' + (x.notiz ? ': ' + x.notiz : '');
    if (x.art === 'Zusatz') return 'Zusatz gegeben: ' + [x.zusatz, x.menge].filter(Boolean).join(' ');
    if (x.art === 'Pflege') return 'Pflege' + (x.was ? ': ' + x.was : '');
    if (x.art === 'Notiz' && x.notiz) return 'Notiz: ' + (x.notiz.length > 70 ? x.notiz.slice(0, 67) + '…' : x.notiz);
    if (x.art === 'Nachkontrolle') return 'Nachkontrolle' + (x.notiz ? ': ' + x.notiz.replace(/\.$/, '') : '');
    if (x.art === 'Pflanzendoktor' && titel.length) return dk.versuchtAlle ? `Korrektur eingeplant: ${titel.join(' + ')}` : `Im Doktor notiert: ${titel[0]}`;
    return null;
  }
  // Letzter Wert außerhalb der Grenzen, der inzwischen wieder passt. Zählt nur, wenn es mindestens zwölf Stunden so war:
  // Direkt nach dem Ansetzen ist der pH oft kurz daneben, davon wird kein Blatt krank.
  function warDaneben(werte, lage, jetzt) {
    let start = null, fund = null;
    for (const w of werte) {
      const l = lage(w.v);
      if (l) { if (!start || start.l !== l) start = { t: w.t, l, v: w.v }; else if (l > 0 ? w.v > start.v : w.v < start.v) start.v = w.v; }
      else if (start) { if (w.t - start.t >= TAG / 2) fund = { wert: start.v, hoch: start.l > 0, seit: w.t }; start = null; }
    }
    if (start || !fund || jetzt - fund.seit > FRUEHER_TAGE * TAG) return null; // noch daneben: dann zählt der aktuelle Messwert
    return Object.assign(fund, { tage: (jetzt - fund.seit) / TAG });
  }
  function rueckblick(k) {
    const jetzt = k.jetzt || Date.now(), t = x => new Date(x.datum).getTime(), alle = (k.eintraege || []).filter(x => t(x) <= jetzt + 6e4), g = k.ecGrenzen || {};
    const taten = alle.filter(x => jetzt - t(x) < RUECK_TAGE * TAG).map(x => ({ datum: x.datum, text: tatText(x) })).filter(x => x.text).reverse();
    const ph = warDaneben(alle.filter(x => x.ph != null).map(x => ({ t: t(x), v: x.ph })), v => v > 6.5 ? 1 : v < 5.5 ? -1 : 0, jetzt);
    // Die Grenzen gelten für die heutige Phase, deshalb zählen nur Messungen seit dem letzten Wechsel
    const phaseAb = alle.filter(x => x.art === 'Phase gewechselt').reduce((a, x) => t(x), 0);
    const ec = g.oben > 0 ? warDaneben(alle.filter(x => x.ec != null && t(x) >= phaseAb).map(x => ({ t: t(x), v: x.ec })), v => v > g.oben + 1e-9 ? 1 : v < g.unten - 1e-9 ? -1 : 0, jetzt) : null;
    // pH korrigiert, aber noch nicht nachgemessen
    const letztePh = alle.filter(x => x.ph != null || x.art === 'pH korrigiert').pop(), phOffen = !!letztePh && letztePh.art === 'pH korrigiert' && letztePh.ph == null && jetzt - t(letztePh) < WARTE_TAGE * TAG;
    // Beantwortete Nachkontrolle „Gleich“ oder „Schlimmer“ in den letzten zwei Tagen: Die Zeit zum Abwarten ist um
    const antwort = alle.filter(x => x.doktor && x.doktor.beantwortet && ['besser', 'gleich', 'schlimmer'].includes(x.doktor.status)).sort((a, b) => a.doktor.beantwortet < b.doktor.beantwortet ? -1 : 1).pop();
    const erfolglos = antwort && antwort.doktor.status !== 'besser' && jetzt - new Date(antwort.doktor.beantwortet).getTime() < 2 * TAG ? antwort.doktor.status : null;
    // Eingeplante Korrektur ohne Antwort: noch nicht im Tank oder seit wann
    const iv = k.korrektur || null, x = alle.filter(y => y.doktor && y.doktor.versuchtAlle && Array.isArray(y.doktor.ursachen) && y.doktor.ursachen.length).pop();
    let laeuft = null;
    if (x && x.doktor.status === 'offen' && jetzt - t(x) < RUECK_TAGE * TAG) {
      const dk = x.doktor, fuellung = alle.find(y => y.datum > x.datum && (dk.brauchtDosis ? NAEHR_GEFUELLT : GEFUELLT).test(y.art || '')), sofort = !dk.brauchtDosis && !!iv && !!iv.dauer;
      const seit = sofort ? t(x) : fuellung ? t(fuellung) : null;
      if (seit != null || (iv && iv.topUpsRemaining > 0)) laeuft = { id: x.id, titel: dk.ursachen.map(u => u.titel).join(' + '), ursachen: dk.ursachen.map(u => u.id), geplant: t(x), seit, tage: seit != null ? (jetzt - seit) / TAG : null, nurWasser: !dk.brauchtDosis };
    }
    const neu = alle.filter(y => y.art === 'Neuansatz').pop();
    return { taten, ph, ec, phOffen, erfolglos, laeuft, neuTage: neu ? (jetzt - t(neu)) / TAG : null, neuSeit: neu ? t(neu) : null };
  }
  // Was ist jetzt zu tun? Erst was gerade falsch ist, dann was schon läuft, dann Neues. null = nichts spricht dagegen, der Einschätzung zu folgen.
  // sperrt: Neue Korrekturen erst nach „Trotzdem einplanen“. Bei pH und EC nicht, dort prüft korrPruefung() in index.html, und Verdünnen ist gerade richtig. bis: frühestens dann wieder hinschauen (ms). kontrolle: Eintrag, dessen Nachkontrolle fehlt.
  const SOFORT = ['wurzel', 'sauerstoff', 'pythium_risiko', 'kaelte', 'hitze', 'licht_wenig'];
  function entscheide(top, k, lage) {
    const r = k.rueck; if (!r || !top.length || top[0].art !== 'naehrstoff' || k.spuelen) return null;
    const z = (n, d) => Number(n).toFixed(d).replace('.', ','), vor = n => n < 0.75 ? 'heute' : n < 1.5 ? 'gestern' : `vor ${Math.round(n)} Tagen`, o = (art, titel, text, mehr) => Object.assign({ art, titel, text, sperrt: ['warten', 'kontrolle', 'fuellen'].includes(art) }, mehr);
    const NEUE = 'Alte Schäden am Blatt bleiben sichtbar. Entscheidend ist, ob die neuen Blätter gesund wachsen.';
    // 1. Was jetzt gerade nicht stimmt, geht vor
    if (k.wurzeln === 'schlecht' || SOFORT.includes(top[0].id)) return null;
    if (r.phOffen) return o('messen', 'Zuerst den pH messen', 'Du hast den pH korrigiert, danach aber noch nicht gemessen. Erst mit dem neuen Wert lässt sich entscheiden, was die Pflanze braucht.');
    if (k.phZweifel) return o('messen', k.phZweifel.id === 'geraet' ? 'Zuerst das pH-Messgerät prüfen' : 'Zuerst den pH nachmessen', k.phZweifel.text); // seit 1.20.0
    if (lage.phNied || lage.phHoch) return o('ph', 'Zuerst den pH richtigstellen', `Der pH ist ${z(k.ph, 1)}. Solange er nicht zwischen 5,5 und 6,5 liegt, kommen Nährstoffe schlecht an. Danach 2 bis 3 Tage warten.`);
    if (lage.ecHoch) return o('ec', 'Zuerst die EC senken', `Die EC ist mit ${z(k.ec, 2)} zu hoch (Ziel ${z(k.ecZiel, 2)}). Jetzt keinen Dünger dazugeben.`);
    // 2. Eine Korrektur läuft schon: nicht noch eine obendrauf
    const l = r.laeuft;
    if (l && l.seit == null) return o('fuellen', 'Erst nachfüllen', `Deine Korrektur gegen „${l.titel}“ ist eingeplant (${vor((k.jetzt - l.geplant) / TAG)}), aber noch nicht im Tank. Sie wirkt erst mit dem nächsten Nachfüllen.`, { knopf: 'fuellen' });
    if (l && l.tage >= WARTE_TAGE) return o('kontrolle', 'Erst sagen, ob es geholfen hat', `Deine Korrektur gegen „${l.titel}“ wirkt seit ${Math.round(l.tage)} Tagen. Schau auf die neuen Blätter: Ist es besser geworden?`, { kontrolle: l.id });
    if (l) return o('warten', 'Abwarten', `Deine Korrektur gegen „${l.titel}“ wirkt erst seit ${l.tage < 0.75 ? 'heute' : l.tage < 1.5 ? 'gestern' : Math.round(l.tage) + ' Tagen'}. ${NEUE}`, { bis: l.seit + WARTE_TAGE * TAG });
    if (lage.ecNied) return o('ec', 'Zuerst normal nachfüllen', `Die EC ist mit ${z(k.ec, 2)} zu niedrig (Ziel ${z(k.ecZiel, 2)}). Normale Nährlösung hebt alle Nährstoffe an, erst danach einzelne korrigieren.`);
    if (r.erfolglos) return null; // Nachkontrolle „Gleich“ oder „Schlimmer“: nicht noch einmal abwarten
    // 3. Die Ursache ist wohl schon behoben
    const p = r.ph, e = r.ec;
    if (p && p.tage < WARTE_TAGE) return o('warten', 'Abwarten', `Der pH war zu ${p.hoch ? 'hoch' : 'niedrig'} (${z(p.wert, 1)}) und passt erst seit ${p.tage < 0.75 ? 'heute' : p.tage < 1.5 ? 'gestern' : Math.round(p.tage) + ' Tagen'} wieder. Der Schaden kann noch davon stammen. ${NEUE}`, { bis: p.seit + WARTE_TAGE * TAG });
    if (e && e.tage < WARTE_TAGE) return o('warten', 'Abwarten', `Die EC war zu ${e.hoch ? 'hoch' : 'niedrig'} (${z(e.wert, 2)}) und passt erst seit ${e.tage < 0.75 ? 'heute' : e.tage < 1.5 ? 'gestern' : Math.round(e.tage) + ' Tagen'} wieder. Der Schaden kann noch davon stammen. ${NEUE}`, { bis: e.seit + WARTE_TAGE * TAG });
    if (r.neuTage != null && r.neuTage < WARTE_TAGE) return o('warten', 'Abwarten', `Du hast den Tank ${vor(r.neuTage)} neu angesetzt. Die Pflanze braucht ein paar Tage, bis sich das an den Blättern zeigt. ${NEUE}`, { bis: r.neuSeit + WARTE_TAGE * TAG });
    return null;
  }

  // ---------- Erfahrungen ----------
  // Was laut Nachkontrolle bei einem ähnlichen Bild geholfen hat, aus allen Tanks und früheren Anbauten. Nur ein Hinweis, zählt nie als Punkte.
  // [id, Knopf, Satzteil], nur 'pflege' passt zu Schädlingen und Schimmel
  const MASSNAHMEN = [
    ['korrektur', 'Die Korrektur am Dünger', 'die Korrektur am Dünger'],
    ['ph', 'pH eingestellt', 'ein passender pH'],
    ['waermer', 'Wasser wärmer', 'wärmeres Wasser'],
    ['kuehler', 'Wasser kühler', 'kühleres Wasser'],
    ['belueftung', 'Mehr Sprudel im Wasser', 'mehr Luft im Wasser'],
    ['wasser', 'Nur Wasser nachgefüllt', 'nur Wasser nachzufüllen'],
    ['neu', 'Tank neu angesetzt', 'ein Neuansatz'],
    ['luft', 'Luftfeuchte oder Ventilator', 'andere Luftfeuchte oder mehr Luftbewegung'],
    ['licht', 'Lampe verstellt', 'die Lampe zu verstellen'],
    ['pflege', 'Blätter entfernt oder Nützlinge', 'befallene Blätter zu entfernen oder Nützlinge'],
  ];
  // eintraege: [{ wo, sym, status, geholfen, aktion, titel, datum, ort }]. Ähnlich heißt: gemeinsamer Ort und mindestens die Hälfte der Zeichen gleich.
  function erfahrungen(eintraege, wo, sym) {
    const orte = Array.isArray(wo) ? wo : wo ? [wo] : [], S = new Set(sym || []);
    const nah = (eintraege || []).filter(x => {
      const o = Array.isArray(x.wo) ? x.wo : x.wo ? [x.wo] : [], y = new Set(x.sym || []), gleich = [...S].filter(z => y.has(z)).length;
      return gleich && gleich / (S.size + y.size - gleich) >= 0.5 && o.some(z => orte.includes(z));
    }).sort((a, b) => a.datum < b.datum ? 1 : -1);
    const was = x => { const m = MASSNAHMEN.find(y => y[0] === x.geholfen); return m && m[0] !== 'korrektur' ? m[2] : (m || (x.aktion && x.geholfen == null)) ? `die Korrektur gegen „${x.titel}“` : null; };
    const fasse = (liste, text) => { const o = []; for (const x of liste) { const t = text(x); if (!t) continue; const da = o.find(y => y.text === t); if (da) da.mal++; else o.push({ text: t, mal: 1, datum: x.datum, ort: x.ort }); } return o; };
    const gut = fasse(nah.filter(x => x.status === 'besser'), was);
    const schlecht = fasse(nah.filter(x => (x.status === 'gleich' || x.status === 'schlimmer') && x.aktion), x => `die Korrektur gegen „${x.titel}“`).filter(x => !gut.some(y => y.text === x.text));
    return { gut: gut.slice(0, 2), schlecht: schlecht.slice(0, 2) };
  }

  // ---------- Wochen-Check (seit 1.20.0) ----------
  // Fünf kurze Fragen je Tank, damit Wurzeln, Luft und Temperatur auffallen, bevor das Blatt braun ist. Die fünfte ist die Wassertemperatur
  // (wtemp am Eintrag). Was niemand beantwortet, fehlt einfach. Der Check nennt nur einen Rat, er ändert nie eine Menge.
  const CHECK = [
    { id: 'wurzeln', kurz: 'Wurzeln', frage: 'Wie sehen die Wurzeln aus?', antworten: [['gut', 'Hell und fest'], ['schlecht', 'Braun oder schleimig']] },
    { id: 'geruch', kurz: 'Geruch', frage: 'Wie riecht das Wasser?', antworten: [['gut', 'Frisch oder gar nicht'], ['schlecht', 'Muffig oder faulig']] },
    { id: 'pumpe', kurz: 'Luftstein', frage: 'Sprudelt der Luftstein?', antworten: [['gut', 'Kräftig'], ['schwach', 'Schwach'], ['aus', 'Gar nicht']] },
    { id: 'blaetter', kurz: 'Neue Blätter', frage: 'Wie sehen die neuen Blätter aus?', antworten: [['gut', 'Gesund'], ['schlecht', 'Auffällig']] },
  ];
  const CHECK_TAGE = 7;
  // Nur bekannte Antworten behalten (Speicher, Sicherung). null = kein brauchbarer Check
  function checkSauber(c) {
    if (!c || typeof c !== 'object') return null;
    const o = {}; for (const f of CHECK) if (f.antworten.some(a => a[0] === c[f.id])) o[f.id] = c[f.id];
    if (typeof c.behoben === 'string' && !isNaN(new Date(c.behoben).getTime())) o.behoben = c.behoben;
    return o;
  }
  // Auffälliges aus einem Check, das Dringendste zuerst: [{ id, titel, text, dringend, doktor }]. doktor = vorgewählte Zeichen für den Pflanzendoktor
  function checkBefund(check, wtemp) {
    const c = check || {}, z = n => Number(n).toFixed(1).replace('.', ','), o = [], muffig = c.geruch === 'schlecht';
    if (c.pumpe === 'aus') o.push({ id: 'pumpe_aus', dringend: true, titel: 'Luftpumpe zum Laufen bringen', text: 'Der Luftstein sprudelt nicht. Ohne Luft nehmen die Wurzeln schnell Schaden. Prüfe jetzt Stecker, Pumpe, Schlauch und Luftstein.' });
    if (c.wurzeln === 'schlecht') o.push({ id: 'wurzeln', dringend: true, titel: 'Wurzeln behandeln', doktor: { wo: ['wurzeln'], sym: ['wurzeln_braun'].concat(muffig ? ['wurzel_geruch'] : []), wurzeln: 'schlecht' },
      text: muffig ? 'Die Wurzeln sind braun oder schleimig, und das Wasser riecht. Das spricht für Wurzelfäule. Mehr Dünger schadet jetzt. Der Pflanzendoktor zeigt dir die Schritte.'
        : 'Die Wurzeln sind braun oder schleimig. Sind sie fest und riechen nicht, kann es auch nur Farbe vom Dünger sein. Sind sie weich, ist es ernst. Gib vorerst keinen Dünger extra.' });
    if (wtemp > 24) o.push({ id: 'warm', titel: 'Wasser kühlen', text: `Das Wasser ist ${z(wtemp)} °C warm. Kühlen und kräftig belüften, sonst droht Wurzelfäule.` });
    if (muffig && c.wurzeln !== 'schlecht') o.push({ id: 'geruch', titel: 'Wasser riecht', doktor: { wo: ['wurzeln'], sym: ['wurzel_geruch'], wurzeln: c.wurzeln || null }, text: 'Das Wasser riecht muffig. Such nach abgestorbenen Wurzeln oder Blattresten im Tank und prüfe Luftstein und Temperatur. Riecht es morgen noch, setz den Tank neu an.' });
    if (c.pumpe === 'schwach') o.push({ id: 'pumpe_schwach', titel: 'Luftstein prüfen', text: 'Der Luftstein sprudelt schwach. Reinige oder tausche ihn und prüfe den Schlauch auf Knicke.' });
    if (wtemp > 21.5 && wtemp <= 24) o.push({ id: 'warm', titel: 'Wasser etwas kühlen', text: `Das Wasser ist mit ${z(wtemp)} °C etwas warm. Gut sind 18 bis 20 °C.` });
    if (c.blaetter === 'schlecht') o.push({ id: 'blaetter', titel: 'Neue Blätter ansehen', doktor: { wo: ['oben'], sym: [], wurzeln: c.wurzeln || null }, text: 'Die neuen Blätter sind auffällig. Öffne den Pflanzendoktor und tippe an, was du siehst, bevor du am Dünger etwas änderst.' });
    if (wtemp < 17 && wtemp > 0) o.push({ id: 'kalt', titel: 'Wasser ist kühl', text: `Das Wasser ist mit ${z(wtemp)} °C kühl. Das kann das Wachstum bremsen. Gut sind 18 bis 20 °C.` });
    return o;
  }
  // Was vom letzten Check noch offen ist. Ein Neuansatz danach erledigt Wurzeln und Geruch, eine neuere Temperatur die alte.
  function checkOffen(eintraege, jetzt) {
    const l = (eintraege || []).filter(x => x.datum), n = l.map(x => !!x.check).lastIndexOf(true); if (n < 0) return null;
    const x = l[n], nach = l.slice(n + 1); if (x.check.behoben || (jetzt || Date.now()) - new Date(x.datum).getTime() > CHECK_TAGE * 864e5) return null;
    const neu = nach.some(y => y.art === 'Neuansatz'), temp = nach.some(y => y.wtemp != null);
    const b = checkBefund(x.check, temp ? null : x.wtemp).filter(y => !(neu && ['wurzeln', 'geruch'].includes(y.id)));
    return b.length ? Object.assign({ eintrag: x.id, weitere: b.slice(1) }, b[0]) : null;
  }
  // Satz fürs Tagebuch
  function checkText(check, wtemp) {
    const c = check || {}, teile = CHECK.filter(f => c[f.id]).map(f => `${f.kurz}: ${f.antworten.find(a => a[0] === c[f.id])[1].toLowerCase()}`);
    if (wtemp != null) teile.push(`Wasser: ${Number(wtemp).toFixed(1).replace('.', ',')} °C`);
    return teile.join(', ') + (teile.length ? '.' : '');
  }

  // ---------- Messfehler beim pH (seit 1.20.0) ----------
  // Passt der letzte pH nicht zu dem, was vorher war, erst nachmessen oder kalibrieren, bevor Säure oder Lauge in den Tank kommt. null = unauffällig.
  // k: { eintraege (älteste zuerst), andere: [Tagebücher der anderen Tanks], jetzt, kalibriert (Datum), verlauf: false = pH-Verlauf nicht auswerten }
  // ids: kaum, kalibriert, geraet, richtung, gefallen, sprung (die zuletzt genannte ist der einzelne Sprung aus phVerlauf)
  const PH_KAUM = [4, 8.5], PH_GERAET_TAGE = 4;
  function phZweifel(k) {
    const log = (k.eintraege || []).filter(x => x.datum), t = x => new Date(x.datum).getTime(), z = n => Number(n).toFixed(1).replace('.', ','), e = 1e-9, H = 36e5;
    const gefuellt = (x, h) => GEFUELLT.test(x.art || '') || (x.h != null && h != null && x.h > h + 0.5);
    let n = log.length - 1;
    for (; n >= 0 && log[n].ph == null; n--) if (log[n].art === 'pH korrigiert' || GEFUELLT.test(log[n].art || '')) return null; // der Wert gilt nicht mehr
    if (n < 0) return null;
    // m = letzter pH, p = der davor, dazwischen: was seitdem in den Tank kam (auch der Eintrag von m selbst)
    const m = log[n]; let j = n - 1; while (j >= 0 && log[j].ph == null) j--;
    const p = j >= 0 ? log[j] : null, weg = log.slice(j + 1, n + 1), hVor = bis => { for (let i = bis; i >= 0; i--) if (log[i].h != null) return log[i].h; return null; };
    const voll = weg.some((x, i) => gefuellt(x, hVor(j + i))), korr = weg.filter(x => x.art === 'pH korrigiert'), d = p ? m.ph - p.ph : 0;
    const o = (id, titel, text) => ({ id, titel, text, ph: m.ph });
    if ((m.ph < PH_KAUM[0] || m.ph > PH_KAUM[1]) && !(p && !voll && !korr.length && Math.abs(d) <= 0.3 + e))
      return o('kaum', 'pH nachmessen', `Ein pH von ${z(m.ph)} ist im Tank sehr ungewöhnlich. Spül die Sonde ab, prüfe sie mit Eichlösung und miss noch einmal, bevor du etwas zugibst.`);
    const verlaufVon = l => { const v = phVerlauf(l); return v && v.stufe !== 'beobachten' ? v : null; }, pv = k.verlauf === false ? null : verlaufVon(log), kal = k.kalibriert ? new Date(k.kalibriert).getTime() : null;
    if (pv) {
      if (kal != null && kal > t(m)) return o('kalibriert', 'pH neu messen', `Du hast das pH-Messgerät nach der letzten Messung kalibriert. Der pH von ${z(m.ph)} stammt noch von davor. Miss neu, bevor du etwas änderst.`);
      // Verschiebt sich der pH in mehreren Tanks zugleich um fast denselben Betrag, ist eher das Messgerät schuld als die Pflanzen
      if (kal == null || t(m) - kal > PH_GERAET_TAGE * TAG) {
        const s = pv.bis - pv.von, gleich = (k.andere || []).filter(l => { const a = (l || []).filter(x => x.datum), w = a.filter(x => x.ph != null).pop(), v = w && Math.abs(t(w) - t(m)) <= 12 * H ? verlaufVon(a) : null; return v && (v.bis - v.von) * s > 0 && Math.abs(v.bis - v.von - s) <= 0.25 + e; }).length;
        if (gleich) return o('geraet', 'pH-Messgerät prüfen', `Der pH ist in ${gleich + 1} Tanks gleichzeitig um fast denselben Betrag ${s > 0 ? 'gestiegen' : 'gefallen'}. Das spricht eher für das Messgerät als für die Pflanzen. Kalibriere es zuerst und miss dann neu.`);
      }
    }
    if (p && !voll) {
      const fuell = log.slice(0, j + 1).filter((x, i) => gefuellt(x, hVor(i - 1))).pop(), jung = !!fuell && t(m) - t(fuell) < TAG; // dann gast Kohlensäure aus und der pH steigt von allein
      const sauer = korr.some(x => x.saeureMl > 0), lauge = korr.some(x => x.laugeTyp || x.laugeMl > 0), letzte = korr[korr.length - 1], frisch = letzte && t(m) - t(letzte) <= 12 * H && t(m) - t(p) <= TAG;
      if (frisch && sauer && !lauge && !jung && d >= 0.3 - e) return o('richtung', 'pH nachmessen', `Du hast Säure gegeben, der pH ist aber von ${z(p.ph)} auf ${z(m.ph)} gestiegen. Das passt nicht zusammen. Rühr um, prüfe die Sonde und miss noch einmal, bevor du mehr Säure nimmst.`);
      if (frisch && lauge && !sauer && d <= -0.3 + e) return o('richtung', 'pH nachmessen', `Du hast pH-Plus gegeben, der pH ist aber von ${z(p.ph)} auf ${z(m.ph)} gefallen. Das passt nicht zusammen. Rühr um, prüfe die Sonde und miss noch einmal, bevor du mehr nimmst.`);
      if (!korr.length && jung && d < -0.5 - e) return o('gefallen', 'pH nachmessen', `Der pH ist kurz nach dem Füllen von ${z(p.ph)} auf ${z(m.ph)} gefallen. Am ersten Tag steigt er sonst eher. Rühr um und miss noch einmal, bevor du etwas zugibst.`);
    }
    return pv && pv.stufe === 'nachmessen' ? o('sprung', 'pH nachmessen', phVerlaufText(pv)) : null;
  }

  // ---------- Trefferquote (seit 1.20.0) ----------
  // Wie oft lag der Doktor richtig? Streng gezählt, aus den beantworteten Nachkontrollen aller Tanks und Anbauten:
  // Treffer nur, wenn es besser wurde UND laut Antwort auf „Was hat geholfen?“ das half, was zur Einschätzung passt. Half etwas anderes oder wurde es
  // nicht besser, lag er daneben. Besser ohne bekannten Grund zählt nicht mit, ebenso geplante Korrekturen, die nie in den Tank kamen.
  // eintraege: [{ status, geplant, imTank, geholfen, ursachen: [{ id, titel }] }]
  const QUOTE_AB = 5, QUOTE_JE = 3;
  const HILFT = { ph: ['ph'], aufnahme: ['ph', 'wasser', 'belueftung', 'neu'], kaelte: ['waermer'], wurzel: ['belueftung', 'kuehler', 'neu'], sauerstoff: ['belueftung'], pythium_risiko: ['kuehler', 'belueftung'],
    hitze: ['licht', 'luft'], licht_wenig: ['licht'], brand: ['wasser', 'neu'], n_zuviel: ['wasser', 'neu'], k_zuviel: ['wasser', 'neu'], p_blockade: ['wasser', 'neu'], ca_zuviel: ['wasser', 'neu'], mg_zuviel: ['wasser', 'neu'], s_zuviel: ['wasser', 'neu'], spuren_zuviel: ['wasser', 'neu'] };
  function trefferquote(eintraege) {
    const r = { treffer: 0, daneben: 0, anders: 0, unklar: 0, offen: 0, n: 0, je: {} };
    for (const x of eintraege || []) {
      const us = Array.isArray(x.ursachen) ? x.ursachen.filter(u => u && u.id) : []; if (!us.length) continue;
      if (x.status === 'offen') { r.offen++; continue; }
      if (!['besser', 'gleich', 'schlimmer'].includes(x.status)) continue;
      const gemeint = x.geplant ? us : us.slice(0, 1); // ohne Korrektur gilt die erste, wahrscheinlichste Ursache
      let art;
      if (x.geplant && !x.imTank) art = 'unklar';
      else if (x.status !== 'besser') art = 'daneben';
      else if (!x.geholfen || x.geholfen === 'unbekannt') art = 'unklar';
      else {
        const passt = u => { const q = URSACHEN.find(y => y.id === u.id) || {}; return (q.schaedling || q.schimmel ? ['pflege', 'luft'] : HILFT[u.id] || []).includes(x.geholfen); };
        art = (x.geplant && x.geholfen === 'korrektur') || gemeint.some(passt) ? 'treffer' : 'anders';
      }
      r[art]++; if (art === 'unklar') continue;
      r.n++;
      if (gemeint.length === 1) { const u = gemeint[0], j = r.je[u.id] = r.je[u.id] || { id: u.id, titel: u.titel, treffer: 0, n: 0 }; j.n++; if (art === 'treffer') j.treffer++; }
    }
    r.genug = r.n >= QUOTE_AB;
    return r;
  }

  // ---------- Vor dem Mischen ----------
  // Spricht der Verlauf gegen mehr Dünger? Höchstens ein Hinweis, geändert wird nichts. null = nichts spricht dagegen.
  // k: { art: 'neu' | 'nach', verlauf, ecZiel, wurzeln, tageSeitMessung, hebtAn (Name der aktiven Korrektur, die etwas anhebt), fehlversuche, staerke, ecNurWasser (EC, wenn nur Wasser nachkäme) }
  function vorMischen(k) {
    if (!k) return null;
    const z = n => Number(n).toFixed(2).replace('.', ','), v = k.verlauf || verlauf([]), neu = k.art === 'neu', frisch = k.tageSeitMessung != null && k.tageSeitMessung <= 3;
    const steigt = frisch && v.ec.art === 'rising' && v.ec.bis - v.ec.von >= 0.08 - 1e-9 && (neu || k.ecZiel == null || v.ec.bis >= k.ecZiel - 0.15);
    const wasserReicht = k.ecNurWasser == null || k.ecZiel == null || k.ecNurWasser > (k.ecUnten != null ? k.ecUnten : k.ecZiel - 0.3); // sonst widerspräche der Rat der Rechnung in der Anleitung
    const korr = k.hebtAn ? ` Die Korrektur „${k.hebtAn}“ hebt trotzdem an, beende sie besser.` : '';
    if (k.wurzeln === 'schlecht') return { id: 'wurzeln', stopp: !!k.hebtAn, text: 'Du hast die Wurzeln vor Kurzem als braun oder schleimig eingetragen. Mehr Dünger belastet sie zusätzlich. ' + (neu ? 'Setz den Tank mit Stärke „Sanft“ an und belüfte kräftig.' : 'Besser ist ein Neuansatz mit Stärke „Sanft“.') + korr };
    if (steigt) return { id: 'ec_steigt', stopp: !!k.hebtAn, nurWasser: !neu && wasserReicht, text: `Die EC ist von selbst gestiegen (${z(v.ec.von)} auf ${z(v.ec.bis)}). Die Pflanze nimmt mehr Wasser als Dünger. ` + (neu ? (k.staerke === 'sanft' ? 'Bleib beim Neuansatz bei „Sanft“.' : 'Eine Stufe weniger Stärke ist beim Neuansatz einen Versuch wert.') : wasserReicht ? 'Fülle diesmal besser nur Wasser nach und miss morgen noch einmal.' : 'Nur Wasser würde den Tank hier zu stark verdünnen. Gib aber nichts extra dazu und miss morgen noch einmal.') + korr };
    const n = Object.values(k.fehlversuche || {}).reduce((a, b) => a + b, 0);
    if (k.hebtAn && n >= 2) return { id: 'erfolglos', stopp: true, text: `Mehr Dünger hat hier laut deiner Nachkontrolle schon ${n}-mal nicht geholfen.` + korr };
    return null;
  }

  // Mehrere Korrekturen zugleich einplanen.
  // korrKonflikt: Text, warum zwei Korrekturen nicht zusammenpassen, sonst null.
  function korrKonflikt(a, b) {
    if (a.nurWasser || b.nurWasser) return 'Nur Wasser geben lässt sich nicht mit anderen Korrekturen verbinden.';
    const faktor = (x, el) => x.offset && x.offset[el] != null ? x.offset[el] : null;
    for (const el of Object.keys(Object.assign({}, a.offset, b.offset))) {
      const x = faktor(a, el), y = faktor(b, el);
      if (x != null && y != null && (x > 1) !== (y > 1)) return `Das eine hebt ${el} an, das andere senkt es.`;
    }
    if (a.setStaerke && b.setStaerke && a.setStaerke !== b.setStaerke) return 'Zwei verschiedene Stärken lassen sich nicht verbinden.';
    if (a.ecDelta * b.ecDelta < 0) return 'Das eine hebt die Ziel-EC an, das andere senkt sie.';
    return null;
  }
  function korrZusammen(liste) {
    const z = { label: liste.map(a => a.label).join('; '), offset: null, ecDelta: 0, feBoost: 0, nurWasser: false, topUps: 0 };
    for (const a of liste) {
      if (a.offset) { z.offset = z.offset || {}; for (const el of Object.keys(a.offset)) z.offset[el] = (z.offset[el] != null ? z.offset[el] : 1) * a.offset[el]; }
      z.ecDelta += a.ecDelta || 0;
      z.feBoost = Math.max(z.feBoost, a.feBoost || 0);
      if (a.nurWasser) z.nurWasser = true;
      z.topUps = Math.max(z.topUps, a.topUps || 2);
      if (a.setStaerke) z.setStaerke = a.setStaerke;
      if (a.luftspaltPlus) z.luftspaltPlus = Math.max(z.luftspaltPlus || 0, a.luftspaltPlus);
      if (a.forceReset) z.forceReset = true;
    }
    z.ecDelta = Math.round(Math.max(-0.6, Math.min(0.6, z.ecDelta)) * 100) / 100;
    if (z.offset) for (const el of Object.keys(z.offset)) z.offset[el] = Math.round(z.offset[el] * 1000) / 1000;
    return z;
  }
  const DOKTOR = { ORTE, SYMPTOME, URSACHEN, FRAGEN, MASSNAHMEN, diagnose, verlauf, ecSteigtWieder, phVerlauf, phVerlaufText, warnung, erfahrungen, vorMischen, rueckblick, bild, pflanze, korrKonflikt, korrZusammen, CHECK, CHECK_TAGE, checkSauber, checkBefund, checkOffen, checkText, phZweifel, trefferquote, QUOTE_AB, QUOTE_JE };
  if (typeof module !== 'undefined') module.exports = DOKTOR; else root.TankPilotDoktor = DOKTOR;
})(this);

