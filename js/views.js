'use strict';
/* =========================================================================
 * Pages du site. Chaque page renvoie du HTML ; les clics sont gérés dans
 * app.js via les attributs data-action / data-form / data-input.
 * ========================================================================= */

const Pages = {};

/* ---------- Pages publiques ---------- */
function publicLayout(inner) {
  const night = isDarkTheme();
  return `<div class="public scenic ${night ? 'immersive dark-scope' : 'scenic-day'}">
    ${night ? `<div class="night-sky">${stars(90)}<div class="moon"></div>${cityLayers()}</div>`
      : `<div class="day-sky"><div class="sun"></div>${clouds()}${cityLayers()}</div>`}
    <header class="public-top">
      <a href="#/login" class="brand">${logo(28)}<span>${esc(CFG.serverName)}</span></a>
      <nav class="public-nav">
        ${installButton()}
        ${gameButton()}
        ${ambianceButtons()}
        ${themeToggle()}
        <a href="#/rules">Règlement</a>
        <a href="#/demande">Carte d'identité</a>
        <a href="#/suivi">Suivi</a>
        <a class="btn btn-sm btn-dark" href="#/login">Connexion</a>
      </nav>
    </header>
    <main class="public-main">${inner}</main>
    <footer class="public-foot">${esc(CFG.serverName)} · Serveur roleplay communautaire sur Roblox. Projet de fans, non affilié à Roblox Corporation.</footer>
  </div>`;
}

Pages.login = {
  title: () => 'Connexion',
  immersive: true,
  render: () => `<div class="login-wrap">
    <section class="login-hero">
      <p class="eyebrow">${esc(CFG.city)} · Roleplay</p>
      <h1>Votre ville.<br>Votre rôle.</h1>
      <p class="lead">Messagerie, carte d'identité, permis de conduire et hiérarchies — tout votre personnage au même endroit.</p>
      <ul class="feature-list">
        <li><span class="app-ic" style="--c:#30d158">${icon('msg')}</span><span><strong>Messages</strong> privés et salons par métier</span></li>
        <li><span class="app-ic" style="--c:#ff453a">${icon('car')}</span><span><strong>Permis</strong> et solde de points en temps réel</span></li>
        <li><span class="app-ic" style="--c:#0a84ff">${icon('id')}</span><span><strong>Carte d'identité</strong> officielle de votre personnage</span></li>
      </ul>
    </section>
    <section class="auth-card card">
      <div class="auth-logo">${logo(52)}</div>
      <h2>Connexion</h2>
      <p class="muted center">Utilisez votre pseudo et votre mot de passe.</p>
      <form data-form="login" autocomplete="on">
        <div class="field"><label for="l-pseudo">Pseudo</label><input id="l-pseudo" name="pseudo" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>
        <div class="field"><label for="l-pw">Mot de passe</label><input id="l-pw" name="password" type="password" autocomplete="current-password" required></div>
        <p class="form-error"></p>
        <button class="btn btn-primary btn-block btn-lg">Se connecter</button>
      </form>
      <div class="auth-links">
        <a href="#/demande">Pas encore de compte ? <strong>Demander une carte d'identité</strong></a>
        <a href="#/suivi">Suivre ma demande</a>
      </div>
    </section>
  </div>`,
};

Pages.demande = {
  title: () => 'Carte d\'identité',
  render: () => {
    if (App.ui.sentCode) {
      const c = App.ui.sentCode;
      return `<div class="narrow"><div class="card success-card">
        <div class="success-ic">${icon('check', 28)}</div>
        <h2>Demande envoyée</h2>
        <p class="muted">Un membre du staff va examiner votre demande. Conservez précieusement ce code de suivi : il vous permettra de récupérer votre mot de passe une fois la demande acceptée.</p>
        <div class="code-box"><span>${esc(c)}</span><button class="btn btn-sm" data-action="copy" data-text="${esc(c)}">${icon('copy', 16)} Copier</button></div>
        <a class="btn btn-primary btn-block" href="#/suivi">Suivre ma demande</a>
        <button class="btn btn-block btn-ghost" data-action="new-request">Faire une autre demande</button>
      </div></div>`;
    }
    return `<div class="narrow">
      <div class="page-head center"><p class="eyebrow">Préfecture de ${esc(CFG.city)}</p><h1>Demande de carte d'identité</h1>
      <p class="lead">Remplissez ce formulaire pour créer votre personnage. Une fois votre demande acceptée par le staff, votre compte est créé automatiquement.</p></div>
      <form class="card form-card" data-form="id-request">
        <h3 class="section-label">Identité RP</h3>
        <div class="row-2">
          <div class="field"><label for="r-nom">Nom RP</label><input id="r-nom" name="nom" required maxlength="30" placeholder="Rodave"></div>
          <div class="field"><label for="r-prenom">Prénom RP</label><input id="r-prenom" name="prenom" required maxlength="30" placeholder="Julien"></div>
        </div>
        <div class="row-2">
          <div class="field"><label for="r-birth">Date de naissance RP</label><input id="r-birth" name="birth" type="date" required min="1930-01-01" max="2010-12-31"></div>
          <div class="field"><label for="r-roblox">Pseudo Roblox</label><input id="r-roblox" name="roblox" required maxlength="20" pattern="[A-Za-z0-9_]{3,20}" title="3 à 20 caractères : lettres, chiffres, _" autocapitalize="none" spellcheck="false" placeholder="rskiller_rzg"><small>Il deviendra votre pseudo de connexion.</small></div>
        </div>
        <h3 class="section-label">Métier voulu</h3>
        <div class="choice-grid">
          ${METIERS.map((m, i) => `<label class="choice"><input type="radio" name="metier" value="${esc(m.id)}" ${i === 0 ? 'required' : ''}><span><strong>${esc(m.label)}</strong><small>${esc(m.desc)}</small></span></label>`).join('')}
        </div>
        <h3 class="section-label">Micro</h3>
        <div class="segmented">
          <label><input type="radio" name="micro" value="Oui" required><span>Oui, j'ai un micro</span></label>
          <label><input type="radio" name="micro" value="Non"><span>Non</span></label>
        </div>
        <label class="check"><input type="checkbox" name="rules" required><span>J'ai lu et j'accepte le <a href="#/rules" target="_blank">règlement RP</a>.</span></label>
        <p class="form-error"></p>
        <button class="btn btn-primary btn-block btn-lg">Envoyer la demande</button>
      </form>
    </div>`;
  },
};

