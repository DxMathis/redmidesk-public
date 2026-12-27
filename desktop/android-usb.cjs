'use strict';
/** ADB selection is USB-only; model/manufacturer are never checked. */
function selectAndroidUsb(output, selected='') {
  const devices=String(output).split(/\r?\n/).map(line=>line.trim().split(/\s+/)).filter(([serial,state])=>serial && ['device','unauthorized','offline','recovery','sideload','bootloader','no'].includes(state))
    .filter(([serial])=>!/^emulator-/i.test(serial)&&!serial.includes(':')&&!/\._adb-tls-(connect|pairing)\._tcp/i.test(serial));
  const candidates=selected?devices.filter(([serial])=>serial===selected):devices;
  if(candidates.length>1)return {code:'multiple'};
  if(!candidates.length)return {code:'missing'};
  const [serial,state]=candidates[0];
  if(state==='device')return {code:'ready',serial};
  return {code:['unauthorized','offline'].includes(state)?state:'unavailable'};
}
module.exports=selectAndroidUsb;

