'use strict';
/* =========================================================================
 * Administration : demandes de carte d'identité, comptes, permis, données.
 * ========================================================================= */

const DATA_ROOTS = ['users', 'auth', 'presence', 'messages', 'convMeta', 'userConvs', 'reads', 'notifs', 'pointsLog', 'requests', 'promotions', 'casier', 'warns', 'notes', 'events', 'ideas', 'logs', 'config', 'applications', 'service', 'calls', 'wanted', 'reports', 'gallery', 'news', 'cases', 'bank', 'bankReq', 'bankLog', 'accounts', 'logins', 'radio', 'radioLive', 'properties', 'command', 'liaison'];

function pendingCounts() {
  const id = Object.values(App.idRequests || {}).filter(r => r.status === 'pending').length;
  const permis = Object.values(App.users).reduce((n, u) => n + Object.keys(u.licReq || {}).length, 0);
  return { id, permis };
}

Pages.admin = {
  title: () => 'Administration',
  render: () => {
    if (!isStaff(App.me)) return `<div class="card notice">${icon('lock')}<span>Accès réservé au staff.</span></div>`;
    const p = pendingCounts();
    const tab = App.ui.admTab;
    const tabs = [['demandes', 'Cartes d\'identité', p.id], ['comptes', 'Comptes', 0], ['permis', 'Permis', p.permis], ['stats', 'Statistiques', 0], ['journal', 'Journal', 0], ['modeles', 'Modèles Discord', 0], ['config', 'Accueil & Discord', 0], ['donnees', 'Données', 0]];
    const body = { demandes: admRequests, comptes: admAccounts, permis: admPermis, donnees: admData, stats: admStats, journal: admJournal, modeles: admModeles, config: admConfig }[tab] || admRequests;
    return `<div class="page-head between wrap"><div><p class="eyebrow">Staff</p><h1>Administration.</h1></div>
        <button class="btn btn-primary" data-action="adm-create">${icon('plus', 16)} Créer un compte</button></div>
      ${DB.mode === 'local' ? `<div class="card notice">${icon('alert')}<span><strong>Mode local</strong> — les données sont enregistrées uniquement dans ce navigateur. Configurez Firebase (voir README) pour que tous les joueurs partagent le même site.</span></div>` : ''}
      <div class="tabs">${tabs.map(([id, l, n]) => `<button class="tab ${tab === id ? 'active' : ''}" data-action="adm-tab" data-tab="${id}">${l}${n ? ` <em class="badge">${n}</em>` : ''}</button>`).join('')}</div>
      ${body()}`;
  },
};

function admRequests() {
  const all = Object.entries(App.idRequests || {}).map(([code, r]) => Object.assign({ code }, r)).sort((a, b) => b.ts - a.ts);
  const pending = all.filter(r => r.status === 'pending');
  const done = all.filter(r => r.status !== 'pending').slice(0, 25);
  const card = r => `<article class="card req">
    <div class="between wrap"><div><p class="eyebrow">${esc(r.code)} · ${ago(r.ts)}</p><h3>${esc(r.prenom)} ${esc(r.nom)}</h3></div>
    ${r.status === 'pending' ? `<div class="btn-row"><button class="btn btn-danger-ghost" data-action="req-reject" data-code="${esc(r.code)}">Refuser</button><button class="btn btn-primary" data-action="req-approve" data-code="${esc(r.code)}">${icon('check', 16)} Accepter</button></div>`
      : `<span class="pill ${r.status === 'approved' ? 'pill-ok' : 'pill-danger'}">${r.status === 'approved' ? 'Acceptée' : 'Refusée'}</span>`}</div>
    <dl class="kv cols">
      <dt>Pseudo Roblox</dt><dd>${esc(r.roblox)}</dd>
      <dt>Date de naissance</dt><dd>${fmtBirth(r.birth)}</dd>
      <dt>Métier voulu</dt><dd>${esc(r.metier)}</dd>
      <dt>Micro</dt><dd>${esc(r.micro)}</dd>
      ${r.reason ? `<dt>Motif du refus</dt><dd>${esc(r.reason)}</dd>` : ''}
      ${r.by ? `<dt>Traitée par</dt><dd>${esc(displayName(userOf(r.by)))}</dd>` : ''}
    </dl></article>`;
  return `${pending.length ? pending.map(card).join('') : '<div class="card"><p class="empty">Aucune demande en attente.</p></div>'}
    ${done.length ? `<h3 class="section-label">Historique</h3>${done.map(card).join('')}` : ''}`;
}

