'use strict';
/* =========================================================================
 * Candidatures de haut gradé.
 * Un joueur passe le questionnaire d'une branche ; son score propose un grade
 * (à partir des officiers, jamais le haut commandement). Le haut commandement
 * de la branche est notifié et accepte (en choisissant le grade) ou refuse.
 * ========================================================================= */

/* Questions communes (règlement + commandement). La première réponse est la bonne. */
const APPLY_COMMON = [
  { q: 'Trois braqueurs armés vous mettent en joue. Vous :', a: ['Levez les mains et obéissez', 'Sortez votre arme', 'Partez en courant en les insultant', 'Ignorez la scène'] },
  { q: 'Après votre mort RP, vous devez :', a: ['Oublier la scène et ne pas y revenir pendant 15 minutes', 'Revenir vous venger', 'Retourner sur place immédiatement', 'Raconter tout sur Discord'] },
  { q: 'Un ami vous dit sur Discord où se cache un suspect. En RP, vous :', a: ['N\'utilisez pas cette information', 'Foncez l\'arrêter', 'Prévenez toute votre branche', 'Le dites à la radio'] },
  { q: 'Vous êtes touché par balle au bras. Vous :', a: ['Jouez la blessure et demandez les EMS', 'Continuez à courir normalement', 'Vous déconnectez', 'Reprenez le volant comme si de rien n\'était'] },
  { q: 'Lequel de ces comportements est du powergaming ?', a: ['Menotter quelqu\'un sans lui laisser le temps de réagir', 'Négocier avec un braqueur', 'Appeler les secours', 'Demander ses papiers à un suspect'] },
  { q: 'Dans une zone sûre (hôpital, commissariat), un braquage est :', a: ['Interdit', 'Autorisé la nuit', 'Autorisé avec 2 policiers en ligne', 'Autorisé pour les H.L'] },
  { q: 'Un de vos subordonnés commet une faute grave. Vous :', a: ['Enquêtez, écoutez sa version puis sanctionnez à la mesure', 'Le renvoyez sans l\'écouter', 'Ignorez la faute', 'L\'humiliez devant toute la branche'] },
  { q: 'Deux membres de votre branche se disputent en HRP sur Discord. Vous :', a: ['Les séparez et transmettez au staff si besoin', 'Prenez parti publiquement', 'Les sanctionnez en RP', 'Les laissez faire'] },
];
const APPLY_BRANCH = {
  nypd: [
    { q: 'Un suspect lève les mains après une course-poursuite. Vous :', a: ['Le menottez et lui lisez ses droits', 'Tirez par précaution', 'Le laissez partir', 'Le frappez'] },
    { q: 'Combien de policiers minimum doivent être en ligne pour un braquage de banque ?', a: ['6', '2', '4', 'Aucun'] },
    { q: 'Lors d\'un contrôle routier, la première étape est :', a: ['Se présenter et demander les papiers', 'Fouiller le véhicule', 'Saisir le véhicule', 'Retirer des points directement'] },
    { q: 'Pendant une prise d\'otages, votre priorité est :', a: ['La sécurité des otages et la négociation', 'L\'assaut immédiat', 'Arrêter le plus de braqueurs possible', 'Attendre sans rien faire'] },
  ],
  ems: [
    { q: 'Sur un accident avec plusieurs blessés, vous soignez d\'abord :', a: ['Le blessé le plus grave', 'Le premier arrivé', 'Votre ami', 'Le moins blessé'] },
    { q: 'Une fusillade est en cours. Vous :', a: ['Attendez que la police sécurise la zone avant d\'intervenir', 'Foncez au milieu des tirs', 'Partez', 'Ramassez les armes'] },
    { q: 'Un hors-la-loi blessé demande des soins. Vous :', a: ['Le soignez : les secours sont neutres', 'Refusez', 'Partez en appelant la police', 'Le livrez à la police sans le soigner'] },
    { q: 'Un immeuble prend feu. La première action est :', a: ['Sécuriser le périmètre et évacuer', 'Entrer seul sans équipement', 'Filmer la scène', 'Attendre qu\'il s\'éteigne'] },
  ],
  gdc: [
    { q: 'Votre client est menacé par un individu armé. Votre priorité :', a: ['Mettre le client à l\'abri', 'Poursuivre l\'agresseur', 'Négocier en laissant le client seul', 'Appeler un taxi'] },
    { q: 'Avant une escorte, il faut :', a: ['Repérer l\'itinéraire et les points sensibles', 'Improviser', 'Prévenir les H.L', 'Rien de particulier'] },
    { q: 'Un garde du corps peut-il arrêter un suspect ?', a: ['Non : il protège et laisse la police intervenir', 'Oui, comme un policier', 'Oui, et le juger', 'Seulement la nuit'] },
    { q: 'Pendant une escorte, un véhicule suspect suit le convoi. Vous :', a: ['Changez d\'itinéraire et prévenez l\'équipe', 'Freinez brutalement', 'Tirez sur le véhicule', 'Ignorez'] },
  ],
  gf: [
    { q: 'À un passage de frontière, vous vérifiez d\'abord :', a: ['L\'identité et les papiers du véhicule', 'La musique de la voiture', 'Rien', 'Le compte bancaire'] },
    { q: 'Vous trouvez de la contrebande dans un coffre. Vous :', a: ['Saisissez la marchandise et interpellez le conducteur', 'Gardez une part', 'Laissez passer', 'Détruisez la voiture'] },
    { q: 'Un véhicule force le barrage. Vous :', a: ['Donnez l\'alerte radio et prévenez le NYPD', 'Tirez sur la foule', 'Abandonnez le poste', 'Le laissez filer sans rien dire'] },
    { q: 'Un conducteur sans permis veut passer. Vous :', a: ['Le verbalisez et l\'empêchez de conduire', 'Le laissez passer', 'Lui vendez un permis', 'Lui retirez 12 points'] },
  ],
  hl: [
    { q: 'Avant un braquage, l\'organisation doit :', a: ['Préparer le plan, les rôles et la fuite', 'Foncer sans plan', 'Prévenir la police sur Discord', 'Braquer seule'] },
    { q: 'Un membre de l\'organisation est arrêté. Vous :', a: ['Restez RP : avocat, négociation ou évasion préparée', 'Tirez sur des policiers au hasard', 'Le dénoncez', 'Insultez le staff'] },
    { q: 'Combien d\'otages au maximum lors d\'une prise d\'otages ?', a: ['3', '10', 'Illimité', '1 seul'] },
    { q: 'Un rival vous provoque. Le tuer sans scène RP est :', a: ['Du freekill, interdit', 'Autorisé', 'Conseillé', 'Une bonne stratégie'] },
  ],
  fear: [
    { q: 'Le F.E.A.R intervient sur une affaire du NYPD. Vous :', a: ['Coordonnez avec le NYPD selon les procédures', 'Prenez le commandement de force', 'Sanctionnez les policiers', 'Ignorez le NYPD'] },
    { q: 'Une opération fédérale nécessite :', a: ['Un mandat et un plan validé par l\'État-Major', 'Rien', 'L\'accord des H.L', 'Une annonce publique avant'] },
    { q: 'Une information confidentielle de l\'agence fuite. Vous :', a: ['Ouvrez une enquête interne discrète', 'Accusez quelqu\'un au hasard', 'Publiez l\'information', 'Dissolvez l\'agence'] },
    { q: 'Face à un suspect armé retranché, vous :', a: ['Sécurisez le périmètre et négociez avant l\'assaut', 'Entrez seul', 'Partez', 'Tirez à travers les murs'] },
  ],
};
const APPLY_OPEN = [
  ['motivation', 'Pourquoi voulez-vous rejoindre cette branche en tant que haut gradé ?'],
  ['parcours', 'Quel est votre parcours sur le serveur (métiers, grades, commandement) ?'],
  ['dispo', 'Quelles sont vos disponibilités (jours et horaires) ?'],
];
const APPLY_COOLDOWN = 24 * 3600000;
const APPLY_STATUS = { pending: ['En attente', 'pill-neutral'], accepted: ['Acceptée', 'pill-ok'], refused: ['Refusée', 'pill-danger'] };

