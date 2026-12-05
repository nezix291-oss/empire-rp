'use strict';
/* =========================================================================
 * Applis de la ville : Tribunal, Banque, Auto-école, Radio.
 * ========================================================================= */

Object.assign(ICONS, {
  gavel: '<path d="m14 4 6 6M11.5 6.5l6 6M13 5l-6 6 3 3 6-6M8.5 12.5 3 18l3 3 5.5-5.5M4 21h9"/>',
  bank: '<path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18"/>',
  radio: '<rect x="3" y="8" width="18" height="12" rx="2"/><path d="m7 8 9-5M7.5 14h.01M7 12h0"/><circle cx="15.5" cy="14" r="2.5"/>',
  steering: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2"/><path d="M12 14v6.5M10.2 11.2 4 9.5M13.8 11.2 20 9.5"/>',
});

const START_BALANCE = 2500;
const isJustice = u => isStaff(u) || inBranch(u, 'justice');
const isJudge = u => isStaff(u) || hasRole(u, 'Juge') || ['Président du tribunal', 'Juge'].includes((u.grades || {}).justice);
const isProsecutor = u => isStaff(u) || hasRole(u, 'Procureur') || /Procureur/.test((u.grades || {}).justice || '');
const BANK_MAX_OP = 1000000;
const isBanker = u => isStaff(u) || inBranch(u, 'banque');
/* Groupe de grade à la banque : 0 = Direction, 1 = Cadres, 2 = Personnel. */
function bankGroup(u) {
  const g = (u && u.grades || {}).banque, r = g && rankList('banque').find(x => x.n === g);
  return r ? r.g : 2;
}
/* Direction et cadres : peuvent créditer et prélever directement. */
const isBankBoss = u => isStaff(u) || (inBranch(u, 'banque') && bankGroup(u) <= 1);
/* Direction : valide les demandes de paiement du personnel. */
const isBankDirection = u => isStaff(u) || (inBranch(u, 'banque') && bankGroup(u) === 0);
const bankDirectors = () => Object.keys(App.users).filter(k => { const u = App.users[k]; return inBranch(u, 'banque') && bankGroup(u) === 0; });
const isInstructor = u => isStaff(u) || inBranch(u, 'autoecole');
const isHost = u => isStaff(u) || hasRole(u, 'Animateur radio') || hasRole(u, 'Journaliste');
const money = n => `${Number(n || 0).toLocaleString('fr-FR')} $`;
const userOptions = (sel, filter) => Object.keys(App.users).filter(k => !filter || filter(App.users[k], k))
  .sort((a, b) => displayName(App.users[a]).localeCompare(displayName(App.users[b])))
  .map(k => `<option value="${esc(k)}" ${k === sel ? 'selected' : ''}>${esc(displayName(App.users[k]))} (@${esc(App.users[k].pseudo)})</option>`).join('');

