// Dünger-Datei: eigene Dünger speichern und auf einem anderen Handy wieder laden, ohne Internet.
// Die Datei kommt von außen. Jeder Eintrag geht deshalb durch dieselbe Prüfung wie ein selbst eingetippter Dünger (salzSauber),
// Kennungen aus der Datei werden nie übernommen. Hier steht nur die Rechnung, die Anzeige macht index.html.
const DUENGER = (() => {
  'use strict';
  const ART = 'tankpilot-duenger', VERSION = 1, MAX_ZEICHEN = 200000, MAX_EINTRAEGE = 60, MAX_GESAMT = 100, NAME_MAX = 40;
  const SICHERUNG = 'Das ist eine ganze Sicherung. Die lädst du unter Mehr → Sicherung → „Sicherung laden“. Hier wurde nichts geändert.';
  const kurz = s => Array.from(s).slice(0, NAME_MAX).join('').trim();
  // Steuerzeichen und unsichtbare Richtungszeichen raus, Leerraum zusammenziehen
  const nameSauber = s => typeof s === 'string' ? kurz(s.replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, ' ').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim()) : '';
  const gleichName = (a, b) => nameSauber(a).toLowerCase() === nameSauber(b).toLowerCase();
  const nah = (a, b) => Math.abs((a || 0) - (b || 0)) <= 1e-6 * Math.max(1, Math.abs(a || 0), Math.abs(b || 0));
  function gleichWerte(a, b) {
    return a.typ === b.typ && (a.fluessig || '') === (b.fluessig || '') && nah(a.dichte, b.dichte) && nah(a.gProL, b.gProL) && !!a.co3 === !!b.co3
      && [...new Set(Object.keys(a.werte).concat(Object.keys(b.werte)))].every(k => nah(a.werte[k], b.werte[k]));
  }

  function schreiben(liste) {
    return JSON.stringify({ art: ART, version: VERSION, duenger: liste.map(x => {
      const o = { name: x.name, typ: x.typ, angabe: x.angabe, werte: Object.assign({}, x.werte) };
      for (const k of ['fluessig', 'dichte', 'gProL', 'co3', 'unsicher']) if (x[k] !== undefined) o[k] = x[k];
      return o;
    }) }, null, 1);
  }

  // Ergebnis: { fehler } oder { liste, kaputt: [{ name, grund }] }
  function lesen(text, sauber) {
    if (typeof text !== 'string' || !text.trim()) return { fehler: 'Die Datei ist leer.' };
    if (text.length > MAX_ZEICHEN) return { fehler: /"eimer"\s*:/.test(text) && /"einst"\s*:/.test(text) ? SICHERUNG : 'Die Datei ist zu groß für eine Dünger-Datei.' };
    let d;
    try { d = JSON.parse(text.replace(/^\ufeff/, '')); } catch (e) { return { fehler: 'Das ist keine Dünger-Datei, oder sie ist beschädigt.' }; }
    if (d && typeof d === 'object' && Array.isArray(d.eimer) && d.einst) return { fehler: SICHERUNG };
    if (!d || typeof d !== 'object' || d.art !== ART || !Array.isArray(d.duenger)) return { fehler: 'Das ist keine Dünger-Datei von HydroLotse.' };
    if (d.version !== VERSION) return { fehler: 'Diese Dünger-Datei stammt aus einer anderen Fassung. Bitte HydroLotse aktualisieren.' };
    if (!d.duenger.length) return { fehler: 'In der Datei steht kein Dünger.' };
    if (d.duenger.length > MAX_EINTRAEGE) return { fehler: `In der Datei stehen zu viele Dünger, höchstens ${MAX_EINTRAEGE} gehen auf einmal.` };
    const liste = [], kaputt = [];
    d.duenger.forEach((roh, i) => {
      const name = nameSauber(roh && roh.name), weg = grund => kaputt.push({ name: name || `Eintrag ${i + 1}`, grund });
      if (!name) return weg('ohne Namen');
      const x = sauber(Object.assign({}, roh, { id: 'datei_' + i, name }));
      if (!x) return weg('Werte ungültig');
      // Dieselben Regeln wie beim Eintippen
      const w = x.werte;
      if (x.co3 && ['NO3', 'NH4', 'P', 'Ca', 'Mg', 'S'].some(k => w[k] > 0)) return weg('Kaliumcarbonat darf nur Kalium enthalten');
      if (x.gProL && w.Ca > 0 && (w.S > 0 || w.P > 0)) return weg('als Stammlösung würde er ausflocken');
      if (liste.some(y => gleichName(y.name, name))) return weg('steht doppelt in der Datei');
      liste.push(x);
    });
    if (!liste.length) return { fehler: 'In der Datei steht kein brauchbarer Dünger: ' + kaputt.slice(0, 5).map(k => `${k.name} (${k.grund})`).join(', ') + '.' };
    return { liste, kaputt };
  }

  function freierName(name, vergeben) {
    for (let n = 2; ; n++) {
      const ende = ` (${n})`, neu = Array.from(name).slice(0, NAME_MAX - ende.length).join('').trim() + ende;
      if (!vergeben.some(v => gleichName(v, neu))) return neu;
    }
  }

  // lage: neu | gleich | anders. wahl: nehmen | lassen | ersetzen | zusatz
  function planen(liste, vorhanden) {
    return liste.map(x => {
      const mein = vorhanden.find(y => gleichName(y.name, x.name));
      if (!mein) return { x, lage: 'neu', wahl: 'nehmen' };
      if (gleichWerte(mein, x)) return { x, mein, lage: 'gleich', wahl: 'lassen' };
      return { x, mein, lage: 'anders', wahl: 'lassen' };
    });
  }

  // Gibt eine neue Liste zurück, die alte bleibt unberührt. Beim Ersetzen bleibt die Kennung, damit Vorrat und Tanks weiter passen.
  function anwenden(vorhanden, plan, neueId) {
    const liste = vorhanden.slice(); let neu = 0, ersetzt = 0;
    for (const p of plan) {
      if (p.lage === 'anders' && p.wahl === 'ersetzen') {
        const i = liste.findIndex(y => y.id === p.mein.id);
        if (i >= 0) { liste[i] = Object.assign({}, p.x, { id: p.mein.id }); ersetzt++; }
      } else if ((p.lage === 'neu' && p.wahl === 'nehmen') || (p.lage === 'anders' && p.wahl === 'zusatz')) {
        let id; do id = neueId(); while (liste.some(y => y.id === id));
        const vergeben = liste.map(y => y.name).concat(plan.filter(q => q !== p && q.lage === 'neu').map(q => q.x.name));
        liste.push(Object.assign({}, p.x, { id, name: p.lage === 'anders' ? freierName(p.x.name, vergeben) : p.x.name })); neu++;
      }
    }
    if (liste.length > MAX_GESAMT && neu) return { fehler: `Mehr als ${MAX_GESAMT} eigene Dünger gehen nicht. Bitte wähle weniger aus.` };
    return { liste, neu, ersetzt };
  }

  return { ART, VERSION, MAX_ZEICHEN, MAX_EINTRAEGE, MAX_GESAMT, nameSauber, gleichWerte, schreiben, lesen, planen, anwenden };
})();
if (typeof window !== 'undefined') window.TankPilotDuenger = DUENGER;
if (typeof module !== 'undefined') module.exports = DUENGER;
