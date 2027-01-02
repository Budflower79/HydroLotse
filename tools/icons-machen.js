// Erzeugt die Icon-Dateien für die Mipmap-Ordner aus den vorhandenen PNGs der Web-App.
// Läuft ohne Fremdbibliotheken: PNG lesen, skalieren, PNG schreiben (zlib steckt in Node).
// Aufruf: node tools/icons-machen.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const WURZEL = path.join(__dirname, '..');
const ZIEL = path.join(WURZEL, 'android', 'app', 'src', 'main', 'res');

// ---------- PNG lesen ----------

function pngLesen(datei) {
  const buf = fs.readFileSync(datei);
  if (buf.readUInt32BE(0) !== 0x89504e47) throw new Error('kein PNG: ' + datei);
  let pos = 8, ihdr = null, plte = null, idat = [];
  while (pos < buf.length) {
    const len = buf.readUInt32BE(pos);
    const typ = buf.toString('ascii', pos + 4, pos + 8);
    const daten = buf.subarray(pos + 8, pos + 8 + len);
    if (typ === 'IHDR') {
      ihdr = {
        breite: daten.readUInt32BE(0), hoehe: daten.readUInt32BE(4),
        bitTiefe: daten[8], farbTyp: daten[9], verlauf: daten[12],
      };
    } else if (typ === 'PLTE') plte = Buffer.from(daten);
    else if (typ === 'IDAT') idat.push(Buffer.from(daten));
    pos += 12 + len;
  }
  if (ihdr.bitTiefe !== 8) throw new Error('nur 8 Bit unterstützt: ' + datei);
  const roh = zlib.inflateSync(Buffer.concat(idat));
  const farben = ihdr.farbTyp === 3 ? 1 : (ihdr.farbTyp === 2 ? 3 : (ihdr.farbTyp === 6 ? 4 : 0));
  if (!farben) throw new Error('Farbtyp ' + ihdr.farbTyp + ' nicht unterstützt');

  // Filter je Zeile zurückrechnen
  const bpp = farben;
  const breite = ihdr.breite, hoehe = ihdr.hoehe;
  const zeilen = Buffer.alloc(breite * hoehe * bpp);
  let p = 0;
  for (let y = 0; y < hoehe; y++) {
    const filter = roh[p++];
    const zeile = roh.subarray(p, p + breite * bpp); p += breite * bpp;
    const ziel = zeilen.subarray(y * breite * bpp, (y + 1) * breite * bpp);
    const vorher = y > 0 ? zeilen.subarray((y - 1) * breite * bpp, y * breite * bpp) : null;
    for (let x = 0; x < zeile.length; x++) {
      const a = x >= bpp ? ziel[x - bpp] : 0;
      const b = vorher ? vorher[x] : 0;
      const c = (vorher && x >= bpp) ? vorher[x - bpp] : 0;
      let v = zeile[x];
      if (filter === 1) v += a;
      else if (filter === 2) v += b;
      else if (filter === 3) v += (a + b) >> 1;
      else if (filter === 4) {
        const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c);
        v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c);
      }
      ziel[x] = v & 255;
    }
  }

  // Auf RGB (und Alpha) umstellen
  const px = Buffer.alloc(breite * hoehe * 4);
  for (let i = 0; i < breite * hoehe; i++) {
    if (farben === 1) {
      const idx = zeilen[i] * 3;
      px[i * 4] = plte[idx]; px[i * 4 + 1] = plte[idx + 1]; px[i * 4 + 2] = plte[idx + 2]; px[i * 4 + 3] = 255;
    } else if (farben === 3) {
      px[i * 4] = zeilen[i * 3]; px[i * 4 + 1] = zeilen[i * 3 + 1]; px[i * 4 + 2] = zeilen[i * 3 + 2]; px[i * 4 + 3] = 255;
    } else {
      px[i * 4] = zeilen[i * 4]; px[i * 4 + 1] = zeilen[i * 4 + 1]; px[i * 4 + 2] = zeilen[i * 4 + 2]; px[i * 4 + 3] = zeilen[i * 4 + 3];
    }
  }
  return { breite, hoehe, px };
}

// ---------- PNG schreiben ----------

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(typ, daten) {
  const laenge = Buffer.alloc(4); laenge.writeUInt32BE(daten.length);
  const koerper = Buffer.concat([Buffer.from(typ, 'ascii'), daten]);
  const pruef = Buffer.alloc(4); pruef.writeUInt32BE(crc32(koerper));
  return Buffer.concat([laenge, koerper, pruef]);
}