function admAccounts() {
  const q = (App.ui.admSearch || '').toLowerCase();
  const keys = Object.keys(App.users).filter(k => {
    const u = App.users[k];
    return !q || [u.pseudo, u.nom, u.prenom, ...(u.roles || [])].some(x => String(x || '').toLowerCase().includes(q));
  }).sort((a, b) => (isOnline(b) - isOnline(a)) || displayName(App.users[a]).localeCompare(displayName(App.users[b])));
  return `<div class="card">
    <div class="search big">${icon('search', 16)}<input id="adm-search" data-input="adm-search" placeholder="Rechercher un compte, un rôle…" value="${esc(App.ui.admSearch || '')}"></div>
    <div class="table">
      <div class="tr th"><span>Compte</span><span>Rôles</span><span>Statut</span><span></span></div>
      ${keys.map(k => {
        const u = App.users[k];
        return `<div class="tr">
          <span class="td-user">${avatar(u, 34, k)}<span><strong>${esc(displayName(u))}</strong><small>@${esc(u.pseudo)}${u.isAdmin ? ' · admin' : ''}${u.banned ? ' · <b class="danger-txt">banni</b>' : ''}</small></span></span>
          <span class="td-roles">${(u.roles || []).slice(0, 3).map(roleChip).join('')}${(u.roles || []).length > 3 ? `<span class="chip">+${u.roles.length - 3}</span>` : ''}</span>
          <span class="small ${isOnline(k) ? 'on-txt' : 'muted'}">${isOnline(k) ? '● En ligne' : ago(App.presence[k])}</span>
          <span class="td-actions">
            <button class="icon-btn" title="Modifier" data-action="adm-edit" data-key="${esc(k)}">${icon('edit', 17)}</button>
            <button class="icon-btn" title="Nouveau mot de passe" data-action="adm-reset" data-key="${esc(k)}">${icon('key', 17)}</button>
            ${k !== 'admin' && k !== App.key ? `<button class="icon-btn danger" title="Supprimer" data-action="adm-delete" data-key="${esc(k)}">${icon('trash', 17)}</button>` : ''}
          </span></div>`;
      }).join('') || '<p class="empty">Aucun compte.</p>'}
    </div></div>`;
}

function admPermis() {
  const reqs = [];
  Object.entries(App.users).forEach(([k, u]) => Object.entries(u.licReq || {}).forEach(([lic, ts]) => reqs.push({ k, u, lic, ts })));
  reqs.sort((a, b) => a.ts - b.ts);
  return `<div class="card">
    <div class="card-head"><h3>Demandes de permis</h3><span class="muted small">${reqs.length}</span></div>
    ${reqs.length ? `<ul class="people">${reqs.map(r => {
      const L = LICENSES.find(l => l.id === r.lic) || { name: r.lic };
      return `<li class="person static">${avatar(r.u, 36, r.k)}<div class="person-txt"><strong>${esc(displayName(r.u))} — ${esc(L.name)}</strong><span>Demandé ${ago(r.ts)} · ${r.u.points == null ? MAX_POINTS : r.u.points} points</span></div>
        <div class="btn-row"><button class="btn btn-sm btn-danger-ghost" data-action="lic-reject" data-key="${esc(r.k)}" data-lic="${esc(r.lic)}">Refuser</button><button class="btn btn-sm btn-primary" data-action="lic-approve" data-key="${esc(r.k)}" data-lic="${esc(r.lic)}">Accorder</button></div></li>`;
    }).join('')}</ul>` : '<p class="empty">Aucune demande en attente.</p>'}
  </div>
  <p class="muted small">Pour retirer ou restituer des points, utilisez le module « Contrôle routier » dans la page Permis.</p>`;
}