Pages.suivi = {
  title: () => 'Suivi',
  render: () => {
    const res = App.ui.track;
    let out = '';
    if (res === 'notfound') out = `<div class="card notice notice-danger">Aucune demande ne correspond à ce code.</div>`;
    else if (res) {
      const st = { pending: ['En cours d\'examen', 'pill-neutral'], approved: ['Acceptée', 'pill-ok'], rejected: ['Refusée', 'pill-danger'] }[res.status] || ['—', ''];
      out = `<div class="card">
        <div class="between"><div><p class="eyebrow">${esc(res.code)}</p><h3>${esc(res.prenom)} ${esc(res.nom)}</h3></div><span class="pill ${st[1]}">${st[0]}</span></div>
        <p class="muted small">Envoyée ${ago(res.ts)} · Métier demandé : ${esc(res.metier)}</p>
        ${res.status === 'pending' ? '<p>Votre demande attend la validation d\'un membre du staff. Revenez plus tard.</p>' : ''}
        ${res.status === 'rejected' ? `<p>Motif : ${esc(res.reason || 'non précisé')}</p><a class="btn" href="#/demande">Refaire une demande</a>` : ''}
        ${res.status === 'approved' ? `
          <p>Votre compte est prêt. Connectez-vous avec les identifiants ci-dessous.</p>
          <dl class="kv"><dt>Pseudo</dt><dd><strong>${esc(res.roblox)}</strong></dd>
          <dt>Mot de passe provisoire</dt><dd>${res.tempPassword
            ? `<span class="mono">${esc(res.tempPassword)}</span> <button class="btn btn-sm" data-action="copy" data-text="${esc(res.tempPassword)}">${icon('copy', 14)}</button>`
            : '<span class="muted">Déjà personnalisé — utilisez votre propre mot de passe.</span>'}</dd></dl>
          <a class="btn btn-primary btn-block" href="#/login">Se connecter</a>` : ''}
      </div>`;
    }
    return `<div class="narrow">
      <div class="page-head center"><h1>Suivre ma demande</h1><p class="lead">Entrez le code reçu lors de votre demande de carte d'identité.</p></div>
      <form class="card form-card" data-form="track">
        <div class="field"><label for="t-code">Code de suivi</label><input id="t-code" name="code" required placeholder="ID-XXXXXX" value="${esc(App.ui.lastCode || '')}" autocapitalize="characters" spellcheck="false"></div>
        <button class="btn btn-primary btn-block">Rechercher</button>
      </form>
      ${out}
    </div>`;
  },
};

Pages.rules = {
  title: () => 'Règlement',
  render: () => `<div class="${App.me ? '' : 'narrow-wide'}">
    <div class="page-head"><p class="eyebrow">Règlement</p><h1>Les règles du roleplay.</h1>
    <p class="lead">Elles garantissent des scènes crédibles et agréables pour tout le monde. Le non-respect entraîne des sanctions progressives.</p></div>
    <div class="rules-grid">
      ${RULES.map((r, i) => `<article class="card rule">
        <div class="between"><span class="rule-n">${String(i + 1).padStart(2, '0')}</span><span class="pill ${r.tag === 'Interdit' ? 'pill-danger' : r.tag === 'Obligatoire' ? 'pill-ok' : 'pill-neutral'}">${esc(r.tag)}</span></div>
        <h3>${esc(r.title)}</h3><p>${esc(r.text)}</p>
        <div class="rule-lists">
          <ul class="ok">${r.ok.map(x => `<li>${icon('check', 15)}<span>${esc(x)}</span></li>`).join('')}</ul>
          <ul class="ko">${r.ko.map(x => `<li>${icon('x', 15)}<span>${esc(x)}</span></li>`).join('')}</ul>
        </div></article>`).join('')}
    </div>
    <div class="card sanctions"><h3>Échelle des sanctions</h3>
      <ol class="steps">${SANCTIONS.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
      <p class="muted small">Le staff reste seul juge de la sanction appliquée selon la gravité et la récidive.</p></div>
  </div>`,
};

/* ---------- Accueil ---------- */
function unreadFor(convId) {
  const m = App.convMeta[convId];
  if (!m || m.lastFrom === App.key) return false;
  return (m.lastTs || 0) > (App.reads[convId] || (App.me && App.me.createdAt) || 0);
}
function myChannels() { return CHANNELS.filter(c => canAccess(App.me, c)); }
function myDMs() {
  return Object.keys(App.myConvs || {}).map(id => ({ id, peer: App.myConvs[id].with, meta: App.convMeta[id] || {} }))
    .sort((a, b) => (b.meta.lastTs || 0) - (a.meta.lastTs || 0));
}
function totalUnread() {
  return myChannels().filter(c => unreadFor(c.id)).length + myDMs().filter(d => unreadFor(d.id)).length;
}