/* ---------- Tribunal ---------- */
const VERDICTS = { relaxe: 'Relaxe', amende: 'Amende', prison: 'Prison' };
Pages.tribunal = {
  title: () => 'Tribunal',
  render: () => {
    const me = App.me;
    const s = sub('cases', { limit: 80 });
    const list = Object.entries(s.data || {}).map(([id, c]) => Object.assign({ id }, c)).sort((a, b) => (a.status === 'judged') - (b.status === 'judged') || b.ts - a.ts);
    const canOpen = isProsecutor(me) || isJudge(me);
    return `<div class="page-head"><p class="eyebrow">Justice</p><h1>Tribunal.</h1><p class="lead">Les affaires de la ville, de l'accusation au verdict. Les audiences sont publiques.</p></div>
      ${canOpen ? `<section class="card"><div class="card-head"><h3>${icon('plus', 18)} Ouvrir une affaire</h3></div>
        <form data-form="case-open" class="form-stack">
          <div class="row-2"><div class="field"><label for="cs-acc">Accusé</label><select id="cs-acc" name="accused" required><option value="">Choisir…</option>${userOptions()}</select></div>
          <div class="field"><label for="cs-date">Audience</label><input id="cs-date" name="date" type="datetime-local"></div></div>
          <div class="field"><label for="cs-charges">Chefs d'accusation</label><input id="cs-charges" name="charges" required maxlength="200" placeholder="Braquage à main armée, refus d'obtempérer"></div>
          <div class="row-2"><div class="field"><label for="cs-av">Avocat de la défense</label><select id="cs-av" name="avocat"><option value="">Aucun / commis d'office</option>${userOptions('', u => inBranch(u, 'justice'))}</select></div>
          <div class="field"><label for="cs-juge">Juge</label><select id="cs-juge" name="juge"><option value="">À désigner</option>${userOptions('', u => isJudge(u))}</select></div></div>
          <div><button class="btn btn-primary">Ouvrir l'affaire</button></div></form></section>` : ''}
      ${!s.loaded ? '<div class="spinner"></div>' : list.length ? list.map(caseCard).join('') : '<div class="card"><p class="empty">Aucune affaire en cours.</p></div>'}`;
  },
};
function caseCard(c) {
  const me = App.me, acc = userOf(c.accused);
  const party = [c.juge, c.procureur, c.avocat].includes(App.key) || isStaff(me);
  const canJudge = c.status !== 'judged' && (c.juge === App.key || (!c.juge && isJudge(me)) || isStaff(me));
  const notes = Object.values(c.notes || {}).sort((a, b) => a.ts - b.ts);
  const role = k => k ? `<span class="link-name" data-action="profile" data-key="${esc(k)}">${esc(displayName(userOf(k)))}</span>` : '<span class="muted">—</span>';
  const v = c.verdict;
  return `<article class="card case">
    <div class="between wrap"><div><p class="eyebrow">Affaire n° ${esc(c.id.slice(-5).toUpperCase())}${c.date ? ' · audience ' + new Date(c.date).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</p>
      <h3>Le peuple contre ${esc(displayName(acc))}</h3></div>
      <span class="pill ${c.status === 'judged' ? (v && v.kind === 'relaxe' ? 'pill-ok' : 'pill-danger') : 'pill-neutral'}">${c.status === 'judged' ? VERDICTS[v.kind] : 'À juger'}</span></div>
    <p><strong>Chefs d'accusation :</strong> ${esc(c.charges)}</p>
    <dl class="kv cols"><dt>Juge</dt><dd>${role(c.juge)}</dd><dt>Procureur</dt><dd>${role(c.procureur)}</dd><dt>Défense</dt><dd>${role(c.avocat)}</dd></dl>
    ${v ? `<div class="verdict"><strong>Verdict : ${VERDICTS[v.kind]}${v.kind === 'amende' ? ' de ' + money(v.amount) : v.kind === 'prison' ? ` de ${v.minutes} minutes` : ''}</strong>${v.text ? `<p>${esc(v.text)}</p>` : ''}<span class="muted small">Rendu le ${fmtDate(v.ts)} par ${esc(displayName(userOf(v.by)))}</span></div>` : ''}
    ${notes.length ? `<ul class="history">${notes.map(n => `<li><span class="delta pos">${icon('pen', 13)}</span><div><p>${esc(n.text)}</p><span>${esc(displayName(userOf(n.by)))} · ${fmtTime(n.ts)}</span></div></li>`).join('')}</ul>` : ''}
    ${party && c.status !== 'judged' ? `<form data-form="case-note" data-id="${esc(c.id)}" class="row-form"><input name="text" required maxlength="400" placeholder="Réquisitoire, plaidoirie, pièce du dossier…"><button class="btn">Ajouter</button></form>` : ''}
    ${canJudge ? `<form data-form="case-judge" data-id="${esc(c.id)}" class="row-form">
      <select name="kind">${Object.entries(VERDICTS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select>
      <input name="amount" type="number" min="0" step="50" placeholder="Montant $ ou minutes">
      <input name="text" maxlength="300" placeholder="Motivation du jugement">
      <button class="btn btn-primary">${icon('gavel', 15)} Rendre le verdict</button></form>` : ''}
  </article>`;
}

/* ---------- Banque ---------- */
async function balanceOf(k) { const b = await DB.get(`bank/${k}/balance`); return b == null ? START_BALANCE : b; }
/* Ouvre le compte (solde de départ) s'il n'existe pas encore dans la base. */
async function ensureAccount(k) {
  const b = await DB.get(`bank/${k}/balance`);
  if (b == null) { await DB.set(`bank/${k}/balance`, START_BALANCE); return START_BALANCE; }
  return b;
}
async function moveMoney(k, delta, label) {
  const bal = await ensureAccount(k);
  if (bal + delta < 0) throw new Error(`Solde insuffisant (${money(bal)}).`);
  await DB.set(`bank/${k}/balance`, bal + delta);
  await DB.push('bankLog/' + k, { delta, label, by: App.key, ts: now() });
  return bal + delta;
}
/* Virement : débit et crédit en une seule écriture, vérifiée par la base. */
async function transferMoney(to, amount, labelOut, labelIn) {
  if (to === App.key) throw new Error("Impossible de vous virer de l'argent à vous-même.");
  const mine = await ensureAccount(App.key), theirs = await ensureAccount(to);
  if (mine - amount < 0) throw new Error(`Solde insuffisant (${money(mine)}).`);
  await DB.update('', { [`bank/${App.key}/balance`]: mine - amount, [`bank/${to}/balance`]: theirs + amount });
  await DB.push('bankLog/' + App.key, { delta: -amount, label: labelOut, by: App.key, ts: now() });
  await DB.push('bankLog/' + to, { delta: amount, label: labelIn, by: App.key, ts: now() });
}
Pages.banque = {
  title: () => 'Banque',
  render: () => {
    const me = App.me;
    const acc = sub('bank/' + App.key), log = sub('bankLog/' + App.key, { limit: 30 });
    const bal = acc.data && acc.data.balance != null ? acc.data.balance : START_BALANCE;
    const ops = Object.values(log.data || {}).sort((a, b) => b.ts - a.ts);
    const client = App.ui.bankClient && App.users[App.ui.bankClient] ? App.ui.bankClient : '';
    const cAcc = isBanker(me) && client ? sub('bank/' + client) : null;
    return `<section class="bank-card"><p class="eyebrow">${esc(CFG.serverName)} · Compte courant</p>
        <strong>${acc.loaded ? money(bal) : '…'}</strong><span>${esc(displayName(me))} · RIB ${esc(String(me.idNumber || '').replace(/\s/g, '').slice(0, 9))}</span></section>
      <div class="grid g-2">
        <section class="card"><div class="card-head"><h3>${icon('send', 18)} Faire un virement</h3></div>
          <form data-form="bank-transfer" class="form-stack">
            <div class="field"><label for="bk-to">Destinataire</label><select id="bk-to" name="to" required><option value="">Choisir…</option>${userOptions('', (u, k) => k !== App.key)}</select></div>
            <div class="row-2"><div class="field"><label for="bk-amt">Montant ($)</label><input id="bk-amt" name="amount" type="number" min="1" required></div>
            <div class="field"><label for="bk-lbl">Motif</label><input id="bk-lbl" name="label" maxlength="80" placeholder="Loyer, achat de véhicule…"></div></div>
            <p class="form-error"></p><div><button class="btn btn-primary">Envoyer</button></div></form></section>
        <section class="card"><div class="card-head"><h3>${icon('list', 18)} Dernières opérations</h3></div>
          ${!log.loaded ? '<div class="spinner"></div>' : ops.length ? `<ul class="history">${ops.map(o => `<li><span class="delta ${o.delta < 0 ? 'neg' : 'pos'}">${o.delta > 0 ? '+' : '−'}</span><div><strong>${money(Math.abs(o.delta))}</strong><p>${esc(o.label)}</p><span>${fmtDate(o.ts)} à ${fmtTime(o.ts)}</span></div></li>`).join('')}</ul>` : '<p class="empty">Aucune opération.</p>'}</section>
      </div>
      ${isBanker(me) ? bankDesk(me, client, cAcc) : ''}`;
  },
};

/* Guichet : la direction et les cadres agissent directement,
   le personnel envoie une demande que la direction accepte ou refuse. */
function bankDesk(me, client, cAcc) {
  const boss = isBankBoss(me), dir = isBankDirection(me);
  const rq = sub('bankReq', { limit: 100 });
  const all = Object.entries(rq.data || {}).map(([id, r]) => Object.assign({ id }, r));
  const pending = all.filter(r => r.status === 'pending').sort((a, b) => a.ts - b.ts);
  const mine = all.filter(r => r.by === App.key).sort((a, b) => b.ts - a.ts).slice(0, 8);
  const ST = { pending: ['En attente', 'pill-neutral'], ok: ['Acceptée', 'pill-ok'], no: ['Refusée', 'pill-danger'] };
  const reqLine = r => `${r.mode === 'credit' ? 'Crédit' : 'Prélèvement'} de <strong>${money(r.amount)}</strong> · ${esc(displayName(userOf(r.client)))}`;
  return `<section class="card"><div class="card-head"><h3>${icon('bank', 18)} Guichet</h3><span class="pill">${boss ? (dir ? 'Direction' : 'Cadre') : 'Validation par la direction'}</span></div>
      ${boss ? '' : `<p class="muted small">Chaque opération est envoyée à la direction de la banque, qui l'accepte ou la refuse. Seuls la direction et les cadres peuvent prélever de l'argent directement.</p>`}
      <div class="field"><label for="bk-client">Client</label><select id="bk-client" data-input="bank-client"><option value="">Choisir un client…</option>${userOptions(client, (u, k) => k !== App.key || isStaff(me))}</select></div>
      ${client ? `<p>Solde de ${esc(displayName(App.users[client]))} : <strong>${cAcc && cAcc.loaded ? money(cAcc.data && cAcc.data.balance != null ? cAcc.data.balance : START_BALANCE) : '…'}</strong></p>
      <form data-form="bank-teller" data-key="${esc(client)}" class="row-form">
        <input name="amount" type="number" min="1" required placeholder="Montant $">
        <input name="label" maxlength="80" required placeholder="Motif (dépôt, retrait, salaire…)">
        <button class="btn btn-primary" name="mode" value="credit">${boss ? 'Créditer' : 'Demander un crédit'}</button>
        <button class="btn btn-danger-ghost" name="mode" value="debit">${boss ? 'Prélever' : 'Demander un prélèvement'}</button></form>` : ''}
    </section>
    ${dir ? `<section class="card"><div class="card-head"><h3>${icon('check', 18)} Demandes à valider</h3><span class="muted small">${pending.length}</span></div>
      ${!rq.loaded ? '<div class="spinner"></div>' : pending.length ? `<ul class="people">${pending.map(r => `<li class="person static">${avatar(userOf(r.by), 36, r.by)}<div class="person-txt"><strong>${reqLine(r)}</strong><span>${esc(r.label)} · demandé par ${esc(displayName(userOf(r.by)))} ${ago(r.ts)}</span></div>
        <div class="btn-row"><button class="btn btn-sm btn-danger-ghost" data-action="bankreq-no" data-id="${esc(r.id)}">Refuser</button><button class="btn btn-sm btn-primary" data-action="bankreq-ok" data-id="${esc(r.id)}">Accepter</button></div></li>`).join('')}</ul>` : '<p class="empty">Aucune demande en attente.</p>'}</section>` : ''}
    ${!boss && mine.length ? `<section class="card"><div class="card-head"><h3>${icon('list', 18)} Mes demandes</h3></div>
      <ul class="people">${mine.map(r => `<li class="person static"><div class="person-txt"><strong>${reqLine(r)}</strong><span>${esc(r.label)} · ${ago(r.ts)}${r.decidedBy ? ' · ' + esc(displayName(userOf(r.decidedBy))) : ''}</span></div><span class="pill ${ST[r.status][1]}">${ST[r.status][0]}</span></li>`).join('')}</ul></section>` : ''}`;
}
async function decideBankReq(id, ok) {
  if (!isBankDirection(App.me)) throw new Error('Réservé à la direction de la banque.');
  const r = await DB.get('bankReq/' + id);
  if (!r || r.status !== 'pending') throw new Error('Demande déjà traitée.');
  if (r.by === App.key && !isStaff(App.me)) throw new Error('Vous ne pouvez pas valider votre propre demande.');
  if (r.client === App.key && !isStaff(App.me)) throw new Error('Vous ne pouvez pas valider une opération sur votre propre compte.');
  let bal = null;
  if (ok) bal = await moveMoney(r.client, r.mode === 'credit' ? r.amount : -r.amount, `${r.mode === 'credit' ? 'Dépôt' : 'Prélèvement'} au guichet — ${r.label}`);
  await DB.update('bankReq/' + id, { status: ok ? 'ok' : 'no', decidedBy: App.key, decidedTs: now() });
  const what = `${r.mode === 'credit' ? 'Crédit' : 'Prélèvement'} de ${money(r.amount)} pour ${displayName(userOf(r.client))}`;
  notify(r.by, ok ? 'Demande acceptée' : 'Demande refusée', `${what} (${r.label}) — ${ok ? 'accepté' : 'refusé'} par ${displayName(App.me)}.`, '#/banque');
  if (ok) {
    notify(r.client, r.mode === 'credit' ? 'Compte crédité' : 'Compte débité', `${money(r.amount)} — ${r.label}. Nouveau solde : ${money(bal)}.`, '#/banque');
    logAction(`${what} validé par ${displayName(App.me)} (demandé par ${displayName(userOf(r.by))}) : ${r.label}.`);
  }
  toast(ok ? 'Opération effectuée.' : 'Demande refusée.', ok ? 'ok' : '');
}

/* ---------- Auto-école ---------- */
Pages.autoecole = {
  title: () => 'Auto-école',
  render: () => {
    if (!isInstructor(App.me)) return `<div class="card notice">${icon('lock')}<span>Réservé aux moniteurs d'auto-école.</span></div>`;
    const reqs = [];
    Object.entries(App.users).forEach(([k, u]) => Object.entries(u.licReq || {}).forEach(([lic, ts]) => reqs.push({ k, u, lic, ts })));
    reqs.sort((a, b) => a.ts - b.ts);
    return `<div class="page-head"><p class="eyebrow">Auto-école</p><h1>Examens du permis.</h1><p class="lead">Faites passer l'épreuve pratique en jeu, puis délivrez ou refusez le permis ici.</p></div>
      <section class="card"><div class="card-head"><h3>${icon('steering', 18)} Candidats en attente</h3><span class="muted small">${reqs.length}</span></div>
      ${reqs.length ? `<ul class="people">${reqs.map(r => {
        const L = LICENSES.find(l => l.id === r.lic) || { name: r.lic };
        const q = r.u.quiz || {};
        return `<li class="person static">${avatar(r.u, 36, r.k)}<div class="person-txt"><strong>${esc(displayName(r.u))} — ${esc(L.name)}</strong><span>Demandé ${ago(r.ts)} · code ${q.passed ? `réussi (${q.best}/10)` : 'non passé'} · ${r.u.points == null ? MAX_POINTS : r.u.points} points</span></div>
          <div class="btn-row"><button class="btn btn-sm btn-danger-ghost" data-action="lic-reject" data-key="${esc(r.k)}" data-lic="${esc(r.lic)}">Refuser</button><button class="btn btn-sm btn-primary" data-action="lic-approve" data-key="${esc(r.k)}" data-lic="${esc(r.lic)}">Délivrer</button></div></li>`;
      }).join('')}</ul>` : '<p class="empty">Aucun candidat en attente.</p>'}</section>`;
  },
};

/* ---------- Radio ---------- */
Pages.radio = {
  title: () => 'Radio',
  render: () => {
    const live = sub('radioLive'), fl = sub('radio', { limit: 30 });
    const L = live.data, flashes = Object.values(fl.data || {}).sort((a, b) => b.ts - a.ts);
    const host = isHost(App.me);
    return `<section class="onair ${L && L.on ? 'live' : ''}"><span class="onair-tag">${L && L.on ? 'En direct' : 'Hors antenne'}</span>
        <h2>${L && L.on ? esc(L.show) : `Radio ${esc(CFG.city)}`}</h2>
        <p>${L && L.on ? `Avec ${esc(displayName(userOf(L.by)))} · depuis ${fmtTime(L.since)}` : 'Aucune émission pour le moment.'}</p></section>
      ${host ? `<section class="card"><div class="card-head"><h3>${icon('radio', 18)} Studio</h3></div>
        ${L && L.on ? `<button class="btn btn-danger-ghost" data-action="radio-off">Terminer l'émission</button>` : `<form data-form="radio-on" class="row-form"><input name="show" required maxlength="60" placeholder="Nom de l'émission"><button class="btn btn-primary">Passer à l'antenne</button></form>`}
        <form data-form="radio-flash" class="row-form" style="margin-top:12px"><input name="text" required maxlength="200" placeholder="Flash info : la circulation est bloquée sur le pont…"><button class="btn">Diffuser</button></form></section>` : ''}
      <section class="card"><div class="card-head"><h3>Flashs info</h3></div>
        ${!fl.loaded ? '<div class="spinner"></div>' : flashes.length ? `<ul class="history">${flashes.map(f => `<li><span class="delta pos">${icon('radio', 13)}</span><div><p>${esc(f.text)}</p><span>${fmtTime(f.ts)} · ${esc(displayName(userOf(f.by)))}</span></div></li>`).join('')}</ul>` : '<p class="empty">Aucun flash.</p>'}</section>`;
  },
};

/* ---------- Actions ---------- */
Object.assign(Inputs, { 'bank-client': el => { App.ui.bankClient = el.value; scheduleRender(); } });
Object.assign(Actions, {
  'radio-off': async () => { await DB.set('radioLive', { on: false }); },
  'bankreq-ok': el => decideBankReq(el.dataset.id, true),
  'bankreq-no': el => decideBankReq(el.dataset.id, false),
});
Object.assign(Forms, {
  'case-open': async f => {
    if (!isProsecutor(App.me) && !isJudge(App.me)) throw new Error('Réservé au parquet et aux juges.');
    const c = { accused: f.accused.value, charges: f.charges.value.trim(), avocat: f.avocat.value, juge: f.juge.value, procureur: App.key, date: f.date.value, status: 'open', by: App.key, ts: now() };
    await DB.push('cases', c);
    const who = displayName(userOf(c.accused));
    await Promise.all([c.accused, c.avocat, c.juge].filter(Boolean).map(k => notify(k, 'Affaire au tribunal', `Le peuple contre ${who} : ${c.charges}.`, '#/tribunal')));
    logAction(`Affaire ouverte contre ${who} : ${c.charges}.`);
    f.reset(); toast('Affaire ouverte.', 'ok');
  },
  'case-note': async f => { await DB.push(`cases/${f.dataset.id}/notes`, { by: App.key, text: f.text.value.trim(), ts: now() }); f.text.value = ''; },
  'case-judge': async f => {
    const id = f.dataset.id, c = await DB.get('cases/' + id);
    if (!c || c.status === 'judged') throw new Error('Affaire déjà jugée.');
    const kind = f.kind.value, n = +f.amount.value || 0;
    if (kind !== 'relaxe' && n <= 0) throw new Error(kind === 'amende' ? 'Indiquez le montant de l\'amende.' : 'Indiquez la durée en minutes.');
    const v = { kind, amount: kind === 'amende' ? n : 0, minutes: kind === 'prison' ? n : 0, text: f.text.value.trim(), by: App.key, ts: now() };
    await DB.update('cases/' + id, { status: 'judged', verdict: v, juge: c.juge || App.key });
    if (kind === 'amende') await DB.push('casier/' + c.accused, { type: 'Amende', motif: 'Jugement : ' + c.charges, amount: n, by: App.key, ts: now() });
    if (kind === 'prison') {
      await DB.push('casier/' + c.accused, { type: 'Prison', motif: `${n} minutes — ${c.charges}`, amount: 0, by: App.key, ts: now() });
      await DB.set(`users/${c.accused}/prisonUntil`, now() + n * 60000);
    }
    const label = VERDICTS[kind] + (kind === 'amende' ? ' de ' + money(n) : kind === 'prison' ? ` de ${n} minutes` : '');
    await notify(c.accused, 'Verdict rendu', `${label}. ${v.text}`, '#/tribunal');
    logAction(`Verdict contre ${displayName(userOf(c.accused))} : ${label}.`);
    discord(`⚖️ **Verdict** — Le peuple contre ${displayName(userOf(c.accused))} : ${label}.`);
    toast('Verdict rendu.', 'ok');
  },
  'bank-transfer': async f => {
    const to = f.to.value, amount = Math.floor(+f.amount.value), label = f.label.value.trim() || 'Virement';
    if (!to || amount <= 0) throw new Error('Destinataire et montant requis.');
    await transferMoney(to, amount, `Virement à ${displayName(userOf(to))} — ${label}`, `Virement de ${displayName(App.me)} — ${label}`);
    notify(to, 'Virement reçu', `${money(amount)} de ${displayName(App.me)} : ${label}.`, '#/banque');
    f.reset(); toast(`${money(amount)} envoyés.`, 'ok');
  },
  'bank-teller': async (f, e) => {
    if (!isBanker(App.me)) throw new Error('Réservé aux banquiers.');
    const k = f.dataset.key, mode = (e.submitter && e.submitter.value) || 'credit', amount = Math.floor(+f.amount.value), label = f.label.value.trim();
    if (!(amount > 0)) throw new Error('Montant invalide.');
    if (k === App.key && !isStaff(App.me)) throw new Error("Impossible d'opérer sur votre propre compte : passez par un collègue.");
    if (amount > BANK_MAX_OP && !isStaff(App.me)) throw new Error(`Montant maximum par opération : ${money(BANK_MAX_OP)}.`);
    if (!isBankBoss(App.me)) {
      await DB.push('bankReq', { client: k, mode, amount, label, by: App.key, status: 'pending', ts: now() });
      const dirs = bankDirectors().filter(d => d !== App.key);
      await Promise.all(dirs.map(d => notify(d, 'Paiement à valider', `${displayName(App.me)} demande un ${mode === 'credit' ? 'crédit' : 'prélèvement'} de ${money(amount)} pour ${displayName(userOf(k))} : ${label}.`, '#/banque')));
      f.amount.value = ''; f.label.value = '';
      toast(dirs.length ? 'Demande envoyée à la direction.' : 'Demande enregistrée — aucun directeur nommé pour le moment.', 'ok');
      return;
    }
    const bal = await moveMoney(k, mode === 'credit' ? amount : -amount, `${mode === 'credit' ? 'Dépôt' : 'Retrait'} au guichet — ${label}`);
    notify(k, mode === 'credit' ? 'Compte crédité' : 'Compte débité', `${money(amount)} — ${label}. Nouveau solde : ${money(bal)}.`, '#/banque');
    logAction(`${mode === 'credit' ? 'Crédit' : 'Débit'} de ${money(amount)} pour ${displayName(userOf(k))} : ${label}.`);
    f.amount.value = ''; f.label.value = '';
    toast(`Nouveau solde : ${money(bal)}.`, 'ok');
  },
  'radio-on': async f => {
    const show = f.show.value.trim();
    await DB.set('radioLive', { on: true, show, by: App.key, since: now() });
    discord(`🎙️ **En direct sur la radio** : ${show}, avec ${displayName(App.me)}.`);
  },
  'radio-flash': async f => {
    const text = f.text.value.trim();
    await DB.push('radio', { by: App.key, text, ts: now() });
    discord(`📻 **Flash info** — ${text}`);
    f.text.value = '';
  },
});

/* ---------- Immobilier ---------- */
Object.assign(ICONS, { house: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10M10 20v-5h4v5"/>' });
const isAgent = u => isStaff(u) || inBranch(u, 'immobilier');
const PROP_STATUS = { dispo: ['Disponible', 'pill-ok'], vendu: ['Vendu', 'pill-danger'], loue: ['Loué', 'pill-neutral'] };
Pages.immobilier = {
  title: () => 'Immobilier',
  render: () => {
    const me = App.me, agent = isAgent(me);
    const s = sub('properties', { limit: 80 });
    const all = Object.entries(s.data || {}).map(([id, p]) => Object.assign({ id }, p));
    const list = all.filter(p => p.status === 'dispo' || agent || p.buyer === App.key).sort((a, b) => (a.status !== 'dispo') - (b.status !== 'dispo') || b.ts - a.ts);
    return `<div class="page-head"><p class="eyebrow">Empire Immobilier</p><h1>Immobilier.</h1><p class="lead">Maisons, appartements et locaux à vendre ou à louer. Le paiement se fait depuis ton compte en banque.</p></div>
      ${agent ? `<section class="card"><div class="card-head"><h3>${icon('plus', 18)} Publier un bien</h3></div>
        <form data-form="prop-new" class="form-stack">
          <div class="row-2"><div class="field"><label for="pr-title">Bien</label><input id="pr-title" name="title" required maxlength="70" placeholder="Loft avec vue sur Central Park"></div>
          <div class="field"><label for="pr-addr">Adresse</label><input id="pr-addr" name="addr" maxlength="70" placeholder="5th Avenue, Manhattan"></div></div>
          <div class="row-3"><div class="field"><label for="pr-kind">Type</label><select id="pr-kind" name="kind"><option value="vente">Vente</option><option value="location">Location (par semaine)</option></select></div>
          <div class="field"><label for="pr-price">Prix ($)</label><input id="pr-price" name="price" type="number" min="1" required></div>
          <div class="field"><label for="pr-cat">Catégorie</label><select id="pr-cat" name="cat"><option>Appartement</option><option>Maison</option><option>Villa</option><option>Local commercial</option><option>Garage</option></select></div></div>
          <div class="field"><label for="pr-desc">Description</label><textarea id="pr-desc" name="desc" rows="2" maxlength="400"></textarea></div>
          <div class="btn-row"><label class="btn">${icon('camera', 16)} Photo<input type="file" accept="image/*" id="prop-photo" hidden></label><span class="muted small">${App.ui.propPhoto ? 'Photo ajoutée' : 'Facultatif'}</span><button class="btn btn-primary">Publier</button></div>
        </form></section>` : ''}
      ${!s.loaded ? '<div class="spinner"></div>' : list.length ? `<div class="props">${list.map(propCard).join('')}</div>` : '<div class="card"><p class="empty">Aucun bien disponible pour le moment.</p></div>'}`;
  },
};
function propCard(p) {
  const st = PROP_STATUS[p.status] || PROP_STATUS.dispo;
  const visits = Object.keys(p.visits || {});
  const mine = p.by === App.key || isStaff(App.me);
  return `<article class="card prop">
    <div class="prop-photo">${safeImg(p.photo) ? `<img src="${esc(p.photo)}" alt="" loading="lazy">` : icon('house', 44)}<span class="pill ${st[1]}">${st[0]}</span></div>
    <div class="prop-body">
      <p class="eyebrow">${esc(p.cat || '')} · ${p.kind === 'location' ? 'Location' : 'Vente'}</p>
      <h3>${esc(p.title)}</h3>
      ${p.addr ? `<p class="muted small">${esc(p.addr)}</p>` : ''}
      ${p.desc ? `<p>${esc(p.desc)}</p>` : ''}
      <strong class="prop-price">${money(p.price)}${p.kind === 'location' ? ' / semaine' : ''}</strong>
      <span class="muted small">Agent : ${esc(displayName(userOf(p.by)))}${p.buyer ? ` · ${p.kind === 'location' ? 'locataire' : 'acheteur'} : ${esc(displayName(userOf(p.buyer)))}` : ''}</span>
      ${p.status === 'dispo' && p.by !== App.key ? `<div class="btn-row">
        <button class="btn btn-sm ${visits.includes(App.key) ? 'btn-primary' : ''}" data-action="prop-visit" data-id="${esc(p.id)}">${visits.includes(App.key) ? icon('check', 14) + ' Visite demandée' : 'Demander une visite'}</button>
        <button class="btn btn-sm btn-primary" data-action="prop-buy" data-id="${esc(p.id)}">${p.kind === 'location' ? 'Louer' : 'Acheter'}</button></div>` : ''}
      ${mine ? `<div class="btn-row">${visits.length ? `<span class="muted small">${visits.length} visite(s) : ${visits.map(k => esc(displayName(userOf(k)))).join(', ')}</span>` : ''}
        ${p.status !== 'dispo' ? `<button class="btn btn-sm" data-action="prop-relist" data-id="${esc(p.id)}">Remettre en vente</button>` : ''}
        <button class="icon-btn danger" data-action="prop-del" data-id="${esc(p.id)}" aria-label="Supprimer">${icon('trash', 16)}</button></div>` : ''}
    </div></article>`;
}
document.addEventListener('change', async e => {
  if (e.target.id !== 'prop-photo' || !e.target.files[0]) return;
  try { App.ui.propPhoto = await compressImage(e.target.files[0], 800, .72); scheduleRender(); } catch (ex) { toast(ex.message, 'error'); }
  e.target.value = '';
});
Object.assign(Actions, {
  'prop-visit': async el => {
    const p = await DB.get('properties/' + el.dataset.id); if (!p) return;
    const path = `properties/${el.dataset.id}/visits/${App.key}`;
    if (await DB.get(path)) return DB.remove(path);
    await DB.set(path, now());
    notify(p.by, 'Demande de visite', `${displayName(App.me)} veut visiter « ${p.title} ».`, '#/immobilier');
    toast('Demande de visite envoyée à l\'agent.', 'ok');
  },
  'prop-buy': async el => {
    const id = el.dataset.id, p = await DB.get('properties/' + id);
    if (!p || p.status !== 'dispo') return toast('Ce bien n\'est plus disponible.');
    const verb = p.kind === 'location' ? 'Louer' : 'Acheter';
    if (!await confirmBox(`${verb} ce bien`, `${p.title} — ${money(p.price)}${p.kind === 'location' ? ' pour la première semaine' : ''}. La somme sera prélevée sur ton compte.`, verb)) return;
    await transferMoney(p.by, p.price, `${verb} : ${p.title}`, `${p.kind === 'location' ? 'Loyer' : 'Vente'} : ${p.title} (${displayName(App.me)})`);
    await DB.update('properties/' + id, { status: p.kind === 'location' ? 'loue' : 'vendu', buyer: App.key, soldTs: now() });
    notify(p.by, p.kind === 'location' ? 'Bien loué' : 'Bien vendu', `${displayName(App.me)} a ${p.kind === 'location' ? 'loué' : 'acheté'} « ${p.title} » (${money(p.price)}).`, '#/immobilier');
    logAction(`${displayName(App.me)} a ${p.kind === 'location' ? 'loué' : 'acheté'} « ${p.title} » pour ${money(p.price)}.`);
    toast(`Félicitations, « ${p.title} » est à toi !`, 'ok');
  },
  'prop-relist': async el => { await DB.update('properties/' + el.dataset.id, { status: 'dispo', buyer: null, visits: null }); },
  'prop-del': async el => { if (await confirmBox('Supprimer l\'annonce', 'Elle disparaîtra définitivement.', 'Supprimer', true)) DB.remove('properties/' + el.dataset.id); },
});
Object.assign(Forms, {
  'prop-new': async f => {
    if (!isAgent(App.me)) throw new Error('Réservé aux agents immobiliers.');
    const p = { title: f.title.value.trim(), addr: f.addr.value.trim(), kind: f.kind.value, price: Math.floor(+f.price.value), cat: f.cat.value, desc: f.desc.value.trim(), photo: App.ui.propPhoto || '', by: App.key, ts: now(), status: 'dispo' };
    await DB.push('properties', p);
    App.ui.propPhoto = null; f.reset();
    logAction(`Annonce immobilière publiée : ${p.title}.`);
    discord(`🏠 **${p.kind === 'location' ? 'À louer' : 'À vendre'}** — ${p.title}${p.addr ? ` (${p.addr})` : ''} : ${money(p.price)}${p.kind === 'location' ? ' / semaine' : ''}`);
    toast('Annonce publiée.', 'ok');
  },
});
