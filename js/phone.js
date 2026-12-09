'use strict';
/* =========================================================================
 * Mode téléphone.
 *  - Sur un vrai téléphone (écran étroit) : le site devient une appli plein
 *    écran (écran d'accueil avec applis, applis plein écran, barre d'accueil).
 *  - Sur PC, bouton « Je suis en jeu » : la ville en fond et un téléphone de
 *    jeu qui contient le site en mode téléphone (iframe ?embed=1).
 * ========================================================================= */

Object.assign(ICONS, {
  gamepad: '<path d="M7 8h10a4.5 4.5 0 0 1 4.4 5.4l-.8 4A2.5 2.5 0 0 1 16.2 18l-2-2.5h-4.4l-2 2.5a2.5 2.5 0 0 1-4.4-.6l-.8-4A4.5 4.5 0 0 1 7 8z"/><path d="M8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01"/>',
  monitor: '<rect x="3" y="4" width="18" height="12.5" rx="2"/><path d="M8.5 20.5h7M12 16.5v4"/>',
  siren: '<path d="M7 18v-6a5 5 0 0 1 10 0v6"/><path d="M5 18h14v2.5H5zM12 3v2M4.2 6.2l1.4 1.4M19.8 6.2l-1.4 1.4"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  news: '<path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2M7.5 9h6M7.5 12.5h6M7.5 16h4"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M16 14.5h2"/>',
});