function pngSchreiben(datei, breite, hoehe, px) {
  const roh = Buffer.alloc(hoehe * (breite * 3 + 1));
  for (let y = 0; y < hoehe; y++) {
    roh[y * (breite * 3 + 1)] = 0; // Filter: keine
    for (let x = 0; x < breite; x++) {
      const q = (y * breite + x) * 4, z = y * (breite * 3 + 1) + 1 + x * 3;
      roh[z] = px[q]; roh[z + 1] = px[q + 1]; roh[z + 2] = px[q + 2];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(breite, 0); ihdr.writeUInt32BE(hoehe, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const daten = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(roh, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.mkdirSync(path.dirname(datei), { recursive: true });
  fs.writeFileSync(datei, daten);
}

// ---------- Skalieren ----------

function skalieren(quelle, zielBreite, zielHoehe) {
  const { breite, hoehe, px } = quelle;
  const ziel = Buffer.alloc(zielBreite * zielHoehe * 4);
  for (let y = 0; y < zielHoehe; y++) {
    const sy = Math.min(hoehe - 1, Math.floor(y * hoehe / zielHoehe));
    for (let x = 0; x < zielBreite; x++) {
      const sx = Math.min(breite - 1, Math.floor(x * breite / zielBreite));
      const q = (sy * breite + sx) * 4, z = (y * zielBreite + x) * 4;
      ziel[z] = px[q]; ziel[z + 1] = px[q + 1]; ziel[z + 2] = px[q + 2]; ziel[z + 3] = px[q + 3];
    }
  }
  return { breite: zielBreite, hoehe: zielHoehe, px: ziel };
}

// ---------- Icon mit Hintergrund hinterlegen (adaptive Icon) ----------

function hinterlegen(quelle, hintergrund) {
  const ziel = Buffer.alloc(quelle.breite * quelle.hoehe * 4);
  for (let i = 0; i < quelle.breite * quelle.hoehe; i++) {
    const a = quelle.px[i * 4 + 3] / 255;
    ziel[i * 4] = Math.round(quelle.px[i * 4] * a + hintergrund[0] * (1 - a));
    ziel[i * 4 + 1] = Math.round(quelle.px[i * 4 + 1] * a + hintergrund[1] * (1 - a));
    ziel[i * 4 + 2] = Math.round(quelle.px[i * 4 + 2] * a + hintergrund[2] * (1 - a));
    ziel[i * 4 + 3] = 255;
  }
  return { breite: quelle.breite, hoehe: quelle.hoehe, px: ziel };
}

// ---------- Ausführen ----------

const normal = pngLesen(path.join(WURZEL, 'icon-512.png'));
const maskable = pngLesen(path.join(WURZEL, 'icon-maskable-512.png'));
const HINTERGRUND = [11, 23, 21]; // #0B1715

// Klassische Icons: quadratisch auf die Größen der Dichteordner.
const DICHTEN = [
  ['mipmap-mdpi', 48], ['mipmap-hdpi', 72], ['mipmap-xhdpi', 96],
  ['mipmap-xxhdpi', 144], ['mipmap-xxxhdpi', 192],
];
for (const [ordner, groesse] of DICHTEN) {
  const klein = skalieren(normal, groesse, groesse);
  pngSchreiben(path.join(ZIEL, ordner, 'ic_launcher.png'), klein.breite, klein.hoehe, klein.px);
  pngSchreiben(path.join(ZIEL, ordner, 'ic_launcher_round.png'), klein.breite, klein.hoehe, klein.px);
  console.log(ordner + '/ic_launcher.png  ' + groesse + 'x' + groesse);
}

// Adaptive Icons: Vordergrund mit transparentem Rand, damit der Zuschnitt nichts abschneidet.
const VORDERRAND = 0.66; // Anteil der Fläche, die das Logo einnimmt
for (const [ordner, groesse] of DICHTEN) {
  const innen = Math.round(groesse * VORDERRAND);
  const logo = skalieren(maskable, innen, innen);
  const rand = Math.round((groesse - innen) / 2);
  const px = Buffer.alloc(groesse * groesse * 4);
  for (let y = 0; y < groesse; y++) {
    for (let x = 0; x < groesse; x++) {
      const z = (y * groesse + x) * 4;
      const q = ((y - rand) * innen + (x - rand)) * 4;
      const drin = y >= rand && y < rand + innen && x >= rand && x < rand + innen;
      px[z] = drin ? logo.px[q] : 0;
      px[z + 1] = drin ? logo.px[q + 1] : 0;
      px[z + 2] = drin ? logo.px[q + 2] : 0;
      px[z + 3] = drin ? logo.px[q + 3] : 0;
    }
  }
  pngSchreiben(path.join(ZIEL, ordner, 'ic_launcher_vordergrund.png'), groesse, groesse, px);
  console.log(ordner + '/ic_launcher_vordergrund.png  ' + groesse + 'x' + groesse);
}

console.log('Fertig. Icons liegen unter ' + ZIEL);
