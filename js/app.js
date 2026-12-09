'use strict';
/* =========================================================================
 * Application : routage, rendu, abonnements temps réel, actions.
 * ========================================================================= */

const PUBLIC_PAGES = ['login', 'demande', 'suivi', 'rules'];
const SESSION_KEY = 'rpnet_session';

function route() {
  const [page, arg, arg2] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  return { page: page || '', arg, arg2 };
}
const go = h => { location.hash = h; };

/* ---------- Abonnements liés à la page affichée ---------- */
const ViewSubs = {
  map: new Map(), want: new Set(),
  begin() { this.want = new Set(); },
  end() { for (const [id, e] of this.map) if (!this.want.has(id)) { e.unsub(); this.map.delete(id); } },
};
function sub(path, opts = {}) {
  const id = path + '|' + (opts.limit || '');
  ViewSubs.want.add(id);
  if (!ViewSubs.map.has(id)) {
    const e = { data: null, loaded: false };
    e.unsub = DB.on(path, v => { e.data = v; e.loaded = true; scheduleRender(); }, opts);
    ViewSubs.map.set(id, e);
  }
  return ViewSubs.map.get(id);
}

/* ---------- Rendu ---------- */
let renderQueued = false, lastSig = null;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => { renderQueued = false; render(); });
}

function captureState(root) {
  const vals = {};
  $$('input[id],select[id],textarea[id]', root).forEach(i => { if (i.type !== 'file') vals[i.id] = (i.type === 'checkbox' || i.type === 'radio') ? i.checked : i.value; });
  const act = document.activeElement;
  let focus = null;
  if (act && act.id && root.contains(act)) { focus = { id: act.id }; try { focus.s = act.selectionStart; focus.e = act.selectionEnd; } catch (e) { /* */ } }
  const scrolls = {};
  $$('[data-keep-scroll]', root).forEach(s => { scrolls[s.dataset.keepScroll] = s.scrollTop; });
  const chat = $('#chat-scroll', root);
  const chatState = chat ? { top: chat.scrollTop, bottom: chat.scrollHeight - chat.scrollTop - chat.clientHeight < 60 } : null;
  return { vals, focus, scrolls, chatState, y: window.scrollY };
}
function restoreState(root, st) {
  for (const [id, v] of Object.entries(st.vals)) {
    const i = root.querySelector('#' + CSS.escape(id));
    if (!i) continue;
    if (i.type === 'checkbox' || i.type === 'radio') i.checked = v; else i.value = v;
  }
  $$('[data-keep-scroll]', root).forEach(s => { if (st.scrolls[s.dataset.keepScroll] != null) s.scrollTop = st.scrolls[s.dataset.keepScroll]; });
  const chat = $('#chat-scroll', root);
  if (chat) chat.scrollTop = (!st.chatState || st.chatState.bottom) ? chat.scrollHeight : st.chatState.top;
  if (st.focus) {
    const f = root.querySelector('#' + CSS.escape(st.focus.id));
    if (f) { f.focus({ preventScroll: true }); try { if (st.focus.s != null) f.setSelectionRange(st.focus.s, st.focus.e); } catch (e) { /* */ } }
  }
  window.scrollTo(0, st.y);
}

function render() {
  const r = route();
  if (!App.me) {
    if (!PUBLIC_PAGES.includes(r.page)) { location.replace('#/login'); return; }
  } else if (!r.page || ['login', 'demande', 'suivi'].includes(r.page) || !Pages[r.page]) { location.replace('#/home'); return; }

  if (isGameView()) { renderGame(); document.title = `Mode jeu · ${CFG.serverName}`; return; }
  const sig = location.hash;
  const same = sig === lastSig;
  lastSig = sig;
  const root = $('#app');
  const st = same ? captureState(root) : null;
  ViewSubs.begin();
  let html;
  try { html = App.me ? shell(r) : publicLayout(Pages[r.page].render(r)); }
  catch (e) { console.error(e); html = `<div class="crash card"><h3>Erreur d'affichage</h3><p>${esc(e.message)}</p></div>`; }
  root.innerHTML = html;
  ViewSubs.end();
  if (st) restoreState(root, st);
  else {
    const m = $('.main, .public-main'); if (m) m.classList.add('enter');
    window.scrollTo(0, 0);
    const chat = $('#chat-scroll'); if (chat) chat.scrollTop = chat.scrollHeight;
    if (r.page === 'messages' && r.arg && window.innerWidth > 820) { const i = $('#chat-input'); if (i) i.focus(); }
  }
  document.title = `${Pages[r.page] ? Pages[r.page].title(r) + ' · ' : ''}${CFG.serverName}`;
  afterRender(r);
}

