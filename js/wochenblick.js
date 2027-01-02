// ---------- Wochenrückblick zum Posten (seit 1.20.0) ----------
// Sieben Tage aus dem Tagebuch als Bild und als Text für Forum oder Discord. Rechnet und zeichnet nur, die Oberfläche steht in index.html.
// Hinein kommt nur, was hier ausdrücklich aufgezählt ist: nie Namen von Tanks oder Pflanzen, nie Notizen, eigene Aufgaben, Namen von Zusätzen
// oder Erntegewichte. Darin könnten Namen und Orte stehen. Die Dünger stehen mit ihrem Namen bei den Mengen (Teil „mengen“, abwählbar),
// vom Wasser nur weich, mittel oder hart: Genaue Werte würden den Wohnort verraten. Wer etwas dazu sagen will, schreibt es in das Feld „Dein Satz dazu“.
const WOCHENBLICK = (function () {
  'use strict';
  const TEILE = [['datum', 'Datum'], ['tag', 'Grow-Tag und Phase'], ['werte', 'pH und EC'], ['klima', 'Wasser, Luft und Licht'], ['wasser', 'Wasserhärte'], ['mengen', 'Salze und Säuren'], ['tun', 'Was gemacht wurde']];
  const SATZ_MAX = 300, FOTOS_MAX = 4, WOTAG = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
  const z = (n, d) => Number(n).toFixed(d).replace('.', ',');
  const ausTag = t => { const [y, m, d] = t.split('-').map(Number); return new Date(y, m - 1, d); };
  const wotag = t => WOTAG[ausTag(t).getDay()];
  const tagText = t => { const [y, m, d] = t.split('-'); return `${d}.${m}.${y}`; };
  // Unbekannte Kennungen aus Speicher oder Sicherung fallen weg
  const ausSauber = l => Array.isArray(l) ? TEILE.map(t => t[0]).filter(id => l.includes(id)) : [];

  // Was beim Mischen hineinkam, am Tagebuch-Eintrag als x.mix: { liter, salze: [{ id, name, g | ml }], saeure: [{ typ, konz, ml }], wasser, gemischt }.
  // saeure.ml ist die gerechnete Menge. Hat jemand die gegebene Säure eingetragen, steht sie wie bisher in x.saeureMl und gilt.
  const SAEUREN = { salpeter: 'Salpetersäure', phosphor: 'Phosphorsäure', schwefel: 'Schwefelsäure' };
  const LAUGEN = { k2co3: ['Kaliumkarbonat-Lösung', 'g/L'], koh: ['Kalilauge', '%'] };
  const HAERTE = { weich: 'weich', mittel: 'mittel', hart: 'hart', osmose: 'sehr weich (Osmose oder Regenwasser)' };
  const da = (o, k) => typeof k === 'string' && Object.prototype.hasOwnProperty.call(o, k), plus = v => typeof v === 'number' && isFinite(v) && v > 0;
  function mixSauber(m) {
    if (!m || typeof m !== 'object' || !plus(m.liter)) return null;
    const o = { liter: m.liter }, feld = s => plus(s.g) ? { g: s.g } : plus(s.ml) ? { ml: s.ml } : null;
    o.salze = (Array.isArray(m.salze) ? m.salze : []).filter(s => s && typeof s === 'object' && typeof s.name === 'string' && s.name.trim() && feld(s)).slice(0, 15)
      .map(s => Object.assign({ id: String(s.id == null ? s.name : s.id).slice(0, 60), name: s.name.trim().slice(0, 60) }, feld(s)));
    o.saeure = (Array.isArray(m.saeure) ? m.saeure : []).filter(s => s && da(SAEUREN, s.typ)).slice(0, 2).map(s => Object.assign({ typ: s.typ }, plus(s.konz) && s.konz <= 100 ? { konz: s.konz } : {}, plus(s.ml) ? { ml: s.ml } : {}));
    if (da(HAERTE, m.wasser)) { o.wasser = m.wasser; if (m.gemischt === true) o.gemischt = true; }
    return o;
  }
  const kurz = (v, d) => z(v, d).replace(/,?0+$/, t => t.startsWith(',') ? '' : t).replace(/(,\d*?)0+$/, '$1'); // 18,0 wird 18, 0,50 wird 0,5, 30 bleibt 30
  const menge = (v, e) => `${kurz(v, v >= 10 ? 1 : v >= 0.1 ? 2 : 3)} ${e}`, jeL = (v, e) => `${z(v, v < 0.1 ? 3 : 2)} ${e}/L`;
  const saeureName = (typ, konz) => (da(SAEUREN, typ) ? SAEUREN[typ] : 'Säure') + (plus(konz) ? ` ${kurz(konz, 1)} %` : '');
  const laugeName = (typ, konz) => da(LAUGEN, typ) ? LAUGEN[typ][0] + (plus(konz) ? ` ${kurz(konz, 1)} ${LAUGEN[typ][1]}` : '') : 'pH-Plus';
  // Säure eines Eintrags: [[Name, ml, gerechnet]]
  function saeureVon(x, mix) {
    const s = mix ? mix.saeure : [];
    if (typeof x.saeureMl === 'number') return x.saeureMl > 0 ? [[s.length > 1 ? s.map(t => SAEUREN[t.typ].replace('säure', '')).join('- und ') + 'säure zusammen' : s.length ? saeureName(s[0].typ, s[0].konz) : saeureName(x.saeureTyp, x.saeureKonz), x.saeureMl, false]] : [];
    return s.filter(t => t.ml).map(t => [saeureName(t.typ, t.konz), t.ml, true]);
  }
  // Ein Block je Neuansatz, Nachfüllen und Tauschen werden über die Woche zusammengezählt
  function mengenVon(l, k) {
    const b = new Map();
    for (const x of l) {
      if (!/^(Neuansatz|Spülen|(TOP-UP|Tausch) (Wasser|Nährlösung))$/.test(x.art)) continue;
      const mix = mixSauber(x.mix), sl = saeureVon(x, mix), einzeln = x.art === 'Neuansatz', key = einzeln ? x : x.art, liter = mix ? mix.liter : x.liter;
      const g = b.get(key) || { text: taetigkeit(x, k)[1], einzeln, n: 0, ohne: 0, liter: 0, tage: [], teile: new Map() };
      if (!plus(liter) || !(mix && mix.salze.length || sl.length)) { if (/Nährlösung$/.test(x.art)) { g.ohne++; b.set(key, g); } continue; }
      g.n++; g.liter += liter; const tag = k.tagVon(x.datum); if (!g.tage.includes(tag)) g.tage.push(tag);
      const dazu = (id, name, v, e, ca) => { const t = g.teile.get(id + e) || { name, v: 0, e, ca: false }; t.v += v; t.ca = t.ca || ca; g.teile.set(id + e, t); };
      for (const s of mix ? mix.salze : []) dazu('s:' + s.id, s.name, s.g || s.ml, s.g ? 'g' : 'ml', false);
      for (const [name, ml, ca] of sl) dazu('a:' + name, name, ml, 'ml', ca);
      b.set(key, g);
    }
    const alle = [...b.values()].filter(g => g.n), neu = alle.filter(g => g.einzeln).slice(-2); // mehr als zwei Neuansätze in einer Woche sprengen das Bild
    return alle.filter(g => !g.einzeln || neu.includes(g)).map(g => ({ titel: `${g.text}, ${g.n > 1 ? `${g.n}-mal zusammen ` : ''}${kurz(g.liter, 1)} L${g.ohne ? ` (${g.ohne} weitere ohne Mengen)` : ''}`, tage: g.tage.map(wotag).join(', '),
      zeilen: [...g.teile.values()].map(t => ({ name: t.name, je: jeL(t.v / g.liter, t.e), ges: (t.ca ? 'ca. ' : '') + menge(t.v, t.e) })) }));
  }

  // Ein Eintrag als Tätigkeit: [Kennung, Text] oder null. Alles Unbekannte bleibt draußen.
  function taetigkeit(x, k) {
    const fest = { 'Neuansatz': 'Nährlösung neu angesetzt', 'TOP-UP Wasser': 'Wasser nachgefüllt', 'TOP-UP Nährlösung': 'Nährlösung nachgefüllt', 'Tausch Wasser': 'Einen Teil gegen Wasser getauscht',
      'Tausch Nährlösung': 'Einen Teil gegen frische Nährlösung getauscht', 'Spülen': 'Mit Wasser gespült', 'Zusatz': 'Zusatz gegeben', 'Pflanzendoktor': 'Pflanzendoktor gefragt', 'Wochen-Check': 'Wurzeln, Luftstein und Blätter geprüft' };
    if (Object.prototype.hasOwnProperty.call(fest, x.art)) return [x.art, fest[x.art]];
    if (x.art === 'pH korrigiert') return x.laugeTyp ? ['ph+', 'pH angehoben'] : ['ph-', 'pH gesenkt'];
    if (x.art === 'Phase gewechselt') { const n = (k.phasen.find(p => p[0] === x.nach) || [])[1]; return n ? ['phase-' + x.nach, 'Neue Phase: ' + n] : null; }
    if (x.art === 'Pflege') {
      if (x.was && (k.pflege[x.pflege] || []).includes(x.was)) return ['pflege-' + x.was, x.was];
      const n = { training: 'Training', schnitt: 'Schnitt', ernte: 'Ernte' }; return Object.prototype.hasOwnProperty.call(n, x.pflege) ? ['pflege-' + x.pflege, n[x.pflege]] : null;
    }
    return null;
  }

  // k: { von, bis (Tage '2026-12-27'), eintraege (Tank, älteste zuerst), klima (Einträge Licht & Luft), tagVon, phasen, pflege, phase, growTag, blueteTag,
  //      ecText, ecEinheit, ecBand: [von, bis] in mS oder null, phBand, wasser: { wasser, gemischt } oder null, aus: [Kennungen], ohne: [Tätigkeiten], satz }
  function sammeln(k) {
    const aus = ausSauber(k.aus), an = id => !aus.includes(id), drin = x => x.datum && k.tagVon(x.datum) >= k.von && k.tagVon(x.datum) <= k.bis;
    const l = (k.eintraege || []).filter(drin), kl = (k.klima || []).filter(drin), start = ausTag(k.von).getTime(), TAG = 864e5;
    const reihe = f => l.filter(x => typeof x[f] === 'number' && isFinite(x[f])).map(x => ({ t: Math.max(0, Math.min(7, (new Date(x.datum).getTime() - start) / TAG)), v: x[f] }));
    const wert = (f, text, band) => { const p = reihe(f); if (!p.length) return null; const v = p.map(x => x.v), lo = Math.min(...v), hi = Math.max(...v);
      return { punkte: p, letzt: text(p[p.length - 1].v), von: text(lo), bis: text(hi), n: p.length, band: band || null, bandText: band ? `${text(band[0])} bis ${text(band[1])}` : '' }; };
    const mittel = (liste, f) => { const v = liste.map(x => x[f]).filter(x => typeof x === 'number' && isFinite(x)); return v.length ? { v: v.reduce((a, b) => a + b, 0) / v.length, n: v.length > 1 ? ' Ø' : '' } : null; }; // Ø steht dabei, sobald es mehr als ein Wert ist
    const gruppen = new Map();
    for (const x of l) {
      const t = taetigkeit(x, k); if (!t) continue;
      const g = gruppen.get(t[0]) || { id: t[0], text: t[1], tage: [], n: 0, liter: 0, literOk: /^TOP-UP/.test(x.art) };
      const tag = k.tagVon(x.datum); if (!g.tage.includes(tag)) g.tage.push(tag);
      g.n++; if (x.liter > 0) g.liter += x.liter; else g.literOk = false;
      if (x.art === 'pH korrigiert') { // Menge nur, wenn sie bei jedem Mal eingetragen ist, sonst wäre die Summe falsch
        const ml = x.laugeTyp ? x.laugeMl : x.saeureMl, n = x.laugeTyp ? laugeName(x.laugeTyp, x.laugeKonz) : saeureName(x.saeureTyp, x.saeureKonz);
        g.mittel = g.mittel || new Map(); if (plus(ml)) g.mittel.set(n, (g.mittel.get(n) || 0) + ml); else g.luecke = true;
      }
      gruppen.set(t[0], g);
    }
    const gabe = g => !g.mittel || g.luecke || !an('mengen') ? '' : (g.n > 1 ? ', zusammen ' : ' mit ') + [...g.mittel].map(([n, ml]) => `${menge(ml, 'ml')} ${n}`).join(' und ');
    const mengen = mengenVon(l, k), mitMix = l.map(x => mixSauber(x.mix)).filter(m => m && m.wasser).pop() || k.wasser;
    const wasser = mitMix && da(HAERTE, mitMix.wasser) ? HAERTE[mitMix.wasser] + (mitMix.gemischt ? ', gemischt' : '') : '';
    const tunAlle = [...gruppen.values()].map(g => ({ id: g.id, text: g.text + (g.n > 1 ? `, ${g.n}-mal` : '') + gabe(g) + (g.literOk ? `, ${g.n > 1 ? 'zusammen ' : ''}${z(g.liter, 1)} L` : ''), tage: g.tage.map(wotag).join(', ') }));
    const wt = mittel(l, 'wtemp'), lt = mittel(kl, 'ltemp'), rf = mittel(kl, 'rf'), pp = mittel(kl, 'ppfd');
    const klima = [wt && ['Wasser' + wt.n, z(wt.v, 1) + ' °C'], lt && ['Luft' + lt.n, z(lt.v, 1) + ' °C'], rf && ['Feuchte' + rf.n, z(rf.v, 0) + ' %'], pp && ['Licht' + pp.n, z(pp.v, 0) + ' PPFD']].filter(Boolean);
    const kopf = [k.growTag > 0 ? `Grow-Tag ${k.growTag}` : '', k.blueteTag > 0 ? `Blütetag ${k.blueteTag}` : ''].filter(Boolean);
    const m = { da: { datum: true, tag: true, werte: false, klima: klima.length > 0, wasser: false, mengen: mengen.length > 0 || [...gruppen.values()].some(g => g.mittel && !g.luecke), tun: tunAlle.length > 0 }, tunAlle,
      datum: an('datum') ? `${tagText(k.von)} bis ${tagText(k.bis)}` : '', titel: an('tag') ? kopf.join(' · ') : '', phase: an('tag') ? k.phase || '' : '',
      ec: wert('ec', k.ecText, k.ecBand), ph: wert('ph', v => z(v, 1), k.phBand), ecEinheit: k.ecEinheit, klima: an('klima') ? klima : [], wasser: an('wasser') ? wasser : '', mengen: an('mengen') ? mengen : [],
      tun: an('tun') ? tunAlle.filter(t => !(k.ohne || []).includes(t.id)) : [], satz: String(k.satz || '').replace(/\s+/g, ' ').trim().slice(0, SATZ_MAX), tage: [0, 1, 2, 3, 4, 5, 6].map(n => WOTAG[(ausTag(k.von).getDay() + n) % 7]) };
    m.da.werte = !!(m.ec || m.ph); if (!an('werte')) m.ec = m.ph = null;
    // Ein leeres Tagebuch ist kein Fehler. Sind nur Teile abgewählt, steht dort nichts Falsches.
    m.ruhig = !m.da.werte && !m.da.klima && !m.da.tun; if (m.ruhig) m.wasser = ''; else m.da.wasser = !!wasser;
    return m;
  }
  const RUHIG = 'Eine ruhige Woche, es gab nichts einzutragen.';
  const PASST = 'Die Mengen passen zu meinem Wasser. Bei anderem Wasser neu rechnen.';
  const spanne = w => w.von === w.bis ? w.letzt : `${w.von} bis ${w.bis}`;

  // stil: 'forum' = schlichter Text, 'discord' = mit Fettschrift. Bleibt weit unter den 2000 Zeichen von Discord.
  function text(m, stil) {
    const fett = s => stil === 'discord' ? `**${s}**` : s, o = [];
    o.push([fett('Wochenrückblick' + (m.datum ? ' ' + m.datum : '')), [m.titel, m.phase].filter(Boolean).join(' · ')].filter(Boolean).join('\n'));
    if (m.satz) o.push(m.satz);
    const w = [m.ph ? `- pH: ${spanne(m.ph)}${m.ph.n > 1 ? `, zuletzt ${m.ph.letzt}` : ''}` : '', m.ec ? `- EC: ${spanne(m.ec)}${m.ec.n > 1 ? `, zuletzt ${m.ec.letzt}` : ''} ${m.ecEinheit}` : ''].filter(Boolean)
      .concat(m.klima.map(([n, v]) => `- ${n}: ${v}`), m.wasser ? [`- Wasserhärte: ${m.wasser}`] : []);
    if (w.length) o.push([fett('Werte')].concat(w).join('\n'));
    if (m.mengen.length) o.push([fett('Salze und Säuren')].concat(m.mengen.map(b => [`${b.titel} (${b.tage})`].concat(b.zeilen.map(t => `- ${t.name}: ${t.je} (${t.ges})`)).join('\n')), PASST).join('\n'));
    if (m.tun.length) o.push([fett('Gemacht')].concat(m.tun.map(t => `- ${t.text} (${t.tage})`)).join('\n'));
    if (m.ruhig && !m.satz) o.push(RUHIG);
    return o.join('\n\n');
  }

  // ---------- Bild ----------
  const F = { bg: '#0E1B2A', flaeche: '#17293D', band: '#20374F', linie: '#38567A', text: '#E8F0F7', leise: '#A9BDCF', ec: '#4FD1C5', ph: '#C6A9FF' };
  const B = 1080, RAND = 56, FOTO_MIN = 608, FOTO_MAX = 900, SCHRIFT = '"Atkinson Hyperlegible", "Segoe UI", Roboto, Arial, sans-serif';
  // Zeichnet auf canvas und setzt dessen Höhe nach dem Inhalt. fotos: bis zu vier ImageBitmap, das erste groß. Es entsteht ein neues Bild aus Bildpunkten,
  // Standort und Kameradaten des Fotos können deshalb nicht mitkommen.
  function zeichnen(canvas, m, fotos) {
    const foto = (fotos || [])[0], rest = (fotos || []).slice(1, FOTOS_MAX), c = canvas.getContext('2d'), breit = B - 2 * RAND, bloecke = [];
    const schrift = (g, dick) => { c.font = `${dick ? 700 : 400} ${g}px ${SCHRIFT}`; };
    const umbruch = (s, b) => {
      const o = []; let zeile = '';
      for (let wort of s.split(' ')) {
        while (c.measureText(wort).width > b) { // ein Wort breiter als das Bild, zum Beispiel eine Adresse
          let n = wort.length; while (n > 1 && c.measureText(wort.slice(0, n)).width > b) n--;
          if (zeile) { o.push(zeile); zeile = ''; } o.push(wort.slice(0, n)); wort = wort.slice(n);
        }
        const neu = zeile ? zeile + ' ' + wort : wort; if (c.measureText(neu).width > b) { o.push(zeile); zeile = wort; } else zeile = neu;
      }
      if (zeile) o.push(zeile); return o;
    };
    const schreib = (s, x, y, g, farbe, dick, rechts) => { schrift(g, dick); c.fillStyle = farbe; c.textAlign = rechts ? 'right' : 'left'; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); };
    const absatz = (s, g, farbe, dick, abstand) => { schrift(g, dick); const l = umbruch(s, breit), zh = Math.round(g * 1.32); bloecke.push([l.length * zh + abstand, y => l.forEach((t, n) => schreib(t, RAND, y + n * zh + g, g, farbe, dick))]); };
    const kasten = (x, y, b, h, r, farbe) => { c.fillStyle = farbe; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + b, y, x + b, y + h, r); c.arcTo(x + b, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + b, y, r); c.closePath(); c.fill(); };

    if (foto) {
      const h = Math.round(Math.max(FOTO_MIN, Math.min(FOTO_MAX, B * foto.height / foto.width)));
      // Auf die Fläche zuschneiden, Mitte bleibt
      const male = (f, x, y, br, ho) => { const s = Math.max(br / f.width, ho / f.height), b = br / s, hh = ho / s; c.drawImage(f, (f.width - b) / 2, (f.height - hh) / 2, b, hh, x, y, br, ho); };
      const L = 8, rb = rest.length ? (B - L * (rest.length - 1)) / rest.length : 0, rh = [0, FOTO_MIN, 480, 354][rest.length];
      bloecke.push([h + (rest.length ? L : 44), () => male(foto, 0, 0, B, h)]);
      if (rest.length) bloecke.push([rh + 44, y => rest.forEach((f, n) => male(f, n * (rb + L), y, rb, rh))]);
    } else bloecke.push([RAND, () => {}]);
    absatz('Wochenrückblick' + (m.datum ? ' · ' + m.datum : ''), 32, F.leise, false, 8);
    if (m.titel || m.phase) absatz(m.titel || m.phase, 64, F.text, true, m.titel && m.phase ? 2 : 26);
    if (m.titel && m.phase) absatz(m.phase, 40, F.text, false, 30);
    if (m.satz) absatz(m.satz, 38, F.text, false, 30);

    const werte = [m.ph ? ['pH', m.ph, F.ph, '', 0.3] : 0, m.ec ? ['EC', m.ec, F.ec, m.ecEinheit, 0.15] : 0].filter(Boolean);
    if (werte.length) bloecke.push([416 + 36, y => werte.forEach(([name, w, farbe, einheit, luft], n) => {
      const b = werte.length === 2 ? (breit - 24) / 2 : breit, x = RAND + n * (b + 24), kx = x + 32, kb = b - 64, ky = y + 180, kh = 130;
      kasten(x, y, b, 416, 28, F.flaeche);
      c.fillStyle = farbe; c.beginPath(); c.arc(kx + 9, y + 47, 9, 0, 7); c.fill();
      schreib(name + (einheit ? ' ' + einheit : ''), kx + 30, y + 58, 32, F.leise);
      schreib(w.letzt, kx, y + 134, 68, F.text, true);
      if (w.n > 1) { schrift(68, true); const ab = kx + c.measureText(w.letzt).width + 20; if (w.von !== w.bis) { schrift(28); const t = spanne(w); if (ab + c.measureText(t).width <= kx + kb) schreib(t, kx + kb, y + 134, 28, F.leise, false, true); } }
      const alle = w.punkte.map(p => p.v).concat(w.band || []), mitte = (Math.min(...alle) + Math.max(...alle)) / 2, halb = Math.max((Math.max(...alle) - Math.min(...alle)) / 2, luft) * 1.15;
      const py = v => ky + kh / 2 - (v - mitte) / halb * kh / 2, px = t => kx + 10 + t / 7 * (kb - 20);
      if (w.band) { c.fillStyle = F.band; c.fillRect(kx, py(w.band[1]), kb, py(w.band[0]) - py(w.band[1])); }
      c.strokeStyle = farbe; c.lineWidth = 5; c.lineJoin = c.lineCap = 'round'; c.beginPath(); w.punkte.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](px(p.t), py(p.v))); c.stroke();
      w.punkte.forEach((p, k) => { const letzter = k === w.punkte.length - 1; if (w.n > 14 && !letzter) return; c.fillStyle = F.flaeche; c.beginPath(); c.arc(px(p.t), py(p.v), letzter ? 13 : 10, 0, 7); c.fill(); c.fillStyle = farbe; c.beginPath(); c.arc(px(p.t), py(p.v), letzter ? 10 : 7, 0, 7); c.fill(); });
      m.tage.forEach((t, k) => { schrift(24); c.fillStyle = F.leise; c.textAlign = 'center'; c.fillText(t, px(k + 0.5), ky + kh + 38); });
      if (w.band) { kasten(kx, y + 375, 22, 16, 4, F.band); schreib('Ziel ' + w.bandText, kx + 34, y + 392, 24, F.leise); }
    })]);
    if (m.klima.length) bloecke.push([112 + 36, y => { const b = (breit - 24 * (m.klima.length - 1)) / m.klima.length; m.klima.forEach(([n, v], k) => { const x = RAND + k * (b + 24); kasten(x, y, b, 112, 22, F.flaeche); schreib(n, x + 22, y + 42, 26, F.leise); schreib(v, x + 22, y + 88, 36, F.text, true); }); }]);
    if (m.wasser) absatz('Wasserhärte: ' + m.wasser, 30, F.leise, false, 30);
    if (m.mengen.length) {
      absatz('Salze und Säuren', 40, F.text, true, 14);
      const rechts = B - RAND - 28, mitte = rechts - 190, links = RAND + 28;
      for (const b of m.mengen) {
        schrift(32, true); const titel = umbruch(b.titel, breit - 56 - 130); schrift(30);
        const zeilen = b.zeilen.map(t => ({ t, l: umbruch(t.name, mitte - 190 - links) })), oben = 26 + titel.length * 42 + 12, h = oben + zeilen.reduce((a, q) => a + q.l.length * 40 + 8, 0) + 20;
        bloecke.push([h + 18, y => {
          kasten(RAND, y, breit, h, 22, F.flaeche); titel.forEach((s, n) => schreib(s, links, y + 26 + n * 42 + 30, 32, F.text, true));
          schrift(28); const e = umbruch(b.tage, 130); schreib(e.length > 1 ? b.tage.split(', ')[0] + ' bis ' + b.tage.split(', ').pop() : b.tage, rechts, y + 56, 28, F.leise, false, true);
          let yy = y + oben; for (const { t, l } of zeilen) { l.forEach((s, n) => schreib(s, links, yy + n * 40 + 30, 30, F.text)); schreib(t.je, mitte, yy + 30, 30, F.text, true, true); schreib(t.ges, rechts, yy + 30, 28, F.leise, false, true); yy += l.length * 40 + 8; }
        }]);
      }
      absatz(PASST, 26, F.leise, false, 34);
    }
    if (m.tun.length) {
      absatz('Gemacht', 40, F.text, true, 10); schrift(34);
      for (const t of m.tun) { schrift(34); const l = umbruch(t.text, breit - 250); bloecke.push([l.length * 46 + 10, y => { c.fillStyle = F.leise; c.beginPath(); c.arc(RAND + 8, y + 23, 6, 0, 7); c.fill(); l.forEach((s, n) => schreib(s, RAND + 34, y + n * 46 + 34, 34, F.text)); schrift(28); const e = umbruch(t.tage, 190); schreib(e.length > 1 ? t.tage.split(', ')[0] + ' bis ' + t.tage.split(', ').pop() : t.tage, B - RAND, y + 34, 28, F.leise, false, true); }]); }
      bloecke.push([20, () => {}]);
    }
    if (m.ruhig && !m.satz) absatz(RUHIG, 38, F.text, false, 30);
    bloecke.push([70, y => schreib('HydroLotse', B - RAND, y + 28, 26, F.leise, false, true)]);

    const hoehe = Math.round(bloecke.reduce((a, b) => a + b[0], 0));
    canvas.width = B; canvas.height = hoehe; // löscht das Bild, erst danach wird gezeichnet
    c.fillStyle = F.bg; c.fillRect(0, 0, B, hoehe);
    let y = 0; for (const [h, malen] of bloecke) { malen(y); y += h; }
    return hoehe;
  }
  return { TEILE, SATZ_MAX, FOTOS_MAX, RUHIG, SAEUREN, ausSauber, mixSauber, sammeln, text, zeichnen };
})();
if (typeof window !== 'undefined') window.TankPilotWochenblick = WOCHENBLICK;
if (typeof module !== 'undefined') module.exports = WOCHENBLICK;
