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
/* Salons H.L (les mêmes que sur le site). L'état-major est réservé aux chefs. */
const SALONS = ['ch_hl', 'ch_hl_ops', 'ch_hl_marche', 'ch_hl_recrues', 'ch_hl_em'];
const VROOMS = ['hl', 'hl_ops', 'hl_bar'];
/* Grades H.L, du plus haut au plus bas (comme sur le site). L'état-major = Maréchal, Général ou chef métiers. */
const HL_RANKS = ['Maréchal', 'Général', 'Colonel', 'Lieutenant-Colonel', 'Commandant', 'Vice-Commandant', 'Capitaine', 'Lieutenant', 'Sous-Lieutenant', 'Aspirant', 'Major', 'Adjudant-Chef', 'Adjudant', 'Sergent-Chef', 'Sergent', 'Caporal-Chef', 'Caporal', 'Soldat', 'Recrue'];
const isEM = u => !!u && ((u.roles || []).includes('Chef métiers Hors-la-loi') || ['Maréchal', 'Général'].includes((u.grades || {}).hl));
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
  Object.assign(sess, { key, name: `${u.prenom || ''} ${u.nom || ''}`.trim() || key, chef: isEM(u) });
  const acc = await getJSON(`${DBURL}/hlAccess/${encodeURIComponent(key)}.json${A}`).catch(() => null);
  if (acc && acc.temp) { pending = sess; return { ok: true, name: sess.name, choose: true }; }
  return start(sess);
}
function start(sess) {
  S = sess; pending = null;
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
/* Pas de « rester connecté » : le code est demandé à chaque ouverture. */
function savedCode() { return null; }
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
    const t = Date.now(), names = {};
    const photo = u => typeof u.photo === 'string' && u.photo.startsWith('data:image/') ? u.photo : null;
    const color = u => /^#[0-9a-f]{6}$/i.test(u.color || '') ? u.color : null;
    Object.entries(users || {}).forEach(([key, u]) => { names[key] = { name: `${u.prenom || ''} ${u.nom || ''}`.trim() || key, photo: photo(u), color: color(u), hl: isHL(u) }; });
    const hl = Object.entries(users || {}).filter(([, u]) => isHL(u) && !u.banned).map(([key, u]) => ({
      key, name: names[key].name, grade: (u.grades && u.grades.hl) || ((u.roles || []).includes('Chef métiers Hors-la-loi') ? 'Chef' : 'Recrue'),
      chef: (u.roles || []).includes('Chef métiers Hors-la-loi'), online: t - ((presence || {})[key] || 0) < 90000, seen: (presence || {})[key] || 0,
      photo: names[key].photo, color: names[key].color,
      bio: u.bio || '', status: u.status || '', pseudo: u.pseudo || key, since: u.createdAt || null, msgs: (u.stats || {}).msgs || 0,
      licenses: Object.keys(u.licenses || {}), roblox: u.roblox || '', absent: u.absence && u.absence.to > t ? u.absence.to : 0,
    }));
    return { hl, names };
  }
  /* Messagerie : même stockage que le site (canal H.L + messages privés). */
  const salons = SALONS.filter(c => c !== 'ch_hl_em' || S.chef);
  const convOk = c => salons.includes(c) || (/^dm_[^/.#$\[\]]+__[^/.#$\[\]]+$/.test(c || '') && c.slice(3).split('__').includes(S.key));
  if (what === 'messages') {
    const c = arg || CHANNEL; if (!convOk(c)) return { err: 'Conversation interdite.' };
    const m = await db(`messages/${encodeURIComponent(c)}?orderBy=%22$key%22&limitToLast=100`);
    return Object.entries(m || {}).map(([id, x]) => Object.assign({ id }, x)).sort((a, b) => a.ts - b.ts);
  }
  if (what === 'send') {
    const c = (arg && arg.conv) || CHANNEL, text = String((arg && arg.text) || '').trim().slice(0, 1000);
    if (!text || !convOk(c)) return { ok: false };
    const ts = Date.now();
    await dbWrite(`messages/${encodeURIComponent(c)}`, 'POST', { from: S.key, text, ts });
    const upd = { [`convMeta/${c}`]: { lastTs: ts, lastText: text.slice(0, 140), lastFrom: S.key }, [`reads/${S.key}/${c}`]: ts };
    if (c.startsWith('dm_')) { const [a, b] = c.slice(3).split('__'), peer = a === S.key ? b : a; upd[`userConvs/${S.key}/${c}`] = { with: peer }; upd[`userConvs/${peer}/${c}`] = { with: S.key }; }
    await dbWrite('', 'PATCH', upd).catch(() => {});
    const st = await db(`users/${k}/stats`).catch(() => null) || {}, d = new Date(), ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    dbWrite(`users/${k}/stats`, 'PUT', { msgs: (st.msgs || 0) + 1, month: { ym, n: (st.month && st.month.ym === ym ? st.month.n : 0) + 1 } }).catch(() => {});
    return { ok: true };
  }
  if (what === 'inbox') {
    /* Conversations + dernier message + lus, notifications, radio : tout ce qui fait les bannières. */
    const [convs, reads, notifs, radio] = await Promise.all([db(`userConvs/${k}`).catch(() => null), db(`reads/${k}`).catch(() => null), db(`notifs/${k}?orderBy=%22$key%22&limitToLast=25`).catch(() => null), db('radioLive').catch(() => null)]);
    const ids = [...salons, ...Object.keys(convs || {})];
    const metas = await Promise.all(ids.map(id => db(`convMeta/${encodeURIComponent(id)}`).catch(() => null)));
    return {
      chef: !!S.chef, salons,
      convs: ids.map((id, i) => ({ id, with: id.startsWith('ch_') ? null : (convs[id] || {}).with, meta: metas[i] || null, read: (reads || {})[id] || 0 })),
      notifs: Object.entries(notifs || {}).map(([id, n]) => Object.assign({ id }, n)).sort((a, b) => b.ts - a.ts),
      radio: radio && radio.on ? radio : null,
    };
  }
  if (what === 'promos') {
    const all = await db('promotions?orderBy=%22$key%22&limitToLast=150').catch(() => null);
    return Object.values(all || {}).filter(e => e && e.faction === 'hl').sort((a, b) => b.ts - a.ts).slice(0, 20);
  }
  if (what === 'promote') {
    /* Même règle que la page Promotions du site : état-major seulement, jamais sur soi, et seulement sous son propre grade. */
    const me = await db(`users/${k}`);
    if (!isEM(me)) return { ok: false, err: "Réservé à l'état-major H.L." };
    const key = String((arg && arg.key) || ''), reason = String((arg && arg.reason) || '').trim().slice(0, 200);
    let to = String((arg && arg.to) || '');
    if (!key || key === S.key) return { ok: false, err: 'Tu ne peux pas modifier ton propre grade.' };
    if (to && !HL_RANKS.includes(to)) return { ok: false, err: 'Grade inconnu.' };
    const u = await db(`users/${encodeURIComponent(key)}`);
    if (!u) return { ok: false, err: 'Membre introuvable.' };
    const from = (u.grades || {}).hl || '';
    if (!from && !to) return { ok: false, err: "Ce citoyen ne fait pas partie de l'organisation." };
    if (from === to) return { ok: false, err: 'Le membre a déjà ce grade.' };
    const ceil = HL_RANKS.indexOf((me.grades || {}).hl || '');
    if (ceil >= 0 && ((from && HL_RANKS.indexOf(from) <= ceil) || (to && HL_RANKS.indexOf(to) <= ceil))) return { ok: false, err: 'Tu ne peux agir que sur les grades inférieurs au tien.' };
    const type = !from ? 'recrutement' : !to ? 'renvoi' : HL_RANKS.indexOf(to) < HL_RANKS.indexOf(from) ? 'promotion' : 'retrogradation';
    let roles = (u.roles || []).slice();
    if (type === 'recrutement' && !roles.includes('Hors-la-loi')) roles.push('Hors-la-loi');
    if (type === 'renvoi') roles = roles.filter(r => r !== 'Hors-la-loi');
    const ts = Date.now(), K = encodeURIComponent(key);
    await dbWrite('', 'PATCH', { [`users/${key}/grades/hl`]: to || null, [`users/${key}/roles`]: roles });
    await dbWrite('promotions', 'POST', { faction: 'hl', user: key, from, to, type, reason, by: S.key, ts }).catch(() => {});
    const label = { recrutement: 'Recrutement', promotion: 'Promotion', retrogradation: 'Rétrogradation', renvoi: 'Renvoi' }[type];
    const txt = { recrutement: `Bienvenue : tu rejoins Hors-la-loi au grade de ${to}.`, promotion: `Félicitations ! Tu es promu ${to} (Hors-la-loi).`, retrogradation: `Tu es rétrogradé ${to} (Hors-la-loi).`, renvoi: 'Tu ne fais plus partie de Hors-la-loi.' }[type];
    await dbWrite(`notifs/${K}`, 'POST', { title: label, text: txt + (reason ? ` Motif : ${reason}` : ''), link: '#/promotions', ts, read: false }).catch(() => {});
    return { ok: true, type, label, from, to, name: `${u.prenom || ''} ${u.nom || ''}`.trim() || key };
  }
  if (what === 'read') { if (convOk(arg)) await dbWrite(`reads/${k}/${encodeURIComponent(arg)}`, 'PUT', Date.now()).catch(() => {}); return { ok: true }; }
  if (what === 'notifRead') { await dbWrite('', 'PATCH', Object.fromEntries([].concat(arg || []).map(id => [`notifs/${S.key}/${id}/read`, true]))).catch(() => {}); return { ok: true }; }
  if (what === 'profile') {
    /* Mêmes champs que les réglages du site : le profil est partagé. */
    const v = arg || {}, upd = {};
    if (typeof v.bio === 'string') upd[`users/${S.key}/bio`] = v.bio.trim().slice(0, 500) || null;
    if (typeof v.status === 'string') upd[`users/${S.key}/status`] = v.status.trim().slice(0, 80) || null;
    if (typeof v.color === 'string' && /^#[0-9a-f]{6}$/i.test(v.color)) upd[`users/${S.key}/color`] = v.color;
    if (v.photo === null || (typeof v.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(v.photo) && v.photo.length < 200000)) upd[`users/${S.key}/photo`] = v.photo;
    await dbWrite('', 'PATCH', upd);
    return { ok: true };
  }
  /* Salon vocal : présence + signalisation WebRTC (la voix passe directement entre les PC). */
  const room = VROOMS.includes(arg && arg.room) ? arg.room : 'hl', V = `voice/${room}`;
  if (what === 'vrooms') {
    const r = await Promise.all(VROOMS.map(id => db(`voice/${id}/members`).catch(() => null)));
    return Object.fromEntries(VROOMS.map((id, i) => [id, r[i] || {}]));
  }
  if (what === 'vjoin') {
    const r = await dbWrite(`${V}/members/${k}`, 'PUT', { ts: { '.sv': 'timestamp' }, muted: !!(arg && arg.muted), name: (S.name || '').slice(0, 60) });
    if (arg && arg.fresh) await dbWrite(`${V}/signal/${k}`, 'DELETE').catch(() => {});
    return { ok: true, offset: (r && r.ts ? r.ts : Date.now()) - Date.now() };
  }
  if (what === 'vleave') { await dbWrite('', 'PATCH', { [`${V}/members/${S.key}`]: null, [`${V}/signal/${S.key}`]: null }).catch(() => {}); return { ok: true }; }
  if (what === 'vpoll') {
    const [members, sig] = await Promise.all([db(`${V}/members`), db(`${V}/signal/${k}`)]);
    const ids = Object.keys(sig || {});
    if (ids.length) dbWrite('', 'PATCH', Object.fromEntries(ids.map(id => [`${V}/signal/${S.key}/${id}`, null]))).catch(() => {});
    return { me: S.key, room, members: members || {}, signals: ids.map(id => sig[id]).sort((a, b) => a.ts - b.ts) };
  }
  if (what === 'vsend') {
    await dbWrite(`${V}/signal/${encodeURIComponent(arg.to)}`, 'POST', { from: S.key, t: arg.t, d: String(arg.d || ''), ts: Date.now() });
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
  /* Micro (salon vocal) et notifications Windows : rien d'autre n'est autorisé. */
  win.webContents.session.setPermissionRequestHandler((wc, perm, cb) => cb(['media', 'notifications'].includes(perm)));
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
app.whenReady().then(() => { try { fs.unlinkSync(SAVE()); } catch (e) { /* ancien code mémorisé */ } createWindow(); });
let leaving = false;
app.on('before-quit', e => { if (S && !leaving) { leaving = true; e.preventDefault(); data('vleave').catch(() => {}).finally(() => app.quit()); } });
app.on('window-all-closed', () => app.quit());