function afterRender(r) {
  if (App.me && r.page === 'messages' && r.arg && document.visibilityState === 'visible') markRead(r.arg);
}
function markRead(id) {
  const m = App.convMeta[id];
  if (!m || !m.lastTs) return;
  if ((App.reads[id] || 0) >= m.lastTs || App.pendingRead === id + m.lastTs) return;
  App.pendingRead = id + m.lastTs;
  DB.set(`reads/${App.key}/${id}`, m.lastTs);
}

function navItems() {
  const me = App.me, p = isStaff(me) ? pendingCounts() : null;
  const items = [
    { id: 'home', label: 'Accueil', icon: 'home', c: '#0a84ff' },
    { id: 'messages', label: 'Messages', icon: 'msg', c: '#30d158', badge: totalUnread() },
    { id: 'hierarchy', label: 'Hiérarchie', icon: 'layers', c: '#0a6fb5' },
    { id: 'promotions', label: 'Promotions', icon: 'trend', c: '#30b0c7' },
    { id: 'candidatures', label: 'Candidatures', icon: 'file', c: '#5b6b7f', badge: pendingAppsForMe().length },
    { id: 'events', label: 'Événements', icon: 'calendar', c: '#0f766e' },
    ...(isServiceMember(me) || isStaff(me) ? [{ id: 'service', label: 'Service', icon: 'shield', c: '#1f4fff', badge: Object.values(App.callsOpen || {}).length }] : []),
    { id: 'urgences', label: 'Urgences', icon: 'siren', c: '#d63a3a' },
    { id: 'wanted', label: 'Recherchés', icon: 'target', c: '#8b1e1e' },
    { id: 'permis', label: 'Permis', icon: 'car', c: '#ff453a' },
    { id: 'id', label: 'Carte d\'identité', icon: 'id', c: '#636366' },
    { id: 'tribunal', label: 'Tribunal', icon: 'gavel', c: '#8b5a2b' },
    { id: 'banque', label: 'Banque', icon: 'bank', c: '#2e7d32' },
    ...(isInstructor(me) ? [{ id: 'autoecole', label: 'Auto-école', icon: 'steering', c: '#0a8a8f', badge: Object.values(App.users).reduce((n, u) => n + Object.keys(u.licReq || {}).length, 0) }] : []),
    { id: 'immobilier', label: 'Immobilier', icon: 'house', c: '#ad1457' },
    { id: 'radio', label: 'Radio', icon: 'radio', c: '#455a64' },
    { id: 'gallery', label: 'Galerie', icon: 'image', c: '#5b6b7f' },
    { id: 'news', label: 'Journal', icon: 'news', c: '#3a3a3c' },
    { id: 'classement', label: 'Classement', icon: 'trophy', c: '#b8912f' },
    { id: 'ideas', label: 'Boîte à idées', icon: 'bulb', c: '#2e9d4f' },
    { id: 'rules', label: 'Règlement', icon: 'book', c: '#2bb5a0' },
  ];
  if (typeof isAnyHC === 'function' && (isAnyHC(me) || isStaff(me))) {
    items.push({ id: 'commandement', label: 'Commandement', icon: 'crown', c: '#b8912f' });
    items.push({ id: 'liaison', label: 'Liaison', icon: 'antenna', c: '#8a6d1d' });
  }
  if (isRich(me) || isStaff(me)) items.push({ id: 'cercle', label: 'Cercle privé', icon: 'diamond', c: '#1d1d1f' });
  if (isStaff(me)) items.push({ id: 'admin', label: 'Administration', icon: 'shield', c: '#3a3a3c', badge: p.id + p.permis });
  if (isStaff(me)) items.push({ id: 'coffre', label: 'Comptes', icon: 'key', c: '#ff9f0a' });
  items.push({ id: 'settings', label: 'Réglages', icon: 'gear', c: '#8e8e93' });
  return items;
}

