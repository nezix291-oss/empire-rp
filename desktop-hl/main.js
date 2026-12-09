/* Appli Empire RP - H.L : réservée aux Hors-la-loi.
   Entrée animée, connexion par code d'accès, puis l'interface H.L de l'appli (canal crypté, membres, profil, paramètres).
   Tout passe par le serveur (Firebase) avec les droits du joueur connecté. */
const { app, BrowserWindow, ipcMain, shell, Menu, safeStorage } = require('electron');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const API = 'AIzaSyCWz0rC7SLErFOrCW_bjpSjm128scgSROw';
const DBURL = 'https://empire-rp-f2808-default-rtdb.europe-west1.firebasedatabase.app';
const IDT = 'https://identitytoolkit.googleapis.com/v1';
const HL_ROLES = ['Hors-la-loi', 'Chef métiers Hors-la-loi'];
const CHANNEL = 'ch_hl';
const SAVE = () => path.join(app.getPath('userData'), 'acces.bin');

const norm = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const emailOf = n => `hl-${crypto.createHash('sha256').update(n, 'utf8').digest('hex').slice(0, 32)}@empire-rp.local`;
const isHL = u => !!u && (u.roles || []).some(r => HL_ROLES.includes(r));

async function getJSON(url, opts) {
  const r = await fetch(url, opts);
  const j = await r.json().catch(() => null);
  if (!r.ok) { const e = new Error((j && j.error && (j.error.message || j.error)) || 'HTTP ' + r.status); e.status = r.status; throw e; }
  return j;
}
const post = (url, body) => getJSON(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const signIn = (email, password) => post(`${IDT}/accounts:signInWithPassword?key=${API}`, { email, password, returnSecureToken: true });
const delLogin = idToken => post(`${IDT}/accounts:delete?key=${API}`, { idToken }).catch(() => {});

/* ---------- Session ---------- */
let S = null;        // { key, n, email, name, tok: { idToken, refreshToken, localId }, exp, remember }
let pending = null;  // session en attente du choix d'un code perso
function setTok(sess, t) {
  sess.tok = { idToken: t.idToken || t.id_token, refreshToken: t.refreshToken || t.refresh_token, localId: t.localId || t.user_id };
  sess.exp = Date.now() + 50 * 60 * 1000;
}
async function token() {
  if (!S) throw new Error('Non connecté.');
  if (Date.now() > S.exp) {
    const r = await fetch(`https://securetoken.googleapis.com/v1/token?key=${API}`, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(S.tok.refreshToken)}`,
    });
    if (!r.ok) throw new Error('Session expirée.');
    setTok(S, await r.json());
  }
  return S.tok.idToken;
}
const db = async (p, opts = {}) => getJSON(`${DBURL}/${p}.json${p.includes('?') ? '&' : '?'}auth=${await token()}`, opts);
const dbWrite = (p, method, v) => db(p, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });

async function login(code, remember) {
  const n = norm(code);
  if (n.length < 6) return { ok: false, err: 'Code incomplet.' };
  const email = emailOf(n);
  let tok;
  try { tok = await signIn(email, n); } catch (e) {
    if (/TOO_MANY/.test(e.message)) return { ok: false, err: "Trop d'essais. Réessaie dans quelques minutes." };
    if (e.status === undefined) return { ok: false, err: 'Pas de connexion Internet.' };
    return { ok: false, err: 'Code invalide ou révoqué.' };
  }
  const sess = { n, email, remember };
  setTok(sess, tok);
  const A = '?auth=' + sess.tok.idToken;
  const key = await getJSON(`${DBURL}/logins/${tok.localId}.json${A}`).catch(() => null);
  if (!key) return { ok: false, err: 'Code révoqué.' };
  const u = await getJSON(`${DBURL}/users/${encodeURIComponent(key)}.json${A}`).catch(() => null);
  if (!u) return { ok: false, err: 'Compte introuvable.' };
  if (u.banned) return { ok: false, err: 'Compte suspendu par le staff.' };
  if (!isHL(u)) return { ok: false, err: "Accès réservé aux membres de l'organisation H.L." };
  Object.assign(sess, { key, name: `${u.prenom || ''} ${u.nom || ''}`.trim() || key });
  const acc = await getJSON(`${DBURL}/hlAccess/${encodeURIComponent(key)}.json${A}`).catch(() => null);
  if (acc && acc.temp) { pending = sess; return { ok: true, name: sess.name, choose: true }; }
  return start(sess);
}
function start(sess) {
  S = sess; pending = null;
  if (sess.remember && safeStorage.isEncryptionAvailable()) { try { fs.writeFileSync(SAVE(), safeStorage.encryptString(sess.n)); } catch (e) { /* */ } }
  heartbeat();
  return { ok: true, name: sess.name };
}

/* Remplace le code par un code perso : nouvel identifiant rattaché au compte, l'ancien est supprimé. */
async function setCode(code, sess) {
  if (!sess) return { ok: false, err: 'Session expirée : reconnecte-toi.' };
  const nn = norm(code);
  if (nn.length < 6) return { ok: false, err: 'Au moins 6 caractères (lettres ou chiffres).' };
  if (nn === sess.n) return { ok: false, err: "C'est déjà ton code actuel." };
  if (sess === S) await token();
  const email = emailOf(nn);
  let nt;
  try { nt = await post(`${IDT}/accounts:signUp?key=${API}`, { email, password: nn, returnSecureToken: true }); } catch (e) {
    if (!/EMAIL_EXISTS/.test(e.message)) return { ok: false, err: 'Impossible de créer ce code pour le moment.' };
    /* Code déjà créé mais rattaché à personne (ancien code révoqué, essai interrompu) : on le récupère. */
    const taken = { ok: false, err: 'Ce code est déjà pris : choisis-en un autre.' };
    try { nt = await signIn(email, nn); } catch (e2) { return taken; }
    const owner = await getJSON(`${DBURL}/logins/${nt.localId}.json?auth=${nt.idToken}`).catch(() => 'x');
    if (owner === sess.key && nt.localId !== sess.tok.localId) { /* déjà lié à ce compte */ }
    else if (owner !== null) return taken;
  }
  const k = encodeURIComponent(sess.key), A = '?auth=' + sess.tok.idToken, N = '?auth=' + nt.idToken;
  const put = (url, v) => getJSON(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) });
  try {
    await put(`${DBURL}/hlAccess/${k}/claim.json${A}`, nt.localId);
    const linked = await getJSON(`${DBURL}/logins/${nt.localId}.json${N}`).catch(() => null);
    if (linked !== sess.key) await put(`${DBURL}/logins/${nt.localId}.json${N}`, sess.key);
    await getJSON(`${DBURL}/.json${N}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
      [`hlAccess/${sess.key}/uid`]: nt.localId, [`hlAccess/${sess.key}/temp`]: null, [`hlAccess/${sess.key}/claim`]: null, [`logins/${sess.tok.localId}`]: null,
    }) });
  } catch (e) {
    delLogin(nt.idToken);
    return { ok: false, err: "Impossible d'enregistrer ce code pour le moment." };
  }
  delLogin(sess.tok.idToken);
  sess.n = nn; sess.email = email; setTok(sess, nt);
  if (sess === pending) return start(sess);
  if (savedCode()) start(sess);
  return { ok: true, name: sess.name };
}
async function keepCode() {
  const p = pending; if (!p) return { ok: false, err: 'Session expirée : reconnecte-toi.' };
  await getJSON(`${DBURL}/hlAccess/${encodeURIComponent(p.key)}.json?auth=${p.tok.idToken}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ temp: null }) }).catch(() => {});
  return start(p);
}
function savedCode() {
  try { if (fs.existsSync(SAVE()) && safeStorage.isEncryptionAvailable()) return safeStorage.decryptString(fs.readFileSync(SAVE())); } catch (e) { /* */ }
  return null;
}
function forget() { try { fs.unlinkSync(SAVE()); } catch (e) { /* */ } }

/* Présence : les autres te voient « en ligne » sur le site et dans l'appli. */
let hb = null;
function heartbeat() {
  clearInterval(hb);
  const beat = () => S && dbWrite(`presence/${encodeURIComponent(S.key)}`, 'PUT', { '.sv': 'timestamp' }).catch(() => {});
  beat(); hb = setInterval(beat, 45000);
}

/* ---------- Données de l'interface ---------- */
async function data(what, arg) {
  if (!S) return { err: 'Non connecté.' };
  const k = encodeURIComponent(S.key);
  if (what === 'me') {
    const [u, bal, acc] = await Promise.all([db(`users/${k}`), db(`bank/${k}/balance`).catch(() => null), db(`hlAccess/${k}`).catch(() => null)]);
    return { key: S.key, user: u, balance: bal == null ? 2500 : bal, codeTemp: !!(acc && acc.temp), codeSince: acc && acc.ts };
  }
  if (what === 'members') {
    const [users, presence] = await Promise.all([db('users'), db('presence').catch(() => ({}))]);
    const t = Date.now();
    return Object.entries(users || {}).filter(([, u]) => isHL(u) && !u.banned).map(([key, u]) => ({
      key, name: `${u.prenom || ''} ${u.nom || ''}`.trim() || key, grade: (u.grades && u.grades.hl) || ((u.roles || []).includes('Chef métiers Hors-la-loi') ? 'Chef' : 'Recrue'),
      chef: (u.roles || []).includes('Chef métiers Hors-la-loi'), online: t - ((presence || {})[key] || 0) < 90000, photo: u.photo || null,
    }));
  }
  if (what === 'messages') {
    const m = await db(`messages/${CHANNEL}?orderBy=%22$key%22&limitToLast=80`);
    return Object.entries(m || {}).map(([id, x]) => Object.assign({ id }, x)).sort((a, b) => a.ts - b.ts);
  }
  if (what === 'send') {
    const text = String(arg || '').trim().slice(0, 1000); if (!text) return { ok: false };
    const ts = Date.now();
    await dbWrite(`messages/${CHANNEL}`, 'POST', { from: S.key, text, ts });
    await dbWrite('', 'PATCH', { [`convMeta/${CHANNEL}`]: { lastTs: ts, lastText: text.slice(0, 140), lastFrom: S.key }, [`reads/${S.key}/${CHANNEL}`]: ts }).catch(() => {});
    return { ok: true };
  }
  return { err: 'Inconnu.' };
}

/* ---------- Fenêtre ---------- */
let win = null;
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.setAppUserModelId('app.empirerp.hl');

const safe = f => (...a) => f(...a).catch(e => ({ ok: false, err: e && /expir/i.test(e.message) ? 'Session expirée : reconnecte-toi.' : 'Serveur injoignable.' }));
ipcMain.handle('hl-login', (e, code, remember) => safe(login)(code, remember));
ipcMain.handle('hl-setcode', (e, code) => safe(setCode)(code, pending || S));
ipcMain.handle('hl-keep', () => safe(keepCode)());
ipcMain.handle('hl-saved', () => !!savedCode());
ipcMain.handle('hl-login-saved', () => { const c = savedCode(); return c ? safe(login)(c, true) : { ok: false, err: '' }; });
ipcMain.handle('hl-forget', () => { forget(); return true; });
ipcMain.handle('hl-enter', () => { if (S && win) win.loadFile(path.join(__dirname, 'app.html')); });
ipcMain.handle('hl-data', (e, what, arg) => safe(data)(what, arg));
ipcMain.handle('hl-lock', (e, forgetPc) => {
  if (forgetPc) forget();
  clearInterval(hb); S = null; pending = null;
  if (win) win.loadFile(path.join(__dirname, 'gate.html'), { query: { lock: forgetPc ? '1' : '2' } });
});

function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 860, minWidth: 900, minHeight: 620,
    title: 'Empire RP - H.L', backgroundColor: '#000000', show: false,
    icon: path.join(__dirname, 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => win.show());
  win.loadFile(path.join(__dirname, 'gate.html'));
  win.on('page-title-updated', e => { e.preventDefault(); win.setTitle('Empire RP - H.L'); });
  /* L'appli ne quitte jamais son interface : les liens extérieurs s'ouvrent dans le navigateur. */
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file:')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  /* F11 plein écran, Ctrl+L verrouiller, Ctrl +/- zoom. */
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const k = input.key.toLowerCase();
    if (k === 'f11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
    else if (input.control && k === 'l') { clearInterval(hb); S = null; pending = null; forget(); win.loadFile(path.join(__dirname, 'gate.html'), { query: { lock: '1' } }); e.preventDefault(); }
    else if (input.control && (k === '=' || k === '+')) { win.webContents.setZoomLevel(win.webContents.getZoomLevel() + 0.5); e.preventDefault(); }
    else if (input.control && k === '-') { win.webContents.setZoomLevel(win.webContents.getZoomLevel() - 0.5); e.preventDefault(); }
    else if (input.control && k === '0') { win.webContents.setZoomLevel(0); e.preventDefault(); }
  });
  win.on('closed', () => { win = null; });
}
app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
