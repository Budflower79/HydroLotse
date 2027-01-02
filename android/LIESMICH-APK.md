# HydroLotse als APK bauen

Voraussetzung: Android Studio ist installiert (bringt Java und das Android SDK mit).

```sh
cd android
node tools/schluessel-anlegen.js   # nur einmal: Signaturschlüssel anlegen
node tools/apk-bauen.js            # signierte APK zum Weitergeben
```

Ohne eigenen Schlüssel geht `node tools/apk-bauen.js debug`. Diese Fassung ist eine eigene App neben der normalen.

Die Datei liegt danach unter `android/app/build/outputs/apk/release/hydrolotse-<Fassung>.apk`.

`tankpilot-release.jks` und `keystore.properties` gut sichern und nie hochladen. Ohne sie lässt sich kein Update bauen, das sich über die installierte App legen lässt.

Eine APK mit deinem eigenen Schlüssel lässt sich nicht über die App aus den Releases legen. Ändere vor dem Weitergeben die `applicationId` in `app/build.gradle.kts`, damit beide nebeneinander laufen.
