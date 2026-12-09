/* Appli Empire RP - H.L : page d'entrée animée, connexion par code d'accès, puis le panel déjà connecté.
   Le code est vérifié par le serveur (Firebase) ; le panel se met à jour tout seul. */
const { app, BrowserWindow, ipcMain, shell, Menu, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const SITE = 'https://nezix291-oss.github.io/empire-rp/';
const SITE_ORIGIN = new URL(SITE).origin;
const API = 'AIzaSyCWz0rC7SLErFOrCW_bjpSjm128scgSROw';
const DBURL = 'https://empire-rp-f2808-default-rtdb.europe-west1.firebasedatabase.app';
const HL_ROLES = ['Hors-la-loi', 'Chef métiers Hors-la-loi'];
const SAVE = () => path.join(app.getPath('userData'), 'acces.bin');

const norm = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const emailOf = n => `hl-${crypto.createHash('sha256').update(n, 'utf8').digest('hex').slice(0, 32)}@empire-rp.local`;
const isInternal = url => { try { const u = new URL(url); return u.origin === SITE_ORIGIN && u.pathname.startsWith('/empire-rp'); } catch (e) { return false; } };

async function getJSON(url, opts) {
  const r = await fetch(url, opts);
  const j = await r.json().catch(() => null);
  if (!r.ok) { const e = new Error((j && j.error && (j.error.message || j.error)) || 'HTTP ' + r.status); e.status = r.status; throw e; }
  return j;
}

async function login(code, remember) {
  const n = norm(code);
  if (n.length < 10) return { ok: false, err: 'Code incomplet.' };
  const email = emailOf(n);
  let tok;
  try {
    tok = await getJSON(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${API}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: n, returnSecureToken: true }),
    });
  } catch (e) {
    if (/TOO_MANY/.test(e.message)) return { ok: false, err: "Trop d'essais. Réessaie dans quelques minutes." };
    if (e.status === undefined) return { ok: false, err: 'Pas de connexion Internet.' };
    return { ok: false, err: 'Code invalide ou révoqué.' };
  }
  const auth = '?auth=' + tok.idToken;
  const key = await getJSON(`${DBURL}/logins/${tok.localId}.json${auth}`).catch(() => null);
  if (!key) return { ok: false, err: 'Code révoqué.' };
  const u = await getJSON(`${DBURL}/users/${encodeURIComponent(key)}.json${auth}`).catch(() => null);
  if (!u) return { ok: false, err: 'Compte introuvable.' };
  if (u.banned) return { ok: false, err: 'Compte suspendu par le staff.' };
  if (!(u.roles || []).some(r => HL_ROLES.includes(r)) && !u.isAdmin) return { ok: false, err: "Tu ne fais pas partie de l'organisation H.L." };

  const name = `${u.prenom || ''} ${u.nom || ''}`.trim() || key;
  const sess = { key, n, email, tok, name, remember };
  const acc = await getJSON(`${DBURL}/hlAccess/${encodeURIComponent(key)}.json${auth}`).catch(() => null);
  if (acc && acc.temp) { pending = sess; return { ok: true, name, choose: true }; }
  return finish(sess);
}

