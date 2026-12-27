const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('redmiDesktop',{
 info:()=>ipcRenderer.invoke('desktop:info'),
 connect:()=>ipcRenderer.invoke('desktop:connect')
});
