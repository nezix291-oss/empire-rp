/* ---------- Mode admin et coffre des comptes ----------
 * Mode admin : bouton dans la barre du haut. Désactivé, un admin voit le site
 * comme un joueur normal (seulement ses branches et ses salons).
 * Coffre : liste des comptes et de leurs identifiants, réservée aux fondateurs
 * et co-fondateurs, mode admin activé. Les mots de passe choisis par les joueurs
 * sont chiffrés et ne peuvent pas être affichés : on voit le mot de passe
 * provisoire tant que le joueur ne l'a pas changé, et on peut en générer un nouveau. */

function adminButtons() {
  const me = App.me;
  if (!isAdminUser(me)) return '';
  const on = adminModeOn();
  return `${on ? `<a class="icon-btn vault-btn" href="#/coffre" title="Comptes des joueurs">${icon('key', 18)}</a>` : ''}
    <button class="admin-pill ${on ? 'on' : ''}" data-action="toggle-admin-mode" title="${on ? 'Désactiver' : 'Activer'} le mode admin">${icon('shield', 14)}<span>Admin</span><i></i></button>`;
}

Object.assign(Actions, {
  'toggle-admin-mode': () => {
    const on = !adminModeOn();
    try { localStorage.setItem(ADMIN_MODE_KEY, on ? '1' : '0'); } catch (e) { /* */ }
    if (!on && ['admin', 'coffre'].includes(route().page)) location.hash = '#/home';
    location.reload();
  },
  'vault-edit': el => { App.ui.vaultEdit = el.dataset.key || null; scheduleRender(); },
  'vault-show': el => {
    const s = App.ui.vaultShow = App.ui.vaultShow || {};
    s[el.dataset.key] = !s[el.dataset.key];
    scheduleRender();
  },
  'anote-del': async el => {
    if (!isStaff(App.me)) return;
    if (!await confirmBox('Supprimer la note', 'Supprimer cette note admin ?', 'Supprimer', true)) return;
    await DB.remove(`adminNotes/${el.dataset.key}/${el.dataset.id}`);
  },
});
Object.assign(Forms, {
  /* Mot de passe noté à la main : ne touche pas au vrai mot de passe du compte. */
  'vault-note': async f => {
    if (!isFounder(App.me) || !adminModeOn()) throw new Error('Réservé aux fondateurs, mode admin activé.');
    const k = f.dataset.key, note = f.note.value.trim();
    await DB.update('vault/' + k, note ? { note, noteBy: App.key, noteTs: now() } : { note: null, noteBy: null, noteTs: null });
    App.ui.vaultEdit = null;
    toast(note ? 'Enregistré (le mot de passe du compte ne change pas).' : 'Effacé.', 'ok');
  },
  /* Note admin sur un joueur : visible par tous les admins en mode admin. */
  'anote-add': async f => {
    if (!isStaff(App.me)) throw new Error('Activez le mode admin.');
    const text = f.text.value.trim(); if (!text) return;
    await DB.push('adminNotes/' + f.dataset.key, { text, by: App.key, ts: now() });
    f.text.value = '';
  },
});
Object.assign(Inputs, {
  'vault-search': el => { App.ui.vaultSearch = el.value; scheduleRender(); },
  'vault-filter': el => { App.ui.vaultFilter = el.value; scheduleRender(); },
});

