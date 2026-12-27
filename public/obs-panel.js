const t=window.redmiI18n.t;
export function installOBS({api,tell,tab,mode,setStatus}) {
 const nav=document.querySelector('nav');
 const button=document.createElement('button');
 button.dataset.tab='obs';
 button.innerHTML='<svg aria-hidden="true"><use href="#icon-obs"/></svg><span>OBS</span>';
 button.onclick=()=>tab('obs');
 nav.appendChild(button);

 const panel=document.createElement('section');
 panel.id='obs';
 panel.className='panel';
 panel.hidden=true;
 panel.innerHTML=`
  <div class="section-title"><h2>OBS Studio</h2><span class="pill" id="obsConnection" data-state="waiting" role="status">OBS wird geprüft …</span></div>
  <div class="obs-layout">
   <article class="card">
    <h3>Redmi-Facecam</h3>
    <div class="toolbar">
     <button id="obsShowCamera" class="primary">Facecam-Szene anzeigen</button>
     <button id="obsOpen">OBS öffnen</button>
    </div>
    <div class="toolbar">
     <button id="obsPhoneCameraOn">Handy-Kamera starten</button>
     <button id="obsPhoneCameraOff">Handy-Kamera aus</button>
    </div>
    <details class="details">
     <summary>Kameraquelle einrichten</summary>
     <p>Erstellt oder aktualisiert die USB-Kamera in „RedmiDesk - Facecam“.</p>
     <div class="copy-row"><button id="obsSetupCamera">Quelle einrichten</button></div>
    </details>
   </article>
   <article class="card">
    <h3>Regie</h3>
    <label>Szene<select id="obsScenes"></select></label>
    <div class="toolbar">
     <button id="obsSelectScene">Szene anzeigen</button>
     <button id="obsRecord">Aufnahme starten</button>
     <button id="obsVirtual">Virtuelle Kamera starten</button>
    </div>
    <p class="hint" id="obsState">Warte auf OBS am PC …</p>
   </article>
  </div>`;
  window.redmiI18n.markup(panel);
 document.querySelector('main').insertBefore(panel,document.getElementById('appVersion'));

 const $=id=>document.getElementById(id);
 const controls=['obsShowCamera','obsSetupCamera','obsScenes','obsSelectScene','obsRecord','obsVirtual'];
 const cameraScene='RedmiDesk - Facecam';
 let busy=false,refreshing=false,lastScenes='';
 controls.forEach(id=>{$(id).disabled=true;});

 function showDisconnected(message) {
  setStatus($('obsConnection'),t('OBS nicht verbunden'),'error');
  $('obsState').textContent=message;
  $('obsOpen').hidden=false;
  controls.forEach(id=>{$(id).disabled=true;});
  for(const id of ['obsRecord','obsVirtual'])$(id).removeAttribute('aria-pressed');
 }
 async function refresh() {
  if(busy||refreshing)return;
  refreshing=true;
  try {
   const state=await api('obs/status');
   if(busy)return;
   if(!state.connected){showDisconnected(t('Öffne OBS am PC, um Szenen und Aufnahme zu steuern.'));return;}
   setStatus($('obsConnection'),t('OBS verbunden'),'live');
   $('obsOpen').hidden=true;
   controls.forEach(id=>{$(id).disabled=false;});
   $('obsShowCamera').disabled=!state.scenes.includes(cameraScene);
   const scenes=JSON.stringify(state.scenes);
   if(scenes!==lastScenes) {
    const current=$('obsScenes').value;
    $('obsScenes').replaceChildren(...state.scenes.map(scene=>new Option(scene,scene)));
    $('obsScenes').value=state.scenes.includes(current)?current:state.scene;
    lastScenes=scenes;
   }
   $('obsRecord').textContent=state.recording?t('Aufnahme stoppen'):t('Aufnahme starten');
   $('obsRecord').setAttribute('aria-pressed',String(state.recording));
   $('obsVirtual').textContent=state.virtualCamera?t('Virtuelle Kamera stoppen'):t('Virtuelle Kamera starten');
   $('obsVirtual').setAttribute('aria-pressed',String(state.virtualCamera));
   $('obsState').textContent=t('Aktiv: ')+state.scene+(state.recording?t(' · Aufnahme läuft'):'')+(state.virtualCamera?t(' · Virtuelle Kamera an'):'');
  }catch(error){if(!busy)showDisconnected(error.message);}
  finally{refreshing=false;}
 }
 async function perform(work) {
  if(busy)return;
  busy=true;
  panel.setAttribute('aria-busy','true');
  try{await work();tell(t('OBS-Befehl ausgeführt.'));}
  catch(error){tell(error.message,'error');}
  finally{busy=false;panel.removeAttribute('aria-busy');refresh();}
 }
 $('obsOpen').onclick=()=>perform(()=>api('action',{action:'open-obs'}));
 $('obsShowCamera').onclick=()=>perform(()=>api('obs/action',{action:'scene',scene:cameraScene}));
 $('obsSetupCamera').onclick=()=>perform(()=>api('obs/setup',{}));
 $('obsSelectScene').onclick=()=>perform(()=>api('obs/action',{action:'scene',scene:$('obsScenes').value}));
 $('obsRecord').onclick=()=>perform(()=>api('obs/action',{action:'record'}));
 $('obsVirtual').onclick=()=>perform(()=>api('obs/action',{action:'virtual-camera'}));
 if(mode==='phone'){
  $('obsPhoneCameraOn').onclick=()=>{tab('camera');$('cameraStart').click();};
  $('obsPhoneCameraOff').onclick=()=>window.stopCamera();
 }else{
  $('obsPhoneCameraOn').onclick=()=>api('phone-command',{tab:'camera',camera:'start'}).then(()=>tell(t('Kamera am Redmi angefordert.'))).catch(error=>tell(error.message,'error'));
  $('obsPhoneCameraOff').onclick=()=>api('phone-command',{tab:'camera',camera:'stop'}).then(()=>tell(t('Kamera aus am Redmi angefordert.'))).catch(error=>tell(error.message,'error'));
 }
 setInterval(()=>{if(!panel.hidden)refresh();},2000);
 button.addEventListener('click',refresh);
}