/* Rubriques du menu : les pages d'une même rubrique s'affichent en onglets. */
const NAV_GROUPS = [
  { id: 'home', label: 'Accueil', icon: 'home', c: '#0a84ff', pages: ['home'] },
  { id: 'messages', label: 'Messages', icon: 'msg', c: '#30d158', pages: ['messages'] },
  { id: 'perso', label: 'Mon perso', icon: 'wallet', c: '#636366', pages: ['id', 'permis', 'banque'] },
  { id: 'metier', label: 'Mon métier', icon: 'layers', c: '#1f4fff', pages: ['service', 'autoecole', 'hierarchy', 'promotions', 'candidatures'] },
  { id: 'ville', label: 'La ville', icon: 'calendar', c: '#0f766e', pages: ['events', 'urgences', 'wanted', 'tribunal', 'immobilier', 'radio', 'news'] },
  { id: 'communaute', label: 'Communauté', icon: 'users', c: '#b8912f', pages: ['gallery', 'classement', 'ideas', 'rules', 'cercle'] },
  { id: 'commandement', label: 'État-major', icon: 'crown', c: '#b8912f', pages: ['commandement', 'liaison'] },
  { id: 'admin', label: 'Administration', icon: 'shield', c: '#3a3a3c', pages: ['admin', 'coffre'] },
  { id: 'settings', label: 'Réglages', icon: 'gear', c: '#8e8e93', pages: ['settings'] },
];
function navGroups() {
  const items = navItems(), byId = {};
  items.forEach(n => { byId[n.id] = n; });
  return NAV_GROUPS.map(g => {
    const list = g.pages.map(p => byId[p]).filter(Boolean);
    if (!list.length) return null;
    return Object.assign({}, g, { items: list, href: '#/' + list[0].id, badge: list.reduce((s, n) => s + (n.badge || 0), 0) });
  }).filter(Boolean);
}
const groupOf = page => navGroups().find(g => g.pages.includes(page));
function subTabs(r) {
  const g = groupOf(r.page);
  if (!g || g.items.length < 2) return '';
  return `<nav class="subtabs" aria-label="${esc(g.label)}">${g.items.map(n => `<a href="#/${n.id}" class="subtab ${n.id === r.page ? 'active' : ''}">${icon(n.icon, 15)}<span>${esc(n.label)}</span>${n.badge ? `<em class="badge">${n.badge}</em>` : ''}</a>`).join('')}</nav>`;
}

/* Petits widgets partagés : solde, permis, joueurs en ligne, prochain événement. */
function quickInfo() {
  const me = App.me, bank = sub('bank/' + App.key);
  const bal = bank.loaded ? (bank.data && bank.data.balance != null ? bank.data.balance : START_BALANCE) : null;
  const online = Object.keys(App.users || {}).filter(k => k !== App.key && isOnline(k));
  const ev = Object.values(sub('events', { limit: 100 }).data || {}).filter(e => (e.faction === 'all' || canSeeBranch(me, e.faction)) && new Date(e.when).getTime() > now() - 3600000).sort((a, b) => a.when.localeCompare(b.when))[0];
  return { bal, pts: me.points == null ? MAX_POINTS : me.points, online, ev, svc: myService() };
}
const evWhen = e => new Date(e.when).toLocaleString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
function avatarStack(keys, n) {
  return `<span class="av-stack">${keys.slice(0, n).map(k => avatar(App.users[k], 26, k)).join('')}${keys.length > n ? `<em>+${keys.length - n}</em>` : ''}</span>`;
}
function sideWidgets() {
  const q = quickInfo();
  return `<div class="side-widgets">
    <div class="sw-row">
      <a class="sw-card" href="#/banque"><span>${icon('bank', 13)} Solde</span><strong>${q.bal == null ? '…' : money(q.bal)}</strong></a>
      <a class="sw-card" href="#/permis"><span>${icon('car', 13)} Permis</span><strong>${q.pts}<small>/${MAX_POINTS}</small></strong></a>
    </div>
    <a class="sw-card sw-wide" href="#/messages"><span><i class="presence on"></i> En ligne · ${q.online.length}</span>${q.online.length ? avatarStack(q.online, 6) : '<small>Personne pour le moment</small>'}</a>
    ${q.ev ? `<a class="sw-card sw-wide" href="#/events"><span>${icon('calendar', 13)} Prochain événement</span><strong class="sw-ev">${esc(q.ev.title)}</strong><small>${esc(evWhen(q.ev))}${q.ev.place ? ' · ' + esc(q.ev.place) : ''}</small></a>` : ''}
    ${q.svc && q.svc.on ? `<a class="sw-card sw-wide sw-svc" href="#/service"><span>${icon('shield', 13)} En service</span><small>Depuis ${fmtTime(q.svc.since || now())}</small></a>` : ''}
  </div>`;
}