const applyBranches = () => Object.keys(APPLY_BRANCH).filter(f => FACTIONS[f]);
/* Grades accessibles par candidature : du 2e groupe à l'avant-dernier (officiers → commandement), du plus bas au plus haut. */
const APPLY_FROM = { nypd: 'Sergent', hl: 'Aspirant' };  // premier grade d'officier quand il n'est pas au début d'un groupe
const APPLY_TO = { fear: 'Lieutenant-Colonel', nypd: 'Deputy Commissioner' };
/* Grades à places limitées : une fois pleins, ils ne sont plus proposés par candidature. */
const RANK_SEATS = { nypd: { 'Deputy Commissioner': 1, 'First Deputy Commissioner': 2, 'Chief Of Department': 2, 'Bureau Chief': 2 } };
function seatsLeft(f, name) {
  const max = (RANK_SEATS[f] || {})[name];
  if (max == null) return Infinity;
  const i = rankIndex(f, name);
  return max - Object.values(App.users || {}).filter(u => u && rankIndex(f, (u.grades || {})[f]) === i).length;
}  // plus haut grade possible par candidature (sinon : sous le premier groupe)
function applyRanks(f) {
  const n = FACTIONS[f].groups.length;
  const low = APPLY_FROM[f] ? rankIndex(f, APPLY_FROM[f]) : null;
  const top = APPLY_TO[f] ? rankIndex(f, APPLY_TO[f]) : null;
  return rankList(f).filter(r => !r.alt && (top != null ? r.i >= top : r.g >= 1) && (low != null ? r.i <= low : r.g <= n - 2))
    .filter(r => seatsLeft(f, r.n) > 0)
    .sort((a, b) => b.i - a.i).map(r => r.n);
}
function suggestGrade(f, pct) {
  const list = applyRanks(f);
  if (pct < .5 || !list.length) return '';
  return list[Math.min(list.length - 1, Math.floor(((pct - .5) / .5) * list.length))];
}
function branchManagers(f) {
  const m = Object.keys(App.users).filter(k => !isStaff(App.users[k]) && canManage(App.users[k], f));
  return m.length ? m : Object.keys(App.users).filter(k => isStaff(App.users[k]));
}
function appsList() { return Object.entries(App.applications || {}).map(([id, a]) => Object.assign({ id }, a)); }
function pendingAppsForMe() { return appsList().filter(a => a.status === 'pending' && canManage(App.me, a.faction) && a.user !== App.key); }

