const {app,BrowserWindow,ipcMain,screen,dialog}=require('electron');
const path=require('node:path'),fs=require('node:fs/promises'),{execFile,spawn}=require('node:child_process'),{promisify}=require('node:util');
const run=promisify(execFile),root=path.resolve(__dirname,'..');let win;
const usbSelect=require('./android-usb.cjs'); const bundledAdb=path.join(root,'tools/platform-tools/adb.exe'); const adb=process.env.ADB_PATH||((require('node:fs').existsSync(bundledAdb))?bundledAdb:'adb.exe'),adbOptions={windowsHide:true,timeout:6000};let connecting=false,lastSerial='',usbTimer=null;
let usb={code:'checking',message:'USB wird geprüft …'};
function setUSB(code,message){usb={code,message};return {ok:code==='ready',...usb};}
async function findPhone(){
 const {stdout}=await run(adb,['devices','-l'],adbOptions);
 const found=usbSelect(stdout,process.env.REDMIDESK_ANDROID_SERIAL||'');
 if(found.code==='ready')return found.serial;
 const message={multiple:'Mehrere USB-Android-Geräte. Verbinde nur das gewünschte Handy oder lege REDMIDESK_ANDROID_SERIAL fest.',unauthorized:'Entsperre dein Android-Handy und bestätige USB-Debugging.',offline:'Android-Handy antwortet nicht. Prüfe Kabel und USB-Verbindung.',missing:'Kein Android-USB-Gerät erkannt. Prüfe Datenkabel, USB-Port und USB-Debugging.',unavailable:'Android-Gerät ist nicht im normalen Betriebsmodus.'};
 setUSB(found.code,message[found.code]||message.missing);
 lastSerial='';
 return null;
}
app.setName('RedmiDesk');app.setAppUserModelId('RedmiDesk.Desktop');
if(!app.requestSingleInstanceLock())app.quit();
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.show();win.focus();connect().catch(()=>{});}});
async function connect(){
 if(connecting)return {ok:false,code:'checking',message:'USB-Verbindung wird bereits eingerichtet.'};
 connecting=true;
 setUSB('checking','Android-Handy wird verbunden …');
 try {
  const serial=await findPhone();
  if(!serial)return {ok:false,...usb};
  lastSerial='';
  const links=JSON.parse(await fs.readFile(path.join(root,'state/links.json')));
  try{await run(adb,['-s',serial,'reverse','tcp:17839','tcp:17839'],adbOptions);}
  catch{return setUSB('reverse','USB erkannt, aber die Weiterleitung ist fehlgeschlagen. Versuche „Handy verbinden“ erneut.');}
  const pkg=await run(adb,['-s',serial,'shell','pm','path','com.redmidesk.companion'],adbOptions).catch(()=>null);
  if(!pkg?.stdout.includes('package:'))return setUSB('apk','Öffne den Download-Ordner am Android-Handy und installiere RedmiDesk.apk.');
  await run(adb,['-s',serial,'shell','am','start','-n','com.redmidesk.companion/.MainActivity','--es','url',`'${links.phone}'`],adbOptions);
  lastSerial=serial;
  return setUSB('ready','Android-Gerät per USB erkannt. App am Handy geöffnet.');
 }catch{return setUSB('adb','USB-Diagnose fehlgeschlagen. Prüfe das Kabel und öffne RedmiDesk auf dem PC erneut.');}
 finally{connecting=false;}
}
let usbChecking=false;
async function checkUSB(){
 if(connecting||usbChecking)return;
 usbChecking=true;
 try{
  const serial=await findPhone();
  if(!serial||connecting)return;
  if(lastSerial===serial){
   const {stdout}=await run(adb,['-s',serial,'reverse','--list'],adbOptions);
   if(stdout.includes('tcp:17839'))return;
  }
  await connect();
 }catch{lastSerial='';setUSB('adb','ADB ist nicht erreichbar. Starte die Windows-App erneut.');}
 finally{usbChecking=false;}
}
app.whenReady().then(async()=>{
 app.setPath('userData',path.join(root,'state/desktop'));
 let ready=false;
 try{const links=JSON.parse(await fs.readFile(path.join(root,'state/links.json')));ready=(await fetch(links.pc.replace('/?','/api/status?'),{signal:AbortSignal.timeout(1500)})).ok;}catch{}
 if(!ready){const out=await fs.open(path.join(root,'server.log'),'a'),err=await fs.open(path.join(root,'server-error.log'),'a');const child=spawn(process.execPath,[path.join(root,'server.mjs')],{cwd:root,env:{...process.env,ELECTRON_RUN_AS_NODE:'1'},windowsHide:true,detached:true,stdio:['ignore',out.fd,err.fd]});child.unref();await out.close();await err.close();}
 let links;for(let i=0;i<40;i++){try{links=JSON.parse(await fs.readFile(path.join(root,'state/links.json')));if((await fetch(links.pc.replace('/?','/api/status?'),{signal:AbortSignal.timeout(1500)})).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
 if(!links||!(await fetch(links.pc.replace('/?','/api/status?'),{signal:AbortSignal.timeout(2000)}).catch(()=>null))?.ok)throw Error('PC-Dienst konnte nicht starten.');
 win=new BrowserWindow({width:1200,height:850,minWidth:820,minHeight:600,title:'RedmiDesk',backgroundColor:'#0b101b',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
 win.webContents.setWindowOpenHandler(()=>({action:'deny'}));
 win.webContents.on('will-navigate',(event,url)=>{if(!url.startsWith('http://127.0.0.1:17839/'))event.preventDefault();});
 win.webContents.session.setPermissionRequestHandler((contents,permission,callback)=>callback(false));
 ipcMain.handle('desktop:info',()=>({displays:screen.getAllDisplays().map(d=>({id:d.id,width:d.size.width,height:d.size.height,internal:d.internal,label:d.label})),version:app.getVersion(),usb}));
 ipcMain.handle('desktop:connect',connect);
 const state=JSON.parse(await fs.readFile(path.join(root,'state/connection.json')));
 const stopMonitorEngine=require('./monitor.cjs')({root,token:state.token,screen});app.on('before-quit',stopMonitorEngine);
 await fs.writeFile(path.join(root,'state/displays.json'),JSON.stringify(screen.getAllDisplays(),null,2));
 screen.on('display-added',()=>fs.writeFile(path.join(root,'state/displays.json'),JSON.stringify(screen.getAllDisplays(),null,2)).catch(()=>{}));
 await win.loadURL(links.pc);connect().catch(()=>{});usbTimer=setInterval(checkUSB,3000);
}).catch(error=>{dialog.showErrorBox('RedmiDesk',error.message);app.quit();});
app.on('before-quit',()=>{if(usbTimer)clearInterval(usbTimer);});app.on('window-all-closed',()=>app.quit());

