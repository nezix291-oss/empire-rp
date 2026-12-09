/* Appli Windows Empire RP : une fenêtre qui ouvre le portail en ligne.
   Le site se met à jour tout seul, l'appli n'a pas besoin d'être réinstallée. */
const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');

const SITE = 'https://nezix291-oss.github.io/empire-rp/';
const SITE_ORIGIN = new URL(SITE).origin;
const isInternal = url => {
  try { const u = new URL(url); return u.origin === SITE_ORIGIN && u.pathname.startsWith('/empire-rp'); } catch (e) { return false; }
};

let win = null;
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.setAppUserModelId('app.empirerp.portail');

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 380, minHeight: 600,
    title: 'Empire RP', backgroundColor: '#0b0b0d', show: false,
    icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => win.show());
  win.loadURL(SITE);

  /* Les liens extérieurs (Discord, Roblox…) s'ouvrent dans le navigateur habituel. */
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isInternal(url)) return { action: 'allow' };
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!isInternal(url)) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); }
  });

  /* Raccourcis : F5 recharger, Ctrl+Maj+R recharger sans cache, F11 plein écran, Ctrl +/- zoom. */
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const k = input.key.toLowerCase();
    if (k === 'f5') { win.webContents.reload(); e.preventDefault(); }
    else if (input.control && input.shift && k === 'r') { win.webContents.reloadIgnoringCache(); e.preventDefault(); }
    else if (k === 'f11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (input.control && (k === '=' || k === '+')) { win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5); e.preventDefault(); }
    else if (input.control && k === '-') { win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5); e.preventDefault(); }
    else if (input.control && k === '0') { win.webContents.setZoomLevel(0); e.preventDefault(); }
  });

  /* Hors ligne : petite page d'attente qui réessaie toute seule. */
  win.webContents.on('did-fail-load', (e, code, desc, url, isMain) => {
    if (!isMain || code === -3) return;
    win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:#0b0b0d;color:#f5f5f7;font-family:Segoe UI,sans-serif;text-align:center"><div><h2>Connexion impossible</h2><p style="color:#98989d">Vérifiez votre connexion Internet. Nouvel essai dans 5 secondes…</p></div><script>setTimeout(()=>location.replace(${JSON.stringify(SITE)}),5000)</script></body>`));
  });
  win.on('closed', () => { win = null; });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
