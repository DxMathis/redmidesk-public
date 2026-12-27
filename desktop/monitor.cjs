const path=require('node:path'),{spawn}=require('node:child_process'),parseFrames=require('./frame-parser.cjs');
module.exports=function monitorEngine({root,token,screen}){
 let working=false,lastSignature='',child=null,captureSignature='',latest=null,sending=false,retryAfter=0,closed=false;
 const headers={Authorization:'Bearer '+token,'Content-Type':'application/json'};
 function stop(){if(child){const process=child;child=null;process.kill();}latest=null;captureSignature='';}
 async function sendLatest(){
  if(sending)return;
  sending=true;
  try{
   while(latest&&!closed){
    const {jpeg,profile}=latest;
    latest=null;
    await fetch('http://127.0.0.1:17839/api/monitor-frame',{
     method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'image/jpeg','X-Monitor-Profile':profile},body:jpeg,signal:AbortSignal.timeout(2000)
    });
   }
  }catch{latest=null;}finally{sending=false;}
 }
 function start(display,profile,capture){
  const scale=display.scaleFactor||1;
  const width=Math.round(display.size.width*scale),height=Math.round(display.size.height*scale);
  const args=[display.nativeOrigin?.x??Math.round(display.bounds.x*scale),display.nativeOrigin?.y??Math.round(display.bounds.y*scale),width,height,capture.fps,capture.quality,capture.width,capture.height].map(String);
  const signature=args.join(',');if(child&&signature===captureSignature)return;if(Date.now()<retryAfter)return;stop();captureSignature=signature;
  const process=spawn(path.join(root,'monitor-capture-profiles.exe'),args,{windowsHide:true,stdio:['ignore','pipe','pipe']});child=process;
  const parser=parseFrames(jpeg=>{if(child!==process)return;latest={jpeg,profile};sendLatest();});
  process.stdout.on('data',chunk=>{try{parser(chunk);}catch{retryAfter=Date.now()+5000;stop();}});
  process.stderr.on('data',()=>{});
  process.on('error',()=>{retryAfter=Date.now()+5000;if(child===process)stop();});
  process.on('exit',()=>{if(child===process){child=null;captureSignature='';retryAfter=Date.now()+3000;}});
 }
 async function tick(){if(working||closed)return;working=true;try{
  const virtual=screen.getAllDisplays().find(d=>/MTT|MikeTheTech|Virtual Display/i.test(d.label||''));
  const info={ready:!!virtual,label:virtual?.label||'',displayId:virtual?.id||null,width:virtual?Math.round(virtual.size.width*virtual.scaleFactor):0,height:virtual?Math.round(virtual.size.height*virtual.scaleFactor):0,engine:'native-jpeg-profiles'};
  const signature=JSON.stringify(info);
  if(signature!==lastSignature){const response=await fetch('http://127.0.0.1:17839/api/monitor/register',{method:'POST',headers,body:signature,signal:AbortSignal.timeout(2000)});if(response.ok)lastSignature=signature;}
  const response=await fetch('http://127.0.0.1:17839/api/monitor/state',{headers,signal:AbortSignal.timeout(2000)});if(!response.ok){stop();return;}const state=await response.json();if(state.ready!==info.ready||state.displayId!==info.displayId)lastSignature='';
  if(virtual&&state.requested&&state.phoneConnected&&!closed){
   const profile=state.profile||'sharp';
   const capture=state.capture||{fps:24,quality:65,width:info.width,height:info.height};
   start(virtual,profile,capture);
  }else stop();
 }catch{lastSignature='';stop();}finally{working=false;}}
 const timer=setInterval(tick,600);tick();return()=>{closed=true;clearInterval(timer);stop();};
};
