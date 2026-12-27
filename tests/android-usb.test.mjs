import test from 'node:test';
import assert from 'node:assert/strict';
import selectAndroidUsb from '../desktop/android-usb.cjs';
const ls=(...rows)=>['List of devices attached',...rows,''].join('\r\n');
test('USB Android devices are independent of manufacturer',()=>{
 for(const serial of ['ABC01234','ZY22TEST','R58N000000','FAKEPIXEL123'])assert.deepEqual(selectAndroidUsb(ls(serial+' device model:Phone product:generic')), {code:'ready',serial});
});
test('network and emulator are not targeted',()=>assert.deepEqual(selectAndroidUsb(ls('emulator-5554 device','192.0.2.1:5555 device','adb-name._adb-tls-connect._tcp device')), {code:'missing'}));
test('single unauthorized or offline device is not opened',()=>{assert.equal(selectAndroidUsb(ls('USB123 unauthorized')).code,'unauthorized');assert.equal(selectAndroidUsb(ls('USB123 offline')).code,'offline');});
test('multiple USB devices require explicit choice',()=>{const output=ls('USB123 device','USB456 unauthorized');assert.equal(selectAndroidUsb(output).code,'multiple');assert.deepEqual(selectAndroidUsb(output,'USB123'),{code:'ready',serial:'USB123'});assert.equal(selectAndroidUsb(output,'USB789').code,'missing');});

