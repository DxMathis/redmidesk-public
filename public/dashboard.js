'use strict';
const t=window.redmiI18n.t;

const params=new URLSearchParams(location.search),token=params.get('token'),mode=params.get('mode')||'desktop',$=id=>document.getElementById(id);
const isPreview=params.get('preview')==='1';
let stream=null,generation=0,uploadController=null,monitorActive=false,commandAck=0;
async function api(route,data,options={}){let r;try{r=await fetch('/api/'+route,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+token,...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{}),...options});}catch{throw Error(t('USB-Verbindung zum PC getrennt. Kabel prüfen; die Windows-App verbindet nach dem Einstecken automatisch neu.'));}if(!r.ok){let e;try{e=await r.json();}catch{}throw Error(t(e?.error)||t('Verbindung zum PC fehlgeschlagen.'));}if(r.status===204)return null;return r.json();}
let messageTimeout;
function tell(text, state='live') {
 const message=$('message');
 clearTimeout(messageTimeout);
 message.dataset.state=state;
 message.textContent=t(text);
 messageTimeout=setTimeout(()=>{message.textContent='';},state==='error'?8000:2500);
}
function setStatus(element, text, state) {
 const label=t(text);if(element.textContent!==label)element.textContent=label;
 element.dataset.state=state;
}
function tab(name,autoConnect=true) {
 if(!$(name)?.classList.contains('panel'))return;
 setFullscreen(false);
 document.querySelectorAll('.panel').forEach(panel=>{panel.hidden=panel.id!==name;});
 document.querySelectorAll('[data-tab]').forEach(button=>{
  const selected=button.dataset.tab===name;
  button.classList.toggle('selected',selected);
  if(selected)button.setAttribute('aria-current','page');
  else button.removeAttribute('aria-current');
 });
 if(mode!=='phone')return;
 if(!isPreview)try{localStorage.setItem('redmiDesk.lastTab',name);}catch{}
 window.scrollTo(0,0);
 if(name==='monitor'&&autoConnect)startMonitor().catch(()=>{});
}
document.querySelectorAll('[data-tab]').forEach(button=>{button.onclick=()=>tab(button.dataset.tab);});
document.querySelector('.brand').onclick=event=>{event.preventDefault();tab('deck');};