Pages.candidatures = {
  title: () => 'Candidatures',
  render: () => {
    const me = App.me, A = App.ui.apply;
    if (A) return applyQuiz(A);
    const mine = appsList().filter(a => a.user === App.key).sort((a, b) => b.ts - a.ts);
    const review = appsList().filter(a => canManage(me, a.faction) && a.user !== App.key).sort((a, b) => (a.status !== 'pending') - (b.status !== 'pending') || b.ts - a.ts).slice(0, 40);
    return `<div class="page-head"><p class="eyebrow">Recrutement</p><h1>Candidatures.</h1>
      <p class="lead">Postulez comme haut gradé dans une branche. Le questionnaire est noté automatiquement et propose un grade, à partir des officiers. Le haut commandement de la branche valide ou refuse.</p></div>
      ${review.length ? `<h3 class="section-label">À examiner</h3>${review.map(reviewCard).join('')}` : ''}
      <h3 class="section-label">Postuler</h3>
      <div class="grid g-3 apply-grid">${applyBranches().map(f => {
        const F = FACTIONS[f];
        const last = mine.find(a => a.faction === f);
        const wait = last && last.status === 'refused' && now() - (last.doneTs || last.ts) < APPLY_COOLDOWN;
        const ranks = applyRanks(f);
        const state = last && last.status === 'pending' ? '<span class="pill pill-neutral">Candidature en attente</span>'
          : wait ? `<span class="pill">Nouvel essai dans ${Math.ceil((APPLY_COOLDOWN - (now() - (last.doneTs || last.ts))) / 3600000)} h</span>`
          : `<button class="btn btn-primary btn-sm" data-action="apply-start" data-f="${f}">Postuler</button>`;
        return `<section class="card apply-card"><div class="between"><h3>${esc(F.tab || F.short)}</h3><span class="pill">${esc(F.short)}</span></div>
          <p class="muted small">${esc(F.desc)}</p>
          <p class="small">Grades possibles : <strong>${esc(ranks[0] || '—')}</strong> à <strong>${esc(ranks[ranks.length - 1] || '—')}</strong>${(me.grades || {})[f] ? ` · vous êtes ${esc(me.grades[f])}` : ''}</p>
          ${state}</section>`;
      }).join('')}</div>
      ${mine.length ? `<h3 class="section-label">Mes candidatures</h3><section class="card"><ul class="history">${mine.map(a => {
        const st = APPLY_STATUS[a.status] || APPLY_STATUS.pending;
        return `<li><span class="delta ${a.status === 'refused' ? 'neg' : 'pos'}">${a.score}/${a.total}</span><div><strong>${esc(branchLabel(a.faction))} <span class="pill ${st[1]}">${st[0]}</span></strong>
          <p>${a.status === 'accepted' ? `Grade obtenu : ${esc(a.grade)}` : a.status === 'refused' ? `Motif : ${esc(a.reason || 'non précisé')}` : `Grade proposé : ${esc(a.suggested || 'aucun (score insuffisant)')}`}</p>
          <span>Envoyée le ${fmtDate(a.ts)}${a.by ? ' · traitée par ' + esc(displayName(userOf(a.by))) : ''}</span></div></li>`;
      }).join('')}</ul></section>` : ''}`;
  },
};

