// Aufgabenkalender: Datums-Rechnung, Wiederholungen, Prüfen alter Daten, Meldungen fürs Handy.
// Aufruf: node tests/aufgaben.test.js
process.env.TZ = 'Europe/Berlin';
const A = require('../js/aufgaben.js');
let n = 0, fehler = 0;
const gleich = (ist, soll, text) => { n++; if (JSON.stringify(ist) !== JSON.stringify(soll)) { fehler++; console.log('FEHLER', text, '\n  ist ', JSON.stringify(ist), '\n  soll', JSON.stringify(soll)); } };

// Tage, Jahreswechsel, Zeitumstellung, Schaltjahr
gleich(A.plus('2026-12-30', 3), '2027-01-02', 'Jahreswechsel');
gleich(A.plus('2027-03-27', 2), '2027-03-29', 'Sommerzeit');
gleich(A.plus('2028-02-28', 1), '2028-02-29', 'Schaltjahr');
gleich(A.abstand('2027-03-27', '2027-03-29'), 2, 'Abstand über die Zeitumstellung');
gleich(A.tagVon('2026-12-26T23:30:00Z'), '2026-12-27', 'Tag in Ortszeit');
gleich([A.tagOk('2026-02-30'), A.tagOk('x'), A.tagOk(null), A.tagOk('2026-12-26')], [false, false, false, true], 'gültige Tage');

// Alte Sicherungen und kaputte Einträge
gleich(A.sauber(undefined, 2), [], 'ohne Aufgaben');
const gut = { id: 'a', text: ' Pumpe ', datum: '2026-12-26', alle: 7, eimer: 1 };
gleich(A.sauber([gut, gut, null, { id: 'b' }, { id: 'c', text: 'x', datum: '2026-13-01' }], 2), [{ id: 'a', text: 'Pumpe', datum: '2026-12-26', alle: 7, eimer: 1 }], 'nur Brauchbares bleibt');
gleich(A.sauber([{ id: 'a', text: 'x', datum: '2026-12-26', alle: 5, eimer: 9, pflege: 'quatsch' }], 2), [{ id: 'a', text: 'x', datum: '2026-12-26', alle: 0, eimer: null }], 'unbekannte Werte');

// Wiederholungen
gleich(A.tage(gut, '2026-12-01', '2027-01-10'), ['2026-12-26', '2027-01-02', '2027-01-09'], 'wöchentlich');
gleich(A.tage(gut, '2026-12-27', '2027-01-03'), ['2027-01-02'], 'Beginn vor dem Fenster');
gleich(A.tage({ datum: '2026-12-26', alle: 0 }, '2026-12-27', '2027-01-03'), [], 'einmalig, vorbei');
gleich(A.weiter(gut, '2026-12-29').datum, '2027-01-05', 'nächster Termin zählt ab dem Abhaken');
gleich(A.weiter({ datum: '2026-12-26', alle: 0 }, '2026-12-29'), null, 'einmalig ist fertig');

// Meldungen
const um = s => new Date(s).getTime(), M = (t, jetzt, uhr, tage) => A.meldungen(t, um(jetzt), uhr, tage);
let m = M([{ datum: '2026-12-26', text: 'Messen', tank: 'T1', alle: 0 }], '2026-12-26T10:00:00', '18:00', 30);
gleich(m.map(x => A.tagVon(x.zeit)), ['2026-12-26', '2026-12-27', '2026-12-29', '2027-01-02'], 'nachhaken und dann Ruhe');
gleich([m[0].titel, m[0].text, new Date(m[0].zeit).getHours()], ['Messen', 'T1', 18], 'eine Aufgabe');
m = M([{ datum: '2026-12-26', text: 'Messen', tank: 'T1' }], '2026-12-26T18:00:00', '18:00', 1);
gleich(m, [], 'Uhrzeit vorbei');
m = M([{ datum: '2026-12-26', text: 'Messen', tank: 'T1' }, { datum: '2026-12-26', text: 'Messen', tank: 'T2' }], '2026-12-26T10:00:00', '18:00', 1);
gleich([m.length, m[0].titel, m[0].text], [1, '2 Aufgaben für heute', 'Messen (T1), Messen (T2)'], 'je Tag nur eine Meldung');
m = M([{ datum: '2026-12-20', text: 'Pumpe', alle: 7 }], '2026-12-26T10:00:00', '09:00', 15);
gleich(m.map(x => A.tagVon(x.zeit)), ['2026-12-27', '2027-01-03'], 'Wiederholung im Takt');
m = M([{ datum: '2027-03-27', text: 'x', alle: 1 }], '2027-03-27T10:00:00', '18:00', 3);
gleich(m.map(x => new Date(x.zeit).getHours()), [18, 18, 18], 'Uhrzeit bleibt über die Zeitumstellung');
console.log(`${n} Prüfungen, ${fehler} Fehler.`);
process.exit(fehler ? 1 : 0);
