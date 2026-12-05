'use strict';
/* =========================================================================
 * Haut commandement : deux applis réservées au chef de chaque branche et aux
 * grades juste en dessous (voir HC_DEPTH dans data.js).
 *  - Commandement : panel de la branche (effectif, service, à traiter,
 *    mouvements récents, annonces de branche).
 *  - Liaison : messagerie entre hauts gradés (état-major de sa branche,
 *    un canal par branche partenaire, conseil de tous les chefs) avec des
 *    demandes de soutien officielles à accepter ou refuser.
 * Données : command/{branche}/annonces, liaison/c/conseil, liaison/i/{branche},
 *           liaison/p/{brancheA}/{brancheB} (A < B par ordre alphabétique).
 * ========================================================================= */

Object.assign(ICONS, {
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/><path d="M5 19h14"/>',
  antenna: '<path d="M12 12v9M8.5 21h7"/><circle cx="12" cy="10" r="2"/><path d="M7.8 5.8a6 6 0 0 0 0 8.4M16.2 5.8a6 6 0 0 1 0 8.4M5 3a10 10 0 0 0 0 14M19 3a10 10 0 0 1 0 14"/>',
  handshake: '<path d="m11 17 2 2a1.4 1.4 0 0 0 2-2"/><path d="m14 14 2.5 2.5a1.4 1.4 0 0 0 2-2L15 11l-1.5 1.5a2 2 0 0 1-2.8-2.8L13.5 7l1-1a3 3 0 0 1 3.5-.5L21 7v7l-2 1"/><path d="M3 7l3-1.5a3 3 0 0 1 3 .3L11 7M3 7v7l3.5 3.5a1.4 1.4 0 0 0 2-2"/>',
});

/* ---------- Qui fait partie du haut commandement ---------- */
/* Basé uniquement sur le grade (un « Chef métiers » doit aussi avoir son grade dans la branche). */
function isHighCommand(u, f) {
  if (!u || !FACTIONS[f]) return false;
  const g = (u.grades || {})[f];
  return !!g && rankIndex(f, g) < HC_DEPTH;
}
const myHCBranches = u => Object.keys(FACTIONS).filter(f => isHighCommand(u, f));
const isAnyHC = u => myHCBranches(u).length > 0;
/* Branches qui participent à la liaison (les branches secrètes restent à l'écart). */
const liaisonBranches = () => Object.keys(FACTIONS).filter(f => !FACTIONS[f].secret);
function hcMembers(f) {
  return Object.keys(App.users).filter(k => isHighCommand(App.users[k], f))
    .sort((a, b) => hcRank(App.users[a], f) - hcRank(App.users[b], f));
}
function hcRank(u, f) {
  const g = (u.grades || {})[f];
  if (g) return rankIndex(f, g);
  return FACTIONS[f].chef && hasRole(u, FACTIONS[f].chef) ? -1 : Infinity;
}
function hcTitle(u, f) {
  const g = (u.grades || {})[f];
  return g || (FACTIONS[f].chef && hasRole(u, FACTIONS[f].chef) ? FACTIONS[f].chef : '');
}
function branchMembers(f) {
  return Object.keys(App.users).filter(k => inBranch(App.users[k], f))
    .sort((a, b) => hcRank(App.users[a], f) - hcRank(App.users[b], f) || displayName(App.users[a]).localeCompare(displayName(App.users[b])));
}
/* Branche affichée : celle choisie, sinon la première commandée (le staff peut tout consulter). */
function cmdBranches(me) {
  const mine = myHCBranches(me);
  return isStaff(me) ? mine.concat(Object.keys(FACTIONS).filter(f => !mine.includes(f))) : mine;
}
const restricted = () => `<span class="pill pill-hc">${icon('lock', 12)} Accès restreint</span>`;
const noAccess = txt => `<div class="card notice">${icon('lock')}<span>${txt}</span></div>`;

/* =========================================================================
 * Appli Commandement
 * ========================================================================= */
