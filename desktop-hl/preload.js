/* Pont minimal entre la page d'entrée et l'appli : rien d'autre n'est exposé. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hl', {
  login: (code, remember) => ipcRenderer.invoke('hl-login', code, remember),
  saved: () => ipcRenderer.invoke('hl-saved'),
  loginSaved: () => ipcRenderer.invoke('hl-login-saved'),
  setCode: code => ipcRenderer.invoke('hl-setcode', code),
  keep: () => ipcRenderer.invoke('hl-keep'),
  forget: () => ipcRenderer.invoke('hl-forget'),
  open: url => ipcRenderer.invoke('hl-open', url),
});
