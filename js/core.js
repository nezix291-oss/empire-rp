'use strict';
/* =========================================================================
 * Cœur : utilitaires, base de données (locale ou Firebase), comptes.
 * ========================================================================= */

const CFG = Object.assign({ serverName: 'Empire RP', city: 'New York', state: 'État de New York', firebase: null }, window.RP_CONFIG || {});

/* ---------- Utilitaires ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const keyOf = p => String(p || '').trim().toLowerCase().replace(/[.#$\[\]\/\s]+/g, '_');
const now = () => Date.now();
const ONLINE_MS = 90000;

function randomString(n, cs) {
  const a = new Uint32Array(n); crypto.getRandomValues(a);
  let s = ''; for (const x of a) s += cs[x % cs.length]; return s;
}
const genPassword = (n = 10) => randomString(n, 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789');
const genCode = () => 'ID-' + randomString(6, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
const genIdNumber = () => randomString(3, '0123456789') + ' ' + randomString(3, '0123456789') + ' ' + randomString(3, '0123456789');

function fmtTime(ts) { return new Date(ts).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); }
function fmtDate(ts) { return new Date(ts).toLocaleDateString('fr-FR'); }
function fmtDay(ts) {
  const d = new Date(ts), t = new Date();
  const y = new Date(); y.setDate(t.getDate() - 1);
  if (d.toDateString() === t.toDateString()) return 'Aujourd\'hui';
  if (d.toDateString() === y.toDateString()) return 'Hier';
  return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
}
function ago(ts) {
  if (!ts) return 'jamais';
  const s = (now() - ts) / 1000;
  if (s < 60) return 'à l\'instant';
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  return `le ${fmtDate(ts)}`;
}
function shortTime(ts) {
  if (!ts) return '';
  const d = new Date(ts), t = new Date();
  if (d.toDateString() === t.toDateString()) return fmtTime(ts);
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' });
}
function fmtBirth(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : (s || '—');
}

/* ---------- SHA-256 (fonctionne partout, même en file://) ---------- */
function sha256(str) {
  const bytes = new TextEncoder().encode(str);
  const K = [], H = [];
  const isPrime = x => { for (let d = 2; d * d <= x; d++) if (x % d === 0) return false; return true; };
  for (let n = 2, c = 0; c < 64; n++) {
    if (!isPrime(n)) continue;
    if (c < 8) H[c] = (Math.pow(n, 1 / 2) * 4294967296) | 0;
    K[c++] = (Math.pow(n, 1 / 3) * 4294967296) | 0;
  }
  const ror = (x, n) => (x >>> n) | (x << (32 - n));
  const l = bytes.length;
  const nw = (((l + 8) >> 6) + 1) << 4;
  const w = new Array(nw).fill(0);
  for (let i = 0; i < l; i++) w[i >> 2] |= bytes[i] << (24 - (i & 3) * 8);
  w[l >> 2] |= 0x80 << (24 - (l & 3) * 8);
  w[nw - 1] = (l * 8) | 0;
  for (let j = 0; j < nw; j += 16) {
    const W = w.slice(j, j + 16);
    let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
    for (let i = 0; i < 64; i++) {
      if (i >= 16) {
        const x = W[i - 15], y = W[i - 2];
        W[i] = (W[i - 16] + (ror(x, 7) ^ ror(x, 18) ^ (x >>> 3)) + W[i - 7] + (ror(y, 17) ^ ror(y, 19) ^ (y >>> 10))) | 0;
      }
      const t1 = (h + (ror(e, 6) ^ ror(e, 11) ^ ror(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
      const t2 = ((ror(a, 2) ^ ror(a, 13) ^ ror(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
      h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

/* ---------- Base de données ----------
 * API commune : get, set, update (multi-chemins), remove, push, on(path, cb, {limit}).
 */
const pushId = () => now().toString(36).padStart(9, '0') + randomString(6, '0123456789abcdefghijklmnopqrstuvwxyz');
const cleanVal = v => (v === undefined ? null : JSON.parse(JSON.stringify(v)));

const LocalDB = (() => {
  const KEY = 'rpnet_db_v1';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  let tree = read();
  const subs = new Set();
  const parts = p => String(p || '').split('/').filter(Boolean);
  function getAt(p) {
    let n = tree;
    for (const k of parts(p)) { if (n == null || typeof n !== 'object') return null; n = n[k]; }
    return n === undefined ? null : n;
  }
  function setAt(p, v) {
    const ks = parts(p);
    if (!ks.length) { tree = (v && typeof v === 'object') ? v : {}; return; }
    let n = tree;
    for (let i = 0; i < ks.length - 1; i++) {
      if (n[ks[i]] == null || typeof n[ks[i]] !== 'object') n[ks[i]] = {};
      n = n[ks[i]];
    }
    const last = ks[ks.length - 1];
    if (v == null) delete n[last]; else n[last] = v;
  }
  function write() {
    try { localStorage.setItem(KEY, JSON.stringify(tree)); }
    catch (e) { console.error(e); toast('Stockage du navigateur plein.', 'error'); }
  }
  let queued = false;
  function notify() {
    if (queued) return; queued = true;
    setTimeout(() => { queued = false; subs.forEach(fire); }, 0);
  }
  function valueFor(s) {
    let v = getAt(s.path);
    if (v && s.limit && typeof v === 'object') {
      const o = {}; Object.keys(v).sort().slice(-s.limit).forEach(k => { o[k] = v[k]; }); v = o;
    }
    return v;
  }
  function fire(s) {
    if (!subs.has(s)) return;
    const j = JSON.stringify(valueFor(s) == null ? null : valueFor(s));
    if (j === s.last) return;
    s.last = j;
    try { s.cb(JSON.parse(j)); } catch (e) { console.error(e); }
  }
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { tree = read(); notify(); } });
  const commit = () => { write(); notify(); };
  return {
    mode: 'local',
    async get(p) { const v = getAt(p); return v == null ? null : JSON.parse(JSON.stringify(v)); },
    async set(p, v) { setAt(p, cleanVal(v)); commit(); },
    async update(p, o) { for (const [k, v] of Object.entries(o)) setAt((p ? p + '/' : '') + k, cleanVal(v)); commit(); },
    async remove(p) { setAt(p, null); commit(); },
    async push(p, v) { const id = pushId(); setAt(p + '/' + id, cleanVal(v)); commit(); return id; },
    on(p, cb, opts = {}) {
      const s = { path: p, cb, limit: opts.limit, last: undefined };
      subs.add(s); setTimeout(() => fire(s), 0);
      return () => subs.delete(s);
    },
    onDisconnectSet() {},
    wipe() { tree = {}; commit(); },
  };
})();

async function makeFirebaseDB(conf) {
  const V = '10.12.2';
  const appMod = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const d = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`);
  const A = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`);
  const app = appMod.initializeApp(conf);
  const db = d.getDatabase(app);
  const auth = A.getAuth(app);
  await A.setPersistence(auth, A.browserLocalPersistence);
  /* Deuxième instance : sert à créer le compte d'un joueur sans déconnecter l'admin. */
  let side = null;
  const sideAuth = () => { side = side || A.getAuth(appMod.initializeApp(conf, 'creation')); return side; };
  const R = p => d.ref(db, p || '/');
  const authReady = new Promise(res => { const off = A.onAuthStateChanged(auth, u => { off(); res(u); }); });
  return {
    mode: 'firebase',
    authReady,
    get uid() { return auth.currentUser ? auth.currentUser.uid : null; },
    async signIn(email, pw) { return (await A.signInWithEmailAndPassword(auth, email, pw)).user.uid; },
    signOut: () => A.signOut(auth),
    async createLogin(email, pw) {
      const sa = sideAuth();
      const c = await A.createUserWithEmailAndPassword(sa, email, pw);
      const uid = c.user.uid;
      await A.signOut(sa);
      return uid;
    },
    async reauth(pw) {
      const u = auth.currentUser;
      await A.reauthenticateWithCredential(u, A.EmailAuthProvider.credential(u.email, pw));
    },
    async updatePassword(pw) { await A.updatePassword(auth.currentUser, pw); },
    async get(p) { return (await d.get(R(p))).val(); },
    set: (p, v) => d.set(R(p), cleanVal(v)),
    update: (p, o) => d.update(R(p), cleanVal(o)),
    remove: p => d.remove(R(p)),
    async push(p, v) { const r = d.push(R(p)); await d.set(r, cleanVal(v)); return r.key; },
    on(p, cb, opts = {}) {
      let q = R(p);
      if (opts.limit) q = d.query(q, d.limitToLast(opts.limit));
      return d.onValue(q, snap => cb(snap.val()), err => console.error(err));
    },
    onDisconnectSet(p, v) { d.onDisconnect(R(p)).set(v); },
  };
}

const DB = {
  impl: LocalDB,
  get mode() { return this.impl.mode; },
  async init() {
    const f = CFG.firebase;
    if (f && f.databaseURL) {
      try { this.impl = await makeFirebaseDB(f); }
      catch (e) { console.error(e); this.impl = LocalDB; setTimeout(() => toast('Connexion à Firebase impossible — mode local activé.', 'error'), 500); }
    }
  },
  get secure() { return this.impl.mode === 'firebase'; },
  get: p => DB.impl.get(p),
  set: (p, v) => DB.impl.set(p, v),
  update: (p, o) => DB.impl.update(p, o),
  remove: p => DB.impl.remove(p),
  push: (p, v) => DB.impl.push(p, v),
  on: (p, cb, o) => DB.impl.on(p, cb, o),
};

/* ---------- État global ---------- */
const App = {
  key: null, me: null,
  users: {}, presence: {}, convMeta: {}, myConvs: {}, reads: {}, notifs: {}, idRequests: {},
  unsubs: [], bootTs: now(), seenNotifs: new Set(),
  ui: { admTab: 'demandes', admSearch: '', hierTab: 'nypd', msgSearch: '', ctrlSearch: '', ctrlKey: null, newMsgSearch: '' },
};

/* ---------- Rôles et permissions ---------- */
const hasRole = (u, r) => !!u && Array.isArray(u.roles) && u.roles.includes(r);
/* Le statut admin vient uniquement de isAdmin (protégé par les règles de la base). */
/* Mode admin : un admin ne voit les outils et tout le contenu que s'il l'a activé. */
const ADMIN_MODE_KEY = 'rpnet_adminmode';
const adminModeOn = () => { try { return localStorage.getItem(ADMIN_MODE_KEY) === '1'; } catch (e) { return false; } };
const isAdminUser = u => !!u && !!u.isAdmin;
const isStaff = u => isAdminUser(u) && (u !== App.me || adminModeOn());
/* Fondateurs et co-fondateurs : accès au coffre des comptes. */
const isFounder = u => isAdminUser(u) && (hasRole(u, 'Fondateur') || hasRole(u, 'Co-Fondateur'));
const isPolice = u => !!u && (hasRole(u, 'Policier') || hasRole(u, 'Chef métiers Policier') || !!(u.grades || {}).nypd);
const isRich = u => hasRole(u, 'Millionnaire') || hasRole(u, 'Milliardaire');
const seesSecrets = u => isStaff(u) || SECRET_ROLES.some(r => hasRole(u, r));
function visibleRoles(u, viewer) {
  const all = (u && u.roles) || [];
  if (viewer && (seesSecrets(viewer) || viewer === u)) return all;
  return all.filter(r => !SECRET_ROLES.includes(r));
}
/* ---------- Branches (métiers / organisations) ----------
 * Chaque branche n'est visible que par ses membres. Le staff voit tout.
 * Les infiltrés voient aussi tout (en lecture seule hors de leur propre branche). */
const isInfiltre = u => !!u && (hasRole(u, 'Infiltré') || hasRole(u, 'Chef métiers Infiltré') || !!(u.grades || {}).inf);
function inBranch(u, f) {
  const F = FACTIONS[f];
  if (!u || !F) return false;
  if ((u.grades || {})[f]) return true;
  return (F.roles || []).some(r => hasRole(u, r)) || (!!F.chef && hasRole(u, F.chef));
}
/* Un infiltré voit tout. S'il est aussi admin, seulement avec le mode admin activé. */
const infiltreSeesAll = u => isInfiltre(u) && (!isAdminUser(u) || isStaff(u));
function canSeeBranch(u, f) {
  if (!u || !FACTIONS[f]) return false;
  if (isStaff(u) || inBranch(u, f)) return true;
  return infiltreSeesAll(u);
}
function nativeAccess(u, ch) {
  if (ch.all) return true;
  return (ch.roles || []).some(r => hasRole(u, r)) || (ch.factions || []).some(f => (u.grades || {})[f]);
}
function canAccess(u, ch) {
  if (!u || !ch) return false;
  if (isStaff(u)) return true;
  if (ch.staffOnly) return false;
  return nativeAccess(u, ch) || infiltreSeesAll(u);
}
function canWrite(u, ch) {
  if (ch.write === 'staff') return isStaff(u);
  return isStaff(u) || (!ch.staffOnly && nativeAccess(u, ch));
}

/* Grades : index (0 = plus haut). Le grade "alt" a le même rang que son équivalent. */
function rankList(f) {
  const out = []; let i = 0;
  FACTIONS[f].groups.forEach((g, gi) => g.ranks.forEach(r => {
    out.push({ n: r.n, i, g: gi });
    if (r.alt) out.push({ n: r.alt, i, g: gi, alt: true });
    i++;
  }));
  return out;
}
function rankIndex(f, name) { const r = rankList(f).find(x => x.n === name); return r ? r.i : Infinity; }
/* Peut gérer une branche : staff, chef métier de la branche, ou membre du premier groupe (haut commandement). */
function canManage(u, f) {
  const F = FACTIONS[f];
  if (!u || !F) return false;
  if (isStaff(u) || (F.chef && hasRole(u, F.chef))) return true;
  const g = (u.grades || {})[f];
  const r = g && rankList(f).find(x => x.n === g);
  return !!r && r.g === 0;
}
/* Rang à partir duquel le gestionnaire peut agir (-1 = aucune limite). */
function manageCeiling(u, f) {
  const F = FACTIONS[f];
  if (isStaff(u) || (F.chef && hasRole(u, F.chef))) return -1;
  return rankIndex(f, (u.grades || {})[f]);
}

function displayName(u) {
  if (!u) return 'Compte supprimé';
  const n = [u.prenom, u.nom].filter(Boolean).join(' ');
  return n || u.pseudo || '?';
}
function titleOf(u, viewer) {
  if (!u) return '';
  const g = u.grades || {};
  const order = ['nypd', 'fear', 'usg', 'ems', 'gdc', 'gf', 'hl', 'inf'].concat(Object.keys(FACTIONS));
  for (const f of order) {
    if (!g[f] || !FACTIONS[f]) continue;
    if (FACTIONS[f].secret && !(viewer && (viewer === u || seesSecrets(viewer)))) continue;
    return `${g[f]} · ${FACTIONS[f].short}`;
  }
  const roles = visibleRoles(u, viewer).filter(r => r !== 'Citoyen');
  return roles[0] || (u.roles && u.roles.length ? 'Citoyen' : '');
}
const userOf = k => App.users[k] || null;
const isOnline = k => now() - (App.presence[k] || 0) < ONLINE_MS;

/* ---------- Comptes ---------- */
function hashPw(pw, salt) { return sha256(salt + ':' + pw); }

function baseProfile(pseudo, extra = {}) {
  return Object.assign({
    pseudo, nom: '', prenom: '', birth: '', micro: '', roblox: pseudo, metier: '',
    roles: ['Citoyen'], grades: {}, isAdmin: false, points: MAX_POINTS, licenses: {},
    idNumber: genIdNumber(), createdAt: now(),
  }, extra);
}

/* Adresse technique du compte Firebase (jamais affichée, aucun mail n'est envoyé). */
const loginEmail = (key, tag) => `${String(key).replace(/[^a-z0-9_-]/g, 'x')}${tag ? '.' + tag : ''}@empire-rp.local`;
const PW_MIN = 6;

async function createAccount(pseudo, profile, password) {
  pseudo = String(pseudo || '').trim();
  const key = keyOf(pseudo);
  if (!key || key.length < 3) throw new Error('Le pseudo doit contenir au moins 3 caractères.');
  if (await DB.get('users/' + key)) throw new Error('Ce pseudo est déjà utilisé.');
  const pw = password || genPassword();
  const user = baseProfile(pseudo, Object.assign({ mustChange: !password }, profile));
  if (DB.secure) {
    const email = loginEmail(key, randomString(5, 'abcdefghijkmnpqrstuvwxyz23456789'));
    const uid = await DB.impl.createLogin(email, pw);
    await DB.update('', {
      ['users/' + key]: user,
      ['accounts/' + key]: { uid, email },
      ['logins/' + uid]: key,
      ['bank/' + key + '/balance']: START_BALANCE,
      ...(password ? {} : { ['vault/' + key]: { pw, ts: now(), by: App.key || '' } }),
    });
  } else {
    const salt = genPassword(16);
    await DB.update('', {
      ['users/' + key]: user,
      ['auth/' + key]: { salt, hash: hashPw(pw, salt) },
    });
  }
  return { key, password: pw };
}

/* Vérifie le mot de passe du joueur connecté. */
async function checkPassword(key, pw) {
  if (DB.secure) { try { await DB.impl.reauth(pw); return true; } catch (e) { return false; } }
  const a = await DB.get('auth/' + key);
  return !!a && hashPw(pw, a.salt) === a.hash;
}

/* Change le mot de passe. Pour son propre compte : mise à jour directe.
   Pour un autre joueur (admin) : un nouvel identifiant remplace l'ancien, qui ne marche plus. */
async function setPassword(key, pw, mustChange) {
  if (pw.length < PW_MIN) throw new Error(`${PW_MIN} caractères minimum.`);
  if (DB.secure) {
    if (key === App.key) {
      try { await DB.impl.updatePassword(pw); }
      catch (e) { if (String(e.code).includes('recent-login')) throw new Error('Pour des raisons de sécurité, déconnectez-vous puis reconnectez-vous avant de changer le mot de passe.'); throw e; }
      await DB.set(`users/${key}/mustChange`, !!mustChange);
    } else {
      const old = await DB.get('accounts/' + key);
      const email = loginEmail(key, randomString(5, 'abcdefghijkmnpqrstuvwxyz23456789'));
      const uid = await DB.impl.createLogin(email, pw);
      const upd = { ['accounts/' + key]: { uid, email }, ['logins/' + uid]: key, [`users/${key}/mustChange`]: !!mustChange, [`vault/${key}/pw`]: pw, [`vault/${key}/ts`]: now(), [`vault/${key}/by`]: App.key };
      if (old && old.uid) upd['logins/' + old.uid] = null;
      await DB.update('', upd);
    }
  } else {
    const salt = genPassword(16);
    await DB.set('auth/' + key, { salt, hash: hashPw(pw, salt) });
    await DB.set(`users/${key}/mustChange`, !!mustChange);
  }
  if (!mustChange && key === App.key) {
    if (DB.secure) await DB.update('vault/' + key, { pw: null, ts: null, by: null }).catch(() => {});
    const u = await DB.get('users/' + key);
    if (u && u.requestCode) await DB.remove(`requests/id/${u.requestCode}/tempPassword`);
  }
}

/* Mode local uniquement : compte admin par défaut pour tester. */
async function ensureDefaultAdmin() {
  if (DB.secure || await DB.get('auth/admin')) return;
  await createAccount('admin', { nom: 'Administrateur', roblox: '', roles: ['admin'], isAdmin: true }, '74321');
}

/* ---------- Notifications ---------- */
function notify(userKey, title, text, link) {
  return DB.push('notifs/' + userKey, { title, text: text || '', link: link || '', ts: now(), read: false });
}

/* ---------- Interface : toasts, modales, icônes ---------- */
function toast(msg, type = 'info', opts = {}) {
  let wrap = $('#toasts');
  if (!wrap) { wrap = document.createElement('div'); wrap.id = 'toasts'; document.body.appendChild(wrap); }
  const el = document.createElement('div');
  el.className = 'toast toast-' + type;
  el.innerHTML = opts.title ? `<strong>${esc(opts.title)}</strong><span>${esc(msg)}</span>` : `<span>${esc(msg)}</span>`;
  if (opts.onClick) { el.style.cursor = 'pointer'; el.addEventListener('click', () => { opts.onClick(); el.remove(); }); }
  wrap.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, opts.duration || 4500);
}

function openModal(html, opts = {}) {
  closeModal();
  const m = document.createElement('div');
  m.className = 'modal-backdrop';
  m.innerHTML = `<div class="modal ${opts.wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true">${html}</div>`;
  m.addEventListener('mousedown', e => { if (e.target === m && !opts.locked) closeModal(); });
  document.body.appendChild(m);
  requestAnimationFrame(() => m.classList.add('show'));
  const f = m.querySelector('[autofocus]') || m.querySelector('input:not([type=hidden]),select,textarea');
  if (f) setTimeout(() => f.focus(), 50);
  return m;
}
function closeModal() { $$('.modal-backdrop').forEach(m => m.remove()); }

async function copyText(t) {
  try { await navigator.clipboard.writeText(t); }
  catch (e) { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); document.execCommand('copy'); a.remove(); }
  toast('Copié dans le presse-papiers.', 'ok');
}

function confirmBox(title, text, okLabel = 'Confirmer', danger = false) {
  return new Promise(res => {
    const m = openModal(`<h3>${esc(title)}</h3><p class="muted">${esc(text)}</p>
      <div class="modal-actions"><button class="btn" data-c="0">Annuler</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-c="1" autofocus>${esc(okLabel)}</button></div>`);
    m.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { closeModal(); res(b.dataset.c === '1'); } });
  });
}

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  msg: '<path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.5L3 20.5l1.6-4.8A8.4 8.4 0 1 1 21 11.5z"/>',
  layers: '<path d="M12 3 2 8l10 5 10-5-10-5z"/><path d="m2 16 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
  car: '<path d="M5 11l1.6-4.2A2 2 0 0 1 8.5 5.5h7a2 2 0 0 1 1.9 1.3L19 11"/><rect x="3" y="11" width="18" height="6" rx="2"/><path d="M6 17v2M18 17v2"/><circle cx="7.5" cy="14" r=".6"/><circle cx="16.5" cy="14" r=".6"/>',
  id: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2.2"/><path d="M5.8 16.2c.6-1.4 1.8-2.1 3.2-2.1s2.6.7 3.2 2.1M14.5 10h4M14.5 13.5h3"/>',
  book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>',
  diamond: '<path d="M6.5 3.5h11L21 9l-9 11.5L3 9z"/><path d="M3 9h18M9.5 3.5 12 20.5l2.5-17"/>',
  shield: '<path d="M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  bell: '<path d="M6 8.5a6 6 0 1 1 12 0c0 6.5 2.5 8 2.5 8h-17S6 15 6 8.5"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  send: '<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/>',
  back: '<path d="m15 5-7 7 7 7"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  hash: '<path d="M5 9h15M4 15h15M10.5 3 8.5 21M15.5 3l-2 18"/>',
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.3-4 4.4-6 8-6s6.7 2 8 6"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.6-5.2 6.5-5.2s5.5 1.7 6.5 5.2"/><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.9c1.8.7 3 2.4 3.6 5.1"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14.5 8.5l2 2"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  alert: '<path d="M12 3 2 20h20z"/><path d="M12 10v4M12 17.5v.01"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  up: '<path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/>',
  down: '<path d="M12 5v14M5.5 12.5 12 19l6.5-6.5"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
};
const icon = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;
const logo = (s = 32) => `<svg class="logo" width="${s}" height="${s}" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="currentColor"/><path d="M16 7.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L16 20.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z" fill="var(--logo-fg)"/></svg>`;

/* ---------- Décor : ligne d'horizon de la ville ---------- */
const _skyCache = {};
function seeded(seed) { let s = seed; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
function skylineLayer(seed, h, cls) {
  const id = seed + '-' + h;
  if (_skyCache[id]) return _skyCache[id];
  const rnd = seeded(seed);
  let x = 0, b = '', w = '';
  while (x < 1600) {
    const bw = 28 + rnd() * 64, bh = 30 + rnd() * (h - 40);
    b += `<rect x="${x.toFixed(1)}" y="${(h - bh).toFixed(1)}" width="${bw.toFixed(1)}" height="${bh.toFixed(1)}"/>`;
    if (rnd() > .82) b += `<rect x="${(x + bw / 2 - 1).toFixed(1)}" y="${(h - bh - 22).toFixed(1)}" width="2" height="22"/>`;
    if (rnd() > .9) b += `<polygon points="${x.toFixed(1)},${(h - bh).toFixed(1)} ${(x + bw / 2).toFixed(1)},${(h - bh - 18).toFixed(1)} ${(x + bw).toFixed(1)},${(h - bh).toFixed(1)}"/>`;
    for (let wy = h - bh + 8; wy < h - 8; wy += 11) for (let wx = x + 6; wx < x + bw - 7; wx += 9) if (rnd() > .8) w += `<rect x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="3.2" height="4.5"/>`;
    x += bw + rnd() * 3;
  }
  return (_skyCache[id] = `<svg class="skyline ${cls}" viewBox="0 0 1600 ${h}" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g class="sky-b">${b}</g><g class="sky-w">${w}</g></svg>`);
}
function isDarkTheme() {
  const t = localStorage.getItem('rpnet_theme') || 'auto';
  return t === 'dark' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
}
function clouds() {
  return `<div class="clouds">${[[12, 220, 70, -10], [22, 320, 95, -40], [8, 160, 55, -25], [30, 260, 80, -60]].map(([top, w, dur, delay]) =>
    `<i style="top:${top}%;width:${w}px;height:${Math.round(w * .32)}px;animation-duration:${dur}s;animation-delay:${delay}s"></i>`).join('')}</div>`;
}
const themeToggle = () => `<button class="theme-toggle" data-action="toggle-theme" title="${isDarkTheme() ? 'Passer en mode jour' : 'Passer en mode nuit'}" aria-label="Changer de mode">
  <span class="tt-track"><span class="tt-knob">${icon(isDarkTheme() ? 'moon' : 'sun', 14)}</span></span></button>`;
const cityLayers = () => `<div class="city">${skylineLayer(3, 230, 'far')}${skylineLayer(17, 160, 'near')}</div>`;
function stars(n = 70) {
  const rnd = seeded(42);
  let s = '';
  for (let i = 0; i < n; i++) s += `<circle cx="${(rnd() * 100).toFixed(2)}%" cy="${(rnd() * 70).toFixed(2)}%" r="${(rnd() * 1.1 + .3).toFixed(2)}" style="animation-delay:${(rnd() * 4).toFixed(2)}s"/>`;
  return `<svg class="stars" aria-hidden="true">${s}</svg>`;
}

function initials(u) {
  const n = displayName(u).split(/\s+/).filter(Boolean);
  return ((n[0] || '?')[0] + (n[1] ? n[1][0] : '')).toUpperCase();
}
function avatar(u, size = 36, key) {
  const k = key || (u ? keyOf(u.pseudo) : '');
  const dot = k ? `<i class="presence ${isOnline(k) ? 'on' : ''}"></i>` : '';
  if (u && typeof u.photo === 'string' && u.photo.startsWith('data:image/'))
    return `<span class="avatar has-photo" style="--s:${size}px"><img src="${esc(u.photo)}" alt="" loading="lazy">${dot}</span>`;
  const bg = u && /^#[0-9a-f]{6}$/i.test(u.color || '') ? `;background:${u.color}` : '';
  return `<span class="avatar" style="--s:${size}px${bg}">${esc(initials(u))}${dot}</span>`;
}
function roleChip(r) {
  return `<span class="chip"><i class="role-dot" style="background:${ROLE_COLORS[r] || '#8e8e93'}"></i>${esc(r)}</span>`;
}
function pointsRing(pts, size = 120) {
  const p = Math.max(0, Math.min(MAX_POINTS, pts));
  const r = 52, c = 2 * Math.PI * r;
  const col = p >= 7 ? 'var(--ok)' : p >= 4 ? 'var(--mid)' : 'var(--danger)';
  return `<div class="ring" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="${r}" class="ring-bg"/><circle cx="60" cy="60" r="${r}" class="ring-fg" style="stroke:${col};stroke-dasharray:${c};stroke-dashoffset:${c * (1 - p / MAX_POINTS)}"/></svg>
    <div class="ring-txt"><strong>${p}</strong><span>/ ${MAX_POINTS} pts</span></div></div>`;
}