Pages.commandement = {
  title: () => 'Commandement',
  render: () => {
    const me = App.me, list = cmdBranches(me);
    if (!list.length) return noAccess(`Réservé au chef de chaque branche et aux ${HC_DEPTH - 1} grades juste en dessous.`);
    const f = list.includes(App.ui.cmdBranch) ? App.ui.cmdBranch : list[0];
    const F = FACTIONS[f];
    const members = branchMembers(f);
    const duty = onDuty([f]);
    const online = members.filter(isOnline);
    const apps = typeof appsList === 'function' ? appsList().filter(a => a.faction === f && a.status === 'pending') : [];
    const promos = Object.values(sub('promotions', { limit: 200 }).data || {}).filter(e => e.faction === f).sort((a, b) => b.ts - a.ts).slice(0, 6);
    const reports = Object.values(sub('reports', { limit: 100 }).data || {}).filter(r => r.faction === f).sort((a, b) => b.ts - a.ts).slice(0, 5);
    const ann = sub(`command/${f}/annonces`, { limit: 20 });
    const anns = Object.entries(ann.data || {}).map(([id, a]) => Object.assign({ id }, a)).sort((a, b) => b.ts - a.ts);
    const hc = hcMembers(f);
    const mineTitle = hcTitle(me, f);

    return `<div class="page-head"><p class="eyebrow">${icon('crown', 14)} Haut commandement · ${esc(F.short)}</p>
        <h1>Commandement.</h1>
        <p class="lead">${esc(F.name)}${mineTitle ? ' — vous êtes ' + esc(mineTitle) : isStaff(me) ? ' — consultation staff' : ''}. ${restricted()}</p></div>
      ${list.length > 1 ? `<div class="tabs tabs-wrap">${list.map(x => `<button class="tab ${x === f ? 'active' : ''}" data-action="cmd-branch" data-f="${x}">${FACTIONS[x].secret ? icon('lock', 13) + ' ' : ''}${esc(branchLabel(x))}</button>`).join('')}</div>` : ''}

      <div class="cmd-stats">
        <div class="card stat"><span>Effectif</span><strong>${members.length}</strong></div>
        <div class="card stat"><span>En service</span><strong class="ok-txt">${duty.length}</strong></div>
        <div class="card stat"><span>En ligne</span><strong>${online.length}</strong></div>
        <a class="card stat" href="#/candidatures"><span>Candidatures</span><strong class="${apps.length ? 'warn-txt' : ''}">${apps.length}</strong></a>
      </div>

      <div class="grid g-2">
        <section class="card"><div class="card-head"><h3>${icon('crown', 18)} Haut commandement</h3><span class="muted small">${hc.length}</span></div>
          ${hc.length ? `<ul class="people">${hc.map(k => personRow(k, hcRank(App.users[k], f) <= 0 ? `<span class="pill pill-hc">${icon('crown', 12)} Chef</span>` : '')).join('')}</ul>` : '<p class="empty">Aucun haut gradé.</p>'}
          <div class="btn-row cmd-links"><a class="btn btn-sm" href="#/liaison">${icon('antenna', 15)} Ouvrir la liaison</a></div></section>
        <section class="card"><div class="card-head"><h3>${icon('alert', 18)} À traiter</h3></div>
          <ul class="cmd-todo">
            <li><a href="#/candidatures"><span>${icon('file', 16)} Candidatures en attente</span><strong>${apps.length}</strong></a></li>
            <li><a href="#/promotions" data-action="cmd-promote" data-f="${f}"><span>${icon('up', 16)} Promouvoir, recruter, renvoyer</span>${icon('chevron', 16)}</a></li>
            <li><a href="#/service"><span>${icon('siren', 16)} Appels en cours</span><strong>${Object.values(App.callsOpen || {}).length}</strong></a></li>
          </ul>
          ${reports.length ? `<h4 class="section-label">Derniers rapports de la branche</h4><ul class="history">${reports.map(r => `<li><div><strong>${esc(r.title)}${r.lieu ? ' — ' + esc(r.lieu) : ''}</strong><p>${esc(r.text)}</p><span>${fmtDate(r.ts)} à ${fmtTime(r.ts)} · ${esc(displayName(userOf(r.by)))}</span></div></li>`).join('')}</ul>` : '<p class="muted small">Aucun rapport récent.</p>'}
        </section>
      </div>

      <section class="card"><div class="card-head"><h3>${icon('users', 18)} Effectif</h3><span class="muted small">${members.length} membre${members.length > 1 ? 's' : ''}</span></div>
        ${members.length ? `<div class="table-wrap"><table class="cmd-table"><thead><tr><th>Membre</th><th>Grade</th><th>Service (semaine)</th><th>Statut</th></tr></thead><tbody>
          ${members.map(k => { const u = App.users[k], s = (App.service || {})[k]; return `<tr>
            <td><span class="cmd-who" data-action="profile" data-key="${esc(k)}">${avatar(u, 28, k)}<strong>${esc(displayName(u))}</strong></span></td>
            <td>${esc(hcTitle(u, f) || '—')}</td>
            <td>${s ? fmtDur(weekMs(s)) : '—'}</td>
            <td>${s && s.on ? '<span class="pill pill-ok">En service</span>' : isOnline(k) ? '<span class="pill">En ligne</span>' : `<span class="muted small">${ago(App.presence[k])}</span>`}</td></tr>`; }).join('')}
        </tbody></table></div>` : '<p class="empty">Personne dans la branche.</p>'}
      </section>

      <div class="grid g-2">
        <section class="card"><div class="card-head"><h3>${icon('bell', 18)} Annonce de branche</h3></div>
          <form data-form="cmd-annonce" data-f="${f}" class="form-stack">
            <div class="field"><label for="cmd-ann">Envoyée en notification à tous les membres ${esc(F.short)}</label>
              <textarea id="cmd-ann" name="text" rows="3" maxlength="600" required placeholder="Ex : Réunion obligatoire ce soir 21 h au poste."></textarea></div>
            <p class="form-error"></p><div><button class="btn btn-primary">Publier l'annonce</button></div></form>
          ${anns.length ? `<h4 class="section-label">Annonces précédentes</h4><ul class="history">${anns.slice(0, 6).map(a => `<li><div><p class="cmd-ann-txt">${esc(a.text)}</p><span>${fmtDate(a.ts)} à ${fmtTime(a.ts)} · ${esc(displayName(userOf(a.by)))}</span></div></li>`).join('')}</ul>` : ''}
        </section>
        <section class="card"><div class="card-head"><h3>${icon('trend', 18)} Mouvements récents</h3><a class="muted small" href="#/promotions">Tout voir</a></div>
          ${promos.length ? `<ul class="promo-list">${promos.map(promoRow).join('')}</ul>` : '<p class="empty">Aucun mouvement pour le moment.</p>'}</section>
      </div>`;
  },
};

