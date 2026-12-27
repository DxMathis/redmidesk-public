import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {setupCamera,withOBS,cameraInput,obsStatus} from './obs.mjs';
const state=JSON.parse(await readFile(new URL('./state/connection.json',import.meta.url)));
const headers={Authorization:'Bearer '+state.token};
console.log('OBS:',await obsStatus());
console.log('Szene:',await setupCamera('http://127.0.0.1:17839/?token='+state.token+'&mode=receiver'));
await mkdir(new URL('./state/verification/',import.meta.url),{recursive:true});
for(let i=0;i<2;i++){
 const response=await fetch('http://127.0.0.1:17839/api/frame',{headers});
 console.log('USB-Bild:',response.status);if(response.status!==200)throw Error('Keine aktuelle Handy-Kamera verfügbar');
 const frame=Buffer.from(await response.arrayBuffer());console.log('USB-Bytes:',frame.length,'SHA256:',createHash('sha256').update(frame).digest('hex'));
 await writeFile(new URL('./state/verification/phone-'+i+'.jpg',import.meta.url),frame);
 const picture=await withOBS(r=>r('GetSourceScreenshot',{sourceName:cameraInput,imageFormat:'png',imageWidth:640,imageHeight:360}));
 const png=Buffer.from(picture.imageData.split(',')[1],'base64');await writeFile(new URL('./state/verification/obs-'+i+'.png',import.meta.url),png);
 console.log('OBS-PNG-Bytes:',png.length,'SHA256:',createHash('sha256').update(png).digest('hex'));
 if(i===0)await new Promise(r=>setTimeout(r,1500));
}
