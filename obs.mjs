import {readFile} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
export const cameraScene='RedmiDesk - Facecam',cameraInput='RedmiDesk - Livekamera';
const hash=s=>createHash('sha256').update(s).digest('base64');
export async function withOBS(callback){
 const config=JSON.parse(await readFile(path.join(process.env.APPDATA||path.join(os.homedir(),'AppData/Roaming'),'obs-studio/plugin_config/obs-websocket/config.json'),'utf8'));
 if(!config.server_enabled)throw Error('OBS-WebSocket ist ausgeschaltet.');
 const ws=new WebSocket('ws://127.0.0.1:'+Number(config.server_port||4455));const pending=new Map();let ready;
 const connected=new Promise((resolve,reject)=>{ready={resolve,reject};});
 const timeout=setTimeout(()=>{ready.reject(Error('OBS-Verbindung hat nicht geantwortet.'));ws.close();},6000);
 ws.addEventListener('error',()=>ready.reject(Error('OBS ist nicht erreichbar. Bitte OBS öffnen.')));
 ws.addEventListener('close',()=>{for(const p of pending.values())p.reject(Error('OBS-Verbindung getrennt.'));});
 ws.addEventListener('message',event=>{try{const msg=JSON.parse(event.data);
  if(msg.op===0){const auth=msg.d.authentication;ws.send(JSON.stringify({op:1,d:{rpcVersion:1,eventSubscriptions:0,...(auth?{authentication:hash(hash(config.server_password+auth.salt)+auth.challenge)}:{})}}));}
  if(msg.op===2)ready.resolve();
  if(msg.op===7){const p=pending.get(msg.d.requestId);if(p){pending.delete(msg.d.requestId);msg.d.requestStatus.result?p.resolve(msg.d.responseData||{}):p.reject(Error(msg.d.requestStatus.comment||'OBS-Befehl fehlgeschlagen.'));}}
 }catch(e){ready.reject(e);}});
 function request(requestType,requestData={}){return new Promise((resolve,reject)=>{const requestId=randomUUID();pending.set(requestId,{resolve,reject});ws.send(JSON.stringify({op:6,d:{requestType,requestId,requestData}}));});}
 try{await connected;return await callback(request);}finally{clearTimeout(timeout);ws.close();}
}
export async function obsStatus(){return withOBS(async request=>{
 const scenes=await request('GetSceneList'),record=await request('GetRecordStatus'),virtual=await request('GetVirtualCamStatus');
 return {connected:true,scenes:scenes.scenes.map(s=>s.sceneName),scene:scenes.currentProgramSceneName,recording:record.outputActive,virtualCamera:virtual.outputActive};
});}
export async function setupCamera(url){return withOBS(async request=>{
 const scenes=await request('GetSceneList');if(!scenes.scenes.some(s=>s.sceneName===cameraScene))await request('CreateScene',{sceneName:cameraScene});
 const inputs=await request('GetInputList');
 if(!inputs.inputs.some(i=>i.inputName===cameraInput))await request('CreateInput',{sceneName:cameraScene,inputName:cameraInput,inputKind:'browser_source',inputSettings:{url,width:1280,height:720,shutdown:false,restart_when_active:false},sceneItemEnabled:true});
 else{await request('SetInputSettings',{inputName:cameraInput,inputSettings:{url,width:1280,height:720},overlay:true});const items=await request('GetSceneItemList',{sceneName:cameraScene});if(!items.sceneItems.some(i=>i.sourceName===cameraInput))await request('CreateSceneItem',{sceneName:cameraScene,sourceName:cameraInput,sceneItemEnabled:true});}
 const item=await request('GetSceneItemId',{sceneName:cameraScene,sourceName:cameraInput});const video=await request('GetVideoSettings');
 await request('SetSceneItemTransform',{sceneName:cameraScene,sceneItemId:item.sceneItemId,sceneItemTransform:{positionX:0,positionY:0,boundsType:'OBS_BOUNDS_SCALE_INNER',boundsWidth:video.baseWidth,boundsHeight:video.baseHeight}});
 return {ok:true,scene:cameraScene,input:cameraInput};
});}
export async function obsAction(action,scene){return withOBS(async request=>{
 if(action==='record')return request('ToggleRecord');
 if(action==='virtual-camera')return request('ToggleVirtualCam');
 if(action==='scene'){const list=await request('GetSceneList');if(!list.scenes.some(s=>s.sceneName===scene))throw Error('OBS-Szene ist nicht vorhanden.');return request('SetCurrentProgramScene',{sceneName:scene});}
 throw Error('Unbekannter OBS-Befehl.');
});}