/* =========================================================================
 * Appli Liaison
 * ========================================================================= */
const pairPath = (a, b) => { const [x, y] = [a, b].sort(); return `liaison/p/${x}/${y}`; };
/* Canaux accessibles : état-major de chaque branche commandée, un canal par branche partenaire, conseil. */
function liaisonChannels(me) {
  const staff = isStaff(me), mine = myHCBranches(me).filter(f => !FACTIONS[f].secret);
  const out = [];
  if (mine.length || staff) out.push({ id: 'conseil', path: 'liaison/c/conseil', name: 'Conseil des chefs', sub: 'Tous les hauts gradés', icon: 'crown' });
  myHCBranches(me).forEach(f => out.push({ id: 'i_' + f, path: 'liaison/i/' + f, name: `État-major ${FACTIONS[f].short}`, sub: 'Haut commandement de votre branche', icon: 'lock', branches: [f] }));
  const seen = new Set();
  mine.forEach(f => liaisonBranches().filter(g => g !== f).forEach(g => {
    const [x, y] = [f, g].sort(), id = `p_${x}_${y}`;
    if (seen.has(id)) return; seen.add(id);
    out.push({ id, path: pairPath(f, g), name: `${FACTIONS[f].short} ↔ ${FACTIONS[g].short}`, sub: FACTIONS[g].name, icon: 'handshake', branches: [x, y], mine: f, other: g });
  }));
  return out;
}
const liaisonRead = id => { try { return +(localStorage.getItem('rpnet_lia_' + App.key + '_' + id) || 0); } catch (e) { return 0; } };
const liaisonMarkRead = (id, ts) => { try { if (ts > liaisonRead(id)) localStorage.setItem('rpnet_lia_' + App.key + '_' + id, String(ts)); } catch (e) { /* */ } };

