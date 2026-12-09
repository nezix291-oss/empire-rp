/* Pont minimal entre les pages de l'appli et le processus principal : rien d'autre n'est exposé. */
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('hl', {
  login: (code, remember) => ipcRenderer.invoke('hl-login', code, remember),
  saved: () => ipcRenderer.invoke('hl-saved'),
  loginSaved: () => ipcRenderer.invoke('hl-login-saved'),
  forget: () => ipcRenderer.invoke('hl-forget'),
  setCode: code => ipcRenderer.invoke('hl-setcode', code),
  keep: () => ipcRenderer.invoke('hl-keep'),
  enter: () => ipcRenderer.invoke('hl-enter'),
  data: (what, arg) => ipcRenderer.invoke('hl-data', what, arg),
  lock: forgetPc => ipcRenderer.invoke('hl-lock', forgetPc),
});
