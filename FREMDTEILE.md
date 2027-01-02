# Fremdteile

HydroLotse selbst steht unter der GNU General Public License, Version 3 (`LICENSE`). Diese Teile stammen von anderen und behalten ihre eigene Lizenz:

| Teil | Wo | Lizenz |
| --- | --- | --- |
| Schrift Atkinson Hyperlegible, © 2020 Braille Institute of America, Inc. | `schrift/` und in der APK | SIL Open Font License 1.1, Text in `schrift/OFL-Lizenz.txt` |
| AndroidX-Bibliotheken appcompat, core und webkit mit ihren Abhängigkeiten (auch Kotlin und JSpecify) | nur in der APK, Gradle lädt sie beim Bauen | Apache License 2.0, Text in `lizenzen/Apache-2.0.txt` |
| Gradle Wrapper | `android/gradlew`, `android/gradlew.bat`, `android/gradle/wrapper/` | Apache License 2.0 |

Beide Lizenzen vertragen sich mit der GPL-3.0. Für die Tests braucht man zusätzlich Playwright (Apache License 2.0), für `tests/vergleich_optimum.py` NumPy und SciPy (BSD). Sie liegen nicht bei und kommen nicht in die APK.

Die Werte der Düngerliste sind Angaben der Hersteller und des Händlers duengerexperte.de. Produkt- und Markennamen gehören ihren Inhabern.