Pages.liaison = {
  title: () => 'Liaison',
  render: r => {
    const me = App.me, chans = liaisonChannels(me);
    if (!chans.length) return noAccess(`La liaison entre branches est réservée au chef de chaque branche et aux ${HC_DEPTH - 1} grades juste en dessous.`);
    const q = (App.ui.liaSearch || '').toLowerCase();
    const cur = chans.find(c => c.id === r.arg) || null;
    const rows = chans.filter(c => !q || (c.name + ' ' + c.sub).toLowerCase().includes(q)).map(c => {
      const last = Object.values(sub(c.path, { limit: 1 }).data || {})[0];
      const unread = last && last.from !== App.key && last.ts > liaisonRead(c.id) && (!cur || cur.id !== c.id);
      return `<a class="conv ${cur && cur.id === c.id ? 'active' : ''} ${unread ? 'unread' : ''}" href="#/liaison/${esc(c.id)}"><span class="conv-ic">${icon(c.icon, 18)}</span>
        <div class="conv-txt"><div class="between"><strong>${esc(c.name)}</strong><span class="conv-time">${last ? shortTime(last.ts) : ''}</span></div>
        <p>${last ? esc((last.kind === 'soutien' ? 'Demande de soutien : ' : (last.from === App.key ? 'Vous : ' : displayName(userOf(last.from)).split(' ')[0] + ' : ')) + last.text) : esc(c.sub)}</p></div>${unread ? '<i class="unread-dot"></i>' : ''}</a>`;
    }).join('');
    const list = `<div class="conv-top"><div class="search">${icon('search', 16)}<input id="lia-search" data-input="lia-search" placeholder="Rechercher une branche" value="${esc(App.ui.liaSearch || '')}"></div></div>
      <div class="conv-scroll" data-keep-scroll="lia">${rows || '<p class="empty small">Aucun canal.</p>'}</div>`;

    let chat;
    if (!cur) {
      chat = `<div class="chat-empty">${icon('antenna', 42)}<h3>Liaison</h3><p class="muted">Canal confidentiel entre hauts gradés. Choisissez une branche pour coordonner une opération ou demander du soutien.</p></div>`;
    } else {
      const s = sub(cur.path, { limit: 150 });
      const msgs = Object.entries(s.data || {}).map(([id, m]) => Object.assign({ id }, m)).sort((a, b) => a.ts - b.ts);
      if (msgs.length) liaisonMarkRead(cur.id, msgs[msgs.length - 1].ts);
      const who = cur.id === 'conseil' ? Object.keys(App.users).filter(k => isAnyHC(App.users[k])) : Object.keys(App.users).filter(k => (cur.branches || []).some(f => isHighCommand(App.users[k], f)));
      chat = `<header class="chat-head"><a class="icon-btn back-btn" href="#/liaison">${icon('back')}</a><span class="conv-ic">${icon(cur.icon, 18)}</span>
          <div><strong>${esc(cur.name)}</strong><span>${who.length} haut${who.length > 1 ? 's' : ''} gradé${who.length > 1 ? 's' : ''} · ${who.filter(isOnline).length} en ligne</span></div>
          <span class="pill pill-hc lia-lock">${icon('lock', 12)} Confidentiel</span></header>
        <div class="chat-scroll" id="chat-scroll">
          ${!s.loaded ? '<div class="spinner"></div>' : msgs.length ? liaisonMessages(msgs, cur) : '<p class="empty">Aucun message sur ce canal. Lancez la coordination !</p>'}
        </div>
        <form class="composer" data-form="lia-send" data-c="${esc(cur.id)}">
          ${cur.other ? `<button type="button" class="icon-btn lia-req" data-action="lia-soutien" data-c="${esc(cur.id)}" title="Demande de soutien officielle" aria-label="Demande de soutien officielle">${icon('handshake', 18)}</button>` : ''}
          <input id="lia-input" name="text" autocomplete="off" maxlength="1000" placeholder="Message à ${esc(cur.name)}" aria-label="Message">
          <button class="send-btn" title="Envoyer" aria-label="Envoyer">${icon('send', 18)}</button></form>`;
    }
    return `<div class="msg-layout lia-layout ${cur ? 'has-chat' : ''}"><aside class="conv-list">${list}</aside><section class="chat">${chat}</section></div>`;
  },
  full: true,
};