function admData() {
  const n = Object.keys(App.users).length;
  return `<div class="grid g-2">
    <section class="card"><h3 class="section-label">Stockage</h3>
      <dl class="kv"><dt>Mode</dt><dd>${DB.mode === 'firebase' ? '<span class="pill pill-ok">Firebase — multijoueur</span>' : '<span class="pill">Local — ce navigateur uniquement</span>'}</dd>
      <dt>Comptes</dt><dd>${n}</dd><dt>En ligne</dt><dd>${Object.keys(App.users).filter(isOnline).length}</dd></dl></section>
    <section class="card"><h3 class="section-label">Sauvegarde</h3>
      <p class="muted">Exportez toutes les données (comptes, messages, permis) dans un fichier JSON, ou importez-en un — par exemple pour passer du mode local à Firebase.</p>
      <div class="btn-row"><button class="btn" data-action="export">${icon('download', 16)} Exporter</button>
      <label class="btn">${icon('upload', 16)} Importer<input type="file" accept="application/json" id="import-file" hidden></label></div></section>
  </div>
  <section class="card"><h3 class="section-label">Annonce</h3>
    <form data-form="announce" class="form-stack"><div class="field"><label for="ann-text">Publier dans #annonces et notifier tout le monde</label><textarea id="ann-text" name="text" rows="3" maxlength="800" required placeholder="Ex : Redémarrage du serveur à 21 h."></textarea></div>
    <div><button class="btn btn-primary">Publier l'annonce</button></div></form></section>`;
}

/* ---------- Modales et actions d'administration ---------- */
function showPasswordModal(title, pseudo, pw, extra = '') {
  openModal(`<div class="success-ic">${icon('key', 26)}</div><h3 class="center">${esc(title)}</h3>
    <p class="muted center">Transmettez ces identifiants au joueur. Il pourra choisir son propre mot de passe dans les réglages.</p>
    <dl class="kv"><dt>Pseudo</dt><dd><strong>${esc(pseudo)}</strong></dd><dt>Mot de passe</dt><dd><span class="mono big-mono">${esc(pw)}</span></dd></dl>
    ${extra}
    <div class="modal-actions"><button class="btn" data-action="copy" data-text="${esc(`Pseudo : ${pseudo}\nMot de passe : ${pw}`)}">${icon('copy', 16)} Copier</button><button class="btn btn-primary" data-action="close-modal">Terminé</button></div>`);
}

function profileFromMetier(metier) {
  const m = METIERS.find(x => x.id === metier);
  const roles = ['Citoyen'];
  const grades = {};
  if (m) { roles.push(m.id); if (m.faction) grades[m.faction] = m.start; }
  return { roles, grades, metier: m ? m.id : '' };
}

