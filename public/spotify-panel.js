const t=window.redmiI18n.t;
export function installSpotify({api,tell,tab,setStatus}) {
 const $=id=>document.getElementById(id);
 const select=$('spotifyPlaylist'),list=$('spotifySongs'),tracks=$('spotifyTracks'),more=$('spotifyMore');
 const controls=[...document.querySelectorAll('[data-spotify-player]')];
 let state={connected:false},busy=false,polling=false,libraryLoaded=false;
 let playlist='',rows=new Map(),position=-1;

 function showPlayback(next) {
  if(state.connected&&!next.connected)libraryLoaded=false;
  state=next;
  setStatus($('spotifyConnection'),state.connected?t('Spotify am PC'):t('Spotify fehlt'),state.connected?'live':'waiting');
  $('spotifyTitle').textContent=state.title||(state.connected?t('Kein Titel ausgewählt'):t('Spotify am PC öffnen'));
  $('spotifyArtist').textContent=state.artist||'';
  const shortcut=$('deckNowPlaying');
  shortcut.querySelector('span').textContent=state.title||'Spotify';
  shortcut.title=state.title?[state.title,state.artist].filter(Boolean).join(' · '):'Spotify';
  shortcut.setAttribute('aria-label',t('Spotify öffnen')+(state.title?' · '+state.title:''));
  controls.forEach(button=>{button.disabled=!state.connected||busy;});
  document.querySelector('[data-spotify-player="toggle"]').textContent=state.playing?'Pause':'Play';
  $('spotifyOpen').hidden=state.connected;
  $('spotifyHint').textContent=t(state.error)||t('Die Musik läuft in Spotify auf dem PC.');
  for(const button of tracks.querySelectorAll('button')){
   const current=button.dataset.title===state.title&&button.dataset.artist===state.artist;
   if(current)button.setAttribute('aria-current','true');
   else button.removeAttribute('aria-current');
  }
 }
 async function refresh(){
  if(polling||document.hidden||($('spotify').hidden&&$('deck').hidden))return;
  polling=true;
  try{
   showPlayback(await api('spotify/status'));
   if(state.connected&&!libraryLoaded&&!$('spotify').hidden&&!busy)await loadLibrary();
  }catch(error){showPlayback({connected:false,error:error.message});}
  finally{polling=false;}
 }
 async function work(action){
  if(busy)return;
  busy=true;
  select.disabled=true;
  $('spotifyReload').disabled=true;
  more.disabled=true;
  controls.forEach(button=>{button.disabled=true;});
  try{await action();}
  catch(error){$('spotifyListStatus').textContent=error.message;tell(error.message,'error');}
  finally{
   busy=false;
   select.disabled=select.options.length<=1;
   $('spotifyReload').disabled=false;
   more.disabled=false;
   controls.forEach(button=>{button.disabled=!state.connected;});
  }
 }
 async function loadLibrary(){
  await work(async()=>{
   libraryLoaded=true;
   const result=await api('spotify/library');
   select.replaceChildren(new Option(t('Playlist wählen'),''),...result.playlists.map(item=>new Option(item.name,item.key)));
   select.value=playlist;
   if(!select.value){
    playlist='';
    tracks.replaceChildren();
    rows=new Map();
    more.hidden=true;
    $('spotifyListStatus').textContent=result.playlists.length?t('Wähle eine Playlist.'):t('Öffne deine Bibliothek in Spotify und aktualisiere die Liste.');
   }
  });
 }
 function addTracks(result){
  position=result.position;
  const additions=document.createDocumentFragment();
  for(const track of result.tracks){
   const key=track.index>=0?track.index:track.title+'\x1f'+track.artist;
   if(rows.has(key))continue;
   rows.set(key,track);
   const item=document.createElement('li'),button=document.createElement('button');
   button.textContent=track.title;
   button.title=track.artist;
   button.dataset.title=track.title;
   button.dataset.artist=track.artist;
   button.onclick=async()=>{
    await work(async()=>{
     await api('spotify/control',{command:'play',playlist,title:track.title,artist:track.artist,index:track.index,position:result.position});
    });
    refresh();
   };
   item.append(button);
   additions.append(item);
  }
  tracks.append(additions);
  $('spotifyListStatus').textContent=rows.size?'':result.hasMore?t('Lade weitere Titel …'):t('Keine abspielbaren Titel gefunden.');
  more.hidden=!result.hasMore;
  showPlayback(state);
 }
 select.onchange=()=>work(async()=>{
  playlist=select.value;
  tracks.replaceChildren();
  rows=new Map();
  more.hidden=true;
  list.scrollTop=0;
  $('spotifyListStatus').textContent=playlist?t('Titel werden geladen …'):t('Wähle eine Playlist.');
  if(playlist)addTracks(await api('spotify/control',{command:'tracks',playlist}));
 });
  more.onclick=()=>work(async()=>addTracks(await api('spotify/control',{command:'more',playlist,position})));
 list.addEventListener('scroll',()=>{
  if(!busy&&!more.hidden&&list.scrollHeight-list.scrollTop-list.clientHeight<52)more.click();
 },{passive:true});
 for(const button of controls){
  button.onclick=async()=>{
   await work(()=>api('spotify/control',{command:button.dataset.spotifyPlayer}));
   refresh();
  };
 }
 $('spotifyReload').onclick=loadLibrary;
 $('deckNowPlaying').onclick=()=>{tab('spotify');refresh();};
 document.querySelector('[data-tab="spotify"]').addEventListener('click',refresh);
 setInterval(refresh,4000);
 refresh();
}
