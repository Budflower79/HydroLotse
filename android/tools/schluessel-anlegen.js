// Legt einmalig den Signaturschlüssel für TankPilot an.
// Aufruf (aus dem Ordner android): node tools/schluessel-anlegen.js
// Das Kennwort wird zufällig erzeugt und steht nur in keystore.properties auf diesem Rechner.
const { execFileSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ANDROID = path.join(__dirname, '..');
const JKS = path.join(ANDROID, 'tankpilot-release.jks');
const PROPS = path.join(ANDROID, 'keystore.properties');

if (fs.existsSync(JKS) || fs.existsSync(PROPS)) {
  console.error('Es gibt schon einen Schlüssel. Es wurde nichts geändert.');
  process.exit(1);
}

const studio = 'C:\\Program Files\\Android\\Android Studio\\jbr\\bin\\keytool.exe';
const ausHome = process.env.JAVA_HOME && path.join(process.env.JAVA_HOME, 'bin', process.platform === 'win32' ? 'keytool.exe' : 'keytool');
const keytool = [ausHome, studio].find(p => p && fs.existsSync(p)) || 'keytool';
const kennwort = crypto.randomBytes(24).toString('hex');

try {
  execFileSync(keytool, ['-genkeypair', '-keystore', JKS, '-storetype', 'PKCS12', '-alias', 'tankpilot', '-keyalg', 'RSA', '-keysize', '4096',
    '-validity', '10950', '-dname', 'CN=TankPilot', '-storepass:env', 'TP_KENNWORT', '-keypass:env', 'TP_KENNWORT'],
  { env: Object.assign({}, process.env, { TP_KENNWORT: kennwort }), stdio: 'inherit' });
} catch (e) {
  console.error('Der Schlüssel konnte nicht angelegt werden. Die Meldung steht oben.');
  process.exit(1);
}
fs.writeFileSync(PROPS, `storeFile=tankpilot-release.jks\nstorePassword=${kennwort}\nkeyAlias=tankpilot\nkeyPassword=${kennwort}\n`);
console.log('Fertig. Bitte beide Dateien an einem zweiten Ort sichern und nie hochladen:');
console.log('  ' + JKS + '\n  ' + PROPS);