function shell(r) {
  if (isPhoneUI()) return phoneShell(r);
  const me = App.me;
  const page = Pages[r.page];
  const body = page.render(r);
  const nav = navItems();
  const unreadN = Object.values(App.notifs || {}).filter(n => !n.read).length;
  const tabIds = ['home', 'messages', 'permis', 'id'];
  const moreBadge = nav.filter(n => !tabIds.includes(n.id)).reduce((s, n) => s + (n.badge || 0), 0);
  return `<div class="shell">
    <aside class="sidebar">
      <a class="side-brand" href="#/home">${logo(30)}<div><strong>${esc(CFG.serverName)}</strong><span>Portail citoyen</span></div></a>
      <nav class="side-nav">${navGroups().map(g => {
        const open = g.pages.includes(r.page);
        return `<a href="${g.href}" class="nav-item ${open ? 'active' : ''}"><span class="app-ic" style="--c:${g.c}">${icon(g.icon, 16)}</span><span>${esc(g.label)}</span>${g.badge ? `<em class="badge">${g.badge}</em>` : ''}</a>`
          + (open && g.items.length > 1 ? `<div class="nav-sub">${g.items.map(n => `<a href="#/${n.id}" class="${n.id === r.page ? 'on' : ''}">${icon(n.icon, 14)}<span>${esc(n.label)}</span>${n.badge ? `<em class="badge">${n.badge}</em>` : ''}</a>`).join('')}</div>` : '');
      }).join('')}</nav>
      ${sideWidgets()}
      <div class="side-me"><a class="side-me-link" href="#/profil/${esc(App.key)}" title="Mon profil">${avatar(me, 36, App.key)}<div class="side-me-txt"><strong>${esc(displayName(me))}</strong><span>${esc(titleOf(me, me) || '@' + me.pseudo)}</span></div></a>
        <button class="icon-btn" data-action="logout" title="Se déconnecter">${icon('logout', 18)}</button></div>
    </aside>
    <div class="main-col">
      <header class="topbar">
        <div class="topbar-title">${esc(page.title(r))}</div>
        <div class="topbar-actions">
          ${DB.mode === 'local' ? '<span class="mode-pill" title="Les données restent dans ce navigateur">Mode local</span>' : ''}
          <button class="search-btn" data-action="open-search" title="Rechercher (Ctrl + K)">${icon('search', 15)}<span>Rechercher</span><kbd>Ctrl K</kbd></button>
          ${adminButtons()}
          ${gameButton()}
          ${ambianceButtons()}
          ${themeToggle()}
          <button class="icon-btn bell" data-action="open-notifs" title="Notifications">${icon('bell')}${unreadN ? `<em class="dot-badge">${unreadN > 9 ? '9+' : unreadN}</em>` : ''}</button>
        </div>
      </header>
      <main class="main ${page.full ? 'main-full' : ''}">${page.full ? '' : subTabs(r)}${body}</main>
    </div>
    <nav class="tabbar">
      ${nav.filter(n => tabIds.includes(n.id)).map(n => `<a href="#/${n.id}" class="${r.page === n.id ? 'active' : ''}">${icon(n.icon, 22)}<span>${n.id === 'id' ? 'Identité' : esc(n.label)}</span>${n.badge ? `<em class="badge">${n.badge}</em>` : ''}</a>`).join('')}
      <button data-action="more-menu" class="${!tabIds.includes(r.page) ? 'active' : ''}">${icon('more', 22)}<span>Plus</span>${moreBadge ? `<em class="badge">${moreBadge}</em>` : ''}</button>
    </nav>
  </div>`;
}

/* ---------- Session ---------- */
async function startSession(key) {
  const me = await DB.get('users/' + key);
  if (!me || me.banned) { localStorage.removeItem(SESSION_KEY); return false; }
  App.key = key; App.me = me; App.bootTs = now();
  localStorage.setItem(SESSION_KEY, key);
  App.needsPwChange = !!me.mustChange;

  const on = (p, cb, o) => App.unsubs.push(DB.on(p, cb, o));
  on('users', v => {
    App.users = v || {};
    const fresh = App.users[App.key];
    if (!fresh || fresh.banned) { toast(fresh ? 'Votre compte a été suspendu.' : 'Votre compte a été supprimé.', 'error'); logout(); return; }
    App.me = fresh;
    applyAccent();
    scheduleRender();
  });
  on('config', v => { App.config = v || {}; scheduleRender(); });
  on('applications', v => { App.applications = v || {}; scheduleRender(); }, { limit: 300 });
  on('service', v => { App.service = v || {}; scheduleRender(); });
  on('calls', v => {
    const open = {};
    Object.entries(v || {}).forEach(([id, c]) => { if (c.status === 'open' && Object.entries(CALL_TYPES).some(([t, d]) => t === c.type && (isStaff(App.me) || d.branches.some(f => inBranch(App.me, f))))) open[id] = c; });
    App.callsOpen = open; scheduleRender();
  }, { limit: 60 });
  on('presence', v => { App.presence = v || {}; scheduleRender(); });
  on('convMeta', v => { handleNewMessages(v || {}); App.convMeta = v || {}; scheduleRender(); });
  on('userConvs/' + key, v => { App.myConvs = v || {}; scheduleRender(); });
  on('reads/' + key, v => { App.reads = v || {}; scheduleRender(); });
  on('notifs/' + key, v => { handleNewNotifs(v || {}); App.notifs = v || {}; scheduleRender(); }, { limit: 40 });
  if (isStaff(me)) on('requests/id', v => { App.idRequests = v || {}; scheduleRender(); });

  heartbeat();
  App.hb = setInterval(heartbeat, 20000);
  App.tick = setInterval(scheduleRender, 30000);
  if (DB.impl.onDisconnectSet) DB.impl.onDisconnectSet('presence/' + key, 0);
  return true;
}
function heartbeat() { if (App.key) DB.set('presence/' + App.key, now()); }

