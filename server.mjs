import http from 'node:http';
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {readFile,mkdir,writeFile,rename} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import path from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {obsStatus,setupCamera,obsAction} from './obs.mjs';
import {createSpotify} from './spotify.mjs';
const run=promisify(execFile),root=path.dirname(fileURLToPath(import.meta.url));
let discordQueue=Promise.resolve();
function discordControl(action='status'){const next=discordQueue.catch(()=>{}).then(()=>executeDiscordControl(action));discordQueue=next;return next;}
async function executeDiscordControl(action){
 try{const result=await run(path.join(root,'discord-controller.exe'),[action],{windowsHide:true,timeout:7000});return JSON.parse(result.stdout.trim());}
 catch(error){try{const details=JSON.parse(error.stdout?.trim());await writeFile(path.join(root,'state/discord-error.json'),JSON.stringify({action,...details},null,2));throw Object.assign(new Error(details.error),{discordError:true});}catch(details){if(details.discordError)throw details;throw new Error('Discord ist nicht erreichbar. Bitte das Discord-Hauptfenster öffnen.');}}
}
async function defaultExecute(action){
 if(action==='discord-mute'||action==='discord-deafen')return {discord:await discordControl(action==='discord-mute'?'mute':'deafen')};
 await run('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',path.join(root,'keys.ps1'),'-Action',action],{windowsHide:true,timeout:15000});
}
export const actions=['play','previous','next','volume-up','volume-down','volume-mute','discord-mute','discord-deafen','task-view','show-desktop','screenshot','calculator','explorer','open-obs','open-spotify','open-discord'];
const monitorProfiles=new Map([
 ['fluid',{width:960,height:540,fps:30,quality:48}],
 ['sharp',{width:1920,height:1080,fps:24,quality:78}]
]);
export function createCompanion({token,execute=defaultExecute,initialProfile='fluid',saveProfile=async()=>{},spotify=createSpotify()}){
 let sequence=0,events=[],lastPhone=0,phoneView=null,receiver=null,frame=null,frameTime=0,command=null,monitorReport=null,monitorFrame=null,monitorFrameTime=0,monitorRequested=false,monitorInfo={ready:false},monitorSequence=0,monitorTimes=[],discordState={available:false},discordChecked=0,discordCheck=null;let busy=false;
 let monitorProfile=monitorProfiles.has(initialProfile)?initialProfile:'fluid',profileSave=Promise.resolve();
 function monitorCapture(){
  const preset=monitorProfiles.get(monitorProfile);
  const width=monitorInfo.width||0,height=monitorInfo.height||0;
  const scale=Math.min(1,preset.width/(width||1),preset.height/(height||1));
  return {...preset,width:Math.round(width*scale),height:Math.round(height*scale)};
 }
 const server=http.createServer(async(req,res)=>{
  const send=(status,value,type='application/json')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; frame-src http://127.0.0.1:17840; connect-src 'self'; frame-ancestors 'none'"});res.end(type==='application/json'?JSON.stringify(value):value);};
  try{
   const url=new URL(req.url,'http://127.0.0.1');
   const auth=Buffer.from(req.headers.authorization?.replace(/^Bearer /,'')||url.searchParams.get('token')||'');
   const expected=Buffer.from(token);
   if(auth.length!==expected.length||!timingSafeEqual(auth,expected))return send(401,{error:'Verbindungsschlüssel fehlt oder ist ungültig.'});
   if(req.headers.origin&&req.headers.origin!==`http://${req.headers.host}`)return send(403,{error:'Fremder Ursprung abgelehnt.'});
   if(req.method==='GET'){
    if(url.pathname==='/api/spotify/status')return send(200,await spotify.readStatus());
    if(url.pathname==='/api/spotify/library'){
     try{return send(200,await spotify.perform('library'));}catch(error){return send(error.status||409,{error:error.message});}
    }
    if(url.pathname==='/api/discord/status'){if(Date.now()-discordChecked>2500){if(!discordCheck)discordCheck=discordControl().then(s=>{discordState={available:true,...s};}).catch(e=>{discordState={available:false,error:e.message};}).finally(()=>{discordChecked=Date.now();discordCheck=null;});await discordCheck;}return send(200,discordState);}
    if(url.pathname==='/api/obs/status'){try{return send(200,await obsStatus());}catch(e){return send(200,{connected:false,error:e.message});}}
    if(url.pathname==='/api/status'){
     monitorTimes=monitorTimes.filter(sample=>sample.time>Date.now()-2000);
     const duration=monitorTimes.length>1?monitorTimes.at(-1).time-monitorTimes[0].time:0;
     const fps=duration>0?Math.round((monitorTimes.length-1)*1000/duration):0;
     const kbps=duration>0?Math.round(monitorTimes.slice(1).reduce((sum,sample)=>sum+sample.bytes,0)*8/duration):0;
     return send(200,{revision:2,phoneConnected:Date.now()-lastPhone<8000,phoneView,cameraLive:Date.now()-frameTime<3000,monitorEnabled:monitorInfo.ready,monitorInfo,monitorProfile,monitorCapture:monitorCapture(),monitorLive:monitorRequested&&Date.now()-monitorFrameTime<3000,monitorFPS:fps,monitorKbps:kbps,monitorSequence,monitorReport,receiver:receiver&&Date.now()-receiver.time<8000?receiver.id:null,actions});
    }
    if(url.pathname==='/api/monitor-stream'){
     if(!monitorRequested||!monitorInfo.ready)return send(409,{error:'Monitor ist nicht aktiv.'});
     res.writeHead(200,{'Content-Type':'multipart/x-mixed-replace; boundary=redmidesk-frame','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.flushHeaders();req.socket.setNoDelay(true);res.setTimeout(0);
     let last=-1;const push=()=>{if(!monitorRequested){res.end();return;}if(!monitorFrame||Date.now()-monitorFrameTime>3000||last===monitorSequence||res.writableNeedDrain)return;last=monitorSequence;const head=Buffer.from('--redmidesk-frame\r\nContent-Type: image/jpeg\r\nContent-Length: '+monitorFrame.length+'\r\nX-Frame-Id: '+monitorSequence+'\r\n\r\n');res.write(Buffer.concat([head,monitorFrame,Buffer.from('\r\n')]));};
     const timer=setInterval(push,20);res.once('close',()=>clearInterval(timer));push();return;
    }
    if(url.pathname==='/api/monitor/state')return send(200,{requested:monitorRequested,phoneConnected:Date.now()-lastPhone<8000,...monitorInfo,profile:monitorProfile,capture:monitorCapture()});
    if(url.pathname==='/api/monitor-frame')return monitorRequested&&monitorFrame&&Date.now()-monitorFrameTime<3000?send(200,monitorFrame,'image/jpeg'):send(204,'','image/jpeg');
    if(url.pathname==='/api/frame')return frame&&Date.now()-frameTime<3000?send(200,frame,'image/jpeg'):send(204,'','image/jpeg');
    if(url.pathname==='/api/events'){
     const role=url.searchParams.get('role'),id=url.searchParams.get('id');
     if(!['phone','receiver'].includes(role)||!id||id.length>80)return send(400,{error:'Ungültiger Teilnehmer.'});
     if(role==='phone')lastPhone=Date.now();else receiver={id,time:Date.now()};
     const after=Number(url.searchParams.get('after')||0);
     return send(200,{cursor:sequence,events:events.filter(e=>e.seq>after&&e.role!==role&&(!e.to||e.to===id))});
    }
    const files={'/':'dashboard.html','/app.js':'dashboard.js','/i18n.js':'i18n.js','/style.css':'dashboard.css','/obs-panel.js':'obs-panel.js','/phone-ui.js':'phone-ui.js','/deck-profiles.js':'deck-profiles.js','/spotify-panel.js':'spotify-panel.js'};
    if(files[url.pathname]){
     let content=await readFile(path.join(root,'public',files[url.pathname]));
     if(url.pathname==='/')content=content.toString().replace('href="style.css"',`href="style.css?token=${token}"`).replace('src="app.js"',`src="app.js?token=${token}"`).replace('src="i18n.js"',`src="i18n.js?token=${token}"`);
     return send(200,content,url.pathname.endsWith('.js')?'text/javascript':url.pathname.endsWith('.css')?'text/css':'text/html; charset=utf-8');
    }
    return send(404,{error:'Nicht gefunden.'});
   }
   if(req.method!=='POST')return send(405,{error:'Methode nicht erlaubt.'});
   if(url.pathname==='/api/frame'||url.pathname==='/api/monitor-frame'){
    const isMonitor=url.pathname==='/api/monitor-frame';
    if(isMonitor&&(!monitorInfo.ready||!monitorRequested))return send(409,{error:'Monitor ist nicht aktiv.'});
    if(req.headers['content-type']!=='image/jpeg')return send(415,{error:'JPEG erforderlich.'});
    let size=0,chunks=[];for await(const chunk of req){size+=chunk.length;if(size>1048576)return send(413,{error:'Bild zu groß.'});chunks.push(chunk);}
    const image=Buffer.concat(chunks);if(image.length<4||image[0]!==255||image[1]!==216)return send(400,{error:'Ungültiges JPEG.'});
    if(isMonitor){
     if(!monitorRequested||!monitorInfo.ready||(req.headers['x-monitor-profile']&&req.headers['x-monitor-profile']!==monitorProfile))return send(409,{error:'Monitorprofil wurde gewechselt.'});
     monitorFrame=image;monitorFrameTime=Date.now();monitorSequence++;
     monitorTimes.push({time:monitorFrameTime,bytes:image.length});
     monitorTimes=monitorTimes.filter(sample=>sample.time>monitorFrameTime-2000);
    }else{frame=image;frameTime=Date.now();lastPhone=Date.now();}return send(200,{ok:true});
   }
   if(!req.headers['content-type']?.startsWith('application/json'))return send(415,{error:'JSON erforderlich.'});
   let text='';for await(const chunk of req){text+=chunk;if(Buffer.byteLength(text)>65536)return send(413,{error:'Nachricht zu groß.'});}
   let body;try{body=JSON.parse(text);}catch{return send(400,{error:'Ungültiges JSON.'});}
   if(!body||typeof body!=='object'||Array.isArray(body))return send(400,{error:'JSON-Objekt erforderlich.'});
   if(url.pathname==='/api/spotify/control'){
    if(!['tracks','more','play','toggle','previous','next'].includes(body.command))return send(400,{error:'Unbekannte Spotify-Aktion.'});
    try{return send(200,await spotify.perform(body.command,body));}catch(error){return send(error.status||409,{error:error.message});}
   }
   if(url.pathname==='/api/monitor/register'){monitorInfo={ready:body.ready===true,label:String(body.label||'').slice(0,100),displayId:body.displayId,width:Number(body.width)||0,height:Number(body.height)||0};if(!monitorInfo.ready){monitorRequested=false;monitorFrame=null;}return send(200,{ok:true});}
   if(url.pathname==='/api/monitor/control'){if(typeof body.enabled!=='boolean')return send(400,{error:'Monitorzustand fehlt.'});if(body.enabled&&!monitorInfo.ready)return send(409,{error:'Virtueller Monitor noch nicht verfügbar. Windows-App und Treiber prüfen.'});monitorRequested=body.enabled;if(!monitorRequested){monitorFrame=null;monitorFrameTime=0;monitorTimes=[];}return send(200,{ok:true});}
   if(url.pathname==='/api/monitor/profile'){
    if(!monitorProfiles.has(body.profile))return send(400,{error:'Unbekanntes Monitorprofil.'});
    const change=profileSave.catch(()=>{}).then(async()=>{
     if(monitorProfile===body.profile)return;
     await saveProfile(body.profile);
     monitorProfile=body.profile;monitorFrame=null;monitorFrameTime=0;monitorTimes=[];
    });
    profileSave=change;
    await change;
    return send(200,{profile:monitorProfile,capture:monitorCapture()});
   }
   if(url.pathname==='/api/obs/setup'){try{return send(200,await setupCamera(`http://127.0.0.1:17839/?token=${token}&mode=receiver`));}catch(e){return send(409,{error:e.message});}}
   if(url.pathname==='/api/obs/action'){if(!['record','virtual-camera','scene'].includes(body.action))return send(400,{error:'Ungültiger OBS-Befehl.'});try{return send(200,await obsAction(body.action,body.scene));}catch(e){return send(409,{error:e.message});}}
   if(url.pathname==='/api/heartbeat'){lastPhone=Date.now();phoneView={tab:String(body.tab||'').slice(0,20),width:Number(body.width)||0,height:Number(body.height)||0,full:body.full===true,ack:Number(body.ack)||0};return send(200,{ok:true,command:command&&Date.now()-command.time<15000&&command.seq>Number(body.ack||0)?command:null});}
   if(url.pathname==='/api/phone-command'){
    if(body.tab==='monitor'&&body.connect&&!monitorInfo.ready)return send(409,{error:'Virtueller Monitor noch nicht verfügbar.'});
    if(!['deck','camera','monitor','tools','focus','obs','spotify'].includes(body.tab)||body.connect&&body.tab!=='monitor')return send(400,{error:'Ungültiger Handy-Modus.'});
    if(Date.now()-lastPhone>8000)return send(409,{error:'Handy ist nicht verbunden. Bitte zuerst per USB verbinden.'});
    if(body.camera!==undefined&&(body.tab!=='camera'||!['start','stop'].includes(body.camera)))return send(400,{error:'Ungültiger Kamerabefehl.'});
    command={tab:body.tab,connect:body.connect===true,camera:body.camera||null,seq:++sequence,time:Date.now()};return send(200,{ok:true});
   }
   if(url.pathname==='/api/camera-stop'){frame=null;frameTime=0;return send(200,{ok:true});}
   if(url.pathname==='/api/monitor-report'){monitorReport={status:String(body.status||'').slice(0,500),error:String(body.error||'').slice(0,500),width:Number(body.width)||0,height:Number(body.height)||0,time:Date.now()};return send(200,{ok:true});}
   if(url.pathname==='/api/action'){
    if(!actions.includes(body.action))return send(400,{error:'Unbekannte Taste.'});
    if(busy)return send(429,{error:'Bitte kurz warten.'});
    busy=true;try{const result=await execute(body.action);if(result?.discord){discordState={available:true,...result.discord};discordChecked=Date.now();}return send(200,{ok:true,...(result?.discord?{discord:result.discord}:{})});}catch(e){if(body.action.startsWith('discord-'))return send(409,{error:e.message});throw e;}finally{busy=false;}
   }
   if(url.pathname==='/api/signal'){
    if(!['phone','receiver'].includes(body.role)||!['offer','answer','ice','bye','ready'].includes(body.type)||typeof body.from!=='string'||body.from.length>80||typeof body.to!=='string'||body.to.length>80)return send(400,{error:'Ungültiges Kamerasignal.'});
    events.push({...body,seq:++sequence});events=events.slice(-150);return send(200,{ok:true});
   }
   return send(404,{error:'Nicht gefunden.'});
  }catch(error){console.error(error.message);if(!res.headersSent)send(500,{error:'Vorgang fehlgeschlagen. Details im PC-Protokoll.'});else res.end();}
 });return server;
}
async function main(){
 await mkdir(path.join(root,'state'),{recursive:true});
 const stateFile=path.join(root,'state','connection.json');let state;
 try{state=JSON.parse(await readFile(stateFile,'utf8'));if(!/^[a-f0-9]{64}$/.test(state.token))throw Error('Ungültiger Schlüssel');}catch(e){if(e.code!=='ENOENT')throw e;state={token:randomBytes(32).toString('hex')};await writeFile(stateFile,JSON.stringify(state),{flag:'wx'});}
 const profileFile=path.join(root,'state','monitor-profile.json');
 let initialProfile;
 try{initialProfile=JSON.parse(await readFile(profileFile,'utf8')).profile;}catch(error){if(error.code!=='ENOENT')console.error('Monitorprofil konnte nicht geladen werden.');}
 const saveProfile=async profile=>{
  await writeFile(profileFile+'.tmp',JSON.stringify({profile}));
  await rename(profileFile+'.tmp',profileFile);
 };
 const server=createCompanion({...state,initialProfile,saveProfile});server.listen(17839,'127.0.0.1',async()=>{
  const base=`http://127.0.0.1:17839/?token=${state.token}`;
  await writeFile(path.join(root,'state','links.json'),JSON.stringify({pc:base,phone:base+'&mode=phone',obs:base+'&mode=receiver'},null,2));
  console.log('RedmiDesk läuft lokal auf Port 17839. Persönliche Links: state/links.json');
 });server.on('error',error=>{console.error(error.code==='EADDRINUSE'?'RedmiDesk läuft bereits oder Port 17839 ist belegt.':error.message);process.exitCode=1;});
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)main().catch(e=>{console.error(e.message);process.exitCode=1;});
