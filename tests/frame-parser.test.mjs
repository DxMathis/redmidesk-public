import {test} from 'node:test';
import assert from 'node:assert/strict';
import parseFrames from '../desktop/frame-parser.cjs';
const jpeg=Buffer.from([255,216,4,5,255,217]);
function packet(image){const head=Buffer.alloc(4);head.writeUInt32LE(image.length);return Buffer.concat([head,image]);}
test('Bildrahmen über beliebige Pipe-Teilstücke und mehrere Bilder',()=>{const frames=[],parse=parseFrames(f=>frames.push(Buffer.from(f))),data=Buffer.concat([packet(jpeg),packet(jpeg)]);for(const byte of data)parse(Buffer.from([byte]));assert.deepEqual(frames,[jpeg,jpeg]);});
test('Ungültige Längen und beschädigte Bilder werden abgelehnt',()=>{const head=Buffer.alloc(4);head.writeUInt32LE(1048577);assert.throws(()=>parseFrames(()=>{})(head),/Bildlänge/);assert.throws(()=>parseFrames(()=>{})(packet(Buffer.from([1,2,3,4]))),/JPEG/);});

