const t=window.redmiI18n.t;
export function installPhoneUI(){
 const names={deck:['▦','Deck'],camera:['◉',t('Kamera')],monitor:['▣','Display'],tools:['⌘','Apps'],focus:['◷',t('Fokus')],obs:['◈','OBS']};
 for(const button of document.querySelectorAll('[data-tab]')){const item=names[button.dataset.tab];if(!item)continue;button.replaceChildren();const icon=document.createElement('span'),label=document.createElement('span');icon.className='nav-icon';icon.textContent=item[0];icon.setAttribute('aria-hidden','true');label.className='nav-label';label.textContent=item[1];button.append(icon,label);button.setAttribute('aria-label',item[1]);}
 function fold(element,title){if(!element)return;const details=document.createElement('details'),summary=document.createElement('summary');details.className='compact-help';summary.textContent=title;element.before(details);details.append(summary,element);return details;}
 const discordHint=document.querySelector('#deck>.hint');if(discordHint)discordHint.textContent='Mute und Deafen werden in der geöffneten Discord-App umgeschaltet und anschließend geprüft. Discord wird kurz aktiviert; danach wird das vorherige PC-Fenster wiederhergestellt. Die Tasten zeigen den gelesenen Zustand. Deine eigenen Discord-Hotkeys bleiben erhalten.';fold(discordHint,'Discord & Hinweise');
 const preview=document.querySelector('#phoneCamera .viewfinder');const previewDetails=fold(preview,t('Vorschau am Handy'));if(previewDetails)document.getElementById('phoneCamera').appendChild(previewDetails);
 fold(document.querySelector('#camera>article'),t('OBS einsetzen'));
 for(const p of document.querySelectorAll('#obs article>p:not(.hint)'))fold(p,'Hinweise');
 const monitor=document.getElementById('monitor');const panelHeading=monitor.querySelector('h2');if(panelHeading)panelHeading.textContent=t('Extra-Monitor');
 const start=document.getElementById('monitorStart');start.textContent='Neu verbinden';
 const status=document.getElementById('status');if(status)status.setAttribute('aria-live','polite');
 const notesTitle=document.querySelector('#focus .focus-layout article:nth-child(2) h3');if(notesTitle)notesTitle.textContent=t('Notizen');
}