/* Code à usage unique pour ouvrir le panel connecté (le code d'accès n'apparaît jamais dans l'adresse). */
async function finish({ key, n, email, tok, name, remember }) {
  const auth = '?auth=' + tok.idToken;
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  const once = Array.from(crypto.randomBytes(32), b => abc[b % 62]).join('');
  const pb = Buffer.from(n, 'utf8'), len = Math.max(64, pb.length);
  const pad = crypto.randomBytes(len), cip = Buffer.alloc(len);
  for (let i = 0; i < len; i++) cip[i] = (pb[i] || 0) ^ pad[i];
  await getJSON(`${DBURL}/handoff/${once}.json${auth}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ uid: tok.localId, k: key, e: email, p: cip.toString('base64'), ts: { '.sv': 'timestamp' } }),
  });
  if (remember && safeStorage.isEncryptionAvailable()) { try { fs.writeFileSync(SAVE(), safeStorage.encryptString(n)); } catch (e) { /* */ } }
  return { ok: true, name, url: `${SITE}#/hl/${once}.${pad.toString('base64url')}/panel` };
}

/* Remplace le code reçu par un code perso : nouvel identifiant rattaché au compte, l'ancien est supprimé. */
async function setCode(code) {
  const p = pending; if (!p) return { ok: false, err: 'Session expirée : reconnecte-toi.' };
  const nn = norm(code);
  if (nn.length < 6) return { ok: false, err: 'Au moins 6 caractères (lettres ou chiffres).' };
  if (nn === p.n) return { ok: false, err: "C'est le même code que celui reçu." };
  const email = emailOf(nn);
  let nt;
  try {
    nt = await getJSON(`https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${API}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: nn, returnSecureToken: true }),
    });
  } catch (e) {
    if (/EMAIL_EXISTS/.test(e.message)) return { ok: false, err: 'Ce code est déjà pris : choisis-en un autre.' };
    return { ok: false, err: 'Impossible de créer ce code pour le moment.' };
  }
  const k = encodeURIComponent(p.key), A = '?auth=' + p.tok.idToken, N = '?auth=' + nt.idToken;
  const put = (url, v) => getJSON(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
  try {
    await put(`${DBURL}/hlAccess/${k}/claim.json${A}`, nt.localId);
    await put(`${DBURL}/logins/${nt.localId}.json${N}`, p.key);
    await getJSON(`${DBURL}/.json${N}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      [`hlAccess/${p.key}/uid`]: nt.localId, [`hlAccess/${p.key}/temp`]: null, [`hlAccess/${p.key}/claim`]: null, [`logins/${p.tok.localId}`]: null,
    }) });
  } catch (e) {
    getJSON(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${API}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: nt.idToken }) }).catch(() => {});
    return { ok: false, err: "Impossible d'enregistrer ce code pour le moment." };
  }
  getJSON(`https://identitytoolkit.googleapis.com/v1/accounts:delete?key=${API}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: p.tok.idToken }) }).catch(() => {});
  pending = null;
  return finish({ key: p.key, n: nn, email, tok: nt, name: p.name, remember: p.remember });
}
async function keepCode() {
  const p = pending; if (!p) return { ok: false, err: 'Session expirée : reconnecte-toi.' };
  await getJSON(`${DBURL}/hlAccess/${encodeURIComponent(p.key)}.json?auth=${p.tok.idToken}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ temp: null }) }).catch(() => {});
  pending = null;
  return finish(p);
}

function savedCode() {
  try { if (fs.existsSync(SAVE()) && safeStorage.isEncryptionAvailable()) return safeStorage.decryptString(fs.readFileSync(SAVE())); } catch (e) { /* */ }
  return null;
}

let win = null;
let pending = null;  // session H.L en attente du choix d'un code perso
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.setAppUserModelId('app.empirerp.hl');

ipcMain.handle('hl-login', (e, code, remember) => login(code, remember).catch(() => ({ ok: false, err: 'Serveur injoignable.' })));
ipcMain.handle('hl-setcode', (e, code) => setCode(code).catch(() => ({ ok: false, err: 'Serveur injoignable.' })));
ipcMain.handle('hl-keep', () => keepCode().catch(() => ({ ok: false, err: 'Serveur injoignable.' })));
ipcMain.handle('hl-saved', () => !!savedCode());
ipcMain.handle('hl-login-saved', () => { const c = savedCode(); return c ? login(c, true).catch(() => ({ ok: false, err: 'Serveur injoignable.' })) : { ok: false, err: '' }; });
ipcMain.handle('hl-forget', () => { try { fs.unlinkSync(SAVE()); } catch (e) { /* */ } return true; });
ipcMain.handle('hl-open', (e, url) => { if (win && typeof url === 'string' && url.startsWith(SITE)) win.loadURL(url); });

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 420, minHeight: 620,
    title: 'Empire RP - H.L', backgroundColor: '#000000', show: false,
    icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'gate.html'));
  win.on('page-title-updated', e => { e.preventDefault(); win.setTitle('Empire RP - H.L'); });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isInternal(url)) return { action: 'allow' };
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (url.startsWith('file:')) return;
    if (!isInternal(url)) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); }
  });
  /* F5 recharger, F11 plein écran, Ctrl+L verrouiller (retour à l'entrée), Ctrl +/- zoom. */
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const k = input.key.toLowerCase();
    if (k === 'f5') { win.webContents.reload(); e.preventDefault(); }
    else if (k === 'f11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (input.control && k === 'l') { win.loadFile(path.join(__dirname, 'gate.html'), { query: { lock: '1' } }); e.preventDefault(); }
    else if (input.control && (k === '=' || k === '+')) { win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5); e.preventDefault(); }
    else if (input.control && k === '-') { win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5); e.preventDefault(); }
    else if (input.control && k === '0') { win.webContents.setZoomLevel(0); e.preventDefault(); }
  });
  win.on('closed', () => { win = null; });
}
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