const EMBED = new URLSearchParams(location.search).has('embed');
if (EMBED) document.documentElement.classList.add('embed');
const phoneMQ = window.matchMedia ? matchMedia('(max-width: 820px)') : { matches: false };
const isPhoneUI = () => EMBED || phoneMQ.matches;
App.view = (() => { try { return localStorage.getItem('rpnet_view') || 'pc'; } catch (e) { return 'pc'; } })();
const isGameView = () => !EMBED && !phoneMQ.matches && App.view === 'game';
const isStandalone = () => (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

function setView(v) {
  App.view = v;
  try { localStorage.setItem('rpnet_view', v); } catch (e) { /* */ }
  lastSig = null;
  $('#app').innerHTML = '';
  render();
}
const gameButton = () => isPhoneUI() ? '' : `<button class="btn btn-sm game-btn" data-action="game-on" title="Afficher le site comme un téléphone de jeu">${icon('gamepad', 16)} Je suis en jeu</button>`;

/* ---------- Vue « en jeu » sur PC ---------- */
function gameScene() {
  const night = isDarkTheme();
  return night ? `<div class="night-sky">${stars(90)}<div class="moon"></div>${cityLayers()}</div>`
    : `<div class="day-sky"><div class="sun"></div>${clouds()}${cityLayers()}</div>`;
}
function gameSide() {
  const online = Object.keys(App.users || {}).filter(isOnline).length;
  return `<a class="brand" href="#/home">${logo(30)}<span>${esc(CFG.serverName)}</span></a>
    <div class="game-copy"><p class="eyebrow">Mode jeu</p><h1>Ton téléphone,<br>à côté de Roblox.</h1>
    <p>Place cette fenêtre à côté du jeu : messages, service, appels et notifications arrivent directement sur le téléphone.</p>
    ${App.me ? `<p class="game-online"><i class="presence on"></i>${online} citoyen${online > 1 ? 's' : ''} en ligne</p>` : ''}</div>
    <div class="game-actions">
      <button class="btn btn-light" data-action="game-off">${icon('monitor', 16)} Revenir au mode PC</button>
      <div class="game-amb">${ambianceButtons()}${themeToggle()}</div>
    </div>`;
}
function gameLayout() {
  return `<div class="game ${isDarkTheme() ? 'immersive dark-scope' : 'scenic-day'}">
    <div class="game-scene">${gameScene()}</div>
    <aside class="game-side">${gameSide()}</aside>
    <div class="device"><div class="device-screen"><iframe src="?embed=1${location.hash || '#/home'}" title="Téléphone ${esc(CFG.serverName)}" allow="autoplay"></iframe></div></div>
  </div>`;
}
function renderGame() {
  const root = $('#app'), g = root.querySelector('.game');
  if (!g) { root.innerHTML = gameLayout(); return; }
  g.className = `game ${isDarkTheme() ? 'immersive dark-scope' : 'scenic-day'}`;
  g.querySelector('.game-scene').innerHTML = gameScene();
  g.querySelector('.game-side').innerHTML = gameSide();
}

/* ---------- Interface téléphone ---------- */
const APP_LABELS = { id: 'Portefeuille', hierarchy: 'Hiérarchie', promotions: 'Carrière', candidatures: 'Postuler', classement: 'Classement', ideas: 'Idées', settings: 'Réglages', cercle: 'Le Cercle', admin: 'Admin', coffre: 'Comptes', rules: 'Règlement', events: 'Agenda', urgences: 'Urgences', wanted: 'Recherchés', gallery: 'Galerie', news: 'Journal', service: 'Service', tribunal: 'Tribunal', banque: 'Banque', autoecole: 'Auto-école', radio: 'Radio', immobilier: 'Immobilier', commandement: 'Commandement', liaison: 'Liaison' };
function phoneApps() {
  return navItems().filter(n => n.id !== 'home').map(n => Object.assign({}, n, { label: APP_LABELS[n.id] || n.label, icon: n.id === 'id' ? 'wallet' : n.icon }));
}
function rpWeather() {
  const d = new Date(), seed = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate();
  if (Season.get() === 'noel') return `${-1 - (seed % 5)} °C · neige`;
  const list = [['Ciel dégagé', 14], ['Nuageux', 11], ['Pluie fine', 9], ['Brouillard', 8], ['Ensoleillé', 18]];
  const w = list[seed % list.length];
  return `${w[1] + (seed % 4)} °C · ${w[0].toLowerCase()}`;
}
function appIcon(a, big) {
  return `<a class="papp-ic" href="#/${a.id}" aria-label="${esc(a.label)}"><span class="app-ic ${big ? 'xl' : ''}" style="--c:${a.c}">${icon(a.icon, big ? 26 : 24)}</span>${big ? '' : `<span class="papp-lbl">${esc(a.label)}</span>`}${a.badge ? `<em class="badge">${a.badge > 99 ? '99+' : a.badge}</em>` : ''}</a>`;
}
function springboard() {
  const apps = phoneApps();
  const dockIds = ['messages', isServiceMember(App.me) ? 'service' : 'urgences', 'id', 'settings'];
  const dock = dockIds.map(id => apps.find(a => a.id === id)).filter(Boolean);
  const favs = phoneFavs(apps, dockIds);
  const d = new Date();
  const notif = Object.values(App.notifs || {}).filter(n => !n.read).sort((a, b) => b.ts - a.ts)[0];
  const svc = myService();
  const L = sub('radioLive').data;
  return `<div class="pboard">
    <div class="pwall">${gameScene()}</div>
    <div class="pclock">
      <span class="pdate">${d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
      <strong>${fmtTime(now())}</strong>
      <span class="pdate pweather">${esc(CFG.city)} · ${esc(rpWeather())}${svc && svc.on ? ' · <b>en service</b>' : ''}</span>
    </div>
    ${notif ? `<a class="pbanner" ${notif.link ? `href="${esc(notif.link)}"` : 'href="#/home" data-action="open-notifs"'}>${icon('bell', 18)}<span><strong>${esc(notif.title)}</strong><small>${esc(notif.text)}</small></span></a>` : ''}
    ${L && L.on ? `<a class="pbanner pradio" href="#/radio">${icon('radio', 18)}<span><strong>En direct : ${esc(L.show)}</strong><small>Avec ${esc(displayName(userOf(L.by)))}</small></span></a>` : ''}
    ${canInstall() && !localStorage.getItem('rpnet_noinstall') ? `<div class="pinstall"><button class="pin-main" data-action="install-app">${logo(30)}<span><strong>Installer ${esc(CFG.serverName)}</strong><small>Comme une vraie appli, sur ton écran d'accueil</small></span><b>Installer</b></button><button class="pin-x" data-action="install-hide" aria-label="Masquer">${icon('x', 14)}</button></div>` : ''}
    <div class="phero">${walletWidget()}${todayWidget()}</div>
    <div class="pgrid">${favs.join('')}${phoneFolders(dockIds).map(folderTile).join('')}</div>
    <div class="pdock">${dock.map(a => appIcon(a, true)).join('')}</div>
  </div>`;
}
const asApp = n => Object.assign({}, n, { label: APP_LABELS[n.id] || n.label, icon: n.id === 'id' ? 'wallet' : n.icon });
/* Dossiers de l'écran d'accueil : une rubrique = un dossier ; État-major et Admin sont réunis dans « Gestion ». */
function phoneFolders(dockIds = []) {
  const out = [], gestion = { id: 'gestion', label: 'État-major', items: [], badge: 0 };
  navGroups().filter(g => !['home', 'settings', 'messages', 'admin'].includes(g.id)).forEach(g => {
    const items = g.items.map(asApp).filter(n => !dockIds.includes(n.id));
    if (!items.length) return;
    if (['commandement'].includes(g.id)) { gestion.items.push(...items); gestion.badge += g.badge || 0; return; }
    out.push({ id: g.id, label: g.label, items, badge: g.badge || 0 });
  });
  if (gestion.items.length) out.push(gestion);
  return out;
}
function folderTile(f) {
  if (f.items.length === 1) return appIcon(f.items[0]);
  return `<button class="papp-ic pfolder-btn" data-action="open-folder" data-g="${f.id}" aria-label="Dossier ${esc(f.label)}">
    <span class="pfolder">${f.items.slice(0, 4).map(n => `<i style="--c:${n.c}">${icon(n.icon, 10)}</i>`).join('')}</span>
    <span class="papp-lbl">${esc(f.label)}</span>${f.badge ? `<em class="badge">${f.badge > 99 ? '99+' : f.badge}</em>` : ''}</button>`;
}
/* Applis favorites posées à côté du widget. */
const PHONE_FAVS = ['urgences', 'events', 'hierarchy', 'radio', 'classement', 'news', 'rules'];
function phoneFavs(apps, dockIds) {
  return PHONE_FAVS.filter(id => !dockIds.includes(id)).map(id => apps.find(a => a.id === id)).filter(Boolean).slice(0, 4).map(a => appIcon(a));
}
/* Widget carré : solde et points de permis. */
function walletWidget() {
  const q = quickInfo(), pct = Math.max(0, Math.min(1, q.pts / MAX_POINTS));
  const C = 2 * Math.PI * 15;
  return `<a class="pwidget pwallet" href="#/banque">
    <span class="pw-lbl">${icon('user', 14)} Moi</span>
    <strong class="pw-money">${q.bal == null ? '…' : money(q.bal)}</strong>
    <span class="pw-lic"><svg viewBox="0 0 36 36" width="34" height="34"><circle cx="18" cy="18" r="15" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="4"/><circle cx="18" cy="18" r="15" fill="none" stroke="${q.pts > 6 ? '#30d158' : q.pts > 2 ? '#ffd60a' : '#ff453a'}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${(C * pct).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 18 18)"/></svg>
      <span><span><b>${q.pts}</b> / ${MAX_POINTS}</span><small>points permis</small></span></span>
  </a>`;
}
/* Widget large « Aujourd'hui » : joueurs en ligne et prochain événement. */
function todayWidget() {
  const q = quickInfo();
  return `<a class="pwidget pcity" href="#/events">
    <span class="pw-lbl">${icon('users', 14)} La ville</span>
    <span class="pc-on"><i class="presence on"></i><b>${q.online.length}</b> en ligne</span>
    ${q.online.length ? avatarStack(q.online, 4) : ''}
    <span class="pc-ev">${icon('calendar', 13)}<span>${q.ev ? `<b>${esc(q.ev.title)}</b><small>${esc(evWhen(q.ev))}</small>` : '<small>Rien de prévu</small>'}</span></span>
  </a>`;
}
Object.assign(Actions, {
  'open-folder': el => {
    const f = phoneFolders().find(x => x.id === el.dataset.g); if (!f) return;
    const m = openModal(`<div class="folder-head"><h3>${esc(f.label)}</h3><button class="icon-btn" data-action="close-modal" aria-label="Fermer">${icon('x')}</button></div>
      <div class="folder-grid">${f.items.map(a => appIcon(a)).join('')}</div>`);
    m.classList.add('folder-modal');
  },
});
function phoneShell(r) {
  if (r.page === 'home') return springboard();
  const page = Pages[r.page];
  const body = page.render(r);
  const unreadN = Object.values(App.notifs || {}).filter(n => !n.read).length;
  const back = r.page === 'messages' && r.arg ? '#/messages' : '#/home';
  return `<div class="pshell ${page.full ? 'pfull' : ''}">
    <header class="papp-head">
      <a class="papp-back" href="${back}" aria-label="Retour">${icon('back', 20)}<span>${back === '#/home' ? 'Accueil' : 'Messages'}</span></a>
      <strong>${esc((groupOf(r.page) && groupOf(r.page).items.length > 1 ? groupOf(r.page).label : '') || APP_LABELS[r.page] || page.title(r))}</strong>
      <button class="icon-btn bell" data-action="open-notifs" title="Notifications">${icon('bell', 19)}${unreadN ? `<em class="dot-badge">${unreadN > 9 ? '9+' : unreadN}</em>` : ''}</button>
    </header>
    ${page.full ? '' : subTabs(r)}
    <main class="main papp ${page.full ? 'main-full' : ''}">${body}</main>
    <a class="phome-bar" href="#/home" aria-label="Écran d'accueil"><i></i></a>
  </div>`;
}

/* Vibration légère pour les nouvelles notifications sur téléphone. */
function buzz() { if (isPhoneUI() && navigator.vibrate) { try { navigator.vibrate(25); } catch (e) { /* */ } } }

/* ---------- Petits sons d'interface ---------- */
const Sfx = {
  on() { try { return localStorage.getItem('rpnet_sfx') !== '0'; } catch (e) { return true; } },
  set(v) { try { localStorage.setItem('rpnet_sfx', v ? '1' : '0'); } catch (e) { /* */ } },
  tone(f, at, dur, vol) {
    const c = Music.ctx, t = c.currentTime + at, g = c.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    [[1, 1], [2, .2]].forEach(([r, a]) => { const o = c.createOscillator(), og = c.createGain(); o.frequency.value = f * r; og.gain.value = a; o.connect(og); og.connect(g); o.start(t); o.stop(t + dur + .05); });
    g.connect(Music.master);
    if (Music.reverb) { const s = c.createGain(); s.gain.value = .3; g.connect(s); s.connect(Music.reverb); }
  },
  play(kind) {
    if (!this.on() || !Music.setup()) return;
    Music.ctx.resume();
    if (kind === 'action') { this.tone(880, 0, .16, .05); this.tone(1318, .06, .22, .05); }
    else if (kind === 'notif') { [523, 659, 880].forEach((f, i) => this.tone(f, i * .08, .4, .045)); }
    else this.tone(1318, 0, .1, .035);
  },
};
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('.btn,.nav-item,.icon-btn,.papp-ic,.tab,.conv,.quiz-choice,.swatch,.papp-back,.phome-bar');
  if (t) Sfx.play(t.classList.contains('btn-primary') ? 'action' : 'tap');
}, true);

/* ---------- Événements ---------- */
Object.assign(Actions, {
  'game-on': () => setView('game'),
  'game-off': () => setView('pc'),
  'sfx-toggle': () => { Sfx.set(!Sfx.on()); render(); },
});
let wasPhone = phoneMQ.matches;
if (phoneMQ.addEventListener) phoneMQ.addEventListener('change', () => { if (phoneMQ.matches !== wasPhone) { wasPhone = phoneMQ.matches; lastSig = null; render(); } });
/* Le téléphone (iframe) suit le thème et le mode Noël choisis dans la fenêtre principale. */
window.addEventListener('storage', e => {
  if (['rpnet_theme', 'rpnet_season'].includes(e.key)) { applyTheme(); applySeason(); scheduleRender(); }
});
if (EMBED) {
  /* Dans le téléphone de jeu, la musique est jouée par la fenêtre principale. */
  Music.start = function () {};
}

/* ---------- Installer l'appli (PWA) ---------- */
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; scheduleRender(); });
window.addEventListener('appinstalled', () => { installEvt = null; toast('Empire RP est installé.', 'ok'); scheduleRender(); });
const isElectron = () => /Electron/i.test(navigator.userAgent);
const canInstall = () => !EMBED && !isStandalone() && !isElectron();
function installButton() {
  if (!canInstall()) return '';
  return `<button class="install-btn" data-action="install-app" title="Installer l'appli">${icon('download', 15)}<span>Installer</span></button>`;
}
function installGuide() {
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const steps = ios ? [['Ouvre le site dans <b>Safari</b>', ''], ['Touche le bouton <b>Partager</b>', '(le carré avec une flèche vers le haut)'], ['Choisis <b>Sur l\'écran d\'accueil</b>', ''], ['Touche <b>Ajouter</b>', '']]
    : android ? [['Ouvre le site dans <b>Chrome</b>', ''], ['Touche le menu <b>⋮</b>', 'en haut à droite'], ['Choisis <b>Installer l\'application</b>', 'ou « Ajouter à l\'écran d\'accueil »'], ['Confirme avec <b>Installer</b>', '']]
    : [['Ouvre le site dans <b>Chrome</b> ou <b>Edge</b>', ''], ['Clique sur l\'icône <b>Installer</b>', 'à droite de la barre d\'adresse (un écran avec une flèche)'], ['Ou menu <b>⋮</b> → <b>Installer Empire RP</b>', 'Edge : ⋯ → Applications → Installer'], ['Confirme avec <b>Installer</b>', 'l\'appli s\'ouvre dans sa propre fenêtre, avec son icône sur le bureau']];
  openModal(`<div class="folder-head"><h3>Installer ${esc(CFG.serverName)}</h3><button class="icon-btn" data-action="close-modal" aria-label="Fermer">${icon('x')}</button></div>
    <p class="muted" style="margin:0 0 14px">${ios ? 'Sur iPhone' : android ? 'Sur Android' : 'Sur ordinateur'}, en 4 étapes :</p>
    <ol class="install-steps">${steps.map(([a, b]) => `<li><span>${a}</span>${b ? `<small>${b}</small>` : ''}</li>`).join('')}</ol>
    <p class="muted small" style="margin:14px 0 0">Gratuit, sans téléchargement : l'appli se met à jour toute seule.</p>`);
}
Object.assign(Actions, {
  'install-app': async () => {
    if (installEvt) {
      const e = installEvt; installEvt = null;
      e.prompt();
      try { const r = await e.userChoice; if (r.outcome !== 'accepted') installEvt = null; } catch (err) { /* */ }
      scheduleRender();
    } else installGuide();
  },
  'install-hide': () => { try { localStorage.setItem('rpnet_noinstall', '1'); } catch (e) { /* */ } scheduleRender(); },
});