function applyQuiz(A) {
  const F = FACTIONS[A.faction];
  if (A.i < A.qs.length) {
    const cur = A.qs[A.i];
    return `<div class="quiz-top"><span class="muted">Candidature ${esc(F.short)} · question ${A.i + 1} / ${A.qs.length}</span><button class="btn btn-sm" data-action="apply-quit">Abandonner</button></div>
      <div class="quiz-progress"><i style="width:${(A.i / (A.qs.length + 1)) * 100}%"></i></div>
      <section class="card quiz-q"><h2>${esc(cur.q)}</h2>
        <div class="quiz-choices">${cur.choices.map((c, j) => `<button class="quiz-choice ${A.picked === j ? 'picked' : ''}" data-action="apply-pick" data-j="${j}"><b>${'ABCD'[j]}</b>${esc(c.t)}</button>`).join('')}</div>
        <div class="btn-row quiz-next"><button class="btn btn-primary" data-action="apply-next" ${A.picked == null ? 'disabled' : ''}>Question suivante</button></div></section>`;
  }
  return `<div class="quiz-top"><span class="muted">Candidature ${esc(F.short)} · dernière étape</span><button class="btn btn-sm" data-action="apply-quit">Abandonner</button></div>
    <div class="quiz-progress"><i style="width:95%"></i></div>
    <form class="card form-card" data-form="apply-send">
      <h2>Quelques mots pour le haut commandement</h2>
      <p class="muted">Ces réponses ne sont pas notées : elles aident le haut commandement à choisir votre grade.</p>
      ${APPLY_OPEN.map(([k, q]) => `<div class="field"><label for="ap-${k}">${esc(q)}</label><textarea id="ap-${k}" name="${k}" rows="2" maxlength="500" required></textarea></div>`).join('')}
      <p class="form-error"></p>
      <button class="btn btn-primary btn-block btn-lg">Envoyer ma candidature</button>
    </form>`;
}

