const storageKey='redmiDesk.deckProfiles';
const defaults={
 favorites:['play','discord-mute','tab:spotify','tab:monitor'],
 gaming:['discord-mute','discord-deafen','volume-mute','play','task-view','screenshot'],
 streaming:['tab:obs','tab:camera','tab:monitor','tab:spotify','discord-mute','discord-deafen']
};
const actionLabels={
 'discord-mute':'Discord-Mikrofon','discord-deafen':'Discord-Ton','open-obs':'OBS öffnen',
 'open-spotify':'Spotify am PC öffnen','open-discord':'Discord öffnen'
};
const shortcuts={
 'tab:spotify':['Spotify-Titel','music','media'],
 'tab:monitor':['Extra-Monitor','monitor',''],
 'tab:obs':['OBS-Regie','obs','studio'],
 'tab:camera':['Studio-Kamera','camera','studio']
};
const maxSlots=8;

export function installProfiles({tab}) {
 const $=id=>document.getElementById(id);
 const select=$('deckProfile'),editor=$('profileEditor'),choices=$('profileChoices');
 const catalogue=new Map();
 for(const button of document.querySelectorAll('#standardDeck .tile, #tools .tile')){
  const action=button.dataset.action;
  catalogue.set(action,{label:actionLabels[action]||button.innerText.trim(),button});
 }
 for(const [id,[label,icon,color]] of Object.entries(shortcuts)){
  const button=document.createElement('button');
  button.className='tile '+color;
  button.innerHTML='<svg aria-hidden="true"><use href="#icon-'+icon+'"/></svg><strong></strong>';
  button.querySelector('strong').textContent=label;
  catalogue.set(id,{label,button});
 }
 let stored;
 try{stored=JSON.parse(localStorage.getItem(storageKey)||'{}');}catch{}
 const layouts=Object.fromEntries(Object.entries(defaults).map(([name,initial])=>{
  const ids=stored?.layouts?.[name];
  return [name,Array.isArray(ids)?[...new Set(ids.filter(id=>catalogue.has(id)))].slice(0,maxSlots):[...initial]];
 }));
 select.value=Object.hasOwn(defaults,stored?.active)?stored.active:'standard';
 const save=()=>{try{localStorage.setItem(storageKey,JSON.stringify({active:select.value,layouts}));}catch{}};
 function render(){
  const ids=layouts[select.value];
  $('standardDeck').hidden=$('deckHelp').hidden=!!ids;
  $('profileDeck').hidden=$('editProfile').hidden=!ids;
  if(!ids){$('profileDeck').replaceChildren();return;}
  const buttons=ids.map(id=>{
   const button=catalogue.get(id).button.cloneNode(true);
   button.classList.remove('wide','accent');
   button.disabled=false;
   button.removeAttribute('aria-busy');
   if(id.startsWith('tab:'))button.onclick=()=>tab(id.slice(4));
   return button;
  });
  $('profileDeck').replaceChildren(...buttons);
  if(!buttons.length){
   const prompt=document.createElement('p');
   prompt.className='hint';
   prompt.textContent='Wähle unter „Bearbeiten“ deine Schnellaktionen.';
   $('profileDeck').append(prompt);
  }
 }
 select.onchange=()=>{save();render();};
 let draft;
 $('editProfile').onclick=()=>{
  draft=new Set(layouts[select.value]);
  $('profileEditorTitle').textContent=select.selectedOptions[0].textContent+' bearbeiten';
  choices.replaceChildren(...Array.from(catalogue,([id,item])=>{
   const label=document.createElement('label'),checkbox=document.createElement('input');
   checkbox.type='checkbox';
   checkbox.checked=draft.has(id);
   checkbox.onchange=()=>{
    if(checkbox.checked)draft.add(id);else draft.delete(id);
    updateCount();
   };
   label.append(checkbox,item.label);
   return label;
  }));
  updateCount();
  editor.returnValue='cancel';
  editor.showModal();
 };
 function updateCount(){
  $('profileCount').textContent=draft.size+' von '+maxSlots+' Tasten · Reihenfolge deiner Auswahl';
  for(const checkbox of choices.querySelectorAll('input'))checkbox.disabled=!checkbox.checked&&draft.size>=maxSlots;
 }
 editor.addEventListener('close',()=>{
  if(editor.returnValue!=='save')return;
  layouts[select.value]=[...draft];
  save();
  render();
 });
 $('profileToolbar').hidden=false;
 render();
}