Pages.home = {
  title: () => 'Accueil',
  render: () => {
    const me = App.me;
    const online = Object.keys(App.users).filter(k => isOnline(k) && k !== App.key);
    const notifs = Object.entries(App.notifs || {}).sort((a, b) => b[1].ts - a[1].ts).slice(0, 4);
    const ann = App.convMeta.ch_annonces;
    const dms = myDMs().slice(0, 3);
    const pend = isStaff(me) ? pendingCounts() : null;
    const hour = new Date().getHours();
    const hello = hour < 5 || hour >= 18 ? 'Bonsoir' : 'Bonjour';
    const sky = hour < 6 || hour >= 20 ? 'night' : (hour < 9 || hour >= 17) ? 'dusk' : 'day';
    const lic = Object.keys(me.licenses || {});
    const pts = me.points == null ? MAX_POINTS : me.points;
    const pinned = (App.config || {}).pinned;
    const absents = Object.keys(App.users).filter(k => k !== App.key && isAbsent(App.users[k]) && (isStaff(me) || Object.keys(FACTIONS).some(f => inBranch(App.users[k], f) && inBranch(me, f))));
    const nextEvents = Object.values(sub('events', { limit: 100 }).data || {}).filter(e => (e.faction === 'all' || canSeeBranch(me, e.faction)) && new Date(e.when).getTime() > now() - 3600000).sort((a, b) => a.when.localeCompare(b.when)).slice(0, 3);
    return `
    ${pinned && pinned.text ? `<section class="card pinned">${icon('bell', 18)}<div><strong>Message du staff</strong><p>${esc(pinned.text)}</p></div></section>` : ''}
    <section class="hero-banner dark-scope sky-${sky}">
      ${sky !== 'day' ? stars(50) : ''}
      ${cityLayers()}
      <div class="hero-content">
        <p class="eyebrow">${new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · ${esc(CFG.city)}</p>
        <h1>${hello}, ${esc(me.prenom || me.pseudo)}.</h1>
        <p class="hero-sub">${online.length ? `${online.length} citoyen${online.length > 1 ? 's' : ''} en ligne en ce moment.` : 'La ville est calme. Personne d\'autre n\'est en ligne.'}</p>
        <div class="hero-stats">
          <a href="#/messages"><strong>${totalUnread()}</strong><span>non lus</span></a>
          <a href="#/permis"><strong>${pts}<small>/${MAX_POINTS}</small></strong><span>points</span></a>
          <a href="#/home"><strong>${online.length + 1}</strong><span>en ligne</span></a>
        </div>
      </div>
      <div class="hero-clock">${fmtTime(now())}</div>
    </section>
    ${pend && (pend.id || pend.permis) ? `<a class="card notice notice-accent" href="#/admin">${icon('shield')}<span><strong>Administration</strong> — ${pend.id} demande(s) de carte d'identité et ${pend.permis} demande(s) de permis en attente.</span>${icon('chevron', 16)}</a>` : ''}
    ${App.needsPwChange ? `<a class="card notice" href="#/settings">${icon('key')}<span><strong>Sécurité</strong> — Vous utilisez encore un mot de passe provisoire. Personnalisez-le dans les réglages.</span>${icon('chevron', 16)}</a>` : ''}
    <div class="grid g-3">
      <a class="card tile" href="#/id">
        <div class="tile-head"><span>Carte d'identité</span><span class="app-ic sm" style="--c:#0a84ff">${icon('id', 16)}</span></div>
        <div class="mini-id">${avatar(me, 54)}<div><strong>${esc(displayName(me))}</strong><span>N° ${esc(me.idNumber || '—')}</span><span>${esc(titleOf(me, me) || 'Citoyen')}</span></div></div>
      </a>
      <a class="card tile" href="#/permis">
        <div class="tile-head"><span>Permis</span><span class="app-ic sm" style="--c:#ff453a">${icon('car', 16)}</span></div>
        <div class="tile-points">${pointsRing(me.points == null ? MAX_POINTS : me.points, 92)}
          <div>${lic.length ? lic.map(l => `<span class="chip">${esc(l)}</span>`).join('') : '<span class="muted small">Aucun permis obtenu</span>'}</div></div>
      </a>
      <a class="card tile" href="#/messages">
        <div class="tile-head"><span>Messages</span><span class="app-ic sm" style="--c:#30d158">${icon('msg', 16)}</span></div>
        <div class="tile-big">${totalUnread()}<small>conversation${totalUnread() > 1 ? 's' : ''} non lue${totalUnread() > 1 ? 's' : ''}</small></div>
        ${dms.length ? `<div class="tile-list">${dms.map(d => `<span>${esc(displayName(userOf(d.peer)))}</span>`).join('')}</div>` : ''}
      </a>
    </div>
    <div class="grid g-2">
      <section class="card">
        <div class="card-head"><h3>En ligne maintenant</h3><span class="muted small">${online.length}</span></div>
        ${online.length ? `<ul class="people">${online.slice(0, 10).map(k => personRow(k)).join('')}</ul>` : '<p class="empty">Aucun autre joueur connecté.</p>'}
      </section>
      <section class="card">
        <div class="card-head"><h3>Notifications</h3><button class="link" data-action="open-notifs">Tout voir</button></div>
        ${notifs.length ? `<ul class="notif-list">${notifs.map(([, n]) => notifRow(n)).join('')}</ul>` : '<p class="empty">Rien de nouveau.</p>'}
      </section>
    </div>
    ${nextEvents.length || absents.length ? `<div class="grid g-2">
      ${nextEvents.length ? `<section class="card"><div class="card-head"><h3>${icon('calendar', 18)} Prochains événements</h3><a class="link" href="#/events">Tout voir</a></div>
        <ul class="people">${nextEvents.map(e => `<li class="person" data-action="goto" data-href="#/events"><span class="mini-date">${new Date(e.when).getDate()}<small>${new Date(e.when).toLocaleDateString('fr-FR', { month: 'short' })}</small></span><div class="person-txt"><strong>${esc(e.title)}</strong><span>${new Date(e.when).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}${e.place ? ' · ' + esc(e.place) : ''}</span></div></li>`).join('')}</ul></section>` : ''}
      ${absents.length ? `<section class="card"><div class="card-head"><h3>${icon('clock', 18)} Absences en cours</h3><span class="muted small">${absents.length}</span></div>
        <ul class="people">${absents.slice(0, 8).map(k => personRow(k, `<span class="small muted">jusqu'au ${fmtBirth(App.users[k].absence.to)}</span>`)).join('')}</ul></section>` : ''}
    </div>` : ''}
    ${ann ? `<a class="card announce" href="#/messages/ch_annonces"><p class="eyebrow">Dernière annonce · ${ago(ann.lastTs)}</p><p class="announce-txt">${esc(ann.lastText)}</p></a>` : ''}`;
  },
};

function personRow(k, extra = '') {
  const u = userOf(k);
  return `<li class="person" data-action="profile" data-key="${esc(k)}">${avatar(u, 36, k)}<div class="person-txt"><strong>${esc(displayName(u))}</strong><span>${esc(titleOf(u, App.me) || '@' + (u ? u.pseudo : k))}</span></div>${extra || `<button class="icon-btn person-go" data-action="dm" data-key="${esc(k)}" title="Message">${icon('msg', 16)}</button>`}</li>`;
}
function notifRow(n) {
  return `<li class="notif ${n.read ? '' : 'unread'}" ${n.link ? `data-action="goto" data-href="${esc(n.link)}"` : ''}><i class="notif-dot"></i><div><strong>${esc(n.title)}</strong><p>${esc(n.text)}</p><span>${ago(n.ts)}</span></div></li>`;
}

/* ---------- Messages ---------- */
function convInfo(id) {
  const ch = CHANNELS.find(c => c.id === id);
  if (ch) return { type: 'channel', ch, name: '#' + ch.name, sub: ch.desc };
  if (id.startsWith('dm_')) {
    const parts = id.slice(3).split('__');
    const peer = parts[0] === App.key ? parts[1] : parts[0];
    if (!parts.includes(App.key)) return null;
    const u = userOf(peer);
    return { type: 'dm', peer, u, name: displayName(u), sub: isOnline(peer) ? 'En ligne' : 'Vu ' + ago(App.presence[peer]) };
  }
  return null;
}
const dmId = (a, b) => 'dm_' + [a, b].sort().join('__');

Pages.messages = {
  title: () => 'Messages',
  full: true,
  render: r => {
    const open = r.arg ? convInfo(r.arg) : null;
    const allowed = open && (open.type === 'dm' || canAccess(App.me, open.ch));
    const q = (App.ui.msgSearch || '').toLowerCase();
    const chans = myChannels().filter(c => !q || c.name.includes(q));
    const dms = myDMs().filter(d => !q || displayName(userOf(d.peer)).toLowerCase().includes(q));
    const list = `
      <div class="conv-top">
        <div class="search">${icon('search', 16)}<input id="msg-search" data-input="msg-search" placeholder="Rechercher" value="${esc(App.ui.msgSearch || '')}"></div>
        <button class="icon-btn filled" data-action="new-dm" title="Nouveau message">${icon('edit', 18)}</button>
      </div>
      <div class="conv-scroll" id="conv-scroll" data-keep-scroll="conv">
        <p class="conv-section">Salons</p>
        ${chans.map(c => convRow(c.id, `<span class="conv-ic">${icon(c.secret || c.staffOnly ? 'lock' : 'hash', 18)}</span>`, '#' + c.name, metaPreview(c.id) || c.desc)).join('')}
        <p class="conv-section">Messages privés</p>
        ${dms.length ? dms.map(d => convRow(d.id, avatar(userOf(d.peer), 44, d.peer), displayName(userOf(d.peer)), metaPreview(d.id))).join('') : '<p class="empty small">Aucune conversation. Appuyez sur ✎ pour écrire à quelqu\'un.</p>'}
      </div>`;
    let chat;
    if (!open || !allowed) {
      chat = `<div class="chat-empty">${icon('msg', 42)}<h3>Vos messages</h3><p class="muted">Choisissez une conversation ou démarrez-en une nouvelle.</p><button class="btn btn-primary" data-action="new-dm">Nouveau message</button></div>`;
    } else {
      const s = sub('messages/' + r.arg, { limit: 150 });
      const msgs = Object.entries(s.data || {}).map(([id, m]) => Object.assign({ id }, m)).sort((a, b) => a.ts - b.ts);
      const writable = open.type === 'dm' || canWrite(App.me, open.ch);
      const members = open.type === 'channel' ? Object.keys(App.users).filter(k => canAccess(App.users[k], open.ch)) : [];
      const head = open.type === 'dm'
        ? `${avatar(open.u, 36, open.peer)}<div><strong>${esc(open.name)}</strong><span class="${isOnline(open.peer) ? 'on-txt' : ''}">${esc(open.sub)}</span></div>`
        : `<span class="conv-ic">${icon(open.ch.secret ? 'lock' : 'hash', 18)}</span><div><strong>${esc(open.name)}</strong><span>${members.length} membre${members.length > 1 ? 's' : ''} · ${members.filter(isOnline).length} en ligne</span></div>`;
      chat = `
        <header class="chat-head"><a class="icon-btn back-btn" href="#/messages">${icon('back')}</a>${head}</header>
        <div class="chat-scroll" id="chat-scroll">
          ${!s.loaded ? '<div class="spinner"></div>' : msgs.length ? renderMessages(msgs, open.type) : `<p class="empty">Aucun message. ${writable ? 'Lancez la conversation !' : ''}</p>`}
        </div>
        ${writable ? `<form class="composer" data-form="send" data-conv="${esc(r.arg)}">
          <input id="chat-input" name="text" autocomplete="off" maxlength="1000" placeholder="${open.type === 'dm' ? 'Message' : 'Message dans ' + esc(open.name)}">
          <button class="send-btn" title="Envoyer">${icon('send', 18)}</button></form>`
          : `<div class="composer readonly">${icon('lock', 16)} ${open.ch.write === 'staff' ? 'Lecture seule — seul le staff peut publier ici.' : 'Lecture seule — vous écoutez ce canal sans en faire partie.'}</div>`}`;
    }
    return `<div class="msg-layout ${open && allowed ? 'has-chat' : ''}"><aside class="conv-list">${list}</aside><section class="chat">${chat}</section></div>`;
  },
};

function metaPreview(id) {
  const m = App.convMeta[id];
  if (!m) return '';
  const who = m.lastFrom === App.key ? 'Vous' : id.startsWith('dm_') ? '' : displayName(userOf(m.lastFrom)).split(' ')[0];
  return (who ? who + ' : ' : '') + m.lastText;
}
function convRow(id, ic, name, preview) {
  const m = App.convMeta[id] || {};
  const active = (route().arg === id) ? 'active' : '';
  return `<a class="conv ${active} ${unreadFor(id) ? 'unread' : ''}" href="#/messages/${esc(id)}">${ic}
    <div class="conv-txt"><div class="between"><strong>${esc(name)}</strong><span class="conv-time">${shortTime(m.lastTs)}</span></div>
    <p>${esc(preview || '')}</p></div>${unreadFor(id) ? '<i class="unread-dot"></i>' : ''}</a>`;
}
function renderMessages(msgs, type) {
  let out = '', prev = null, lastDay = '';
  const staff = isStaff(App.me);
  for (const m of msgs) {
    const day = new Date(m.ts).toDateString();
    if (day !== lastDay) { out += `<div class="day-sep"><span>${fmtDay(m.ts)}</span></div>`; lastDay = day; prev = null; }
    const mine = m.from === App.key;
    const grouped = prev && prev.from === m.from && m.ts - prev.ts < 5 * 60000;
    const u = userOf(m.from);
    out += `<div class="msg ${mine ? 'mine' : 'theirs'} ${grouped ? 'grouped' : ''}">
      ${!mine && type === 'channel' ? `<div class="msg-av">${grouped ? '' : avatar(u, 30, m.from)}</div>` : ''}
      <div class="msg-body">
        ${!mine && type === 'channel' && !grouped ? `<div class="msg-name"><strong class="link-name" data-action="profile" data-key="${esc(m.from)}">${esc(displayName(u))}</strong><span>${esc(titleOf(u, App.me))}</span></div>` : ''}
        <div class="bubble" title="${fmtTime(m.ts)}">${esc(m.text)}</div>
      </div>
      ${(mine || staff) ? `<button class="msg-del" data-action="del-msg" data-id="${esc(m.id)}" title="Supprimer">${icon('trash', 14)}</button>` : ''}
      <span class="msg-time">${fmtTime(m.ts)}</span>
    </div>`;
    prev = m;
  }
  return out;
}

/* ---------- Hiérarchie ---------- */
Pages.hierarchy = {
  title: () => 'Hiérarchie',
  render: () => {
    const ROLE_TABS = {
      entreprises: { label: 'Entreprises', title: 'Entreprises de la ville', lead: 'Les chefs d\'entreprise et producteurs de la ville.',
        sections: [['Direction des entreprises', ['PDG concessionnaire', 'PDG Immobilier', 'PDG Mécano', 'Producteur de Film']]] },
      direction: { label: 'Direction', title: 'Direction du serveur', lead: 'Fondateurs, administration et responsables de chaque métier.',
        sections: [['Fondation', ['Fondateur', 'Co-Fondateur']], ['Administration', ['admin']], ['Mairie', ['Maire']],
          ['Chefs métiers', ROLE_GROUPS[1].roles.map(r => r[0]).filter(r => seesSecrets(App.me) || !SECRET_ROLES.includes(r))]] },
    };
    const tabs = Object.entries(FACTIONS).filter(([id]) => canSeeBranch(App.me, id))
      .map(([id, f]) => [id, (f.secret ? icon('lock', 13) + ' ' : '') + esc(f.tab || f.short)])
      .concat(Object.entries(ROLE_TABS).map(([id, t]) => [id, t.label]));
    const tab = tabs.some(t => t[0] === App.ui.hierTab) ? App.ui.hierTab : tabs[0][0];
    let body;
    if (ROLE_TABS[tab]) {
      const t = ROLE_TABS[tab];
      body = `<div class="page-head"><h1>${esc(t.title)}</h1><p class="lead">${esc(t.lead)}</p></div>
        ${t.sections.map(([title, roles]) => `<section class="card hier-group"><h3 class="section-label">${esc(title)}</h3>
          ${roles.map(role => rankRow(role, '', Object.keys(App.users).filter(k => hasRole(App.users[k], role)), [], ROLE_COLORS[role])).join('')}</section>`).join('')}`;
    } else {
      const f = FACTIONS[tab];
      const members = Object.keys(App.users).filter(k => (App.users[k].grades || {})[tab]);
      body = `${f.secret ? `<div class="card notice">${icon('lock')}<span><strong>Confidentiel</strong> — visible uniquement par le staff et les infiltrés.</span></div>` : ''}<div class="page-head"><p class="eyebrow">${esc(f.short)}</p><h1>${esc(f.name)}</h1><p class="lead">${esc(f.desc)} <span class="muted">${members.length} membre${members.length > 1 ? 's' : ''}.</span></p></div>
        ${f.groups.map(g => `<section class="card hier-group"><h3 class="section-label">${esc(g.name)}</h3>
          ${g.ranks.map(rk => {
            const inRank = members.filter(k => App.users[k].grades[tab] === rk.n);
            const inAlt = rk.alt ? members.filter(k => App.users[k].grades[tab] === rk.alt) : [];
            return rankRow(rk.n, rk.d || '', inRank, rk.alt ? [rk.alt, inAlt] : []);
          }).join('')}</section>`).join('')}
        ${f.altLabel ? `<p class="muted small">Colonne de droite : grades équivalents de l'${esc(f.altLabel.toLowerCase())}.</p>` : ''}`;
    }
    const picker = tabs.length > 7
      ? `<div class="field hier-pick"><label for="hier-select">Branche</label><select id="hier-select" data-input="hier-select">${tabs.map(([id, l]) => `<option value="${id}" ${tab === id ? 'selected' : ''}>${l.replace(/<[^>]+>/g, '').trim()}</option>`).join('')}</select></div>`
      : `<div class="tabs tabs-wrap">${tabs.map(([id, l]) => `<button class="tab ${tab === id ? 'active' : ''}" data-action="hier-tab" data-tab="${id}">${l}</button>`).join('')}</div>`;
    return `${picker}${body}
      <p class="muted small">Les grades sont attribués par l'administration.</p>`;
  },
};
function memberChips(keys) {
  if (!keys.length) return '<span class="vacant">Vacant</span>';
  return keys.map(k => `<span class="member ${isAbsent(App.users[k]) ? 'absent' : ''}" data-action="profile" data-key="${esc(k)}" title="${isAbsent(App.users[k]) ? 'Absent' : ''}">${avatar(App.users[k], 24, k)}<span>${esc(displayName(App.users[k]))}</span></span>`).join('');
}
function rankRow(name, desc, keys, alt, color) {
  return `<div class="rank ${alt.length ? 'has-alt' : ''}">
    <div class="rank-main"><div class="rank-name">${color ? `<i class="role-dot" style="background:${color}"></i>` : ''}<strong>${esc(name)}</strong>${desc ? `<small>${esc(desc)}</small>` : ''}</div>
    <div class="rank-members">${memberChips(keys)}</div></div>
    ${alt.length ? `<div class="rank-alt"><div class="rank-name"><strong>${esc(alt[0])}</strong></div><div class="rank-members">${memberChips(alt[1])}</div></div>` : ''}
  </div>`;
}

