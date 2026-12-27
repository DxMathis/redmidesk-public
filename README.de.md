# RedmiDesk – Android-Begleiter für Windows

[English](README.md) · [Deutsch](README.de.md) | [Installation (DE)](INSTALL_WITH_CHATGPT.de.md) · [Installation (EN)](INSTALL_WITH_CHATGPT.md)

Experimentelle Quellcode-Vorschau. Verwende ein Android-Handy über USB als Steuerzentrale, zusätzlichen Windows-Bildschirm (mit separat installiertem virtuellem Bildschirmtreiber) oder optionale OBS-Kamera. Der Name schränkt die unterstützten Hersteller nicht ein.

## Sprache

Deutsch und Englisch stehen in der Oberfläche zur Verfügung. Beim ersten Start folgt die Sprache der Browser-/Gerätesprache (Deutsch bei deutscher Sprache, ansonsten Englisch). Oben im Dashboard kannst du zwischen **Deutsch** und **English** wechseln. Die Einstellung wird pro Gerät gespeichert; das Dashboard lädt neu. Beende eine laufende Kameraübertragung vor dem Wechsel. Die native Android-Verbindungsseite folgt der Systemsprache des Handys. Die Quellcode-Vorschau deklariert APK 0.5; die Sprachänderung ist noch nicht auf einem echten Handy getestet.

## Kompatibilität

- Historisch getestet: Redmi 9C NFC (Android 10), APK 0.3 und die Windows-Desktop-App über USB, einschließlich virtuellem Bildschirm, Mauszeiger und optionaler OBS-Kamera.
- APK 0.4 ergänzte Wiederverbindung und Drehung; das Update wurde auf dem Referenzgerät nicht erfolgreich installiert. Auch 0.5 ist daher keine bestätigte Gerätefreigabe.
- Android 6.0 (API 23) oder neuer laut Manifest, funktionsfähige Android System WebView, USB-Debugging, autorisierte USB-Datenverbindung. Kamera abhängig von Gerät, Berechtigung und WebView.
- Herstellerunabhängige USB-Auswahl: Samsung, Pixel, Motorola usw. sind mögliche Kandidaten, **nicht physisch getestet**. USB-Reverse und passende USB-Treiber müssen funktionieren. Bei mehreren Geräten muss eines explizit ausgewählt werden.
- Windows-PC, Node.js 22+, Electron und Android SDK Platform Tools. Nur die Extra-Monitor-Funktion benötigt einen virtuellen Bildschirmtreiber.
- Kein iOS; keine allgemeine Kompatibilitätsgarantie. Ausschließlich Quellcode, keine fertige APK/EXE oder Signaturschlüssel im Repo.

## Entwicklung und Einrichtung

1. Installiere Node.js 22+ und offizielle [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools). Füge ADB zum PATH hinzu, setze `ADB_PATH` auf die lokale adb.exe oder verwende den ausgeschlossenen Ordner tools/platform-tools.
2. Führe `node setup/doctor.cjs` für die Vorprüfung und `npm test` für die Quellcode-Tests aus.
3. APK mit `Build-Apk.ps1` lokal bauen: JDK 17+ und Android SDK API 35 / Build-tools 35.0.0. Setze JAVA_HOME und ANDROID_SDK_ROOT bzw. ANDROID_HOME. Das Skript erstellt einen lokalen Entwicklungsschlüssel, falls noch keiner existiert. Schlüssel privat halten; eine anders signierte App nicht automatisch deinstallieren.
4. Dashboard: `node server.mjs`, persönliche PC-URL aus der ignorierten Datei state/links.json öffnen. Electron-Quellcode mit bewusst installiertem Electron aus dem Projektordner über `electron desktop` starten. Ein isolierter APK-Build und die Signaturprüfung waren bereits erfolgreich; die vollständig gepackte Windows-App samt Extra-Monitor ist aus einem frischen Checkout noch nicht verifiziert. C#-Hilfsprogramme müssen bei Bedarf gebaut werden.
5. Handy mit USB-Datenkabel verbinden, entsperren, Entwickleroptionen und USB-Debugging aktivieren, PC-Freigabe selbst bestätigen. Lokal gebaute APK über reguläre Android-Berechtigungen installieren.
6. Windows-App starten. Nur das gewünschte Handy verbinden oder die lokale ADB-Seriennummer per REDMIDESK_ANDROID_SERIAL auswählen; Seriennummer nicht teilen. Nach Nutzung kann USB-Debugging wieder ausgeschaltet werden.

Zusätzlicher Monitor: [offizieller signierter Virtual Display Driver](https://github.com/VirtualDrivers/Virtual-Display-Driver) nur bewusst installieren und Windows-Anzeigeeinstellungen prüfen. Die Bildübertragung erfasst den ausgewählten virtuellen Bildschirm. Kamera benötigt Berechtigung; kein Mikrofonton wird übertragen.

Der PC-Dienst bindet ausschließlich an 127.0.0.1:17839. Die persönlichen Links enthalten einen geheimen Token. Links, Statusdateien, Seriennummern, Schlüssel, Logs und private Aufnahmen nicht teilen. Spotify, Discord und OBS benötigen ihre lokalen Apps und können von App-Versionen abhängen.

## Lizenz

MIT für den eigenen Quellcode (siehe LICENSE). Drittanbieter-Projekte haben eigene Lizenzen. Keine fremden Binärdateien, privaten Geräteinformationen oder APK-Schlüssel enthalten.

## Geführte Installation

[Mit ChatGPT installieren](INSTALL_WITH_CHATGPT.de.md).