function logout() {
  if (App.key) DB.set('presence/' + App.key, 0).catch(() => {});
  if (DB.secure) DB.impl.signOut().catch(() => {});
  App.unsubs.forEach(u => { try { u(); } catch (e) { /* */ } });
  App.unsubs = [];
  clearInterval(App.hb); clearInterval(App.tick);
  ViewSubs.begin(); ViewSubs.end();
  localStorage.removeItem(SESSION_KEY);
  Object.assign(App, { key: null, me: null, users: {}, presence: {}, convMeta: {}, myConvs: {}, reads: {}, notifs: {}, idRequests: {}, needsPwChange: false });
  App.seenNotifs = new Set();
  App.config = {}; App.service = {}; App.callsOpen = {};
  applyAccent();
  closeModal();
  lastSig = null;
  location.hash = '#/login';
  scheduleRender();
}

/* ---------- Alertes temps réel ---------- */
function browserNotify(title, body, link) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || document.visibilityState === 'visible') return;
  try { const n = new Notification(title, { body }); n.onclick = () => { window.focus(); if (link) go(link); n.close(); }; } catch (e) { /* */ }
}
function handleNewMessages(meta) {
  const prev = App.convMeta || {};
  for (const [id, m] of Object.entries(meta)) {
    if (!m || m.lastFrom === App.key || m.lastTs <= App.bootTs) continue;
    if (prev[id] && prev[id].lastTs >= m.lastTs) continue;
    const info = convInfo(id);
    if (!info || (info.type === 'channel' && !canAccess(App.me, info.ch))) continue;
    const r = route();
    const viewing = r.page === 'messages' && r.arg === id && document.visibilityState === 'visible';
    if (viewing) continue;
    const who = displayName(userOf(m.lastFrom));
    const title = info.type === 'dm' ? who : `${who} dans ${info.name}`;
    if (isGameView()) continue;
    toast(m.lastText, 'msg', { title, onClick: () => go('#/messages/' + id) });
    buzz(); Sfx.play('notif');
    browserNotify(title, m.lastText, '#/messages/' + id);
  }
}
function handleNewNotifs(list) {
  for (const [id, n] of Object.entries(list)) {
    if (App.seenNotifs.has(id)) continue;
    App.seenNotifs.add(id);
    if (n.read || n.ts <= App.bootTs) continue;
    if (isGameView()) continue;
    toast(n.text, 'info', { title: n.title, onClick: () => n.link && go(n.link) });
    buzz(); Sfx.play('notif');
    browserNotify(n.title, n.text, n.link);
  }
}

/* ---------- Messagerie ---------- */
async function sendMessage(convId, text) {
  const ts = now();
  await DB.push('messages/' + convId, { from: App.key, text, ts });
  const upd = {
    ['convMeta/' + convId]: { lastTs: ts, lastText: text.slice(0, 140), lastFrom: App.key },
    [`reads/${App.key}/${convId}`]: ts,
  };
  const st = (App.me && App.me.stats) || {};
  const ym = monthKey();
  upd[`users/${App.key}/stats`] = { msgs: (st.msgs || 0) + 1, month: { ym, n: (st.month && st.month.ym === ym ? st.month.n : 0) + 1 } };
  if (convId.startsWith('dm_')) {
    const parts = convId.slice(3).split('__');
    const peer = parts[0] === App.key ? parts[1] : parts[0];
    upd[`userConvs/${App.key}/${convId}`] = { with: peer };
    upd[`userConvs/${peer}/${convId}`] = { with: App.key };
  }
  await DB.update('', upd);
}
function openDM(k) {
  if (!k || k === App.key) return;
  closeModal();
  const id = dmId(App.key, k);
  if (!App.myConvs[id]) App.myConvs[id] = { with: k };
  go('#/messages/' + id);
}
function newDMModal() {
  const renderList = q => {
    q = (q || '').toLowerCase();
    const ks = Object.keys(App.users).filter(k => k !== App.key && (!q || displayName(App.users[k]).toLowerCase().includes(q) || App.users[k].pseudo.toLowerCase().includes(q)))
      .sort((a, b) => (isOnline(b) - isOnline(a)) || displayName(App.users[a]).localeCompare(displayName(App.users[b])));
    return ks.length ? `<ul class="people">${ks.slice(0, 40).map(k => personRow(k, `<span class="small ${isOnline(k) ? 'on-txt' : 'muted'}">${isOnline(k) ? 'En ligne' : ago(App.presence[k])}</span>`)).join('')}</ul>` : '<p class="empty">Aucun citoyen trouvé.</p>';
  };
  const m = openModal(`<h3>Nouveau message</h3>
    <div class="search big">${icon('search', 16)}<input id="dm-search" placeholder="Rechercher un citoyen" autofocus></div>
    <div class="dm-results">${renderList('')}</div>`);
  $('#dm-search', m).addEventListener('input', e => { $('.dm-results', m).innerHTML = renderList(e.target.value); });
}

