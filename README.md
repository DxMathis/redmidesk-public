# RedmiDesk – Android companion for Windows

[English](README.md) · [Deutsch](README.de.md) | [Installation (EN)](INSTALL_WITH_CHATGPT.md) · [Installation (DE)](INSTALL_WITH_CHATGPT.de.md)

**Bilingual source preview:** German and English interface, automatically chosen from the system/browser language. Use the dashboard header selector to switch languages; the page reloads and remembers your choice on each device. Stop any active camera stream before switching. The native Android connection screen follows the phone system language. APK 0.5 builds successfully, but the language update has not yet been physically tested on the reference phone.

Experimental source preview. RedmiDesk can use an Android phone as a USB-connected companion screen, extra Windows display (with a separately installed virtual display driver), and optional camera for OBS. The name is not a manufacturer restriction.

## Compatibility

- **Historically tested:** Redmi 9C NFC (Android 10), companion APK 0.3, the Windows desktop build and USB connection. Virtual display streaming/cursor and the optional OBS camera were tested.
- **New source preview:** companion 0.4 adds reconnect UI/rotation controls; APK update was not completed on the reference device, so no claim of verified 0.4 operation.
- Android 6.0 (API 23) or newer as declared by the manifest, a working Android System WebView, USB debugging and an authorized USB data connection. Camera support depends on the device, OS/WebView and user permission.
- The USB selection is manufacturer-independent: Samsung, Pixel, Motorola and other Android phones are potential candidates, **not physically tested**. USB reverse support and vendor USB drivers must work. Multiple connected USB devices are rejected unless explicitly selected.
- Windows PC, Node 22+, Electron, Android SDK Platform Tools and the virtual display driver for the extra-display feature. Camera and ordinary dashboard do not need the virtual display.
- No iOS support or broadly verified compatibility claim. Source only; no prebuilt APK/EXE or signing key in this repository.

## Development

1. Install Node 22+ and official Android Platform Tools (https://developer.android.com/tools/releases/platform-tools). Place them on PATH, set ADB_PATH to the full adb.exe path, or put them in the excluded local tools/platform-tools directory.
2. Run `npm test` (includes server, framing, stream and device selection tests).
3. Build companion APK with `Build-Apk.ps1` using JDK 17+ and Android SDK platform API 35 / build-tools 35.0.0. The build script accepts JAVA_HOME and ANDROID_SDK_ROOT/ANDROID_HOME; it generates a local development signing key when none exists. Keep keys local; uninstalling a differently signed APK may erase its settings, so do not do so automatically.
4. To launch the source dashboard, run `node server.mjs`, and open the PC URL from the generated ignored state/links.json file privately. For the Electron source, use an explicitly installed Electron runtime with `electron desktop` from the repository root; the desktop source is included so it can be packaged separately. On the reference workstation, an isolated APK build succeeded and its signature verified. The source tests pass. No other physical device has been tested. The C# helpers still need a Windows build, and the complete packaged app/extra-monitor build has **not** been verified from a fresh checkout. No bundled third-party executable is required in the repository.
5. Connect a phone with an actual USB data cable, unlock it, enable Developer options/USB debugging and approve the computer prompt. Install your built APK using normal Android permission prompts. Never bypass these prompts.
6. Start the desktop source after dependencies are installed. For multiple devices, disconnect all other phones or set REDMIDESK_ANDROID_SERIAL to the desired local adb serial (do not share serials). The app only connects to an explicitly authorized USB device. USB debugging can be turned off after use.

For the extra monitor, use the signed official virtual display driver (https://github.com/VirtualDrivers/Virtual-Display-Driver) and review its documented requirements; install it only deliberately, not as part of running this source. In Windows Display Settings configure the virtual display. This feature captures only the targeted virtual display. The camera requires camera permission; audio from the microphone is not sent.

The PC service binds only to 127.0.0.1:17839. Local connection links include a secret token: do not share links, state files, device serials, signing keys, logs or screenshots containing personal information. Spotify/Discord/OBS integrations require their local desktop apps and may be affected by app versions.

## License and dependencies

This repository is an experimental source preview released under the MIT License (see LICENSE). The MIT license covers the original source in this repository only. No third-party binaries, proprietary assets, device data or APK signing material are included. External projects are governed by their own licenses. The virtual display driver is not bundled.



## Guided setup

Use [Install with ChatGPT](INSTALL_WITH_CHATGPT.md) and run **node setup/doctor.cjs** for a read-only requirements check.

