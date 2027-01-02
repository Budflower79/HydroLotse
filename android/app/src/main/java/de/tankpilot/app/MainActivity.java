package de.tankpilot.app;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.ConsoleMessage;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

/**
 * Hülle um die Web-App: Die Datei index.html liegt im Assets-Ordner und wird geladen.
 * Der Service Worker bleibt in der Web-Version; in der APK bringt das Bundle alles mit.
 */
public class MainActivity extends AppCompatActivity {

    private static final String START_URL = "file:///android_asset/web/index.html";
    private static final String JS_BRUECKE = "AndroidBruecke";
    // Zweite Kopie der Daten im privaten Ordner der App. Die Sicherungsregeln (res/xml) schließen ihn ein.
    private static final String ZUSTAND_DATEI = "tankdaten.json";
    private static final String BEOBACHTUNG_DATEI = "beobachtung.json";
    private static final Object KOPIE_SPERRE = new Object();

    private WebView web;
    private ValueCallback<Uri[]> dateiWahl;
    private boolean kameraGewuenscht;
    private File kameraDatei;

    @Override
    protected void onCreate(Bundle bund) {
        super.onCreate(bund);
        setContentView(R.layout.activity_main);

        web = findViewById(R.id.webview);
        zielMerken(getIntent());
        webSetup();

        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                web.evaluateJavascript(
                        "!!(window.TankPilotApp && window.TankPilotApp.zurueck && window.TankPilotApp.zurueck())",
                        wert -> {
                            if (!"true".equals(wert)) {
                                setEnabled(false);
                                getOnBackPressedDispatcher().onBackPressed();
                            }
                        });
            }
        });
    }

    // ---------- Erinnerungen ----------

    // Kam der Start über eine Meldung, holt sich die Seite das Ziel beim Laden ab.
    private volatile String startZiel = "";
    private static final int ANFRAGE_MELDUNGEN = 7;

    private void zielMerken(Intent intent) {
        String ziel = intent == null ? null : intent.getStringExtra(Erinnerung.ZIEL);
        startZiel = ziel == null ? "" : ziel;
        // Nach dem Drehen oder Wiederherstellen nicht noch einmal springen
        if (ziel != null) intent.removeExtra(Erinnerung.ZIEL);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        zielMerken(intent);
        if (startZiel.isEmpty()) return;
        startZiel = "";
        web.evaluateJavascript("window.TankPilotApp && window.TankPilotApp.zeigeAufgaben && window.TankPilotApp.zeigeAufgaben()", null);
    }

    private void meldungenErlauben() {
        // Ab Android 13 fragt das System. Lehnt man ab, kommt die Frage irgendwann nicht mehr; dann helfen nur die Einstellungen.
        if (Build.VERSION.SDK_INT >= 33
                && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, ANFRAGE_MELDUNGEN);
            return;
        }
        meldungsEinstellungen();
    }

    private void meldungsEinstellungen() {
        try {
            startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName()));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Bitte in den Android-Einstellungen erlauben", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] rechte, int[] ergebnis) {
        super.onRequestPermissionsResult(code, rechte, ergebnis);
        if (code != ANFRAGE_MELDUNGEN) return;
        boolean ja = ergebnis.length > 0 && ergebnis[0] == PackageManager.PERMISSION_GRANTED;
        // Endgültig abgelehnt: Das System zeigt keine Frage mehr, also gleich die Einstellungen öffnen
        if (!ja && ergebnis.length > 0 && Build.VERSION.SDK_INT >= 33
                && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS)) meldungsEinstellungen();
        web.evaluateJavascript("window.TankPilotApp && window.TankPilotApp.erinnerungAntwort && window.TankPilotApp.erinnerungAntwort()", null);
    }

    private void webSetup() {
        WebSettings einstellungen = web.getSettings();
        einstellungen.setJavaScriptEnabled(true);
        einstellungen.setDomStorageEnabled(true);
        einstellungen.setDatabaseEnabled(true);
        einstellungen.setAllowFileAccess(true);
        einstellungen.setAllowContentAccess(true);
        einstellungen.setAllowFileAccessFromFileURLs(true);
        einstellungen.setAllowUniversalAccessFromFileURLs(true);
        einstellungen.setLoadWithOverviewMode(true);
        einstellungen.setUseWideViewPort(true);
        einstellungen.setBuiltInZoomControls(false);
        einstellungen.setSupportZoom(false);
        einstellungen.setMediaPlaybackRequiresUserGesture(false);
        einstellungen.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);

        CookieManager.getInstance().setAcceptCookie(true);

        if (BuildConfig.DEBUG) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        web.setWebViewClient(new WebViewClient() {
            // Brücke (android-bridge.js) einfügen, sobald die Seite wirklich geladen ist (seit 1.12.0).
            // Vorher geschah das fest nach 400 ms: War die Seite bei langsamem Start noch nicht so weit, landete
            // die Brücke auf der leeren Seite davor, und „Sicherung speichern“ legte trotz Erfolgsmeldung keine Datei an.
            // onPageFinished kann mehrfach kommen, deshalb merkt sich die Seite, dass die Brücke schon da ist.
            @Override
            public void onPageFinished(WebView sicht, String url) {
                sicht.evaluateJavascript(
                        "(function(){if(window.brueckeGeladen)return 0;window.brueckeGeladen=true;"
                                + "var s=document.createElement('script');s.src='android-bridge.js';"
                                + "(document.head||document.documentElement).appendChild(s);return 1;})()", null);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView sicht, WebResourceRequest anfrage) {
                Uri uri = anfrage.getUrl();
                if (uri == null) return false;
                if ("file".equals(uri.getScheme())) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (ActivityNotFoundException e) {
                }
                return true;
            }
        });

        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onJsConfirm(WebView sicht, String meldung, String titel,
                                        android.webkit.JsResult ergebnis) {
                new androidx.appcompat.app.AlertDialog.Builder(MainActivity.this)
                        .setTitle(titel == null ? "Bitte bestätigen" : titel)
                        .setMessage(meldung)
                        .setPositiveButton("Ja", (d, w) -> ergebnis.confirm())
                        .setNegativeButton("Nein", (d, w) -> ergebnis.cancel())
                        .setOnCancelListener(d -> ergebnis.cancel())
                        .show();
                return true;
            }

            @Override
            public boolean onJsAlert(WebView sicht, String meldung, String titel,
                                      android.webkit.JsResult ergebnis) {
                new androidx.appcompat.app.AlertDialog.Builder(MainActivity.this)
                        .setTitle(titel == null ? "Hinweis" : titel)
                        .setMessage(meldung)
                        .setPositiveButton("OK", (d, w) -> ergebnis.confirm())
                        .show();
                return true;
            }

            @Override
            public void onPermissionRequest(final PermissionRequest anfrage) {
                anfrage.deny();
            }

            @Override
            public boolean onShowFileChooser(WebView sicht, ValueCallback<Uri[]> wert,
                                             FileChooserParams params) {
                if (dateiWahl != null) dateiWahl.onReceiveValue(null);
                dateiWahl = wert;
                String[] arten = params != null ? params.getAcceptTypes() : null;
                gewaehlteArt = arten != null && arten.length > 0 ? String.join(",", arten) : "";
                kameraGewuenscht = params != null && params.isCaptureEnabled()
                        && (gewaehlteArt.isEmpty() || gewaehlteArt.contains("image"));
                return dateiWahlStarten();
            }

            @Override
            public boolean onConsoleMessage(ConsoleMessage nachricht) {
                android.util.Log.d("TankPilotWeb", nachricht.message()
                        + " (" + nachricht.sourceId() + ":" + nachricht.lineNumber() + ")");
                return true;
            }
        });

        web.addJavascriptInterface(new Bruecke(), JS_BRUECKE);

        web.setDownloadListener((url, benutzeragent, disposition, mimetyp, laenge) -> {
            Toast.makeText(this, "Wird gespeichert …", Toast.LENGTH_SHORT).show();
        });

        web.loadUrl(START_URL);
    }


    private String gewaehlteArt = "";

    /**
     * Die Systemkamera starten. Sie schreibt das Foto in eine Datei im Cache der App, die über einen
     * FileProvider freigegeben wird. Die App braucht dafür keine CAMERA-Berechtigung.
     * Klappt der Start nicht (keine Kamera-App, Fehler), meldet die Methode false und die Dateiauswahl übernimmt.
     */
    private boolean kameraStarten() {
        try {
            File ordner = new File(getCacheDir(), "gewahlt");
            if (!ordner.exists() && !ordner.mkdirs()) return false;
            kameraDatei = new File(ordner, "kamera-" + System.currentTimeMillis() + ".jpg");
            Uri ziel = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", kameraDatei);
            Intent intent = new Intent(MediaStore.ACTION_IMAGE_CAPTURE);
            intent.putExtra(MediaStore.EXTRA_OUTPUT, ziel);
            intent.setClipData(ClipData.newRawUri("", ziel));
            intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivityForResult(intent, 1);
            return true;
        } catch (Exception e) {
            kameraDatei = null;
            return false;
        }
    }

    private boolean dateiWahlStarten() {
        if (kameraGewuenscht && kameraStarten()) return true;
        Intent intent = new Intent(Intent.ACTION_GET_CONTENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        if (gewaehlteArt.contains("json")) {
            intent.setType("*/*");
        } else if (gewaehlteArt.isEmpty() || gewaehlteArt.contains("image")) {
            intent.setType("image/*");
        } else {
            intent.setType("*/*");
        }
        intent.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
        try {
            startActivityForResult(Intent.createChooser(intent, "Datei wählen"), 0);
            return true;
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "Keine Dateiauswahl verfügbar", Toast.LENGTH_LONG).show();
            return false;
        }
    }

    @Override
    protected void onActivityResult(int anfrageCode, int ergebnisCode, Intent daten) {
        super.onActivityResult(anfrageCode, ergebnisCode, daten);
        if (anfrageCode == 1) {
            File foto = kameraDatei; kameraDatei = null;
            if (dateiWahl != null) { dateiWahl.onReceiveValue(null); dateiWahl = null; }
            if (foto == null) return;
            if (ergebnisCode != RESULT_OK || !foto.exists() || foto.length() == 0) { foto.delete(); return; }
            pfadAnDieSeite(Uri.fromFile(foto).toString(), "fotosAusPfaden");
            return;
        }
        if (anfrageCode != 0 || dateiWahl == null) return;
        dateiWahl.onReceiveValue(null);
        dateiWahl = null;
        if (ergebnisCode != RESULT_OK || daten == null) return;
        Uri uri = daten.getData();
        if (uri == null) return;
        String pfad = uriInDenCache(uri);
        if (pfad == null) {
            Toast.makeText(this, "Datei konnte nicht gelesen werden", Toast.LENGTH_LONG).show();
            return;
        }
        if (gewaehlteArt.contains("json")) {
            pfadAnDieSeite(pfad, "dateiAusPfad");
        } else {
            pfadAnDieSeite(pfad, "fotosAusPfaden");
        }
    }

    /**
     * Die gewählte Datei in den Cache der App kopieren. Von dort kann der WebView
     * sie ohne weitere Berechtigung lesen. Ältere Dateien im Cache werden entfernt,
     * damit er nicht unbegrenzt wächst.
     */
    private String uriInDenCache(Uri uri) {
        try {
            File ordner = new File(getCacheDir(), "gewahlt");
            if (!ordner.exists() && !ordner.mkdirs()) return null;
            File[] alt = ordner.listFiles();
            if (alt != null) {
                long grenze = System.currentTimeMillis() - 3600L * 1000L;
                for (File f : alt) if (f.lastModified() < grenze) f.delete();
            }
            File datei = new File(ordner, "datei-" + System.currentTimeMillis());
            try (InputStream ein = getContentResolver().openInputStream(uri)) {
                if (ein == null) return null;
                try (OutputStream aus = new FileOutputStream(datei)) {
                    byte[] stueck = new byte[16384];
                    int n;
                    while ((n = ein.read(stueck)) > 0) aus.write(stueck, 0, n);
                }
            }
            return Uri.fromFile(datei).toString();
        } catch (Exception e) {
            return null;
        }
    }

    /**
     * Der Seite den Pfad der gewählten Datei melden. Sie holt die Datei selbst und
     * verarbeitet sie weiter (Foto oder Sicherung).
     */
    private void pfadAnDieSeite(String pfad, String funktion) {
        String arg = funktion.equals("fotosAusPfaden")
                ? "[\"" + pfad.replace("\"", "\\\"") + "\"]"
                : "\"" + pfad.replace("\"", "\\\"") + "\"";
        String aufruf = "window.TankPilotApp && window.TankPilotApp." + funktion
                + " ? window.TankPilotApp." + funktion + "(" + arg + ")"
                + ".then(function(n){console.log('Uebergabe: '+n);}) : 0";
        web.evaluateJavascript(aufruf, wert -> { });
    }


    /**
     * Was die Web-Seite aufrufen kann. Die Seite meldet sich hier ab, wenn sie ein
     * Foto oder eine Sicherung speichern will.
     */
    public class Bruecke {
        @JavascriptInterface
        public void uebergeben(String daten) {
            if (daten == null || daten.isEmpty()) {
                Toast.makeText(MainActivity.this, "Datei konnte nicht gespeichert werden", Toast.LENGTH_LONG).show();
                return;
            }
            runOnUiThread(() -> {
                try {
                    int trenner = daten.indexOf("|NAME|");
                    String name = trenner > 0 ? daten.substring(0, trenner) : "hydrolotse-datei";
                    String inhalt = trenner > 0 ? daten.substring(trenner + "|NAME|".length()) : daten;
                    speichern(dateiNameAusDaten(name, inhalt), ausDataUrl(inhalt));
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Datei konnte nicht gespeichert werden", Toast.LENGTH_LONG).show();
                }
            });
        }

        /** Die Meldungen der nächsten Wochen: [{zeit, titel, text}]. Ersetzt die alten, eine leere Liste schaltet ab. */
        @JavascriptInterface
        public void erinnerungenSetzen(String liste) {
            Erinnerung.setzen(getApplicationContext(), liste);
        }

        @JavascriptInterface
        public String erinnerungStatus() {
            return Erinnerung.erlaubt(getApplicationContext()) ? "an" : "aus";
        }

        @JavascriptInterface
        public void erinnerungErlauben() {
            runOnUiThread(MainActivity.this::meldungenErlauben);
        }

        @JavascriptInterface
        public void erinnerungProbe() {
            Erinnerung.probe(getApplicationContext());
        }

        @JavascriptInterface
        public String startZiel() {
            String ziel = startZiel;
            startZiel = "";
            return ziel;
        }

        /**
         * Kurze Rückmeldung am Finger. Seit 1.18.1 direkt über den Vibrator (Berechtigung VIBRATE, Android fragt nicht nach):
         * Die Tipp-Vibration von Android bleibt aus, wenn sie in den Handy-Einstellungen abgeschaltet ist, etwa auf Xiaomi.
         * Als Medien-Vibration hängt sie nicht an dieser Einstellung. Abschalten geht in der App unter „Mehr“.
         */
        @JavascriptInterface
        public void haptik(String art) {
            try {
                Vibrator v = Build.VERSION.SDK_INT >= 31
                        ? ((VibratorManager) getSystemService(VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator()
                        : (Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (v == null || !v.hasVibrator()) return;
                VibrationEffect effekt = "fehler".equals(art) ? VibrationEffect.createWaveform(new long[] {0, 40, 70, 40}, -1)
                        : VibrationEffect.createOneShot("ok".equals(art) ? 45 : 25, VibrationEffect.DEFAULT_AMPLITUDE);
                if (Build.VERSION.SDK_INT >= 33) {
                    v.vibrate(effekt, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_MEDIA));
                } else {
                    v.vibrate(effekt, new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).build());
                }
            } catch (RuntimeException e) {
                android.util.Log.w("TankPilotWeb", "Vibration nicht möglich", e);
            }
        }

        @JavascriptInterface
        public void toast(String text) {
            if (text == null) return;
            runOnUiThread(() -> Toast.makeText(MainActivity.this, text, Toast.LENGTH_SHORT).show());
        }

        /** Wochenrückblick (seit 1.20.0): das Bild an die Auswahl „Teilen“ von Android geben. Die App selbst lädt nichts hoch. */
        @JavascriptInterface
        public void bildTeilen(String name, String daten) {
            try {
                Uri uri = bildInDenCache(name, ausDataUrl(daten));
                Intent senden = new Intent(Intent.ACTION_SEND);
                senden.setType("image/jpeg");
                senden.putExtra(Intent.EXTRA_STREAM, uri);
                senden.setClipData(ClipData.newRawUri("", uri));
                senden.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(Intent.createChooser(senden, "Bild teilen")));
            } catch (Exception | OutOfMemoryError e) {
                toast("Teilen fehlgeschlagen");
            }
        }

        /** Wochenrückblick: das Bild in die Galerie legen, Ordner Bilder/HydroLotse. Ab Android 10 ohne Berechtigung. */
        @JavascriptInterface
        public void bildSpeichern(String name, String daten) {
            try {
                byte[] bild = ausDataUrl(daten);
                String datei = dateiNameAusDaten(name, daten);
                if (Build.VERSION.SDK_INT >= 29) {
                    inDieGalerie(datei, bild);
                    toast("In der Galerie gespeichert");
                } else {
                    runOnUiThread(() -> speichern(datei, bild));
                }
            } catch (Exception | OutOfMemoryError e) {
                toast("Speichern fehlgeschlagen");
            }
        }

        @JavascriptInterface
        public boolean textKopieren(String text) {
            try {
                ClipboardManager ablage = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
                if (ablage == null || text == null) return false;
                ablage.setPrimaryClip(ClipData.newPlainText("Wochenrückblick", text));
                return true;
            } catch (RuntimeException e) {
                return false;
            }
        }

        /** Zweite Kopie der Tankdaten (seit 1.17.1). true nur, wenn sie wirklich auf dem Speicher liegt. */
        @JavascriptInterface
        public boolean zustandSchreiben(String json) {
            return kopieSchreiben(ZUSTAND_DATEI, json);
        }

        /** Die zweite Kopie oder "", wenn es keine lesbare gibt. */
        @JavascriptInterface
        public String zustandLesen() {
            return kopieLesen(ZUSTAND_DATEI);
        }

        /** Dasselbe für die EC-Beobachtungen. */
        @JavascriptInterface
        public boolean beobachtungSchreiben(String json) {
            return kopieSchreiben(BEOBACHTUNG_DATEI, json);
        }

        @JavascriptInterface
        public String beobachtungLesen() {
            return kopieLesen(BEOBACHTUNG_DATEI);
        }
    }

    /** Bild zum Teilen in den Cache legen. Die Bilder davor werden entfernt, wenn sie älter als eine Stunde sind. */
    private Uri bildInDenCache(String name, byte[] bild) throws java.io.IOException {
        File ordner = new File(getCacheDir(), "teilen");
        if (!ordner.exists() && !ordner.mkdirs()) throw new java.io.IOException("Ordner fehlt");
        File[] alt = ordner.listFiles();
        long grenze = System.currentTimeMillis() - 3600L * 1000L;
        if (alt != null) for (File f : alt) if (f.lastModified() < grenze) f.delete();
        File datei = new File(ordner, name.replaceAll("[^A-Za-z0-9._-]", "_"));
        try (OutputStream aus = new FileOutputStream(datei)) {
            aus.write(bild);
        }
        return FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", datei);
    }

    @androidx.annotation.RequiresApi(29)
    private void inDieGalerie(String name, byte[] bild) throws java.io.IOException {
        ContentValues werte = new ContentValues();
        werte.put(MediaStore.Images.Media.DISPLAY_NAME, name);
        werte.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
        werte.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/HydroLotse");
        werte.put(MediaStore.Images.Media.IS_PENDING, 1);
        Uri uri = getContentResolver().insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), werte);
        if (uri == null) throw new java.io.IOException("Kein Platz in der Galerie");
        try {
            try (OutputStream aus = getContentResolver().openOutputStream(uri)) {
                if (aus == null) throw new java.io.IOException("Nicht beschreibbar");
                aus.write(bild);
            }
            werte.clear();
            werte.put(MediaStore.Images.Media.IS_PENDING, 0);
            getContentResolver().update(uri, werte, null, null);
        } catch (java.io.IOException | RuntimeException e) {
            getContentResolver().delete(uri, null, null);
            throw e;
        }
    }

    /**
     * Erst eine Hilfsdatei ganz auf den Speicher schreiben, dann in einem Schritt umbenennen.
     * Bricht etwas ab, bleibt die alte Datei unberührt. Wirft nie, meldet Fehler mit false.
     */
    private boolean kopieSchreiben(String name, String text) {
        if (text == null || text.trim().isEmpty()) return false;
        synchronized (KOPIE_SPERRE) {
            File hilfe = null;
            try {
                File ziel = new File(getFilesDir(), name);
                hilfe = new File(getFilesDir(), name + ".neu");
                try (FileOutputStream aus = new FileOutputStream(hilfe)) {
                    aus.write(text.getBytes(StandardCharsets.UTF_8));
                    aus.flush();
                    aus.getFD().sync();
                }
                Files.move(hilfe.toPath(), ziel.toPath(),
                        StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
                return true;
            } catch (Exception | OutOfMemoryError e) {
                android.util.Log.w("TankPilotWeb", "Kopie nicht geschrieben: " + name, e);
                if (hilfe != null) hilfe.delete();
                return false;
            }
        }
    }

    private String kopieLesen(String name) {
        synchronized (KOPIE_SPERRE) {
            try {
                File datei = new File(getFilesDir(), name);
                return datei.isFile() ? new String(Files.readAllBytes(datei.toPath()), StandardCharsets.UTF_8) : "";
            } catch (Exception | OutOfMemoryError e) {
                android.util.Log.w("TankPilotWeb", "Kopie nicht lesbar: " + name, e);
                return "";
            }
        }
    }

    /**
     * Aus einer Data-URL die Bytes holen. Base64 ist optional; sonst sind die Daten
     * URL-kodiert.
     */
    private byte[] ausDataUrl(String inhalt) {
        int komma = inhalt.indexOf(',');
        String daten = komma >= 0 ? inhalt.substring(komma + 1) : inhalt;
        if (inhalt.startsWith("data:") && inhalt.indexOf(";base64") >= 0) {
            return Base64.decode(daten, Base64.DEFAULT);
        }
        try {
            return java.net.URLDecoder.decode(daten, "UTF-8").getBytes("UTF-8");
        } catch (Exception e) {
            return daten.getBytes(java.nio.charset.StandardCharsets.UTF_8);
        }
    }

    /** Den Dateinamen aus der Meldung der Seite übernehmen; sonst einen Standardnamen. */
    private String dateiNameAusDaten(String name, String inhalt) {
        String datei = name.replaceAll("[^A-Za-z0-9._-]", "_");
        if (datei.length() > 3 && datei.contains(".")) return datei;
        String typ = inhalt.startsWith("data:") && inhalt.contains(",")
                ? inhalt.substring(5, inhalt.indexOf(';') > 0 ? inhalt.indexOf(';') : inhalt.indexOf(','))
                : "";
        if (typ.contains("jpeg")) return "hydrolotse-foto.jpg";
        if (typ.contains("png")) return "hydrolotse-foto.png";
        if (typ.contains("json")) return "hydrolotse-sicherung.json";
        return "hydrolotse-datei";
    }

    private void speichern(String name, byte[] inhalt) {
        try {
            File ordner = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (!ordner.exists()) ordner.mkdirs();
            File datei = new File(ordner, name);
            try (OutputStream aus = new FileOutputStream(datei)) {
                aus.write(inhalt);
            }
            Toast.makeText(this, "Gespeichert: " + datei.getName(), Toast.LENGTH_LONG).show();
        } catch (Exception e) {
            Toast.makeText(this, "Speichern fehlgeschlagen", Toast.LENGTH_LONG).show();
        }
    }
}