/* ---------- Actions (clics) ---------- */
const Actions = Object.assign({
  'logout': () => logout(),
  'copy': el => copyText(el.dataset.text),
  'close-modal': () => closeModal(),
  'goto': el => { closeModal(); go(el.dataset.href); },
  'dm': el => openDM(el.dataset.key),
  'new-dm': () => newDMModal(),
  'new-request': () => { App.ui.sentCode = null; scheduleRender(); },
  'hier-tab': el => { App.ui.hierTab = el.dataset.tab; scheduleRender(); },
  'ctrl-pick': el => { App.ui.ctrlKey = el.dataset.key; scheduleRender(); },
  'toggle-theme': () => { localStorage.setItem('rpnet_theme', isDarkTheme() ? 'light' : 'dark'); applyTheme(); render(); },
  'theme': el => { localStorage.setItem('rpnet_theme', el.dataset.theme); applyTheme(); scheduleRender(); },
  'enable-notifs': async () => { if ('Notification' in window) { await Notification.requestPermission(); scheduleRender(); } },
  'del-msg': async el => {
    const conv = route().arg;
    if (await confirmBox('Supprimer le message', 'Ce message sera supprimé pour tout le monde.', 'Supprimer', true)) DB.remove(`messages/${conv}/${el.dataset.id}`);
  },
  'req-license': async el => {
    const lic = el.dataset.lic;
    await DB.set(`users/${App.key}/licReq/${lic}`, now());
    const L = (LICENSES.find(l => l.id === lic) || {}).name || lic;
    let mon = Object.keys(App.users).filter(k => inBranch(App.users[k], 'autoecole'));
    if (!mon.length) mon = Object.keys(App.users).filter(k => isStaff(App.users[k]));
    mon.filter(k => k !== App.key).forEach(k => notify(k, 'Demande de permis', `${displayName(App.me)} demande le ${L}.`, '#/autoecole'));
    toast('Demande envoyée au staff.', 'ok');
  },
  'open-notifs': () => {
    const list = Object.entries(App.notifs || {}).sort((a, b) => b[1].ts - a[1].ts);
    openModal(`<div class="between"><h3>Notifications</h3><button class="icon-btn" data-action="close-modal">${icon('x')}</button></div>
      ${list.length ? `<ul class="notif-list">${list.map(([, n]) => notifRow(n)).join('')}</ul>` : '<p class="empty">Aucune notification.</p>'}`);
    const upd = {};
    list.forEach(([id, n]) => { if (!n.read) upd[id + '/read'] = true; });
    if (Object.keys(upd).length) DB.update('notifs/' + App.key, upd);
  },
  'more-menu': () => {
    const r = route();
    openModal(`<div class="between"><h3>Menu</h3><button class="icon-btn" data-action="close-modal">${icon('x')}</button></div>
      <nav class="sheet-nav">${navItems().filter(n => !['home', 'messages', 'permis', 'id'].includes(n.id)).map(n => `<a href="#/${n.id}" data-action="goto" data-href="#/${n.id}" class="${r.page === n.id ? 'active' : ''}"><span class="app-ic" style="--c:${n.c}">${icon(n.icon, 16)}</span><span>${esc(n.label)}</span>${n.badge ? `<em class="badge">${n.badge}</em>` : ''}</a>`).join('')}
      <a href="#" data-action="logout"><span class="app-ic" style="--c:#ff453a">${icon('logout', 16)}</span><span>Se déconnecter</span></a></nav>`);
  },
}, AdminActions);

/* ---------- Saisie en direct ---------- */
const Inputs = {
  'hier-select': el => { App.ui.hierTab = el.value; scheduleRender(); },
  'msg-search': el => { App.ui.msgSearch = el.value; scheduleRender(); },
  'adm-search': el => { App.ui.admSearch = el.value; scheduleRender(); },
  'ctrl-search': el => { App.ui.ctrlSearch = el.value; scheduleRender(); },
  'ctrl-inf': el => { const o = el.selectedOptions[0]; const p = $('#ctrl-pts'); if (o && p) p.value = o.dataset.pts; },
};

