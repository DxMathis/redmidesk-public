# Install with ChatGPT / Codex

[English](INSTALL_WITH_CHATGPT.md) · [Deutsch](INSTALL_WITH_CHATGPT.de.md)

Choose English or German using the dashboard language selector after connecting.

RedmiDesk is an experimental **source-only** project. A Windows PC and one authorized USB-connected Android device are required; Android API 23+ is the manifest minimum, not a guarantee of working compatibility.

## Run diagnostics first

1. Install Node.js 22+ from https://nodejs.org/ if needed.
2. Open a terminal in the checked-out project and run **node setup/doctor.cjs**. This detects Windows, architecture, tool availability, SDK setup, APK build availability, native helper files and virtual display driver status. It does not install or change anything.
3. For an Android connection check: attach an intended Android phone with a USB data cable, unlock it, enable Developer options/USB debugging and approve the PC prompt yourself. Then run **node setup/doctor.cjs --probe-usb**. ADB may start a local daemon, but the diagnostic only reads device properties and companion version. It does not attempt to enable debugging, authorize USB, reverse ports, install, or launch an app. It does not print device serials.
4. Address items marked unavailable before attempting setup. Virtual display driver is optional for the companion dashboard; only the extra-monitor feature requires it.

## Copy this prompt into ChatGPT on your Windows PC

> Set up RedmiDesk from its source checkout on this PC. First run node setup/doctor.cjs and examine the actual results. Make a short list of any missing components and confirm that each is from an official, currently supported source. Install only required free components after I approve the list: Node.js 22+, Android Platform Tools, JDK 17+, Android SDK Platform API 35 / Build-tools 35.0.0, and a reviewed Electron runtime. Use software package managers or official download pages. Do not use unofficial drivers or disable security. Configure project-local paths or environment variables only with my consent; do not change unrelated system settings.
>
> Connect only my intended Android phone. Ask me to unlock it, enable USB debugging, and accept the authorization prompt myself; do not bypass the prompts. Then run node setup/doctor.cjs --probe-usb and check API level, model, ADB authorization and installed companion version. Do not copy or share the device serial, tokens, logs or signing keys. If there are multiple devices, stop and ask me which to use.
>
> Run node --test tests/*.test.mjs and build the companion locally with Build-Apk.ps1. Verify the signed APK with the official SDK signer. If it is a fresh install, ask before installing; if an older companion exists, compare signing compatibility, ask me before updating, and do not uninstall or erase data if the signatures differ. Never bypass Android's install or debugging prompts.
>
> Review and compile the C# helpers from source if required by desired features. The packaged Windows desktop build has not yet been verified from a fresh checkout. Start with the dashboard and test it before claiming the additional monitor works. Install the official signed Virtual Display Driver only if I explicitly approve the driver and its effects on Windows; never stop or remove unrelated display drivers. Test the correct virtual display and restore a working monitor configuration if a problem occurs. Do not turn on the camera/microphone or start recording without my permission.
>
> At the end, give me a report of what you really verified and what remains untested. Do not publish, share files or modify any unrelated software.

Official references: Android Platform Tools (https://developer.android.com/tools/releases/platform-tools), Android SDK via Android Studio (https://developer.android.com/studio), JDK via Eclipse Adoptium (https://adoptium.net/), Electron (https://www.electronjs.org/), official Virtual Display Driver (https://github.com/VirtualDrivers/Virtual-Display-Driver).

