import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {withOBS,setupCamera,cameraScene,cameraInput} from './obs.mjs';
const root=new URL('./state/verification/',import.meta.url);await mkdir(root,{recursive:true});
const {token}=JSON.parse(await readFile(new URL('./state/connection.json',import.meta.url)));
const headers={Authorization:'Bearer '+token},base='http://127.0.0.1:17839/api/';
async function api(route,body){const r=await fetch(base+route,{headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});if(!r.ok)throw Error(route+' HTTP '+r.status);return r.json();}
async function until(check,label){for(let i=0;i<35;i++){const s=await api('status');if(check(s))return s;await new Promise(r=>setTimeout(r,500));}throw Error(label+' nicht bestätigt');}
const evidence={time:new Date().toISOString()};
const initial=await until(s=>s.phoneConnected&&s.monitorEnabled,'Handy und Monitor');evidence.virtualDisplay=initial.monitorInfo;
await api('phone-command',{tab:'monitor',connect:true});await until(s=>s.monitorLive,'Monitorbild');
const first=await fetch(base+'monitor-frame',{headers});if(first.status!==200)throw Error('Kein Monitorbild');const monitor=Buffer.from(await first.arrayBuffer());if(monitor.length<2000)throw Error('Monitorbild verdächtig klein');await writeFile(new URL('monitor-final.jpg',root),monitor);evidence.monitorBytes=monitor.length;
await api('monitor/control',{enabled:false});if((await fetch(base+'monitor-frame',{headers})).status!==204)throw Error('Monitor-Pause fehlgeschlagen');evidence.monitorPause=true;
await api('monitor/control',{enabled:true});await until(s=>s.monitorLive,'Monitor-Neustart');evidence.monitorResume=true;
await setupCamera('http://127.0.0.1:17839/?token='+token+'&mode=receiver');
await withOBS(async request=>{const live=await request('GetStreamStatus'),record=await request('GetRecordStatus');if(live.outputActive||record.outputActive)throw Error('OBS läuft live/zeichnet auf. Testszene nicht umschalten.');await request('SetCurrentProgramScene',{sceneName:cameraScene});});
await api('phone-command',{tab:'camera',camera:'start'});await until(s=>s.cameraLive,'Kamerastart');
const hashes=[];for(let i=0;i<2;i++){await new Promise(r=>setTimeout(r,1400));const snapshot=await withOBS(r=>r('GetSourceScreenshot',{sourceName:cameraInput,imageFormat:'png',imageWidth:640,imageHeight:360}));const buffer=Buffer.from(snapshot.imageData.split(',')[1],'base64');if(buffer.length<5000)throw Error('OBS-Bild leer oder zu klein');hashes.push(createHash('sha256').update(buffer).digest('hex'));await writeFile(new URL('obs-final-'+i+'.png',root),buffer);}
if(hashes[0]===hashes[1])throw Error('OBS-Bilder ändern sich nicht');evidence.obsScene=cameraScene;evidence.obsLiveFrameHashes=hashes;
await api('phone-command',{tab:'camera',camera:'stop'});await until(s=>!s.cameraLive,'Kamerastopp');if((await fetch(base+'frame',{headers})).status!==204)throw Error('Kamerabild nach Stopp verfügbar');evidence.cameraStop=true;
await api('phone-command',{tab:'camera',camera:'start'});await until(s=>s.cameraLive,'Kamera-Neustart');evidence.cameraRestart=true;
await api('phone-command',{tab:'monitor',connect:true});const together=await until(s=>s.cameraLive&&s.monitorLive,'Gleichzeitiger Betrieb');evidence.cameraAndMonitor=true;
await api('phone-command',{tab:'camera',camera:'stop'});await until(s=>!s.cameraLive,'Letzter Kamerastopp');await api('phone-command',{tab:'monitor',connect:true});await until(s=>s.monitorLive,'Monitor am Ende');
await writeFile(new URL('result.json',root),JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence,null,2));