/* ---------- Permis ---------- */
Pages.permis = {
  title: () => 'Permis',
  render: () => {
    const me = App.me;
    const pts = me.points == null ? MAX_POINTS : me.points;
    const log = sub('pointsLog/' + App.key, { limit: 30 });
    const entries = Object.values(log.data || {}).sort((a, b) => b.ts - a.ts);
    const suspended = pts <= 0;
    return `
    <div class="page-head"><p class="eyebrow">Permis de conduire</p><h1>Vos permis.</h1><p class="lead">Votre solde de points est mis à jour en temps réel à chaque contrôle.</p></div>
    <div class="grid g-permis">
      <section class="card points-card">
        ${pointsRing(pts, 150)}
        <div><h3>${suspended ? 'Permis suspendu' : pts >= 7 ? 'Solde correct' : 'Attention à votre solde'}</h3>
        <p class="muted">${suspended ? 'Votre solde est à zéro. Contactez la police ou le staff pour récupérer votre permis.' : `Il vous reste ${pts} point${pts > 1 ? 's' : ''} sur ${MAX_POINTS}.`}</p></div>
      </section>
      <section class="card">
        <div class="card-head"><h3>Catégories</h3><a class="btn btn-sm btn-ghost" href="#/code">${icon('file', 14)} Code de la route${(me.quiz || {}).passed ? ' ✓' : ''}</a></div>
        <ul class="lic-list">${LICENSES.map(l => {
          const has = (me.licenses || {})[l.id];
          const req = (me.licReq || {})[l.id];
          const right = has ? `<span class="pill ${suspended ? 'pill-danger' : 'pill-ok'}">${suspended ? 'Suspendu' : 'Obtenu'}</span>`
            : req ? '<span class="pill pill-neutral">En attente</span>'
            : !(me.quiz || {}).passed ? '<a class="btn btn-sm" href="#/code">Passer le code</a>'
            : `<button class="btn btn-sm" data-action="req-license" data-lic="${l.id}">Demander</button>`;
          return `<li><span class="lic-badge ${has ? 'has' : ''}">${esc(l.id)}</span><div><strong>${esc(l.name)}</strong><span>${esc(l.desc)}${has && has.since ? ' · depuis le ' + fmtDate(has.since) : ''}</span></div>${right}</li>`;
        }).join('')}</ul>
      </section>
    </div>
    <section class="card">
      <div class="card-head"><h3>Historique des points</h3></div>
      ${entries.length ? `<ul class="history">${entries.map(historyRow).join('')}</ul>` : '<p class="empty">Aucune infraction enregistrée. Continuez comme ça.</p>'}
    </section>
    ${isPolice(me) || isStaff(me) ? controlSection() : ''}`;
  },
};
function historyRow(e) {
  const by = userOf(e.by);
  return `<li><span class="delta ${e.delta < 0 ? 'neg' : 'pos'}">${e.delta > 0 ? '+' : ''}${e.delta}</span><div><strong>${esc(e.reason)}</strong>${e.comment ? `<p>${esc(e.comment)}</p>` : ''}<span>${fmtDate(e.ts)} à ${fmtTime(e.ts)} · ${esc(by ? displayName(by) : 'Agent')}</span></div></li>`;
}
function controlSection() {
  const q = (App.ui.ctrlSearch || '').toLowerCase().trim();
  const results = q ? Object.keys(App.users).filter(k => {
    const u = App.users[k];
    return [u.pseudo, u.nom, u.prenom, u.idNumber, displayName(u)].some(x => String(x || '').toLowerCase().includes(q));
  }).slice(0, 8) : [];
  const k = App.ui.ctrlKey;
  const u = k && userOf(k);
  let panel = '';
  if (u) {
    const log = sub('pointsLog/' + k, { limit: 15 });
    const entries = Object.values(log.data || {}).sort((a, b) => b.ts - a.ts);
    const pts = u.points == null ? MAX_POINTS : u.points;
    panel = `<div class="control-panel">
      <div class="control-id">${avatar(u, 56, k)}<div><h3>${esc(displayName(u))}</h3>
        <span class="muted small">N° ${esc(u.idNumber || '—')} · Né(e) le ${fmtBirth(u.birth)} · @${esc(u.pseudo)}</span>
        <div class="chips">${LICENSES.map(l => `<span class="chip ${(u.licenses || {})[l.id] ? 'chip-on' : 'chip-off'}">${l.id}</span>`).join('')}</div></div>
        ${pointsRing(pts, 84)}</div>
      <form class="control-form" data-form="points" data-key="${esc(k)}">
        <div class="row-3">
          <div class="field grow"><label for="ctrl-inf">Infraction</label><select id="ctrl-inf" name="reason" data-input="ctrl-inf">${INFRACTIONS.map(i => `<option value="${esc(i.label)}" data-pts="${i.pts}">${esc(i.label)} (−${i.pts})</option>`).join('')}</select></div>
          <div class="field small-field"><label for="ctrl-pts">Points</label><input id="ctrl-pts" name="pts" type="number" min="1" max="12" value="${INFRACTIONS[0].pts}" required></div>
        </div>
        <div class="field"><label for="ctrl-com">Observations</label><input id="ctrl-com" name="comment" maxlength="200" placeholder="Lieu, véhicule, circonstances…"></div>
        <div class="btn-row"><button class="btn btn-danger" name="mode" value="remove">Retirer les points</button>
        ${isStaff(App.me) ? '<button class="btn" name="mode" value="add">Restituer des points</button>' : ''}</div>
      </form>
      ${entries.length ? `<h4 class="section-label">Historique</h4><ul class="history">${entries.map(historyRow).join('')}</ul>` : ''}
    </div>`;
  }
  return `<section class="card">
    <div class="card-head"><h3>${icon('shield', 18)} Contrôle routier</h3><span class="pill pill-neutral">Forces de l'ordre</span></div>
    <div class="search big">${icon('search', 16)}<input id="ctrl-search" data-input="ctrl-search" placeholder="Nom, prénom, pseudo ou n° de carte" value="${esc(App.ui.ctrlSearch || '')}"></div>
    ${results.length ? `<ul class="people compact">${results.map(rk => `<li class="person ${rk === k ? 'active' : ''}" data-action="ctrl-pick" data-key="${esc(rk)}">${avatar(userOf(rk), 32, rk)}<div class="person-txt"><strong>${esc(displayName(userOf(rk)))}</strong><span>N° ${esc(userOf(rk).idNumber || '—')}</span></div>${icon('chevron', 16)}</li>`).join('')}</ul>` : q ? '<p class="empty small">Aucun citoyen trouvé.</p>' : ''}
    ${panel}
  </section>`;
}