function liaisonMessages(msgs, cur) {
  let out = '', prev = null, lastDay = '';
  const staff = isStaff(App.me);
  for (const m of msgs) {
    const day = new Date(m.ts).toDateString();
    if (day !== lastDay) { out += `<div class="day-sep"><span>${fmtDay(m.ts)}</span></div>`; lastDay = day; prev = null; }
    const mine = m.from === App.key, u = userOf(m.from);
    const grouped = prev && prev.from === m.from && m.ts - prev.ts < 5 * 60000 && m.kind !== 'soutien' && prev.kind !== 'soutien';
    const tag = m.branch && FACTIONS[m.branch] ? `${hcTitle(u || {}, m.branch) || ''} · ${FACTIONS[m.branch].short}` : titleOf(u, App.me);
    const body = m.kind === 'soutien' ? soutienCard(m, cur) : `<div class="bubble" title="${fmtTime(m.ts)}">${esc(m.text)}</div>`;
    out += `<div class="msg ${mine ? 'mine' : 'theirs'} ${grouped ? 'grouped' : ''} ${m.kind === 'soutien' ? 'msg-wide' : ''}">
      ${!mine ? `<div class="msg-av">${grouped ? '' : avatar(u, 30, m.from)}</div>` : ''}
      <div class="msg-body">
        ${!mine && !grouped ? `<div class="msg-name"><strong class="link-name" data-action="profile" data-key="${esc(m.from)}">${esc(displayName(u))}</strong><span>${esc(tag)}</span></div>` : ''}
        ${body}
      </div>
      ${(mine || staff) ? `<button class="msg-del" data-action="lia-del" data-c="${esc(cur.id)}" data-id="${esc(m.id)}" title="Supprimer">${icon('trash', 14)}</button>` : ''}
      <span class="msg-time">${fmtTime(m.ts)}</span></div>`;
    prev = m;
  }
  return out;
}
const SOUTIEN_STATUS = { pending: ['En attente de réponse', ''], ok: ['Acceptée', 'pill-ok'], no: ['Refusée', 'pill-danger'] };
function soutienCard(m, cur) {
  const st = SOUTIEN_STATUS[m.status] || SOUTIEN_STATUS.pending;
  const target = m.to && FACTIONS[m.to] ? m.to : null;
  const canAnswer = m.status === 'pending' && target && (isHighCommand(App.me, target) || isStaff(App.me)) && m.from !== App.key;
  return `<div class="soutien">
    <div class="between"><strong>${icon('handshake', 16)} Demande de soutien${m.branch && target ? ` · ${esc(FACTIONS[m.branch].short)} → ${esc(FACTIONS[target].short)}` : ''}</strong><span class="pill ${st[1]}">${st[0]}</span></div>
    <p>${esc(m.text)}</p>
    ${m.lieu || m.quand ? `<p class="muted small soutien-where">${m.lieu ? icon('target', 13) + ' ' + esc(m.lieu) : ''}${m.lieu && m.quand ? ' · ' : ''}${m.quand ? esc(m.quand) : ''}</p>` : ''}
    ${m.answer ? `<p class="muted small">Réponse de ${esc(displayName(userOf(m.answerBy)))} : « ${esc(m.answer)} »</p>` : m.status !== 'pending' && m.answerBy ? `<p class="muted small">Par ${esc(displayName(userOf(m.answerBy)))}</p>` : ''}
    ${canAnswer ? `<div class="btn-row"><button class="btn btn-sm btn-primary" data-action="lia-answer" data-v="ok" data-c="${esc(cur.id)}" data-id="${esc(m.id)}">Accepter</button><button class="btn btn-sm" data-action="lia-answer" data-v="no" data-c="${esc(cur.id)}" data-id="${esc(m.id)}">Refuser</button></div>` : ''}
  </div>`;
}

/* Notifie les hauts gradés d'une branche (sauf soi). */
function notifyHC(f, title, text, link) {
  return Promise.all(hcMembers(f).filter(k => k !== App.key).map(k => notify(k, title, text, link)));
}
function liaisonFor(id) { return liaisonChannels(App.me).find(c => c.id === id) || null; }
/* Branche au nom de laquelle on parle dans ce canal. */
function speakingBranch(c) {
  if (c.mine) return c.mine;
  if (c.branches) return c.branches[0];
  return myHCBranches(App.me).filter(f => !FACTIONS[f].secret)[0] || '';
}

