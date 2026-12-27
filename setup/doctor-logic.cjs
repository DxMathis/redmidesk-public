'use strict';
const parseVersion = text => String(text).match(/(?:version\s+|javac\s+|v)(\d+(?:\.\d+){0,3})/i)?.[1] || null;
const safeModel = text => String(text).trim().replace(/[\x00-\x1f\x7f]/g,'').slice(0,100);
function classifyAndroid(sdk, model, release) {
 const api = /^\d+$/.test(String(sdk).trim()) ? Number(sdk) : null;
 return {model:safeModel(model),androidVersion:safeModel(release),apiLevel:api,manifestCompatible:api===null?null:api>=23,physicalCompatibility:'unverified unless independently tested'};
}
function chooseUsbDoctorResult(result){
 const messages={ready:'Authorized physical Android USB device detected.',missing:'No eligible Android USB device found. Check cable, USB debugging and drivers.',multiple:'Multiple devices. Disconnect all but the intended handset.',unauthorized:'Unlock phone and approve the USB debugging prompt yourself.',offline:'Device unavailable. Reconnect USB cable and retry.',unavailable:'Device must boot Android normally.'};
 return messages[result.code]||'ADB status unknown.';
}
module.exports={parseVersion,classifyAndroid,chooseUsbDoctorResult};