/* ---------- Formulaires ---------- */
const Forms = Object.assign({
  'login': async f => {
    const pseudo = f.pseudo.value.trim(), pw = f.password.value;
    const key = keyOf(pseudo);
    if (DB.secure) {
      const acc = await DB.get('accounts/' + key);
      if (!acc || !acc.email) throw new Error('Pseudo ou mot de passe incorrect.');
      try { await DB.impl.signIn(acc.email, pw); }
      catch (e) { throw new Error(String(e.code).includes('too-many') ? "Trop d'essais : réessayez dans quelques minutes." : 'Pseudo ou mot de passe incorrect.'); }
      if (await DB.get('logins/' + DB.impl.uid) !== key) { await DB.impl.signOut(); throw new Error("Ce mot de passe n'est plus valable."); }
    } else if (!await checkPassword(key, pw)) throw new Error('Pseudo ou mot de passe incorrect.');
    const u = await DB.get('users/' + key);
    if (!u) throw new Error('Compte introuvable.');
    if (u.banned) throw new Error('Ce compte a été suspendu par le staff.');
    await startSession(key);
    go('#/home');
    if (App.needsPwChange) setTimeout(firstPasswordModal, 300);
  },
  'first-pw': async f => {
    const pw = f.pw.value, pw2 = f.pw2.value;
    if (pw.length < PW_MIN) throw new Error(`${PW_MIN} caractères minimum.`);
    if (pw !== pw2) throw new Error('Les mots de passe ne correspondent pas.');
    await setPassword(App.key, pw, false);
    App.needsPwChange = false;
    closeModal(); toast('Mot de passe enregistré.', 'ok'); scheduleRender();
  },
  'change-pw': async f => {
    const { current, pw, pw2 } = Object.fromEntries(new FormData(f));
    if (!await checkPassword(App.key, current)) throw new Error('Mot de passe actuel incorrect.');
    if (pw.length < PW_MIN) throw new Error(`Le nouveau mot de passe doit faire au moins ${PW_MIN} caractères.`);
    if (pw !== pw2) throw new Error('Les deux mots de passe ne correspondent pas.');
    await setPassword(App.key, pw, false);
    App.needsPwChange = false;
    f.reset(); toast('Mot de passe mis à jour.', 'ok'); scheduleRender();
  },
  'id-request': async f => {
    const d = Object.fromEntries(new FormData(f));
    ['nom', 'prenom', 'roblox'].forEach(k => { d[k] = (d[k] || '').trim(); });
    if (!/^[A-Za-z0-9_]{3,20}$/.test(d.roblox)) throw new Error('Pseudo Roblox invalide (3 à 20 caractères : lettres, chiffres, _).');
    const key = keyOf(d.roblox);
    if (await DB.get(DB.secure ? 'accounts/' + key : 'users/' + key)) throw new Error('Un compte existe déjà avec ce pseudo Roblox.');
    if (!DB.secure) {
      const reqs = await DB.get('requests/id') || {};
      if (Object.values(reqs).some(r => r.status === 'pending' && keyOf(r.roblox) === key)) throw new Error('Une demande est déjà en cours pour ce pseudo Roblox.');
    }
    const code = genCode();
    await DB.set('requests/id/' + code, { nom: d.nom, prenom: d.prenom, birth: d.birth, roblox: d.roblox, metier: d.metier, micro: d.micro, ts: now(), status: 'pending' });
    App.ui.sentCode = code; App.ui.lastCode = code;
    try { localStorage.setItem('rpnet_lastcode', code); } catch (e) { /* */ }
    scheduleRender();
  },
  'track': async f => {
    const code = f.code.value.trim().toUpperCase();
    const r = await DB.get('requests/id/' + code);
    App.ui.lastCode = code;
    App.ui.track = r ? Object.assign({ code }, r) : 'notfound';
    scheduleRender();
  },
  'send': async f => {
    const input = f.text;
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    await sendMessage(f.dataset.conv, text);
  },
  'points': async (f, e) => {
    const k = f.dataset.key, u = userOf(k);
    const mode = (e.submitter && e.submitter.value) || 'remove';
    const n = Math.max(1, Math.min(MAX_POINTS, parseInt(f.pts.value, 10) || 0));
    const reason = mode === 'add' ? 'Restitution de points' : f.reason.value;
    const comment = f.comment.value.trim();
    const cur = u.points == null ? MAX_POINTS : u.points;
    const next = mode === 'add' ? Math.min(MAX_POINTS, cur + n) : Math.max(0, cur - n);
    if (next === cur) throw new Error(mode === 'add' ? 'Le solde est déjà au maximum.' : 'Le solde est déjà à zéro.');
    const delta = next - cur;
    await DB.set(`users/${k}/points`, next);
    await DB.push('pointsLog/' + k, { delta, reason, comment, by: App.key, ts: now() });
    const txt = delta < 0
      ? `${-delta} point${delta < -1 ? 's' : ''} retiré${delta < -1 ? 's' : ''} — ${reason}. Nouveau solde : ${next}/${MAX_POINTS}.${next === 0 ? ' Votre permis est suspendu.' : ''}`
      : `${delta} point${delta > 1 ? 's' : ''} restitué${delta > 1 ? 's' : ''}. Nouveau solde : ${next}/${MAX_POINTS}.`;
    await notify(k, delta < 0 ? 'Retrait de points' : 'Points restitués', txt, '#/permis');
    f.comment.value = '';
    logAction(`${delta < 0 ? 'Retrait' : 'Restitution'} de ${Math.abs(delta)} point(s) pour ${displayName(u)} : ${reason}.`);
    toast(`Solde de ${displayName(u)} : ${next}/${MAX_POINTS}.`, 'ok');
  },
}, AdminForms);

