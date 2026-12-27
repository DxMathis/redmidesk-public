$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
if (-not $env:JAVA_HOME) { throw 'Set JAVA_HOME to JDK 17 or newer.' }
$jdk = Join-Path $env:JAVA_HOME 'bin'
$sdk = if ($env:ANDROID_SDK_ROOT) {$env:ANDROID_SDK_ROOT} else {$env:ANDROID_HOME}
if (-not $sdk) { throw 'Set ANDROID_SDK_ROOT or ANDROID_HOME.' }
$tools = Join-Path $sdk 'build-tools\35.0.0'
if (-not (Test-Path -LiteralPath $tools)) { $tools = Join-Path $sdk 'buildtools\android-15' }
$platform = Join-Path $sdk 'platforms\android-35\android.jar'
if (-not (Test-Path -LiteralPath $platform)) { $platform = Join-Path $sdk 'platform\android-35\android.jar' }
if (-not (Test-Path -LiteralPath $platform)) { throw 'Android API 35 fehlt.' }
if (-not (Test-Path -LiteralPath (Join-Path $tools 'aapt2.exe'))) { throw 'Build Tools fehlen.' }
New-Item -ItemType Directory -Force -Path 'build\classes','dist','state' | Out-Null
function Check { if ($LASTEXITCODE -ne 0) { throw "Build-Schritt fehlgeschlagen: $LASTEXITCODE" } }
& (Join-Path $jdk 'javac.exe') -encoding UTF-8 -source 8 -target 8 -bootclasspath $platform -d build/classes android/src/com/redmidesk/companion/MainActivity.java
Check
$classes = @(Get-ChildItem -LiteralPath build/classes -Filter '*.class' -Recurse | ForEach-Object FullName)
& (Join-Path $jdk 'java.exe') -cp (Join-Path $tools 'lib\d8.jar') com.android.tools.r8.D8 --lib $platform --min-api 23 --output build @classes
Check
& (Join-Path $tools 'aapt2.exe') link -I $platform --manifest android/AndroidManifest.xml -o build/unsigned.apk
Check
& (Join-Path $jdk 'jar.exe') uf build/unsigned.apk -C build classes.dex
Check
& (Join-Path $tools 'zipalign.exe') -f 4 build/unsigned.apk build/aligned.apk
Check
$key = Join-Path $PSScriptRoot 'state\release.keystore'
if (-not (Test-Path -LiteralPath $key)) {
 & (Join-Path $jdk 'keytool.exe') -genkeypair -keystore $key -storepass redmidesk-local -keypass redmidesk-local -alias redmidesk -keyalg RSA -keysize 2048 -validity 10000 -dname 'CN=RedmiDesk Local'
 Check
}
& (Join-Path $jdk 'java.exe') -jar (Join-Path $tools 'lib\apksigner.jar') sign --ks $key --ks-pass pass:redmidesk-local --out dist/RedmiDesk.apk build/aligned.apk
Check
& (Join-Path $jdk 'java.exe') -jar (Join-Path $tools 'lib\apksigner.jar') verify --verbose dist/RedmiDesk.apk
Check


