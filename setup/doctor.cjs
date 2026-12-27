'use strict';
const os=require('node:os'),path=require('node:path'),fs=require('node:fs'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..'), selectUsb=require('../desktop/android-usb.cjs'),{parseVersion,classifyAndroid,chooseUsbDoctorResult}=require('./doctor-logic.cjs');
const probe=process.argv.includes('--probe-usb');
function run(exe,args){try{return {ok:true,output:execFileSync(exe,args,{encoding:'utf8',timeout:7000,windowsHide:true,stdio:['ignore','pipe','ignore']})};}catch{return {ok:false,output:''};}}
function existsFile(p){try{return fs.statSync(p).isFile();}catch{return false;}}
function dependency(exe,args){const s=run(exe,args);return {available:s.ok,version:s.ok?parseVersion(s.output):null};}
const isWindows=process.platform==='win32';
console.log('RedmiDesk setup doctor — read-only compatibility report (no device identifiers or access tokens printed).');
const report={windows:{supported:isWindows,release:os.release(),architecture:process.arch},node:{version:process.versions.node,supported:Number(process.versions.node.split('.')[0])>=22}};
const sdk=process.env.ANDROID_SDK_ROOT||process.env.ANDROID_HOME||'';
const jdk=process.env.JAVA_HOME||'';
const bundled=path.join(root,'tools/platform-tools/adb.exe');
const adb=process.env.ADB_PATH||(sdk&&existsFile(path.join(sdk,'platform-tools/adb.exe'))?path.join(sdk,'platform-tools/adb.exe'):existsFile(bundled)?bundled:'adb.exe');
const apksdk=sdk?path.join(sdk,'platforms/android-35/android.jar'):'';
const apiReady=sdk&&(existsFile(apksdk)||existsFile(path.join(sdk,'platform/android-35/android.jar')));
const buildReady=sdk&&(existsFile(path.join(sdk,'build-tools/35.0.0/aapt2.exe'))||existsFile(path.join(sdk,'buildtools/android-15/aapt2.exe')));
report.adb=isWindows?dependency(adb,['version']):{available:false};
report.java=isWindows&&jdk?dependency(path.join(jdk,'bin/javac.exe'),['--version']):{available:false};
report.androidSdk={api35:!!apiReady,buildTools35:!!buildReady};
const electronExe=path.join(root,'node_modules/electron/dist/electron.exe'); const electronPath=isWindows?run('where.exe',['electron.cmd']):{ok:false}; report.electron=isWindows&&existsFile(electronExe)?dependency(electronExe,['--version']):{available:electronPath.ok,version:null}; // no automatic download
report.helpers={monitor:existsFile(path.join(root,'monitor-capture-profiles.exe')),discord:existsFile(path.join(root,'discord-controller.exe')),spotify:existsFile(path.join(root,'spotify-controller.exe'))};
report.builtApk=existsFile(path.join(root,'dist/RedmiDesk.apk'));
if(isWindows){let display=run('powershell.exe',['-NoProfile','-NonInteractive','-Command','@(Get-PnpDevice -Class Display -PresentOnly -ErrorAction SilentlyContinue | Where-Object {$_.FriendlyName -match "MTT|MikeTheTech|Virtual Display"} | Select-Object -ExpandProperty Status) -join ","']); report.virtualDisplay={probeSucceeded:display.ok,detected:display.ok&&display.output.trim().length>0,working:display.ok&&display.output.includes('OK')};}
if(probe&&report.adb.available){
 const list=run(adb,['devices','-l']); const sel=selectUsb(list.output,process.env.REDMIDESK_ANDROID_SERIAL||'');
 report.android={status:list.ok?sel.code:'probe-failed',message:list.ok?chooseUsbDoctorResult(sel):'ADB device query failed.'};
 if(list.ok&&sel.code==='ready'){const prop=k=>run(adb,['-s',sel.serial,'shell','getprop',k]).output; Object.assign(report.android,classifyAndroid(prop('ro.build.version.sdk'),prop('ro.product.model'),prop('ro.build.version.release'))); const pkg=run(adb,['-s',sel.serial,'shell','dumpsys','package','com.redmidesk.companion']);report.android.companionVersion=pkg.ok?pkg.output.match(/\bversionName=([^\r\n ]+)/)?.[1]||null:null;}
}else report.android={status:probe?'ADB unavailable':'not-probed',message:'Run with --probe-usb after connecting your intended phone. ADB may start its local daemon; no authorization, installation or configuration is changed.'};
console.log(JSON.stringify(report,null,2));
console.log('Next steps:');
if(!isWindows)console.log('- Windows is required for the PC companion.');
if(!report.node.supported)console.log('- Install Node.js 22+ from nodejs.org.');
if(!report.adb.available)console.log('- Install official Android Platform Tools; set ADB_PATH or add adb.exe to PATH.');
if(!report.java.available||!report.androidSdk.api35||!report.androidSdk.buildTools35)console.log('- Install JDK 17+ and Android SDK API 35/build-tools 35.0.0 via official packages; configure JAVA_HOME and ANDROID_SDK_ROOT.');
if(!report.electron.available)console.log('- Install a reviewed Electron runtime for the desktop source.');
if(!report.virtualDisplay?.working)console.log('- Extra display only: review the official signed Virtual Display Driver installation instructions. Driver installation needs separate explicit consent.');
if(!report.builtApk)console.log('- Build the APK locally with Build-Apk.ps1. Do not copy someone else’s keystore.');
if(!report.android.companionVersion&&probe)console.log('- If the companion is missing, install the locally built APK only after reviewing signing/source and authorizing the installation on your phone.');
console.log('- No automatic installs were performed. See INSTALL_WITH_CHATGPT.md.');


