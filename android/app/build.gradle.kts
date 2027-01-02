import java.util.Properties

plugins {
    id("com.android.application")
}

// ---------- Die Web-App als Assets einbinden ----------
// Der Ordner android/ liegt neben der Web-App. Beim Build wird index.html (mit den
// Script-Blöcken für Stammdaten, Rechenkern, Doktor und Oberfläche) samt Icons und
// Manifest nach assets/web kopiert. So kann die APK nie eine veraltete Fassung enthalten.

// Die Fassung steht nur in index.html (APP_VERSION). Die APK liest sie von dort,
// damit die beiden nicht auseinanderlaufen können. versionCode muss mit jeder Fassung
// steigen, sonst lässt sich die neue APK nicht über die installierte legen.
val webOrdner: File = rootProject.projectDir.parentFile
val fassung: String = webOrdner.resolve("index.html").readText().let { text ->
    Regex("const APP_VERSION = '(\\d+\\.\\d+\\.\\d+)'").find(text)?.groupValues?.get(1)
        ?: error("APP_VERSION in index.html nicht gefunden")
}
val fassungsCode: Int = fassung.split(".").map { it.toInt() }.fold(0) { acc, teil -> acc * 1000 + teil }

val webAppKopieren = tasks.register<Copy>("webAppKopieren") {
    description = "Kopiert die Web-App aus dem übergeordneten Ordner nach assets/web."
    // Den Ausgabeordner zuerst leeren, sonst können Reste eines früheren Baus in der APK landen.
    doFirst { delete(layout.buildDirectory.dir("generated/webApp")) }
    val quelle = rootProject.layout.projectDirectory.dir("..")
    from(quelle.file("index.html"))
    from(quelle.dir("js")) { into("js") }
    from(quelle.dir("css")) { into("css") }
    from(rootProject.layout.projectDirectory.file("app/src/main/assets/web/android-bridge.js"))
    // Der Lizenztext (GPL-3.0) gehört zu jeder weitergegebenen APK.
    from(quelle.file("LICENSE"))
    from(quelle.file("FREMDTEILE.md"))
    from(quelle.dir("lizenzen")) { into("lizenzen") }
    from(quelle.file("manifest.webmanifest"))
    from(quelle.file("icon-192.png"))
    from(quelle.file("icon-512.png"))
    from(quelle.file("icon-maskable-512.png"))
    // Das Logo zeigen Schritt 1 der Einrichtung und die Hilfe.
    from(quelle.file("logo.png"))
    // Die Schrift (Atkinson Hyperlegible) liegt fest in der App, kein Abruf aus dem Netz.
    from(quelle.dir("schrift")) { into("schrift") }
    // Der Unterordner web/ ergibt den Pfad file:///android_asset/web/index.html
    into(layout.buildDirectory.dir("generated/webApp/web"))
}


android {
    namespace = "de.tankpilot.app"
    compileSdk = 37

    defaultConfig {
        applicationId = "de.tankpilot.app"
        minSdk = 26
        targetSdk = 37
        versionCode = fassungsCode
        versionName = fassung
    }

    signingConfigs {
        // Langlebiger Keystore (Option 2). Die Zugangsdaten kommen aus keystore.properties,
        // das NICHT mitverteilt wird. Fehlt die Datei, lässt sich keine Release-APK bauen.
        create("release") {
            val props = Properties()
            val datei = rootProject.file("keystore.properties")
            if (datei.exists()) {
                datei.inputStream().use { props.load(it) }
                storeFile = datei.parentFile.resolve(props.getProperty("storeFile"))
                storePassword = props.getProperty("storePassword")
                keyAlias = props.getProperty("keyAlias")
                keyPassword = props.getProperty("keyPassword")
            }
        }
    }

    buildTypes {
        debug {
            applicationIdSuffix = ".debug"
            versionNameSuffix = "-debug"
        }
        release {
            // R8 entfernt ungenutzten Java-Code und hält die APK klein.
            isMinifyEnabled = true
            signingConfig = signingConfigs.getByName("release")
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    // Die Web-App liegt als eine Datei mit mehreren <script>-Blöcken im Assets-Ordner.
    androidResources {
        noCompress += listOf("html", "webmanifest", "js", "css")
    }

    buildFeatures {
        buildConfig = true
    }

    // Die Web-Dateien kommen nur über build/generated/webApp in die APK (siehe androidComponents unten).
    // src/main/assets ist absichtlich keine Quelle, sonst käme selbsttest.html/.js mit hinein.
    sourceSets {
        getByName("main") {
            assets.setSrcDirs(emptyList<String>())
        }
    }
}

// ---------- Assets aus dem Copy-Task einbinden ----------
// AGP 9 verbietet Provider im SourceSet, deshalb wird der erzeugte Ordner
// hier direkt als statisches Verzeichnis angemeldet.
androidComponents {
    onVariants { variant ->
        variant.sources.assets?.addStaticSourceDirectory(
            layout.buildDirectory.dir("generated/webApp").get().asFile.absolutePath
        )
    }
}

// Die Kopien müssen vor dem Zusammenbau der Assets passieren.
tasks.named("preBuild") { dependsOn(webAppKopieren) }

dependencies {
    implementation("androidx.appcompat:appcompat:1.7.1")
    implementation("androidx.webkit:webkit:1.15.0")
    implementation("androidx.core:core:1.19.0")
}
