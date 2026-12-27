module.exports=function frameParser(onFrame){
 let buffer=Buffer.alloc(0),expected=0;
 return chunk=>{
  buffer=buffer.length?Buffer.concat([buffer,chunk]):chunk;
  while(true){
   if(!expected){if(buffer.length<4)return;expected=buffer.readUInt32LE(0);buffer=buffer.subarray(4);if(expected<4||expected>1048576)throw Error('Ungültige Bildlänge');}
   if(buffer.length<expected)return;
   const frame=buffer.subarray(0,expected);buffer=buffer.subarray(expected);expected=0;
   if(frame[0]!==255||frame[1]!==216||frame[frame.length-2]!==255||frame[frame.length-1]!==217)throw Error('Ungültiges JPEG im Aufnahmestrom');
   onFrame(frame);
  }
 };
};
