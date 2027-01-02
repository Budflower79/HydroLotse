# R8 entfernt ungenutzten Java-Code der Release-APK und hält sie klein.
# Diese Regeln bewahren nur, was von außen namentlich gebraucht wird; alles andere darf R8 umbauen.

# Für Fehlermeldungen bleiben Dateiname und Zeilennummer erhalten.
-keepattributes SourceFile,LineNumberTable

# Die WebView ruft die Brücke-Methoden aus JavaScript über ihren Namen auf
# (window.AndroidBruecke.uebergeben usw.). R8 darf diese Methoden daher nicht umbenennen.
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