/* ---------- Carte d'identité ---------- */
function idCard(u) {
  const mrzName = (s) => String(s || '').toUpperCase().normalize('NFD').replace(/[^A-Z]/g, '');
  const num = String(u.idNumber || '').replace(/\s/g, '');
  const metier = u.metier && (SECRET_ROLES.includes(u.metier) && u !== App.me && !seesSecrets(App.me) ? 'Citoyen' : u.metier);
  return `<div class="idcard">
    <div class="idcard-top"><div><span class="idcard-state">${esc(CFG.state)}</span><strong>CARTE D'IDENTITÉ</strong></div>${logo(30)}</div>
    <div class="idcard-body">
      <div class="idcard-photo">${esc(initials(u))}</div>
      <dl class="idcard-fields">
        <div><dt>Nom</dt><dd>${esc((u.nom || '—').toUpperCase())}</dd></div>
        <div><dt>Prénom</dt><dd>${esc(u.prenom || '—')}</dd></div>
        <div><dt>Né(e) le</dt><dd>${fmtBirth(u.birth)}</dd></div>
        <div><dt>Profession</dt><dd>${esc(metier || 'Citoyen')}</dd></div>
        <div><dt>N° de carte</dt><dd class="mono">${esc(u.idNumber || '—')}</dd></div>
        <div><dt>Délivrée le</dt><dd>${u.createdAt ? fmtDate(u.createdAt) : '—'}</dd></div>
      </dl>
    </div>
    <div class="idcard-mrz">${esc('IDUSA' + mrzName(u.nom).padEnd(14, '<').slice(0, 14) + '<<' + mrzName(u.prenom).padEnd(11, '<').slice(0, 11))}<br>${esc(num.padEnd(9, '<') + '<' + String(u.birth || '').replace(/-/g, '').slice(2).padEnd(6, '<') + '<<' + mrzName(u.roblox).padEnd(14, '<').slice(0, 14))}</div>
  </div>`;
}
Pages.id = {
  title: () => 'Carte d\'identité',
  render: () => {
    const me = App.me;
    const roles = visibleRoles(me, me);
    return `<div class="page-head"><p class="eyebrow">Documents</p><h1>Carte d'identité.</h1><p class="lead">Votre document officiel à ${esc(CFG.city)}.</p></div>
      <div class="id-layout">
        <div>${idCard(me)}${!me.nom ? '<p class="muted small center">Identité non renseignée — demandez au staff de compléter votre fiche.</p>' : ''}</div>
        <div class="stack">
          <section class="card"><h3 class="section-label">Informations</h3>
            <dl class="kv">
              <dt>Pseudo Roblox</dt><dd>${esc(me.roblox || me.pseudo)}</dd>
              <dt>Micro</dt><dd>${esc(me.micro || '—')}</dd>
              <dt>Métier</dt><dd>${esc(me.metier || 'Citoyen')}</dd>
              ${Object.entries(me.grades || {}).filter(([f, g]) => g && FACTIONS[f]).map(([f, g]) => `<dt>Grade ${esc(FACTIONS[f] ? FACTIONS[f].short : f)}</dt><dd>${esc(g)}</dd>`).join('')}
            </dl></section>
          <section class="card"><h3 class="section-label">Rôles</h3><div class="chips">${roles.length ? roles.map(roleChip).join('') : '<span class="muted">Aucun rôle</span>'}</div></section>
        </div>
      </div>
      ${finesSection()}`;
  },
};

