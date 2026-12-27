import test from 'node:test';
import assert from 'node:assert/strict';
import logic from '../setup/doctor-logic.cjs';
test('Android API requirements are honest and unknown stays unknown',()=>{
 assert.equal(logic.classifyAndroid('23','Test phone','6').manifestCompatible,true);
 assert.equal(logic.classifyAndroid('22','Old phone','5').manifestCompatible,false);
 assert.equal(logic.classifyAndroid('','', '').manifestCompatible,null);
 assert.equal(logic.classifyAndroid('34','Android X','14').physicalCompatibility,'unverified unless independently tested');
});
test('Version parsing and actionable auth status',()=>{
 assert.equal(logic.parseVersion('Android Debug Bridge version 1.0.41'),'1.0.41');
 assert.equal(logic.parseVersion('v32.1.0'),'32.1.0');assert.equal(logic.parseVersion('javac 21.0.2'),'21.0.2');
 assert.match(logic.chooseUsbDoctorResult({code:'unauthorized'}),/approve/);
 assert.match(logic.chooseUsbDoctorResult({code:'multiple'}),/Disconnect/);
});


