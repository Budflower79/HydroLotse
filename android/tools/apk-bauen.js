// Baut die APK zum Weitergeben.
//
// Aufruf (aus dem Ordner android):
//   node tools/apk-bauen.js            → Release-APK (signiert, zum Weitergeben)
//   node tools/apk-bauen.js debug      → Debug-APK (für den Test am eigenen Handy)
//
// Voraussetzung: Java im Pfad (das JDK von Android Studio) und ANDROID_HOME gesetzt.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ANDROID = path.join(__dirname, '..');
const WURZEL = path.join(ANDROID, '..');
const modus = process.argv[2] === 'debug' ? 'debug' : 'release';
const aufgabe = modus === 'debug' ? ':app:assembleDebug' : ':app:assembleRelease';

// Die Fassung steht in index.html. Der Dateiname der APK soll sie sagen, sonst ist hinterher
// nicht mehr zu erkennen, welche Fassung man in der Hand hält (der Größen-Suffix verrät es nicht).
function fassungLesen() {
  const datei = path.join(WURZEL, 'index.html');
  if (!fs.existsSync(datei)) return null;
  const treffer = fs.readFileSync(datei, 'utf8').match(/APP_VERSION\s*=\s*'([0-9.]+)'/);
  return treffer ? treffer[1] : null;
}

// Das JDK von Android Studio, falls JAVA_HOME nicht gesetzt ist.
const studioJdk = 'C:\\Program Files\\Android\\Android Studio\\jbr';
const umgebung = Object.assign({}, process.env);
if (!umgebung.JAVA_HOME && fs.existsSync(studioJdk)) umgebung.JAVA_HOME = studioJdk;
if (!umgebung.ANDROID_HOME && !umgebung.ANDROID_SDK_ROOT) {
  umgebung.ANDROID_HOME = path.join(process.env.LOCALAPPDATA || '', 'Android', 'Sdk');
}

if (modus === 'release' && !fs.existsSync(path.join(ANDROID, 'keystore.properties'))) {
  console.error('Es gibt noch keinen Signaturschlüssel. Bitte zuerst ausführen: node tools/schluessel-anlegen.js');
  process.exit(1);
}

console.log(`Baue die ${modus}-APK …`);

try {
  // Relativ zum Ordner android aufrufen: Mit shell: true zerlegt Windows einen vollen Pfad an jedem Leerzeichen

  execFileSync('.\\gradlew.bat', [aufgabe, '--console=plain'], {
    cwd: ANDROID,
    env: umgebung,
    stdio: 'inherit',
    shell: true,
  });
} catch (e) {
  console.error('\nDer Build ist fehlgeschlagen. Die Meldungen stehen oben.');
  process.exit(1);
}

const apk = path.join(ANDROID, 'app', 'build', 'outputs', 'apk', modus, `app-${modus}.apk`);
if (!fs.existsSync(apk)) {
  console.error(`Die APK wurde nicht gefunden: ${apk}`);
  process.exit(1);
}

const groesse = (fs.statSync(apk).size / (1024 * 1024)).toFixed(2);
console.log(`\nFertig: ${apk}`);
console.log(`Groesse: ${groesse} MB`);

if (modus === 'release') {
  // Neben die APK legen, damit die Datei zum Weitergeben einen sprechenden Namen hat.
  // Der Name nennt die Fassung, z. B. hydrolotse-1.19.0.apk
  const fassung = fassungLesen();
  const ziel = path.join(ANDROID, 'app', 'build', 'outputs', 'apk', 'release', fassung ? `hydrolotse-${fassung}.apk` : `hydrolotse-${groesse}mb.apk`);
  fs.copyFileSync(apk, ziel);
  console.log(`Zum Weitergeben: ${ziel}`);
  if (!fassung) console.log('Hinweis: Die Fassung stand nicht in index.html – daher der Größen-Suffix im Namen.');
} else {
  console.log('Hinweis: Die Debug-APK hat die Endung .debug im Namen und ist eine andere App.');
  console.log('Zum Testen beide nicht nebeneinander installieren.');
}
