# Mit ChatGPT / Codex installieren

[English](INSTALL_WITH_CHATGPT.md) · [Deutsch](INSTALL_WITH_CHATGPT.de.md)

RedmiDesk ist eine experimentelle **Quellcode-Vorschau** für Windows und ein autorisiertes Android-USB-Gerät. Android API 23+ ist das Mindestniveau im Manifest, keine Kompatibilitätsgarantie.

## Zuerst prüfen

1. Falls nötig, [Node.js 22+](https://nodejs.org/) installieren.
2. Im ausgecheckten Projekt `node setup/doctor.cjs` ausführen. Die Prüfung erkennt Windows, Architektur, Werkzeuge, SDK, APK-Build, native Hilfsprogramme und virtuellen Bildschirmtreiber. Sie installiert und ändert nichts.
3. Zur USB-Prüfung: richtiges Handy mit USB-Datenkabel anschließen, entsperren, Entwickleroptionen/USB-Debugging einschalten und PC-Freigabe selbst bestätigen. Danach `node setup/doctor.cjs --probe-usb`. ADB kann einen lokalen Dienst starten; die Prüfung liest Eigenschaften und App-Version, installiert oder öffnet keine App, legt keine Weiterleitung an und gibt keine Seriennummer aus.
4. Fehlende Komponenten vor dem Start beheben. Der virtuelle Bildschirmtreiber ist für das einfache Dashboard nicht erforderlich.
5. Nach dem Verbinden oben im Dashboard Deutsch oder English auswählen.

## Diesen Prompt in ChatGPT auf deinem Windows-PC kopieren

> Richte RedmiDesk aus dem vorliegenden Quellcode auf diesem PC ein. Führe zuerst node setup/doctor.cjs aus und prüfe das tatsächliche Ergebnis. Liste fehlende Komponenten auf und installiere nur benötigte kostenlose, offizielle Komponenten nach meiner Freigabe: Node.js 22+, Android Platform Tools, JDK 17+, Android SDK API 35 / Build-tools 35.0.0 und eine geprüfte Electron-Version. Nutze offizielle Downloads oder Paketmanager. Keine inoffiziellen Treiber, keine Sicherheitsmechanismen deaktivieren. Projektpfade oder Umgebungsvariablen nur mit meinem Einverständnis ändern.
>
> Verwende ausschließlich das von mir vorgesehene Android-Handy. Bitte mich, es zu entsperren, USB-Debugging einzuschalten und den Autorisierungsdialog selbst zu bestätigen. Führe danach node setup/doctor.cjs --probe-usb aus; prüfe API-Stufe, Modell, ADB-Freigabe und App-Version. Keine Seriennummern, Tokens, Logs oder Signaturschlüssel kopieren oder teilen. Bei mehreren Handys vor der Auswahl nachfragen.
>
> Führe npm test aus und baue die APK lokal mit Build-Apk.ps1. Prüfe die APK mit dem offiziellen SDK-Signierwerkzeug. Vor Installation oder Update fragen. Bei anderer Signatur keine Deinstallation oder Datenlöschung durchführen; Android-Berechtigungsdialoge nicht umgehen.
>
> Prüfe und kompiliere erforderliche C#-Hilfsprogramme aus den Quellen. Die fertig gepackte Windows-App wurde aus einem neuen Checkout noch nicht vollständig verifiziert. Beginne beim Dashboard und teste Deutsch und Englisch sowie den gewünschten Geräteanschluss. Installiere den offiziellen signierten Virtual Display Driver nur, wenn ich dem Treiber und seinen Windows-Änderungen ausdrücklich zustimme. Keine fremden Displaytreiber stoppen oder entfernen. Prüfe den richtigen virtuellen Bildschirm und stelle bei Problemen eine funktionierende Konfiguration wieder her. Keine Kamera, kein Mikrofon, keine Aufnahme ohne meine Zustimmung starten.
>
> Berichte am Ende, was wirklich funktioniert und was nicht geprüft werden konnte. Keine Veröffentlichung, Dateifreigabe oder Änderungen an anderer Software.

Offizielle Quellen: [Android Platform Tools](https://developer.android.com/tools/releases/platform-tools), [Android Studio](https://developer.android.com/studio), [Eclipse Adoptium JDK](https://adoptium.net/), [Electron](https://www.electronjs.org/), [Virtual Display Driver](https://github.com/VirtualDrivers/Virtual-Display-Driver).
