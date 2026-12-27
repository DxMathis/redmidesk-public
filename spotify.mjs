import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';

const run=promisify(execFile);
const helper=fileURLToPath(new URL('./spotify-controller.exe',import.meta.url));
const encode=value=>Buffer.from(value,'utf8').toString('base64');
const text=(value,max)=>typeof value==='string'&&value.length>0&&value.length<=max;

export function createSpotify() {
 let status={connected:false},checked=0,checking,busy=false;
 async function invoke(command,...args) {
  try{
   const {stdout}=await run(helper,[command,...args.map(encode)],{encoding:'utf8',windowsHide:true,timeout:35000});
   return JSON.parse(stdout);
  }catch(error){
   let message;
   try{message=JSON.parse(error.stdout).error;}catch{}
   throw Error(message||'Spotify antwortet nicht. Öffne die Spotify-App am PC.');
  }
 }
 async function readStatus() {
  if(busy||Date.now()-checked<4000)return status;
  checking??=invoke('status')
   .then(result=>{status=result;})
   .catch(error=>{status={connected:false,error:error.message};})
   .finally(()=>{checked=Date.now();checking=null;});
  await checking;
  return status;
 }
 async function perform(command,body={}) {
  const {playlist,title,artist,index,position}=body;
  let args=[];
  if(['tracks','more','play'].includes(command)){
   if(!text(playlist,350))throw Object.assign(Error('Wähle zuerst eine Playlist.'),{status:400});
   args.push(playlist);
  }
  if(command==='play'){
   if(!text(title,400)||!text(artist,400))throw Object.assign(Error('Ungültiger Spotify-Titel.'),{status:400});
   args.push(title,artist,String(Number.isInteger(index)?index:-1),String(Number.isFinite(position)?position:-1));
  }
  if(command==='more')args.push(String(Number.isFinite(position)?position:-1));
  if(busy)throw Object.assign(Error('Spotify verarbeitet noch eine Aktion.'),{status:429});
  busy=true;
  try{
   await checking;
   return await invoke(command,...args);
  }finally{busy=false;checked=0;}
 }
 return {readStatus,perform};
}