function showDiscord(state) {
 const controls=[
  ['discord-mute',state?.muted,t('Mikrofon'),t('Mikrofon an'),t('Mikrofon stumm')],
  ['discord-deafen',state?.deafened,t('Discord-Ton'),t('Discord-Ton an'),t('Discord-Ton aus')]
 ];
 for(const [action,on,unknown,enabled,disabled] of controls) {
  for(const button of document.querySelectorAll('[data-action="'+action+'"]')){
   button.classList.toggle('discord-active',on===true);
   if(typeof on==='boolean')button.setAttribute('aria-pressed',String(on));
   else button.removeAttribute('aria-pressed');
   button.querySelector('strong').textContent=on===true?disabled:on===false?enabled:unknown;
  }
 }
}
let discordRevision=0;
document.addEventListener('click',async event=>{
  const button=event.target.closest('button[data-action]');
  if(!button||button.disabled)return;
  const action=button.dataset.action;
  if(action.startsWith('discord-'))discordRevision++;
  button.disabled=true;
  button.setAttribute('aria-busy','true');
  try {
   const result=await api('action',{action});
   if(result.discord) {
    discordRevision++;
    showDiscord(result.discord);
    tell(result.discord.deafened?t('Discord · Mikrofon und Ton aus'):result.discord.muted?t('Discord · Mikrofon stumm'):t('Discord · Mikrofon und Ton an'));
   }else tell(t('Befehl an Windows gesendet.'));
  }catch(error){tell(error.message,'error');}
  finally{button.disabled=false;button.removeAttribute('aria-busy');}
});
async function cameraLoop(epoch){
 const video=$('localVideo'),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');let errors=0;
 while(stream&&epoch===generation){const start=Date.now();try{
  if(video.readyState<2){await new Promise(r=>setTimeout(r,80));continue;}
  const sharp=$('quality').value==='sharp',scale=Math.min(1,(sharp?1280:640)/video.videoWidth);canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);ctx.drawImage(video,0,0,canvas.width,canvas.height);
  const jpeg=await new Promise(r=>canvas.toBlob(r,'image/jpeg',sharp?.78:.65));if(epoch!==generation||!jpeg)break;
  uploadController=new AbortController();const timeout=setTimeout(()=>uploadController?.abort(),4000);
  try{const response=await fetch('/api/frame',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'image/jpeg'},body:jpeg,signal:uploadController.signal});if(!response.ok)throw Error(t('Bildübertragung fehlgeschlagen'));}finally{clearTimeout(timeout);uploadController=null;}
  errors=0;
  setStatus($('cameraBadge'),t('Live über USB'),'live');
  $('cameraStatus').textContent=canvas.width+' × '+canvas.height+t(' · Bildübertragung ohne Mikrofon');
 }catch(error){if(epoch!==generation)break;errors++;setStatus($('cameraBadge'),t('Verbindet neu …'),'waiting');if(errors>=4){stopCamera();tell(t('Kamera gestoppt. Prüfe die USB-Verbindung und starte die Kamera erneut.'),'error');break;}}
 await new Promise(r=>setTimeout(r,Math.max(0,100-(Date.now()-start))));
 }
}
async function stopCamera(){generation++;uploadController?.abort();if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('localVideo').srcObject=null;$('cameraStart').disabled=false;$('cameraStop').disabled=true;$('facing').disabled=false;$('quality').disabled=false;setStatus($('cameraBadge'),t('Kamera aus'),'idle');$('cameraStatus').textContent=t('Bildübertragung ohne Mikrofon.');try{await api('camera-stop',{});}catch{}}
window.stopCamera=stopCamera;
$('cameraStart').onclick=async()=>{
 const epoch=++generation;
 $('cameraStart').disabled=true;
 $('facing').disabled=true;
 $('quality').disabled=true;
 setStatus($('cameraBadge'),t('Kamera startet …'),'waiting');
 try{
  const sharp=$('quality').value==='sharp';
  const acquired=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:$('facing').value},width:{ideal:sharp?1280:640},height:{ideal:sharp?720:480},frameRate:{ideal:15,max:20}},audio:false});
  if(epoch!==generation){acquired.getTracks().forEach(t=>t.stop());return;}
  stream=acquired;
  $('localVideo').srcObject=stream;
  await $('localVideo').play();
  if(epoch!==generation)return;
  $('cameraStop').disabled=false;
  cameraLoop(epoch);
 }catch(e){if(epoch===generation){await stopCamera();tell(t('Kamera nicht verfügbar. ')+e.message,'error');}}
};
$('cameraStop').onclick=stopCamera;
const monitorImage=$('monitorImage'),fullButton=$('monitorFullscreen'),fullExit=$('monitorFullExit');
fullButton.hidden=mode!=='phone';
if(mode==='phone')$('monitorStop').hidden=true;
if(mode==='desktop')$('monitorPlaceholder').lastElementChild.textContent=t('Das Monitorbild erscheint am Android-Handy.');
function setFullscreen(full) {
 document.body.classList.toggle('monitor-full',full);
 document.querySelector('header').inert=full;
 document.querySelector('.shell').inert=full;
}
function enterFullscreen() {
 if(fullButton.disabled||$('monitor').hidden)return;
 setFullscreen(true);
 fullExit.focus();
}
function exitFullscreen() {
 setFullscreen(false);
 (fullButton.disabled?$('monitorStart'):fullButton).focus();
}
fullButton.onclick=monitorImage.onclick=enterFullscreen;
fullExit.onclick=exitFullscreen;
window.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&document.body.classList.contains('monitor-full'))exitFullscreen();
});
let monitorEpoch=0,monitorWanted=false,monitorPaused=false,monitorStarting=false;
let profilePending=false;
function monitorLoop(epoch){monitorImage.src='/api/monitor-stream?token='+token+'&session='+epoch;}
monitorImage.onerror=()=>{
 if(!monitorActive)return;
 const epoch=monitorEpoch;
 setStatus($('monitorStatus'),t('Verbindet neu …'),'waiting');
 setTimeout(async()=>{
  if(!monitorActive||epoch!==monitorEpoch)return;
  try{await api('monitor/control',{enabled:true});if(epoch===monitorEpoch)monitorLoop(epoch);}
  catch{if(epoch===monitorEpoch)monitorImage.onerror();}
 },900);
};
async function startMonitor() {
 if(mode==='desktop'){
  await api('phone-command',{tab:'monitor',connect:true});
  monitorPaused=false;
  tell(t('Monitor am Android-Handy angefordert.'));
  return;
 }
 monitorWanted=true;
 monitorPaused=false;
 if(monitorStarting||monitorActive)return;
 monitorStarting=true;
 $('monitorStart').disabled=true;
 setStatus($('monitorStatus'),t('Verbindet …'),'waiting');
 try{
  await api('monitor/control',{enabled:true});
  if(!monitorWanted)return;
  monitorActive=true;
  monitorLoop(++monitorEpoch);
  $('monitorStart').hidden=true;
  $('monitorStop').hidden=false;
  $('monitorStop').disabled=false;
 }finally{monitorStarting=false;}
}
async function stopMonitor() {
 monitorWanted=false;
 monitorActive=false;
 monitorPaused=true;
 monitorEpoch++;
 setFullscreen(false);
 monitorImage.hidden=true;
 monitorImage.removeAttribute('src');
 $('monitorPlaceholder').hidden=false;
 fullButton.disabled=true;
 $('monitorStart').hidden=false;
 $('monitorStart').disabled=false;
 if(mode==='phone')$('monitorStop').hidden=true;
 $('monitorStop').disabled=true;
 setStatus($('monitorStatus'),t('Bild pausiert'),'idle');
 try{await api('monitor/control',{enabled:false});}catch(error){tell(error.message,'error');}
}
function updateMonitor(status) {
 const {monitorEnabled,monitorInfo,monitorLive,monitorFPS,monitorKbps,monitorProfile,monitorCapture,phoneConnected}=status;
 const profile=$('monitorProfile');
 profile.disabled=!monitorProfile||profilePending;
 if(monitorProfile&&!profilePending)profile.value=monitorProfile;
 $('monitorStart').disabled=!monitorEnabled||monitorStarting||monitorActive||(mode==='desktop'&&!phoneConnected);
 $('monitorStop').disabled=mode==='phone'?!monitorActive:!monitorLive;
 fullButton.disabled=!monitorActive||!monitorLive;
 monitorImage.hidden=!monitorActive||!monitorLive;
 $('monitorPlaceholder').hidden=!monitorImage.hidden;
 const badge=$('monitorStatus');
 if(monitorLive)setStatus(badge,'USB live · '+(monitorCapture?.width||monitorInfo.width)+' × '+(monitorCapture?.height||monitorInfo.height)+' · '+monitorFPS+' FPS','live');
 else if(!monitorEnabled)setStatus(badge,t('Virtueller Bildschirm fehlt'),'error');
 else if(mode==='desktop'&&!phoneConnected)setStatus(badge,t('Warte auf Android-Handy per USB'),'waiting');
 else if(monitorPaused)setStatus(badge,t('Bild pausiert'),'idle');
 else if(monitorWanted)setStatus(badge,t('Warte auf Bild …'),'waiting');
 else setStatus(badge,t('Bereit · ')+monitorInfo.width+' × '+monitorInfo.height,'idle');
 $('monitorMetrics').textContent=monitorLive&&monitorKbps!==undefined
  ?t('JPEG-Datenrate am PC: ')+(monitorKbps/1000).toLocaleString(window.redmiI18n.locale,{maximumFractionDigits:2})+' Mbit/s'
  :monitorEnabled?t('Bildrate und Datenrate werden bei aktiver Übertragung gemessen.'):t('Prüfe in Windows, ob der virtuelle Bildschirm aktiv ist.');
}
$('monitorProfile').onchange=async event=>{
 const select=event.currentTarget;
 profilePending=true;
 select.disabled=true;
 try{
  await api('monitor/profile',{profile:select.value});
  tell(t('Monitorprofil gespeichert.'));
 }catch(error){tell(error.message,'error');}
 finally{profilePending=false;status();}
};
$('monitorStart').onclick=()=>startMonitor().catch(e=>tell(e.message,'error'));
$('monitorStop').onclick=stopMonitor;
const obsUrl=new URL(location.href);obsUrl.searchParams.set('mode','receiver');$('obsLink').value=obsUrl.href;
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('obsLink').value);tell(t('Persönlicher OBS-Link kopiert.'));}catch{tell(t('Bitte den Link im Feld markieren und kopieren.'),'error');}};
$('reconnect').onclick=async()=>{if(!window.redmiDesktop){tell(t('Bitte die Windows-EXE starten, um das Handy automatisch zu verbinden.'),'error');return;}$('reconnect').disabled=true;try{const result=await window.redmiDesktop.connect();tell(result.message,result.ok?'live':'error');}catch(e){tell(e.message,'error');}finally{$('reconnect').disabled=false;status();}};
const usbLabels={checking:t('USB wird geprüft'),missing:t('Kein USB-Gerät'),multiple:t('Mehrere USB-Geräte'),unauthorized:t('USB-Freigabe fehlt'),offline:t('Android-Handy antwortet nicht'),reverse:t('USB-Weiterleitung fehlt'),apk:t('App am Android-Handy fehlt'),adb:t('USB-Diagnose fehlgeschlagen'),ready:t('Warte auf RedmiDesk')};
let polling=false;
async function status() {
 if(polling)return;
 polling=true;
 const connection=$('status').parentElement;
 try{
  if(mode==='phone'&&!isPreview){
   const reply=await api('heartbeat',{ack:commandAck,tab:document.querySelector('.panel:not([hidden])')?.id,width:innerWidth,height:innerHeight,full:document.body.classList.contains('monitor-full')});
   if(reply.command?.seq>commandAck){
    const {seq,tab:name,connect,camera}=reply.command;
    commandAck=seq;
    tab(name,false);
    if(name==='monitor'&&connect)startMonitor().catch(error=>tell(error.message,'error'));
    if(name==='monitor'&&!connect)await stopMonitor();
    if(camera==='start'&&!stream)$('cameraStart').click();
    if(camera==='stop')await stopCamera();
   }
  }
  const state=await api('status');
  const connected=mode==='phone'||state.phoneConnected;
  const usbLabel=connected?(mode==='phone'?t('USB · PC verbunden'):t('USB · Android-Handy verbunden')):t('USB · Warte auf Android-Handy');
  if($('status').textContent!==usbLabel)$('status').textContent=usbLabel;
  connection.dataset.state=connected?'live':'waiting';
  $('phoneState').textContent=state.phoneConnected?t('Android-Handy verbunden'):t('Warte auf Android-Handy');
  $('cameraState').textContent=state.cameraLive?t('Live über USB'):t('Kamera aus');
  if(mode==='desktop')setStatus($('cameraBadge'),$('cameraState').textContent,state.cameraLive?'live':'idle');
  updateMonitor(state);
  if(mode==='phone'&&!$('monitor').hidden&&monitorWanted&&state.monitorEnabled)startMonitor().catch(()=>{});
  if(window.redmiDesktop){
   const info=await window.redmiDesktop.info();
   $('displayCount').textContent=info.displays.length+t(' aktive Displays');
   $('displayDetails').textContent=state.monitorEnabled
    ?t('Virtuelles Display · ')+state.monitorInfo.width+' × '+state.monitorInfo.height
    :t('Virtueller Bildschirm fehlt. Prüfe die Windows-Anzeigeeinstellungen.');
   if(info.usb){
    $('phoneState').textContent=state.phoneConnected?t('Android-Handy verbunden'):usbLabels[info.usb.code]||t('Warte auf Android-Handy');
    $('usbDetails').textContent=state.phoneConnected?t('RedmiDesk antwortet über USB.'):t(info.usb.message);
   }
   $('appVersion').textContent=t('RedmiDesk für Windows · ')+info.version;
  }
  if(!$('deck').hidden&&!document.querySelector('[data-action^="discord-"][aria-busy]')){
   const revision=discordRevision;
   const discord=await api('discord/status').catch(()=>null);
   if(revision===discordRevision)showDiscord(discord);
  }
 }catch{
  const label=mode==='phone'?t('USB getrennt · Kabel prüfen'):t('Lokaler Dienst getrennt');
  if($('status').textContent!==label)$('status').textContent=label;
  connection.dataset.state='error';
  setStatus($('monitorStatus'),label,'error');
  showDiscord(null);
 }finally{polling=false;}
}
async function receiveFrames(){let previous=null;while(mode==='receiver'){try{const response=await fetch('/api/frame',{headers:{Authorization:'Bearer '+token},cache:'no-store'});if(response.status===200){const blob=await response.blob(),url=URL.createObjectURL(blob);$('remoteImage').src=url;document.body.classList.add('live');if(previous)URL.revokeObjectURL(previous);previous=url;}else{document.body.classList.remove('live');$('remoteImage').removeAttribute('src');}}catch{document.body.classList.remove('live');}await new Promise(r=>setTimeout(r,90));}}
const timerKey='redmiDesk.timer';let timer={remaining:25*60,end:null};try{timer={...timer,...JSON.parse(localStorage.getItem(timerKey)||'{}')};}catch{}
function saveTimer(){try{localStorage.setItem(timerKey,JSON.stringify(timer));}catch{}}
function timerTick(){let seconds=timer.end?Math.max(0,Math.ceil((timer.end-Date.now())/1000)):timer.remaining;if(timer.end&&seconds===0){timer.end=null;timer.remaining=0;saveTimer();tell(t('Fokuszeit beendet. Zeit für eine Pause.'));}$('timerDisplay').textContent=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');$('timerStart').textContent=timer.end?t('Pausieren'):t('Starten');}
$('timerStart').onclick=()=>{if(timer.end){timer.remaining=Math.max(0,Math.ceil((timer.end-Date.now())/1000));timer.end=null;}else{if(timer.remaining===0)timer.remaining=25*60;timer.end=Date.now()+timer.remaining*1000;}saveTimer();timerTick();};
$('timerReset').onclick=()=>{timer={remaining:25*60,end:null};saveTimer();timerTick();};document.querySelectorAll('[data-minutes]').forEach(b=>b.onclick=()=>{timer={remaining:Number(b.dataset.minutes)*60,end:null};saveTimer();timerTick();});
try{$('notes').value=localStorage.getItem('redmiDesk.notes')||'';}catch{}$('notes').oninput=()=>{try{localStorage.setItem('redmiDesk.notes',$('notes').value);$('notesStatus').textContent=t('Lokal gespeichert · ')+new Date().toLocaleTimeString(window.redmiI18n.locale,{hour:'2-digit',minute:'2-digit'});}catch{$('notesStatus').textContent=t('Lokaler Speicher nicht verfügbar.');}};
if(mode==='receiver'){document.body.classList.add('receiving');$('receiver').hidden=false;receiveFrames();}
else{document.body.classList.toggle('phone',mode==='phone');$('pcIntro').hidden=mode==='phone';$('phoneCamera').hidden=mode!=='phone';$('cameraPreview').hidden=mode!=='phone';status();setInterval(status,1800);timerTick();setInterval(timerTick,500);}
window.addEventListener('pagehide',()=>{if(stream)stopCamera();});
if(mode!=='receiver')Promise.allSettled([
 import('/obs-panel.js?token='+token).then(module=>module.installOBS({api,tell,tab,mode,setStatus})),
 import('/deck-profiles.js?token='+token).then(module=>module.installProfiles({tab})),
 import('/spotify-panel.js?token='+token).then(module=>module.installSpotify({api,tell,tab,setStatus}))
]).then(results=>{
 if(results.some(result=>result.status==='rejected'))tell(t('Eine Ansicht konnte nicht geladen werden. Öffne RedmiDesk erneut.'),'error');
 if(mode==='phone'&&!isPreview)try{tab(localStorage.getItem('redmiDesk.lastTab'));}catch{}
});


