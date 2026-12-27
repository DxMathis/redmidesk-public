import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createCompanion} from '../server.mjs';
const source=await readFile(new URL('../public/i18n.js',import.meta.url),'utf8');
const sandbox={module:{exports:{}}};
vm.runInNewContext(source,sandbox);
const {resolveLanguage,translate}=sandbox.module.exports;
test('Language order and fallback',()=>{
 assert.equal(resolveLanguage(null,null,'de-DE'),'de');
 assert.equal(resolveLanguage(null,null,'en-GB'),'en');
 assert.equal(resolveLanguage(null,'de','en-US'),'de');
 assert.equal(resolveLanguage('en','de','de-DE'),'en');
 assert.equal(resolveLanguage('invalid','invalid','fr-FR'),'en');
});
test('German stays intact, English translates interface strings',()=>{
 for(const [de,en] of [['Handy verbinden','Connect phone'],['Kamera starten','Start camera'],['Monitor verbinden','Connect display'],['Wiedergabe','Playback'],['Starten','Start'],['Aufnahme starten','Start recording'],['Wähle eine Playlist.','Choose a playlist.']]){
  assert.equal(translate(de,'de'),de);assert.equal(translate(de,'en'),en);
 }
 assert.equal(translate(' song title 123 ','en'),' song title 123 ');
 assert.equal(translate(' Bereit · ','en'),' Ready · ');
});
test('Authenticated dashboard serves localization with protected script URL',async t=>{
 const token='c'.repeat(64),server=createCompanion({token,execute:async()=>{}});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
 const base='http://127.0.0.1:'+server.address().port;
 const r=await fetch(base+'/?token='+token+'&lang=en');
 assert.equal(r.status,200);const html=await r.text();
 assert.match(html,/id="languageSelect"/);assert.match(html,/value="de">Deutsch/);assert.match(html,/value="en">English/);
 assert.ok(html.indexOf('src="i18n.js?token=')<html.indexOf('src="app.js?token='));
 assert.equal((await fetch(base+'/i18n.js')).status,401);
 const localized=await fetch(base+'/i18n.js?token='+token);
 assert.equal(localized.status,200);assert.equal(await localized.text(),source);
});

test('Browser-side selector translates labels and preserves token, mode and saved language',()=>{
 const nodes=['Kamera','Arbeitsplatz','  Vollbild  '].map(nodeValue=>({nodeValue,parentElement:{closest:()=>null}}));
 const attrs=new Map([['placeholder','Ideen, Stream-Notizen, nächste Schritte …']]);
 const field={hasAttribute:key=>attrs.has(key),getAttribute:key=>attrs.get(key),setAttribute:(key,value)=>attrs.set(key,value)};
 const memory=new Map();let changed;let listener;
 const select={value:'',setAttribute(){},addEventListener:(event,fn)=>{if(event==='change')listener=fn;}};
 const doc={documentElement:{lang:'de'},getElementById:id=>id==='languageSelect'?select:null,createTreeWalker:()=>{let index=0;return{nextNode:()=>nodes[index++]||null};}};
 const body={ownerDocument:doc,querySelectorAll:()=>[field]};doc.body=body;
 const url=new URL('http://127.0.0.1:17839/?token=test&mode=phone');
 const window={};
 vm.runInNewContext(source,{URL,URLSearchParams,window,document:doc,navigator:{language:'en-US'},localStorage:{getItem:key=>memory.get(key),setItem:(key,value)=>memory.set(key,value)},location:{search:url.search,href:url.href,replace:next=>{changed=next.href;}}});
 assert.equal(doc.documentElement.lang,'en');assert.equal(select.value,'en');assert.equal(nodes[0].nodeValue,'Camera');assert.equal(nodes[1].nodeValue,'Workspace');assert.equal(nodes[2].nodeValue,'  Full screen  ');assert.equal(attrs.get('placeholder'),'Ideas, stream notes, next steps …');
 assert.equal(window.redmiI18n.t('Monitor verbinden'),'Connect display');select.value='de';listener();assert.equal(memory.get('redmiDesk.language'),'de');const next=new URL(changed);assert.equal(next.searchParams.get('token'),'test');assert.equal(next.searchParams.get('mode'),'phone');assert.equal(next.searchParams.get('lang'),'de');
});
