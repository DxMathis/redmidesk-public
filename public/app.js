'use strict';
const q=new URLSearchParams(location.search),token=q.get('token'),mode=q.get('mode')||'desktop';
const $=id=>document.getElementById(id);let camera=null,peer=null,peerId=null,cursor=0,polling=false,iceQueue=[],currentSession=null;
const role=mode==='receiver'?'receiver':'phone',id=crypto.getRandomValues(new Uint32Array(4)).join('-');
async function api(route,data){const response=await fetch('/api/'+route,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+token,...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});const value=await response.json();if(!response.ok)throw Error(value.error||'Verbindung fehlgeschlagen');return value;}
const tell=message=>{$('message').textContent=message;};
const signal=(type,to,data,session=currentSession)=>api('signal',{role,from:id,to,type,data,session});
function closePeer(){if(peer)peer.close();peer=null;peerId=null;iceQueue=[];}
function makePeer(remote,session){closePeer();currentSession=session;peerId=remote;const pc=new RTCPeerConnection({iceServers:[]});peer=pc;pc.onicecandidate=e=>{if(e.candidate)signal('ice',remote,e.candidate.toJSON(),session).catch(e=>tell(e.message));};pc.onconnectionstatechange=()=>{if(role==='phone')$('cameraStatus').textContent=pc.connectionState==='connected'?'Kamera mit OBS verbunden.':'Kameraverbindung: '+pc.connectionState;};pc.ontrack=e=>{$('remoteVideo').srcObject=e.streams[0];$('remoteVideo').play().catch(()=>{});document.body.classList.add('hasVideo');};return pc;}
async function offer(remote){if(!camera)return;const pc=makePeer(remote,id+'-'+Date.now());camera.getTracks().forEach(t=>pc.addTrack(t,camera));await pc.setLocalDescription(await pc.createOffer());await signal('offer',remote,pc.localDescription);}
async function receive(e){
 if(e.type==='ready'&&camera){await offer(e.from);return;}
 if(e.type==='offer'&&role==='receiver'){
  const pc=makePeer(e.from,e.session);await pc.setRemoteDescription(e.data);await pc.setLocalDescription(await pc.createAnswer());await signal('answer',e.from,pc.localDescription);return;
 }
 if(e.session!==currentSession||e.from!==peerId)return;
 if(e.type==='answer'&&peer){await peer.setRemoteDescription(e.data);for(const candidate of iceQueue)await peer.addIceCandidate(candidate);iceQueue=[];}
 if(e.type==='ice'&&peer){if(peer.remoteDescription)await peer.addIceCandidate(e.data);else iceQueue.push(e.data);}
 if(e.type==='bye'){closePeer();$('remoteVideo').srcObject=null;document.body.classList.remove('hasVideo');}
}
async function poll(){if(polling)return;polling=true;try{
 const result=await api('events?role='+role+'&id='+id+'&after='+cursor);cursor=result.cursor;for(const e of result.events)await receive(e);
 const status=await api('status');$('status').textContent=mode==='desktop'?(status.phoneConnected?'Handy-Oberfläche verbunden':'Warte auf das Handy'):'PC verbunden · USB';
 if(camera&&!peer&&status.receiver)await offer(status.receiver);
}catch(error){$('status').textContent='PC nicht erreichbar';tell(error.message);}finally{polling=false;}}
function stopCamera(){if(peerId)signal('bye',peerId,null).catch(()=>{});closePeer();if(camera)camera.getTracks().forEach(t=>t.stop());camera=null;$('localVideo').srcObject=null;$('cameraStart').disabled=false;$('cameraStop').disabled=true;$('facing').disabled=false;$('cameraStatus').textContent='Die Kamera ist aus.';}
document.querySelectorAll('[data-tab]').forEach(button=>button.onclick=()=>{document.querySelectorAll('.panel').forEach(p=>p.hidden=p.id!==button.dataset.tab);document.querySelectorAll('[data-tab]').forEach(b=>b.classList.toggle('selected',b===button));});
document.querySelectorAll('[data-action]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{await api('action',{action:button.dataset.action});tell(button.dataset.action==='discord-mute'?'Mute-Tastenkombination gesendet.':'Taste gesendet.');}catch(e){tell(e.message);}finally{button.disabled=false;}});
$('cameraStart').onclick=async()=>{try{$('cameraStart').disabled=true;camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:$('facing').value},width:{ideal:1280},height:{ideal:720},frameRate:{ideal:24,max:30}},audio:false});$('localVideo').srcObject=camera;$('cameraStop').disabled=false;$('facing').disabled=true;$('cameraStatus').textContent='Kamera an. Warte auf die OBS-Browser-Quelle …';await poll();}catch(e){stopCamera();tell('Kamera konnte nicht gestartet werden: '+e.message);}};
$('cameraStop').onclick=stopCamera;
$('preview').onclick=()=>{const url=new URL(location.href);url.searchParams.set('mode','phone');location.href=url;};
$('copy').onclick=async()=>{try{await navigator.clipboard.writeText($('obsLink').value);tell('OBS-Link kopiert.');}catch{tell('Bitte den Link im Feld markieren und kopieren.');}};
if(mode==='receiver'){$('receiver').hidden=false;document.body.classList.add('receiving');api('events?role=receiver&id='+id+'&after=0').then(r=>{cursor=r.cursor;return signal('ready','',null);}).catch(e=>tell(e.message));}
else if(mode==='phone')$('phone').hidden=false;
else{$('desktop').hidden=false;const url=new URL(location.href);url.searchParams.set('mode','receiver');$('obsLink').value=url.href;}
if(mode!=='desktop')setInterval(poll,700);else setInterval(async()=>{try{const s=await api('status');$('status').textContent=s.phoneConnected?'Handy-Oberfläche verbunden':'Warte auf das Handy';}catch{$('status').textContent='PC-Dienst nicht erreichbar';}},2000);
window.addEventListener('pagehide',()=>{if(camera)stopCamera();});
if(mode!=='desktop')poll();