Object.assign(Actions, {
  'cmd-branch': el => { App.ui.cmdBranch = el.dataset.f; scheduleRender(); },
  'cmd-promote': el => { App.ui.promoBranch = el.dataset.f; go('#/promotions'); },
  'lia-del': async el => {
    const c = liaisonFor(el.dataset.c); if (!c) return;
    if (!await confirmBox('Supprimer le message', 'Le message disparaîtra pour tout le monde.', 'Supprimer', true)) return;
    await DB.remove(`${c.path}/${el.dataset.id}`);
  },
  'lia-soutien': el => {
    const c = liaisonFor(el.dataset.c); if (!c || !c.other) return;
    openModal(`<h3>${icon('handshake', 18)} Demande de soutien</h3>
      <p class="muted">Envoyée aux hauts gradés ${esc(FACTIONS[c.other].short)}, qui peuvent l'accepter ou la refuser.</p>
      <form data-form="lia-soutien" data-c="${esc(c.id)}" class="form-stack">
        <div class="field"><label for="ls-text">Besoin</label><textarea id="ls-text" name="text" rows="3" maxlength="400" required placeholder="Ex : 1 camion et 1 ambulance en attente pour l'assaut."></textarea></div>
        <div class="row-2"><div class="field"><label for="ls-lieu">Lieu</label><input id="ls-lieu" name="lieu" maxlength="60" placeholder="Quai 4"></div>
        <div class="field"><label for="ls-quand">Quand</label><input id="ls-quand" name="quand" maxlength="40" placeholder="Ce soir 22 h"></div></div>
        <p class="form-error"></p>
        <div class="modal-actions"><button type="button" class="btn" data-action="close-modal">Annuler</button><button class="btn btn-primary">Envoyer la demande</button></div>
      </form>`);
  },
  'lia-answer': async el => {
    const c = liaisonFor(el.dataset.c); if (!c) return;
    const path = `${c.path}/${el.dataset.id}`;
    const m = await DB.get(path);
    if (!m || m.status !== 'pending') return;
    const ok = el.dataset.v === 'ok';
    await DB.update(path, { status: ok ? 'ok' : 'no', answerBy: App.key, answerTs: now() });
    await notifyHC(m.branch, `Soutien ${ok ? 'accepté' : 'refusé'} · ${FACTIONS[m.to].short}`, `${FACTIONS[m.to].short} a ${ok ? 'accepté' : 'refusé'} votre demande : ${m.text}`, '#/liaison/' + c.id);
    toast(`Demande ${ok ? 'acceptée' : 'refusée'}.`, 'ok');
  },
});
Object.assign(Inputs, {
  'lia-search': el => { App.ui.liaSearch = el.value; scheduleRender(); },
});
Object.assign(Forms, {
  'cmd-annonce': async f => {
    const fid = f.dataset.f, text = f.text.value.trim();
    if (!FACTIONS[fid] || !(isHighCommand(App.me, fid) || isStaff(App.me))) throw new Error('Vous ne commandez pas cette branche.');
    if (!text) throw new Error('Écrivez l\'annonce.');
    await DB.push(`command/${fid}/annonces`, { text, by: App.key, ts: now() });
    const title = `Annonce ${FACTIONS[fid].short}`;
    await Promise.all(branchMembers(fid).filter(k => k !== App.key).map(k => notify(k, title, text, '')));
    logAction(`Annonce de branche (${branchLabel(fid)}).`);
    f.text.value = '';
    toast('Annonce envoyée à toute la branche.', 'ok');
  },
  'lia-send': async f => {
    const c = liaisonFor(f.dataset.c); if (!c) throw new Error('Canal inaccessible.');
    const text = f.text.value.trim(); if (!text) return;
    f.text.value = '';
    await DB.push(c.path, { from: App.key, text, ts: now(), branch: speakingBranch(c) });
  },
  'lia-soutien': async f => {
    const c = liaisonFor(f.dataset.c); if (!c || !c.other) throw new Error('Canal inaccessible.');
    const text = f.text.value.trim(); if (!text) throw new Error('Décrivez votre besoin.');
    const m = { from: App.key, kind: 'soutien', status: 'pending', text, lieu: f.lieu.value.trim(), quand: f.quand.value.trim(), branch: c.mine, to: c.other, ts: now() };
    await DB.push(c.path, m);
    await notifyHC(c.other, `Demande de soutien ${FACTIONS[c.mine].short}`, text, '#/liaison/' + c.id);
    closeModal();
    toast(`Demande envoyée au haut commandement ${FACTIONS[c.other].short}.`, 'ok');
  },
});