function firstPasswordModal() {
  openModal(`<div class="success-ic">${icon('key', 26)}</div><h3 class="center">Choisissez votre mot de passe</h3>
    <p class="muted center">Vous êtes connecté avec un mot de passe provisoire. Remplacez-le par un mot de passe personnel.</p>
    <form data-form="first-pw" class="form-stack">
      <div class="field"><label for="fp-1">Nouveau mot de passe</label><input id="fp-1" name="pw" type="password" autocomplete="new-password" required></div>
      <div class="field"><label for="fp-2">Confirmation</label><input id="fp-2" name="pw2" type="password" autocomplete="new-password" required></div>
      <p class="form-error"></p>
      <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Plus tard</button><button class="btn btn-primary">Enregistrer</button></div>
    </form>`);
}

/* ---------- Événements globaux ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const fn = Actions[el.dataset.action];
  if (!fn) return;
  e.preventDefault();
  Promise.resolve().then(() => fn(el, e)).catch(err => { console.error(err); toast(err.message || 'Erreur', 'error'); });
});
document.addEventListener('submit', async e => {
  const f = e.target.closest('form[data-form]');
  if (!f) return;
  e.preventDefault();
  const fn = Forms[f.dataset.form];
  if (!fn) return;
  const err = $('.form-error', f);
  if (err) err.textContent = '';
  const btns = $$('button:not([type=button])', f);
  btns.forEach(b => { b.disabled = true; });
  try { await fn(f, e); }
  catch (ex) { console.error(ex); if (err) err.textContent = ex.message; else toast(ex.message, 'error'); }
  finally { btns.forEach(b => { b.disabled = false; }); }
});
document.addEventListener('input', e => {
  const el = e.target.closest('[data-input]');
  if (el && Inputs[el.dataset.input]) Inputs[el.dataset.input](el, e);
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'import-file' || !e.target.files[0]) return;
  try {
    const data = JSON.parse(await e.target.files[0].text());
    if (!data || typeof data !== 'object' || !data.users) throw new Error('Fichier invalide.');
    if (!await confirmBox('Importer les données', 'Toutes les données actuelles seront remplacées par celles du fichier.', 'Importer', true)) return;
    for (const k of DATA_ROOTS) await DB.set(k, data[k] || null);
    toast('Données importées.', 'ok');
  } catch (ex) { toast(ex.message, 'error'); }
  e.target.value = '';
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { heartbeat(); scheduleRender(); } });
window.addEventListener('hashchange', () => { closeModal(); render(); });

function applyTheme() {
  const t = localStorage.getItem('rpnet_theme') || 'auto';
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}

/* ---------- Démarrage ---------- */
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

(async function init() {
  applyTheme();
  const bd = $('.backdrop'); if (bd) bd.insertAdjacentHTML('beforeend', cityLayers());
  if (window.matchMedia) matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => scheduleRender());
  try { App.ui.lastCode = localStorage.getItem('rpnet_lastcode') || ''; } catch (e) { /* */ }
  await DB.init();
  try { await ensureDefaultAdmin(); } catch (e) { console.error(e); }
  if (DB.secure) {
    /* La session vient du compte Firebase connecté, pas d'un simple pseudo mémorisé. */
    const fu = await DB.impl.authReady;
    const key = fu ? await DB.get('logins/' + fu.uid).catch(() => null) : null;
    if (key) await startSession(key); else { localStorage.removeItem(SESSION_KEY); if (fu) DB.impl.signOut(); }
  } else {
    const saved = localStorage.getItem(SESSION_KEY);
    if (saved) await startSession(saved);
  }
  render();
})();

/* ---------- Mise à jour automatique ----------
 * Les onglets restés ouverts sur une ancienne version se rechargent seuls
 * (quand personne n'est en train d'écrire), pour appliquer les nouvelles règles. */
const APP_VERSION = '2026-12-09-d';
async function checkVersion() {
  try {
    const r = await fetch('version.json', { cache: 'no-store' });
    const { v } = await r.json();
    if (!v || v === APP_VERSION) return;
    const typing = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (typing && !document.hidden) return;
    location.reload();
  } catch (e) { /* hors ligne : on réessaiera */ }
}
setInterval(checkVersion, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
