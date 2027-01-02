// ---------- Aufgabenkalender: reine Datums-Rechnung ohne Oberfläche ----------
// Tage sind Texte wie '2026-12-26' in Ortszeit. Gerechnet wird in UTC-Mitternacht, damit die Zeitumstellung keinen Tag verschluckt.
const AUFGABEN = (function () {
  'use strict';
  const TAG = 864e5, MAX = 100, TEXT_MAX = 60;
  const ALLE = [0, 1, 2, 3, 7, 14, 30]; // Wiederholung in Tagen, 0 = einmal
  // An diesen Tagen nach dem Termin erinnert die Meldung noch einmal. Danach ist Ruhe, die Aufgabe steht weiter im Kalender.
  const NACHHAKEN = [0, 1, 3, 7];
  // Ein ungültiges Datum ergibt überall den leeren Text '' statt eines Absturzes oder „NaN“ (seit 1.17.2)
  const ms = t => { const [y, m, d] = String(t).split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const ausMs = n => { const d = new Date(n); return isNaN(d.getTime()) ? '' : d.toISOString().slice(0, 10); };
  const tagOk = t => typeof t === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t) && !isNaN(ms(t)) && ausMs(ms(t)) === t;
  const plus = (t, n) => ausMs(ms(t) + n * TAG);
  const abstand = (von, bis) => Math.round((ms(bis) - ms(von)) / TAG);
  // Tag eines Zeitpunkts in Ortszeit
  const tagVon = d => { const x = new Date(d), z = n => String(n).padStart(2, '0'); return isNaN(x.getTime()) ? '' : `${x.getFullYear()}-${z(x.getMonth() + 1)}-${z(x.getDate())}`; };

  // Zeitpunkt aus Speicher oder Sicherung prüfen (seit 1.17.2): gültig bleibt er unverändert, sonst null. Es wird nie ein Datum geraten:
  // new Date() macht aus „1.12.2026“ den 12. Januar und aus „Eimer 3“ das Jahr 2003, deshalb zählt nur die Schreibweise 2026-12-29…
  // oder eine Zeit in Millisekunden, wie sie Date.now() liefert.
  function zeitpunkt(v) {
    if (typeof v === 'number') return v >= 1e12 && v < 1e13 ? new Date(v).toISOString() : null;
    return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}($|[T ])/.test(v) && tagOk(v.slice(0, 10)) && !isNaN(new Date(v).getTime()) ? v : null;
  }

  // Aufgaben aus Speicher oder Sicherung prüfen. Alte Sicherungen haben keine, das ist in Ordnung.
  function sauber(liste, tanks) {
    if (!Array.isArray(liste)) return [];
    const ids = new Set();
    return liste.filter(a => a && typeof a === 'object' && typeof a.id === 'string' && a.id && !ids.has(a.id) && typeof a.text === 'string' && a.text.trim() && tagOk(a.datum) && ids.add(a.id))
      .slice(0, MAX).map(a => {
        const o = { id: a.id, text: a.text.trim().slice(0, TEXT_MAX), datum: a.datum, alle: ALLE.includes(a.alle) ? a.alle : 0,
          eimer: Number.isInteger(a.eimer) && a.eimer >= 0 && a.eimer < tanks ? a.eimer : null };
        if (a.pflege === 'training' || a.pflege === 'schnitt') o.pflege = a.pflege;
        return o;
      });
  }
  // Alle Tage zwischen von und bis (einschließlich), an denen die Aufgabe dran ist
  function tage(a, von, bis) {
    if (!tagOk(a.datum)) return [];
    if (!a.alle) return a.datum >= von && a.datum <= bis ? [a.datum] : [];
    const o = []; let t = a.datum;
    if (t < von) t = plus(t, Math.ceil(abstand(t, von) / a.alle) * a.alle);
    for (; t <= bis; t = plus(t, a.alle)) o.push(t);
    return o;
  }
  // Nach dem Abhaken: der nächste Termin zählt ab heute, einmalige Aufgaben sind fertig (null)
  const weiter = (a, heute) => a.alle ? Object.assign({}, a, { datum: plus(heute, a.alle) }) : null;

  // Meldungen fürs Handy: je Tag höchstens eine, zur gewählten Uhrzeit, für die nächsten anzahl Tage.
  // termine: [{ datum, text, tank, alle }]. Das Handy bekommt sie im Voraus, weil die App dann nicht läuft.
  function meldungen(termine, jetzt, uhr, anzahl) {
    const heute = tagVon(jetzt), [h, m] = uhr.split(':').map(Number), o = [];
    for (let n = 0; n < (anzahl || 30); n++) {
      const tag = plus(heute, n), [y, mo, d] = tag.split('-').map(Number), zeit = new Date(y, mo - 1, d, h, m).getTime();
      if (zeit <= new Date(jetzt).getTime()) continue;
      const dran = termine.filter(t => { const a = abstand(t.datum, tag); return a >= 0 && (t.alle ? a % t.alle === 0 : NACHHAKEN.includes(a)); });
      if (!dran.length) continue;
      const namen = [...new Set(dran.map(t => t.text + (t.tank ? ` (${t.tank})` : '')))];
      o.push(namen.length === 1 ? { zeit, titel: dran[0].text, text: dran[0].tank || 'Heute dran' }
        : { zeit, titel: `${namen.length} Aufgaben für heute`, text: namen.slice(0, 6).join(', ') + (namen.length > 6 ? ' und mehr' : '') });
    }
    return o;
  }
  return { ALLE, MAX, TEXT_MAX, tagOk, plus, abstand, tagVon, zeitpunkt, sauber, tage, weiter, meldungen };
})();
if (typeof window !== 'undefined') window.TankPilotAufgaben = AUFGABEN;
if (typeof module !== 'undefined') module.exports = AUFGABEN;
