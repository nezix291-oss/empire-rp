'use strict';
/* =========================================================================
 * Promotions, rétrogradations, recrutements et renvois.
 * Gérés par le staff, le chef métier de la branche ou son haut commandement.
 * L'historique n'est visible que par les membres de la branche (et les infiltrés).
 * ========================================================================= */

const PROMO_TYPES = {
  recrutement: { label: 'Recrutement', icon: 'plus', cls: 'pt-rec' },
  promotion: { label: 'Promotion', icon: 'up', cls: 'pt-up' },
  retrogradation: { label: 'Rétrogradation', icon: 'down', cls: 'pt-down' },
  renvoi: { label: 'Renvoi', icon: 'x', cls: 'pt-out' },
};
const branchLabel = f => (FACTIONS[f] ? (FACTIONS[f].tab || FACTIONS[f].short) : f);

Pages.promotions = {
  title: () => 'Promotions',
  render: () => {
    const me = App.me;
    const managed = Object.keys(FACTIONS).filter(f => canManage(me, f));
    const visible = Object.keys(FACTIONS).filter(f => canSeeBranch(me, f));
    const s = sub('promotions', { limit: 200 });
    const filter = App.ui.promoFilter && visible.includes(App.ui.promoFilter) ? App.ui.promoFilter : 'all';
    const entries = Object.values(s.data || {})
      .filter(e => visible.includes(e.faction) && (filter === 'all' || e.faction === filter))
      .sort((a, b) => b.ts - a.ts).slice(0, 80);

    return `<div class="page-head"><p class="eyebrow">Carrières</p><h1>Promotions.</h1>
      <p class="lead">Recrutements, promotions, rétrogradations et renvois de chaque branche. Chaque branche ne voit que ses propres mouvements.</p></div>
      ${managed.length ? promoForm(managed) : ''}
      ${visible.length ? `
      <div class="tabs tabs-wrap">
        <button class="tab ${filter === 'all' ? 'active' : ''}" data-action="promo-filter" data-f="all">Toutes</button>
        ${visible.map(f => `<button class="tab ${filter === f ? 'active' : ''}" data-action="promo-filter" data-f="${f}">${FACTIONS[f].secret ? icon('lock', 13) + ' ' : ''}${esc(branchLabel(f))}</button>`).join('')}
      </div>
      <section class="card">
        ${!s.loaded ? '<div class="spinner"></div>' : entries.length ? `<ul class="promo-list">${entries.map(promoRow).join('')}</ul>` : '<p class="empty">Aucun mouvement pour le moment.</p>'}
      </section>`
      : `<div class="card notice">${icon('lock')}<span>Vous ne faites partie d'aucune branche. Les promotions s'affichent ici dès que vous rejoignez un métier.</span></div>`}`;
  },
};