Pages.coffre = {
  title: () => 'Comptes',
  render: () => {
    const me = App.me;
    if (!isStaff(me)) return `<div class="card notice">${icon('lock')}<span>Activez le mode admin pour voir les comptes.</span></div>`;
    const founder = isFounder(me);
    const vault = founder ? sub('vault') : { loaded: true, data: {} };
    const notes = sub('adminNotes');
    const q = (App.ui.vaultSearch || '').trim().toLowerCase();
    const filter = App.ui.vaultFilter || 'all';
    const show = App.ui.vaultShow || {};
    const allNotes = notes.data || {};
    const keys = Object.keys(App.users)
      .filter(k => !q || [k, App.users[k].pseudo, displayName(App.users[k])].some(x => String(x || '').toLowerCase().includes(q)))
      .filter(k => filter === 'all' || (filter === 'online' ? isOnline(k) : filter === 'notes' ? allNotes[k] : filter === 'admins' ? App.users[k].isAdmin : App.users[k].banned))
      .sort((a, b) => (isOnline(b) - isOnline(a)) || displayName(App.users[a]).localeCompare(displayName(App.users[b])));
    const pwOf = k => {
      const v = (vault.data || {})[k], u = App.users[k];
      if (v && v.pw) return { pw: v.pw, info: `Provisoire · ${fmtDate(v.ts)}` };
      if (v && v.note) return { pw: v.note, info: `Noté par ${displayName(userOf(v.noteBy))} · ${fmtDate(v.noteTs)}`, manual: true };
      const r = u.requestCode && (App.idRequests || {})[u.requestCode];
      if (u.mustChange && r && r.tempPassword) return { pw: r.tempPassword, info: 'Provisoire (carte d\'identité)' };
      return null;
    };
    const pwBlock = k => {
      if (!founder) return '';
      const p = pwOf(k);
      if (App.ui.vaultEdit === k) return `<div class="acct-row"><span class="acct-lbl">Mot de passe</span>
        <form data-form="vault-note" data-key="${esc(k)}" class="acct-edit"><input name="note" maxlength="100" value="${esc((p && p.manual && p.pw) || '')}" placeholder="Mot de passe du joueur" autocomplete="off" spellcheck="false" autofocus>
        <button class="btn btn-sm btn-primary">OK</button><button type="button" class="icon-btn sm" data-action="vault-edit" data-key="" title="Annuler">${icon('x', 14)}</button></form></div>`;
      return `<div class="acct-row"><span class="acct-lbl">Mot de passe</span>
        ${p ? `<span class="acct-val"><span class="mono">${show[k] ? esc(p.pw) : '••••••••'}</span>
          <button class="icon-btn sm" data-action="vault-show" data-key="${esc(k)}" title="${show[k] ? 'Masquer' : 'Afficher'}">${icon(show[k] ? 'lock' : 'key', 13)}</button>
          <button class="icon-btn sm" data-action="copy" data-text="${esc(p.pw)}" title="Copier">${icon('copy', 13)}</button>
          ${p.manual ? `<button class="icon-btn sm" data-action="vault-edit" data-key="${esc(k)}" title="Modifier">${icon('edit', 13)}</button>` : ''}</span>
          <small class="acct-info">${esc(p.info)}</small>`
        : `<button class="link-btn" data-action="vault-edit" data-key="${esc(k)}">${icon('edit', 13)} Noter</button>`}</div>`;
    };
    const card = k => {
      const u = App.users[k], on = isOnline(k);
      const list = Object.entries(allNotes[k] || {}).map(([id, n]) => Object.assign({ id }, n)).sort((a, b) => b.ts - a.ts);
      return `<article class="acct ${u.banned ? 'banned' : ''}">
        <header class="acct-head">${avatar(u, 40, k)}
          <div class="acct-name"><strong class="link-name" data-action="profile" data-key="${esc(k)}">${esc(displayName(u))}</strong><span>${esc(titleOf(u, me) || 'Citoyen')}</span></div>
          <span class="acct-status ${on ? 'on' : ''}">${on ? 'En ligne' : ago(App.presence[k])}</span></header>
        <div class="acct-tags">${u.isAdmin ? '<span class="tag">Admin</span>' : ''}${isFounder(u) ? '<span class="tag gold">Fondation</span>' : ''}${u.banned ? '<span class="tag red">Banni</span>' : ''}${u.mustChange ? '<span class="tag">Mot de passe provisoire</span>' : ''}</div>
        <div class="acct-rows">
          <div class="acct-row"><span class="acct-lbl">Identifiant</span><span class="acct-val"><span class="mono">${esc(u.pseudo || k)}</span><button class="icon-btn sm" data-action="copy" data-text="${esc(u.pseudo || k)}" title="Copier">${icon('copy', 13)}</button></span></div>
          ${pwBlock(k)}
          ${hlRow(k)}
        </div>
        <div class="acct-notes">
          <span class="acct-lbl">Notes admin${list.length ? ` · ${list.length}` : ''}</span>
          ${list.map(n => `<div class="anote"><p>${esc(n.text)}</p><span>${esc(displayName(userOf(n.by)))} · ${fmtDate(n.ts)}${n.by === App.key || founder ? `<button class="icon-btn sm" data-action="anote-del" data-key="${esc(k)}" data-id="${esc(n.id)}" title="Supprimer">${icon('x', 12)}</button>` : ''}</span></div>`).join('')}
          <form data-form="anote-add" data-key="${esc(k)}" class="anote-form"><input name="text" maxlength="300" placeholder="Ajouter une note…" autocomplete="off"><button class="icon-btn sm" title="Ajouter">${icon('send', 14)}</button></form>
        </div>
        ${k !== App.key ? `<footer class="acct-foot"><button class="btn btn-sm" data-action="adm-reset" data-key="${esc(k)}">${icon('key', 13)} Nouveau mot de passe</button></footer>` : ''}
      </article>`;
    };
    const F = [['all', 'Tous'], ['online', 'En ligne'], ['notes', 'Avec notes'], ['admins', 'Admins'], ['banned', 'Bannis']];
    return `<div class="page-head"><p class="eyebrow">${icon('key', 14)} Administration</p><h1>Comptes.</h1>
        <p class="lead">Identifiants et notes admin de chaque joueur.${founder ? ' Les mots de passe ne sont visibles que par la fondation : un mot de passe choisi par un joueur est chiffré, vous pouvez le noter ici à la main sans changer celui du compte.' : ''}</p></div>
      <div class="acct-bar">
        <input class="search-input" data-input="vault-search" value="${esc(App.ui.vaultSearch || '')}" placeholder="Rechercher un joueur…">
        <select class="search-input acct-filter" data-input="vault-filter">${F.map(([v, l]) => `<option value="${v}" ${filter === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
        <span class="muted small">${keys.length} compte${keys.length > 1 ? 's' : ''}</span>
        <button class="btn btn-sm" data-action="hl-codes-all">${icon('key', 14)} Codes H.L pour tous</button>
      </div>
      ${!vault.loaded || !notes.loaded ? '<div class="spinner"></div>' : keys.length ? `<div class="acct-grid">${keys.map(card).join('')}</div>` : '<div class="card"><p class="empty">Aucun compte.</p></div>'}`;
  },
};

/* Réglages : interrupteur du mode admin aussi accessible sur téléphone. */
(() => {
  const base = Pages.settings && Pages.settings.render;
  if (!base) return;
  Pages.settings.render = r => {
    const me = App.me;
    const card = isAdminUser(me) ? `<section class="card"><div class="between wrap"><div><h3>${icon('shield', 18)} Mode admin</h3>
      <p class="muted small">${adminModeOn() ? 'Activé : vous voyez tout le contenu et les outils d\'administration.' : 'Désactivé : vous voyez le site comme un joueur, seulement vos branches et vos salons.'}</p></div>
      ${adminButtons()}</div></section>` : '';
    return card + base(r);
  };
})();