/* ---------- Cercle privé ---------- */
Pages.cercle = {
  title: () => 'Cercle privé',
  render: () => {
    if (!isRich(App.me) && !isStaff(App.me)) return `<div class="card notice">${icon('lock')}<span>Le cercle privé est réservé aux millionnaires et milliardaires.</span></div>`;
    const bill = Object.keys(App.users).filter(k => hasRole(App.users[k], 'Milliardaire'));
    const mill = Object.keys(App.users).filter(k => hasRole(App.users[k], 'Millionnaire') && !bill.includes(k));
    return `<section class="vip-hero"><p class="eyebrow">Sur invitation</p><h1>Le Cercle.</h1>
      <p>Le cercle réunit les plus grandes fortunes de ${esc(CFG.city)}. Affaires, investissements, soirées privées — en toute discrétion.</p>
      <a class="btn btn-light" href="#/messages/ch_cercle">${icon('msg', 16)} Ouvrir le salon privé</a></section>
      <div class="grid g-2">
        <section class="card"><div class="card-head"><h3>${icon('diamond', 18)} Milliardaires</h3><span class="muted small">${bill.length}</span></div>
          ${bill.length ? `<ul class="people">${bill.map(k => personRow(k)).join('')}</ul>` : '<p class="empty">Aucun membre.</p>'}</section>
        <section class="card"><div class="card-head"><h3>${icon('star', 18)} Millionnaires</h3><span class="muted small">${mill.length}</span></div>
          ${mill.length ? `<ul class="people">${mill.map(k => personRow(k)).join('')}</ul>` : '<p class="empty">Aucun membre.</p>'}</section>
      </div>
      <section class="card"><h3 class="section-label">Règles du cercle</h3>
        <ul class="plain"><li>Ce qui se dit dans le cercle reste dans le cercle.</li><li>Les statuts sont attribués par le staff, preuves de fortune en jeu à l'appui.</li><li>Tout abus de statut (achat de faveurs HRP, pression sur les joueurs) entraîne son retrait.</li></ul></section>`;
  },
};