const AdminActions = {
  'adm-tab': el => { App.ui.admTab = el.dataset.tab; scheduleRender(); },

  'adm-create': () => {
    openModal(`<h3>Créer un compte</h3><p class="muted">Le mot de passe est généré automatiquement.</p>
      <form data-form="adm-create" class="form-stack">
        <div class="field"><label for="c-pseudo">Pseudo (Roblox)</label><input id="c-pseudo" name="pseudo" required maxlength="20" autocapitalize="none" spellcheck="false"></div>
        <div class="row-2"><div class="field"><label for="c-prenom">Prénom RP</label><input id="c-prenom" name="prenom" maxlength="30"></div>
        <div class="field"><label for="c-nom">Nom RP</label><input id="c-nom" name="nom" maxlength="30"></div></div>
        <div class="field"><label for="c-metier">Métier</label><select id="c-metier" name="metier"><option value="">Citoyen</option>${METIERS.map(m => `<option value="${esc(m.id)}">${esc(m.label)}</option>`).join('')}</select></div>
        <p class="form-error"></p>
        <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Annuler</button><button class="btn btn-primary">Créer</button></div>
      </form>`);
  },

  'req-approve': async el => {
    const code = el.dataset.code;
    const r = await DB.get('requests/id/' + code);
    if (!r || r.status !== 'pending') return toast('Demande déjà traitée.');
    const p = profileFromMetier(r.metier);
    const { key, password } = await createAccount(r.roblox, Object.assign(p, {
      nom: r.nom, prenom: r.prenom, birth: r.birth, micro: r.micro, roblox: r.roblox, requestCode: code,
    }));
    await DB.update('requests/id/' + code, { status: 'approved', tempPassword: password, accountKey: key, by: App.key, doneTs: now() });
    await notify(key, 'Bienvenue à ' + CFG.city, 'Votre carte d\'identité a été délivrée. Pensez à personnaliser votre mot de passe dans les réglages.', '#/id');
    logAction(`Carte d'identité acceptée : ${r.prenom} ${r.nom} (@${r.roblox}), métier ${r.metier}.`);
    discord(TEMPLATES.bienvenue.make(`${r.prenom} ${r.nom}`, { extra: r.metier }));
    showPasswordModal('Compte créé', r.roblox, password, `<p class="muted small center">Le joueur peut aussi le récupérer lui-même avec son code de suivi <strong>${esc(code)}</strong>.</p>`);
  },

  'req-reject': el => {
    const code = el.dataset.code;
    openModal(`<h3>Refuser la demande</h3><form data-form="req-reject" data-code="${esc(code)}" class="form-stack">
      <div class="field"><label for="rej-reason">Motif (visible par le joueur)</label><input id="rej-reason" name="reason" maxlength="200" required placeholder="Ex : nom RP non réaliste"></div>
      <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Annuler</button><button class="btn btn-danger">Refuser</button></div></form>`);
  },

  'adm-edit': el => {
    const k = el.dataset.key, u = userOf(k);
    if (!u) return;
    const roles = u.roles || [];
    openModal(`<h3>${esc(displayName(u))} <span class="muted small">@${esc(u.pseudo)}</span></h3>
      <form data-form="adm-edit" data-key="${esc(k)}" class="form-stack">
        <div class="row-2"><div class="field"><label>Prénom RP</label><input name="prenom" value="${esc(u.prenom)}" maxlength="30"></div>
        <div class="field"><label>Nom RP</label><input name="nom" value="${esc(u.nom)}" maxlength="30"></div></div>
        <div class="row-3"><div class="field"><label>Naissance RP</label><input name="birth" type="date" value="${esc(u.birth)}"></div>
        <div class="field"><label>Métier</label><select name="metier"><option value="">Citoyen</option>${METIERS.map(m => `<option ${u.metier === m.id ? 'selected' : ''} value="${esc(m.id)}">${esc(m.label)}</option>`).join('')}</select></div>
        <div class="field"><label>Micro</label><select name="micro">${['', 'Oui', 'Non'].map(v => `<option ${u.micro === v ? 'selected' : ''}>${v}</option>`).join('')}</select></div></div>
        <h4 class="section-label">Grades</h4>
        <div class="row-2">${Object.entries(FACTIONS).map(([fid, f]) => `<div class="field"><label>${esc(f.short)}</label><select name="grade_${fid}"><option value="">—</option>${f.groups.map(g => `<optgroup label="${esc(g.name)}">${g.ranks.flatMap(rk => rk.alt ? [rk.n, rk.alt] : [rk.n]).map(n => `<option ${(u.grades || {})[fid] === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</optgroup>`).join('')}</select></div>`).join('')}</div>
        <h4 class="section-label">Rôles</h4>
        ${ROLE_GROUPS.map(g => `<div class="role-pick"><span class="muted small">${esc(g.name)}</span><div>${g.roles.map(([r, c]) => `<label class="pick"><input type="checkbox" name="roles" value="${esc(r)}" ${roles.includes(r) ? 'checked' : ''}><span><i class="role-dot" style="background:${c}"></i>${esc(r)}</span></label>`).join('')}</div></div>`).join('')}
        <h4 class="section-label">Permis et points</h4>
        <div class="between wrap"><div>${LICENSES.map(l => `<label class="pick"><input type="checkbox" name="lic" value="${l.id}" ${(u.licenses || {})[l.id] ? 'checked' : ''}><span>${l.id}</span></label>`).join('')}</div>
        <div class="field inline-field"><label>Points</label><input name="points" type="number" min="0" max="${MAX_POINTS}" value="${u.points == null ? MAX_POINTS : u.points}"></div></div>
        <h4 class="section-label">Compte</h4>
        <label class="check"><input type="checkbox" name="isAdmin" ${u.isAdmin ? 'checked' : ''} ${k === 'admin' ? 'disabled' : ''}><span>Administrateur (accès complet)</span></label>
        <label class="check"><input type="checkbox" name="banned" ${u.banned ? 'checked' : ''} ${k === 'admin' || k === App.key ? 'disabled' : ''}><span>Compte banni (connexion impossible)</span></label>
        <p class="form-error"></p>
        <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Annuler</button><button class="btn btn-primary">Enregistrer</button></div>
      </form>`, { wide: true });
  },

  'adm-reset': async el => {
    const k = el.dataset.key, u = userOf(k);
    if (!await confirmBox('Nouveau mot de passe', `Générer un nouveau mot de passe pour ${u.pseudo} ? L'ancien ne fonctionnera plus.`, 'Générer')) return;
    const pw = genPassword();
    await setPassword(k, pw, true);
    logAction(`Mot de passe réinitialisé pour @${u.pseudo}.`);
    showPasswordModal('Mot de passe réinitialisé', u.pseudo, pw);
  },

  'adm-delete': async el => {
    const k = el.dataset.key, u = userOf(k);
    if (!await confirmBox('Supprimer le compte', `Supprimer définitivement le compte de ${displayName(u)} (@${u.pseudo}) ? Cette action est irréversible.`, 'Supprimer', true)) return;
    const upd = {};
    ['users', 'auth', 'accounts', 'presence', 'notifs', 'userConvs', 'reads', 'pointsLog', 'casier', 'warns', 'notes', 'bank', 'bankLog', 'service'].forEach(p => { upd[p + '/' + k] = null; });
    const acc = await DB.get('accounts/' + k);
    if (acc && acc.uid) upd['logins/' + acc.uid] = null;
    const hla = await DB.get('hlAccess/' + k).catch(() => null);
    if (hla && hla.uid) { upd['logins/' + hla.uid] = null; upd['hlAccess/' + k] = null; }
    await DB.update('', upd);
    logAction(`Compte supprimé : ${displayName(u)} (@${u.pseudo}).`);
    toast('Compte supprimé.', 'ok');
  },

  'lic-approve': async el => {
    const { key, lic } = el.dataset;
    await DB.update('users/' + key, { ['licenses/' + lic]: { since: now(), by: App.key }, ['licReq/' + lic]: null });
    await notify(key, 'Permis accordé', `Votre ${(LICENSES.find(l => l.id === lic) || {}).name || lic} vous a été délivré.`, '#/permis');
    const L = (LICENSES.find(l => l.id === lic) || {}).name || lic;
    logAction(`${L} accordé à ${displayName(userOf(key))}.`);
    discord(TEMPLATES.permis.make(displayName(userOf(key)), { extra: L }));
    toast('Permis accordé.', 'ok');
  },
  'lic-reject': async el => {
    const { key, lic } = el.dataset;
    await DB.remove(`users/${key}/licReq/${lic}`);
    await notify(key, 'Demande de permis refusée', `Votre demande de ${(LICENSES.find(l => l.id === lic) || {}).name || lic} a été refusée. Rapprochez-vous du staff.`, '#/permis');
    logAction(`Demande de permis ${lic} refusée pour ${displayName(userOf(key))}.`);
    toast('Demande refusée.');
  },

  'export': async () => {
    const data = {};
    for (const k of DATA_ROOTS) { const v = await DB.get(k); if (v != null) data[k] = v; }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `rp-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
};

const AdminForms = {
  'adm-create': async f => {
    const d = Object.fromEntries(new FormData(f));
    const p = profileFromMetier(d.metier);
    const { password } = await createAccount(d.pseudo, Object.assign(p, { prenom: d.prenom.trim(), nom: d.nom.trim(), roblox: d.pseudo.trim() }));
    logAction(`Compte créé : @${d.pseudo.trim()}.`);
    showPasswordModal('Compte créé', d.pseudo.trim(), password);
  },
  'req-reject': async f => {
    const code = f.dataset.code;
    await DB.update('requests/id/' + code, { status: 'rejected', reason: f.reason.value.trim(), by: App.key, doneTs: now() });
    logAction(`Carte d'identité refusée (${code}) : ${f.reason.value.trim()}`);
    closeModal(); toast('Demande refusée.');
  },
  'adm-edit': async f => {
    const k = f.dataset.key;
    const fd = new FormData(f);
    const grades = {};
    Object.keys(FACTIONS).forEach(fid => { const g = fd.get('grade_' + fid); if (g) grades[fid] = g; });
    const u = userOf(k) || {};
    const lic = fd.getAll('lic');
    const licenses = {};
    lic.forEach(l => { licenses[l] = (u.licenses || {})[l] || { since: now(), by: App.key }; });
    const licReq = Object.assign({}, u.licReq || {});
    lic.forEach(l => delete licReq[l]);
    const points = Math.max(0, Math.min(MAX_POINTS, parseInt(fd.get('points'), 10) || 0));
    const upd = {
      prenom: fd.get('prenom').trim(), nom: fd.get('nom').trim(), birth: fd.get('birth'), metier: fd.get('metier'), micro: fd.get('micro'),
      grades, roles: fd.getAll('roles'), licenses, licReq, points,
    };
    if (k !== 'admin') upd.isAdmin = fd.get('isAdmin') === 'on' || upd.roles.some(r => STAFF_ROLES.includes(r));
    if (k !== 'admin' && k !== App.key) upd.banned = fd.get('banned') === 'on';
    if (points !== (u.points == null ? MAX_POINTS : u.points)) {
      await DB.push('pointsLog/' + k, { delta: points - (u.points == null ? MAX_POINTS : u.points), reason: 'Ajustement administratif', by: App.key, ts: now() });
    }
    await DB.update('users/' + k, upd);
    logAction(`Compte modifié : ${displayName(u)} (@${u.pseudo})${upd.banned && !u.banned ? ' — banni' : ''}.`);
    closeModal(); toast('Compte mis à jour.', 'ok');
  },
  'announce': async f => {
    const text = f.text.value.trim();
    if (!text) return;
    await sendMessage('ch_annonces', text);
    await Promise.all(Object.keys(App.users).filter(k => k !== App.key).map(k => notify(k, 'Nouvelle annonce', text.slice(0, 140), '#/messages/ch_annonces')));
    logAction('Annonce publiée.');
    discord(`📢 **Annonce** — ${text}`);
    f.reset(); toast('Annonce publiée.', 'ok');
  },
};