function reviewCard(a) {
  const u = userOf(a.user), F = FACTIONS[a.faction];
  const st = APPLY_STATUS[a.status] || APPLY_STATUS.pending;
  const ceiling = manageCeiling(App.me, a.faction);
  /* Seuls les grades ouverts aux candidatures (et sous celui du recruteur) sont proposés. */
  const allowed = applyRanks(a.faction);
  const ranks = rankList(a.faction).filter(r => !r.alt && allowed.includes(r.n) && (ceiling < 0 || r.i > ceiling));
  const pct = Math.round((a.score / a.total) * 100);
  return `<article class="card review">
    <div class="between wrap"><div class="review-who">${avatar(u, 44, a.user)}<div><h3 class="link-name" data-action="profile" data-key="${esc(a.user)}">${esc(displayName(u))}</h3>
      <span class="muted small">${esc(F.tab || F.short)} · ${ago(a.ts)}${(u && (u.grades || {})[a.faction]) ? ' · actuellement ' + esc(u.grades[a.faction]) : ''}</span></div></div>
      <div class="review-score ${pct >= 75 ? 'good' : pct >= 50 ? 'mid' : 'low'}"><strong>${a.score}/${a.total}</strong><span>${pct} %</span></div></div>
    <dl class="kv">${APPLY_OPEN.map(([k, q]) => `<dt>${esc(q.replace(/ \(.*\)/, ''))}</dt><dd>${esc((a.open || {})[k] || '—')}</dd>`).join('')}</dl>
    ${a.status === 'pending' ? `<form data-form="apply-decide" data-id="${esc(a.id)}" class="row-form">
        <select name="grade"><option value="" ${a.suggested ? '' : 'selected'}>Choisir un grade…</option>${F.groups.map((g, gi) => { const o = ranks.filter(r => r.g === gi); return o.length ? `<optgroup label="${esc(g.name)}">${o.map(r => `<option value="${esc(r.n)}" ${r.n === a.suggested ? 'selected' : ''}>${esc(r.n)}${seatsLeft(a.faction, r.n) < Infinity ? ` (${seatsLeft(a.faction, r.n)} place${seatsLeft(a.faction, r.n) > 1 ? 's' : ''})` : ''}</option>`).join('')}</optgroup>` : ''; }).join('')}</select>
        <input name="reason" maxlength="200" placeholder="Motif (obligatoire en cas de refus)">
        <button class="btn btn-danger-ghost" name="mode" value="refuse">Refuser</button>
        <button class="btn btn-primary" name="mode" value="accept">${icon('check', 15)} Accepter</button>
      </form><p class="muted small">Grade proposé par le score : <strong>${esc(a.suggested || 'aucun — score insuffisant, refus conseillé')}</strong></p>`
      : `<p class="small"><span class="pill ${st[1]}">${st[0]}</span> ${a.status === 'accepted' ? `au grade de ${esc(a.grade)}` : esc(a.reason || '')} · par ${esc(displayName(userOf(a.by)))}</p>`}
  </article>`;
}

Object.assign(Actions, {
  'apply-start': el => {
    const f = el.dataset.f;
    const qs = shuffle(shuffle(APPLY_COMMON).slice(0, 4).concat(APPLY_BRANCH[f]))
      .map(q => ({ q: q.q, choices: shuffle(q.a.map((t, j) => ({ t, ok: j === 0 }))) }));
    App.ui.apply = { faction: f, qs, i: 0, score: 0, picked: null };
    render();
  },
  'apply-quit': () => { App.ui.apply = null; render(); },
  'apply-pick': el => { const A = App.ui.apply; if (A) { A.picked = +el.dataset.j; render(); } },
  'apply-next': () => {
    const A = App.ui.apply; if (!A || A.picked == null) return;
    if (A.qs[A.i].choices[A.picked].ok) A.score++;
    A.picked = null; A.i++; render();
  },
});

