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
  return `${on && isFounder(me) ? `<a class="icon-btn vault-btn" href="#/coffre" title="Coffre des comptes">${icon('key', 18)}</a>` : ''}
    <button class="admin-pill ${on ? 'on' : ''}" data-action="toggle-admin-mode" title="${on ? 'Désactiver' : 'Activer'} le mode admin">${icon('shield', 14)}<span>Admin</span><i></i></button>`;
}

Object.assign(Actions, {
  'toggle-admin-mode': () => {
    const on = !adminModeOn();
    try { localStorage.setItem(ADMIN_MODE_KEY, on ? '1' : '0'); } catch (e) { /* */ }
    if (!on && ['admin', 'coffre'].includes(route().page)) location.hash = '#/home';
    location.reload();
  },
  'vault-show': el => {
    const s = App.ui.vaultShow = App.ui.vaultShow || {};
    s[el.dataset.key] = !s[el.dataset.key];
    scheduleRender();
  },
});
Object.assign(Inputs, { 'vault-search': el => { App.ui.vaultSearch = el.value; scheduleRender(); } });

Pages.coffre = {
  title: () => 'Coffre des comptes',
  render: () => {
    const me = App.me;
    if (!isFounder(me) || !adminModeOn()) return `<div class="card notice">${icon('lock')}<span>Réservé aux fondateurs et co-fondateurs, mode admin activé.</span></div>`;
    const vault = sub('vault');
    const q = (App.ui.vaultSearch || '').trim().toLowerCase();
    const show = App.ui.vaultShow || {};
    const keys = Object.keys(App.users)
      .filter(k => !q || [k, App.users[k].pseudo, displayName(App.users[k])].some(x => String(x || '').toLowerCase().includes(q)))
      .sort((a, b) => displayName(App.users[a]).localeCompare(displayName(App.users[b])));
    const pwOf = k => {
      const v = (vault.data || {})[k], u = App.users[k];
      if (v && v.pw) return { pw: v.pw, note: `Provisoire · ${fmtDate(v.ts)}` };
      const r = u.requestCode && (App.idRequests || {})[u.requestCode];
      if (u.mustChange && r && r.tempPassword) return { pw: r.tempPassword, note: 'Provisoire (carte d\'identité)' };
      return null;
    };
    const row = k => {
      const u = App.users[k], p = pwOf(k);
      return `<tr>
        <td><span class="td-user">${avatar(u, 32, k)}<span><strong>${esc(displayName(u))}</strong><small>${esc(titleOf(u, me) || 'Citoyen')}</small></span></span></td>
        <td><span class="mono">${esc(u.pseudo || k)}</span> <button class="icon-btn sm" data-action="copy" data-text="${esc(u.pseudo || k)}" title="Copier">${icon('copy', 14)}</button></td>
        <td>${p ? `<span class="mono">${show[k] ? esc(p.pw) : '••••••••'}</span>
            <button class="icon-btn sm" data-action="vault-show" data-key="${esc(k)}" title="${show[k] ? 'Masquer' : 'Afficher'}">${icon(show[k] ? 'lock' : 'key', 14)}</button>
            <button class="icon-btn sm" data-action="copy" data-text="${esc(p.pw)}" title="Copier">${icon('copy', 14)}</button>
            <small class="muted block">${esc(p.note)}</small>`
          : '<span class="muted small">Choisi par le joueur — chiffré, non visible</span>'}</td>
        <td class="small ${isOnline(k) ? 'on-txt' : 'muted'}">${isOnline(k) ? 'En ligne' : ago(App.presence[k])}</td>
        <td>${k !== App.key ? `<button class="btn btn-sm" data-action="adm-reset" data-key="${esc(k)}">Nouveau mot de passe</button>` : ''}</td>
      </tr>`;
    };
    return `<div class="page-head"><p class="eyebrow">${icon('key', 14)} Fondateurs</p><h1>Coffre des comptes.</h1>
        <p class="lead">Identifiants de connexion de tous les joueurs. Un mot de passe choisi par un joueur est chiffré : personne ne peut le lire, pas même les fondateurs. En cas d'oubli, générez-en un nouveau : il s'affichera ici jusqu'à ce que le joueur le change.</p></div>
      <section class="card">
        <div class="card-head"><h3>${icon('users', 18)} ${keys.length} compte${keys.length > 1 ? 's' : ''}</h3>
          <input class="search-input" data-input="vault-search" value="${esc(App.ui.vaultSearch || '')}" placeholder="Rechercher un joueur…"></div>
        ${!vault.loaded ? '<div class="spinner"></div>' : `<div class="table-wrap"><table class="cmd-table vault-table">
          <thead><tr><th>Joueur</th><th>Pseudo de connexion</th><th>Mot de passe</th><th>Vu</th><th></th></tr></thead>
          <tbody>${keys.map(row).join('')}</tbody></table></div>`}
      </section>`;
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