/* ---------- Réglages ---------- */
Pages.settings = {
  title: () => 'Réglages',
  render: () => {
    const me = App.me;
    const theme = localStorage.getItem('rpnet_theme') || 'auto';
    const notifState = !('Notification' in window) ? 'unsupported' : Notification.permission;
    return `<div class="page-head"><h1>Réglages.</h1></div>
    <div class="settings">
      <section class="card profile-card">${avatar(me, 64, App.key)}<div><h3>${esc(displayName(me))}</h3><span class="muted">@${esc(me.pseudo)} · membre depuis le ${fmtDate(me.createdAt || now())}</span></div></section>
      ${profileSettings()}
      <section class="card">
        <h3 class="section-label">Mot de passe</h3>
        ${App.needsPwChange ? `<div class="notice inline">${icon('alert', 18)}<span>Vous utilisez un mot de passe provisoire. Choisissez le vôtre.</span></div>` : ''}
        <form data-form="change-pw" class="form-stack">
          <div class="field"><label for="s-cur">Mot de passe actuel</label><input id="s-cur" name="current" type="password" autocomplete="current-password" required></div>
          <div class="row-2">
            <div class="field"><label for="s-new">Nouveau mot de passe</label><input id="s-new" name="pw" type="password" autocomplete="new-password" minlength="6" required></div>
            <div class="field"><label for="s-new2">Confirmation</label><input id="s-new2" name="pw2" type="password" autocomplete="new-password" minlength="6" required></div>
          </div>
          <p class="form-error"></p>
          <div><button class="btn btn-primary">Mettre à jour</button></div>
        </form>
      </section>
      <section class="card">
        <h3 class="section-label">Apparence</h3>
        <div class="segmented static">${[['auto', 'Automatique'], ['light', 'Clair'], ['dark', 'Sombre']].map(([v, l]) => `<button class="${theme === v ? 'on' : ''}" data-action="theme" data-theme="${v}">${l}</button>`).join('')}</div>
      </section>
      <section class="card">
        <h3 class="section-label">Notifications</h3>
        <div class="between"><p class="muted">Recevoir une notification du navigateur pour les nouveaux messages et les retraits de points, même quand l'onglet est en arrière-plan.</p>
        ${notifState === 'granted' ? '<span class="pill pill-ok">Activées</span>' : notifState === 'denied' ? '<span class="pill pill-danger">Bloquées</span>' : notifState === 'unsupported' ? '<span class="pill">Indisponible</span>' : '<button class="btn" data-action="enable-notifs">Activer</button>'}</div>
      </section>
      <section class="card">
        <h3 class="section-label">Sons</h3>
        <div class="between"><p class="muted">Petits sons quand on clique sur les boutons et à l'arrivée d'une notification.</p>
        <button class="btn" data-action="sfx-toggle">${Sfx.on() ? 'Couper les sons' : 'Activer les sons'}</button></div>
      </section>
      <section class="card"><button class="btn btn-danger-ghost" data-action="logout">${icon('logout', 16)} Se déconnecter</button></section>
    </div>`;
  },
};