Object.assign(Forms, {
  'apply-send': async f => {
    const A = App.ui.apply; if (!A) return;
    const pending = appsList().find(a => a.user === App.key && a.faction === A.faction && a.status === 'pending');
    if (pending) throw new Error('Vous avez déjà une candidature en attente pour cette branche.');
    const open = {}; APPLY_OPEN.forEach(([k]) => { open[k] = f[k].value.trim(); });
    const total = A.qs.length, pct = A.score / total;
    const app = { user: App.key, faction: A.faction, score: A.score, total, suggested: suggestGrade(A.faction, pct), open, status: 'pending', ts: now() };
    await DB.push('applications', app);
    const name = displayName(App.me), lbl = branchLabel(A.faction);
    await Promise.all(branchManagers(A.faction).map(k => notify(k, `Candidature ${lbl}`, `${name} postule comme haut gradé (${A.score}/${total}). Grade proposé : ${app.suggested || 'aucun'}.`, '#/candidatures')));
    logAction(`Candidature de ${name} pour ${lbl} (${A.score}/${total}).`);
    App.ui.apply = null;
    toast('Candidature envoyée au haut commandement.', 'ok');
    render();
  },
  'apply-decide': async (f, e) => {
    const id = f.dataset.id;
    const a = await DB.get('applications/' + id);
    if (!a || a.status !== 'pending') throw new Error('Candidature déjà traitée.');
    if (!canManage(App.me, a.faction)) throw new Error('Vous ne gérez pas cette branche.');
    const mode = (e.submitter && e.submitter.value) || 'accept';
    const reason = f.reason.value.trim();
    const F = FACTIONS[a.faction], lbl = branchLabel(a.faction);
    const u = await DB.get('users/' + a.user);
    if (!u) throw new Error('Ce compte n\'existe plus.');
    if (mode === 'refuse') {
      if (!reason) throw new Error('Indiquez un motif de refus.');
      await DB.update('applications/' + id, { status: 'refused', reason, by: App.key, doneTs: now() });
      await notify(a.user, `Candidature ${lbl} refusée`, `Motif : ${reason}. Vous pourrez repostuler dans 24 h.`, '#/candidatures');
      logAction(`Candidature de ${displayName(u)} pour ${lbl} refusée : ${reason}`);
      return toast('Candidature refusée.');
    }
    const to = f.grade.value;
    if (!to) throw new Error('Choisissez le grade à attribuer.');
    if (!applyRanks(a.faction).includes(to)) throw new Error(seatsLeft(a.faction, to) <= 0 ? 'Plus de place disponible à ce grade.' : 'Ce grade ne peut pas être obtenu par candidature.');
    const ceiling = manageCeiling(App.me, a.faction);
    if (ceiling >= 0 && rankIndex(a.faction, to) <= ceiling) throw new Error('Vous ne pouvez attribuer qu\'un grade inférieur au vôtre.');
    const from = (u.grades || {})[a.faction] || '';
    const type = !from ? 'recrutement' : rankIndex(a.faction, to) < rankIndex(a.faction, from) ? 'promotion' : 'retrogradation';
    const roles = (u.roles || []).slice();
    if (F.roles && F.roles[0] && !roles.includes(F.roles[0])) roles.push(F.roles[0]);
    await DB.update('users/' + a.user, { ['grades/' + a.faction]: to, roles });
    await DB.push('promotions', { faction: a.faction, user: a.user, from, to, type, reason: reason || 'Candidature acceptée', by: App.key, ts: now() });
    await DB.update('applications/' + id, { status: 'accepted', grade: to, reason, by: App.key, doneTs: now() });
    await notify(a.user, `Candidature ${lbl} acceptée`, `Félicitations ! Vous rejoignez ${lbl} au grade de ${to}.`, '#/promotions');
    logAction(`Candidature acceptée : ${displayName(u)} devient ${to} (${lbl}).`);
    if (!F.secret) discord(TEMPLATES.promotion.make(displayName(u), { extra: `${to} (${lbl})` }));
    toast(`${displayName(u)} devient ${to}.`, 'ok');
  },
});