function promoForm(managed) {
  const me = App.me;
  const f = managed.includes(App.ui.promoBranch) ? App.ui.promoBranch : managed[0];
  const ceiling = manageCeiling(me, f);
  const users = Object.keys(App.users).filter(k => k !== App.key || isStaff(me))
    .sort((a, b) => displayName(App.users[a]).localeCompare(displayName(App.users[b])));
  const members = users.filter(k => (App.users[k].grades || {})[f])
    .filter(k => ceiling < 0 || rankIndex(f, App.users[k].grades[f]) > ceiling)
    .sort((a, b) => rankIndex(f, App.users[a].grades[f]) - rankIndex(f, App.users[b].grades[f]));
  const others = users.filter(k => !(App.users[k].grades || {})[f]);
  const ranks = rankList(f).filter(r => ceiling < 0 || r.i > ceiling);
  const F = FACTIONS[f];
  return `<section class="card promo-card">
    <div class="card-head"><h3>${icon('up', 18)} Nouveau mouvement</h3>${ceiling >= 0 ? `<span class="pill pill-neutral">Jusqu'au grade sous ${esc(me.grades[f])}</span>` : ''}</div>
    <form data-form="promo" class="form-stack">
      <div class="row-2">
        <div class="field"><label for="promo-branch">Branche</label>
          <select id="promo-branch" name="faction" data-input="promo-branch">${managed.map(x => `<option value="${x}" ${x === f ? 'selected' : ''}>${esc(branchLabel(x))} — ${esc(FACTIONS[x].name)}</option>`).join('')}</select></div>
        <div class="field"><label for="promo-user">Membre</label>
          <select id="promo-user" name="user" required>
            <option value="">Choisir…</option>
            ${members.length ? `<optgroup label="Membres ${esc(F.short)}">${members.map(k => `<option value="${esc(k)}">${esc(displayName(App.users[k]))} — ${esc(App.users[k].grades[f])}</option>`).join('')}</optgroup>` : ''}
            ${others.length ? `<optgroup label="Recruter un citoyen">${others.map(k => `<option value="${esc(k)}">${esc(displayName(App.users[k]))} (@${esc(App.users[k].pseudo)})</option>`).join('')}</optgroup>` : ''}
          </select></div>
      </div>
      <div class="row-2">
        <div class="field"><label for="promo-grade">Nouveau grade</label>
          <select id="promo-grade" name="grade" required>
            <option value="">Choisir…</option>
            ${F.groups.map((g, gi) => {
              const opts = ranks.filter(r => r.g === gi);
              return opts.length ? `<optgroup label="${esc(g.name)}">${opts.map(r => `<option value="${esc(r.n)}">${esc(r.n)}${r.alt ? ' (unité d\'élite)' : ''}</option>`).join('')}</optgroup>` : '';
            }).join('')}
            <option value="__renvoi">✕ Renvoyer de la branche</option>
          </select></div>
        <div class="field"><label for="promo-reason">Motif</label><input id="promo-reason" name="reason" maxlength="200" placeholder="Ex : excellent travail lors du braquage de la banque"></div>
      </div>
      <p class="form-error"></p>
      <div><button class="btn btn-primary">Valider le mouvement</button></div>
    </form>
  </section>`;
}

function promoRow(e) {
  const t = PROMO_TYPES[e.type] || PROMO_TYPES.promotion;
  const u = userOf(e.user), by = userOf(e.by);
  const change = e.type === 'recrutement' ? `Entre comme <strong>${esc(e.to)}</strong>`
    : e.type === 'renvoi' ? `Quitte la branche (était ${esc(e.from)})`
    : `${esc(e.from)} → <strong>${esc(e.to)}</strong>`;
  return `<li class="promo">
    <span class="promo-ic ${t.cls}">${icon(t.icon, 16)}</span>
    <div class="promo-body">
      <div class="between"><strong>${esc(displayName(u))}</strong><span class="pill">${esc(branchLabel(e.faction))}</span></div>
      <p><span class="promo-type ${t.cls}">${t.label}</span> · ${change}</p>
      ${e.reason ? `<p class="muted small">« ${esc(e.reason)} »</p>` : ''}
      <span class="promo-meta">${fmtDate(e.ts)} à ${fmtTime(e.ts)} · par ${esc(by ? displayName(by) : 'Staff')}</span>
    </div></li>`;
}

Object.assign(Actions, {
  'promo-filter': el => { App.ui.promoFilter = el.dataset.f; scheduleRender(); },
});
Object.assign(Inputs, {
  'promo-branch': el => { App.ui.promoBranch = el.value; scheduleRender(); },
});
Object.assign(Forms, {
  'promo': async f => {
    const fid = f.faction.value, k = f.user.value, reason = f.reason.value.trim();
    let to = f.grade.value;
    const F = FACTIONS[fid];
    if (!F || !canManage(App.me, fid)) throw new Error('Vous ne gérez pas cette branche.');
    const u = await DB.get('users/' + k);
    if (!u) throw new Error('Choisissez un membre.');
    if (k === App.key && !isStaff(App.me)) throw new Error('Vous ne pouvez pas modifier votre propre grade.');
    if (to === '__renvoi') to = '';
    const from = (u.grades || {})[fid] || '';
    if (!from && !to) throw new Error('Ce citoyen ne fait pas partie de la branche.');
    if (from === to) throw new Error('Le membre a déjà ce grade.');
    const ceiling = manageCeiling(App.me, fid);
    if (ceiling >= 0 && ((from && rankIndex(fid, from) <= ceiling) || (to && rankIndex(fid, to) <= ceiling)))
      throw new Error('Vous ne pouvez agir que sur les grades inférieurs au vôtre.');
    const type = !from ? 'recrutement' : !to ? 'renvoi' : rankIndex(fid, to) < rankIndex(fid, from) ? 'promotion'
      : rankIndex(fid, to) > rankIndex(fid, from) ? 'retrogradation' : 'promotion';

    let roles = (u.roles || []).slice();
    if (type === 'recrutement' && F.roles && F.roles[0] && !roles.includes(F.roles[0])) roles.push(F.roles[0]);
    if (type === 'renvoi') roles = roles.filter(r => !(F.roles || []).includes(r));
    await DB.update('users/' + k, { ['grades/' + fid]: to || null, roles });
    await DB.push('promotions', { faction: fid, user: k, from, to, type, reason, by: App.key, ts: now() });
    const txt = {
      recrutement: `Bienvenue : vous rejoignez ${branchLabel(fid)} au grade de ${to}.`,
      promotion: `Félicitations ! Vous êtes promu ${to} (${branchLabel(fid)}).`,
      retrogradation: `Vous êtes rétrogradé ${to} (${branchLabel(fid)}).`,
      renvoi: `Vous ne faites plus partie de ${branchLabel(fid)}.`,
    }[type];
    await notify(k, PROMO_TYPES[type].label, txt + (reason ? ` Motif : ${reason}` : ''), '#/promotions');
    logAction(`${PROMO_TYPES[type].label} : ${displayName(u)} (${branchLabel(fid)}) ${from || '—'} → ${to || '—'}.`);
    if (!F.secret) discord(TEMPLATES[type].make(displayName(u), { extra: type === 'recrutement' || type === 'renvoi' ? branchLabel(fid) : `${to} (${branchLabel(fid)})`, reason }));
    f.user.value = ''; f.grade.value = ''; f.reason.value = '';
    toast(`${PROMO_TYPES[type].label} enregistrée pour ${displayName(u)}.`, 'ok');
  },
});
