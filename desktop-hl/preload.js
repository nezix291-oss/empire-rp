/* Pont minimal entre la page d'entrée et l'appli : rien d'autre n'est exposé. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hl', {
  login: (code, remember) => ipcRenderer.invoke('hl-login', code, remember),
  saved: () => ipcRenderer.invoke('hl-saved'),
  loginSaved: () => ipcRenderer.invoke('hl-login-saved'),
  forget: () => ipcRenderer.invoke('hl-forget'),
  open: url => ipcRenderer.invoke('hl-open', url),
});
