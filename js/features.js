'use strict';
/* =========================================================================
 * Fonctions communautaires :
 * profils (photo, couleur, bio, badges), code de la route, casier judiciaire,
 * avertissements, notes de suivi, absences, événements, boîte à idées,
 * classement, recherche globale, statistiques, journal, modèles Discord,
 * webhook Discord, message d'accueil, couleur d'accent.
 * ========================================================================= */

Object.assign(ICONS, {
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20.5h7M9.5 17h5v3.5h-5z"/>',
  bulb: '<path d="M9 17.5h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z"/>',
  camera: '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>',
  badge: '<circle cx="12" cy="9" r="5.5"/><path d="m8.5 13.5-1.5 7 5-2.5 5 2.5-1.5-7"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  thumbUp: '<path d="M7 11v9H4v-9zM7 11l4-7c1.6 0 2.5 1 2.2 2.6L12.8 10H18a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 16.8 20H7"/>',
  thumbDown: '<path d="M17 13V4h3v9zM17 13l-4 7c-1.6 0-2.5-1-2.2-2.6l.4-3.4H6a2 2 0 0 1-2-2.3l1.2-6A2 2 0 0 1 7.2 4H17"/>',
  chart: '<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  pen: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
});

/* ---------- Constantes ---------- */
const PROFILE_COLORS = [
  ['Graphite', '#3a3a3c'], ['Ardoise', '#5b6b7f'], ['Marine', '#1d3f72'], ['Bleu', '#0a84ff'],
  ['Turquoise', '#0a9396'], ['Vert', '#2e9d4f'], ['Rouge', '#d63a3a'], ['Or', '#b8912f'],
];
const ACCENTS = [['Bleu', '#0071e3'], ['Turquoise', '#0a8a8f'], ['Vert', '#248a3d'], ['Rouge', '#d70015'], ['Graphite', '#1d1d1f']];
const CASIER_TYPES = ['Amende', 'Arrestation', 'Garde à vue', 'Rappel à la loi'];
const EVENT_TYPES = ['Cérémonie', 'Convoi', 'Opération', 'Entraînement', 'Soirée', 'Réunion', 'Autre'];
const IDEA_STATUS = { open: ['À l\'étude', 'pill-neutral'], ok: ['Acceptée', 'pill-ok'], done: ['Réalisée', 'pill-ok'], no: ['Refusée', 'pill-danger'] };
const QUIZ_SIZE = 10, QUIZ_PASS = 8, QUIZ_COOLDOWN = 30 * 60000;

/* Code de la route : la première réponse est la bonne (l'ordre est mélangé à l'affichage). */
const CODE_QUESTIONS = [
  { q: 'En agglomération, quelle est la vitesse maximale autorisée (sauf indication) ?', a: ['50 km/h', '30 km/h', '70 km/h', '90 km/h'] },
  { q: 'Sur autoroute, par temps sec, la vitesse maximale est de :', a: ['130 km/h', '110 km/h', '150 km/h', '90 km/h'] },
  { q: 'Un feu orange fixe signifie :', a: ['S\'arrêter, sauf si l\'arrêt est dangereux', 'Accélérer pour passer', 'Passer librement', 'Klaxonner avant de passer'] },
  { q: 'À un panneau STOP, vous devez :', a: ['Marquer un arrêt complet puis céder le passage', 'Ralentir seulement', 'Passer si personne ne vient', 'Faire un appel de phares'] },
  { q: 'Une ambulance arrive derrière vous, sirène allumée. Vous :', a: ['Vous serrez à droite pour la laisser passer', 'Accélérez pour la distancer', 'Freinez brusquement sur la voie', 'Continuez normalement'] },
  { q: 'La police vous fait signe de vous arrêter. Vous :', a: ['Vous arrêtez dès que possible en sécurité', 'Continuez si vous êtes pressé', 'Faites demi-tour', 'Accélérez'] },
  { q: 'Utiliser son téléphone en main au volant coûte :', a: ['3 points', '1 point', '6 points', 'Aucun point'] },
  { q: 'Griller un feu rouge coûte :', a: ['4 points', '2 points', '1 point', '12 points'] },
  { q: 'Combien de points compte un permis complet sur le serveur ?', a: ['12', '10', '6', '20'] },
  { q: 'Que se passe-t-il quand votre solde de points tombe à 0 ?', a: ['Le permis est suspendu', 'Rien', 'On récupère 12 points', 'Le véhicule est offert'] },
  { q: 'Le dépassement se fait en principe :', a: ['Par la gauche', 'Par la droite', 'Des deux côtés', 'Sur la bande d\'arrêt d\'urgence'] },
  { q: 'Une ligne blanche continue au sol :', a: ['Ne doit pas être franchie', 'Peut être franchie pour doubler', 'Indique une place de parking', 'Signale un passage piéton'] },
  { q: 'À un passage piéton, un piéton s\'engage. Vous :', a: ['Le laissez traverser', 'Klaxonnez', 'Passez avant lui', 'Faites un appel de phares et passez'] },
  { q: 'La priorité à droite s\'applique :', a: ['Aux intersections sans signalisation', 'Uniquement sur autoroute', 'Jamais en ville', 'Seulement la nuit'] },
  { q: 'Le port de la ceinture est obligatoire :', a: ['Pour tous les passagers', 'Seulement pour le conducteur', 'Seulement sur autoroute', 'Seulement la nuit'] },
  { q: 'Conduire après avoir bu ou consommé des stupéfiants coûte :', a: ['6 points et peut mener à l\'arrestation', '1 point', 'Rien si on roule doucement', 'Une simple remarque'] },
  { q: 'Après un accident avec des blessés, la première chose à faire est :', a: ['Sécuriser les lieux et appeler les secours (EMS)', 'Partir rapidement', 'Déplacer les blessés immédiatement', 'Prendre des photos'] },
  { q: 'Quitter les lieux d\'un accident sans s\'arrêter s\'appelle :', a: ['Un délit de fuite', 'Une manœuvre', 'Un refus de priorité', 'Un stationnement gênant'] },
  { q: 'Les feux de croisement doivent être allumés :', a: ['La nuit et par mauvaise visibilité', 'Uniquement sur autoroute', 'Jamais en ville', 'Seulement en été'] },
  { q: 'Stationner sur une place réservée aux secours est :', a: ['Interdit', 'Autorisé 5 minutes', 'Autorisé la nuit', 'Autorisé avec les warnings'] },
  { q: 'Dans un rond-point, la priorité est en général :', a: ['Aux véhicules déjà engagés dans l\'anneau', 'À ceux qui entrent', 'Au plus rapide', 'Aux camions seulement'] },
  { q: 'Pour piloter un hélicoptère sur le serveur, il faut :', a: ['Le permis H', 'Le permis B', 'Le permis PL', 'Aucun permis'] },
  { q: 'Le permis PL permet de conduire :', a: ['Les poids lourds', 'Les hélicoptères', 'Les avions', 'Les motos uniquement'] },
  { q: 'Utiliser son véhicule pour écraser volontairement des joueurs est :', a: ['Du VDM, interdit par le règlement', 'Autorisé en ville', 'Autorisé la nuit', 'Une manœuvre normale'] },
];

/* ---------- Petits utilitaires ---------- */
function shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const monthKey = () => new Date().toISOString().slice(0, 7);
const todayStr = () => new Date().toISOString().slice(0, 10);
function monthMsgs(u) { const s = (u && u.stats) || {}; return s.month && s.month.ym === monthKey() ? s.month.n || 0 : 0; }
function isAbsent(u) { const a = u && u.absence; if (!a || !a.from || !a.to) return false; const t = todayStr(); return a.from <= t && t <= a.to; }
function hexSoft(hex, alpha) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${alpha})`; }

function logAction(text) { if (App.key) DB.push('logs', { text, by: App.key, ts: now() }); }
function discord(text) {
  const url = (App.config || {}).webhook;
  if (!url || !/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(url)) return;
  const fd = new FormData();
  fd.append('payload_json', JSON.stringify({ content: String(text).slice(0, 1900), allowed_mentions: { parse: [] } }));
  fetch(url, { method: 'POST', mode: 'no-cors', body: fd }).catch(() => {});
}

function applyAccent() {
  const c = App.me && App.me.accent;
  const s = document.documentElement.style;
  if (c && /^#[0-9a-f]{6}$/i.test(c)) { s.setProperty('--accent', c); s.setProperty('--accent-soft', hexSoft(c, .12)); s.setProperty('--bubble-me', c); }
  else { s.removeProperty('--accent'); s.removeProperty('--accent-soft'); s.removeProperty('--bubble-me'); }
}

/* ---------- Badges automatiques ---------- */
function badgesOf(u) {
  if (!u) return [];
  const out = [];
  const days = (now() - (u.createdAt || now())) / 86400000;
  const msgs = (u.stats || {}).msgs || 0;
  const lic = Object.keys(u.licenses || {});
  if (isStaff(u)) out.push(['shield', 'Staff', 'Membre de l\'équipe du serveur']);
  if (days < 7) out.push(['star', 'Nouveau citoyen', 'Arrivé il y a moins de 7 jours']);
  else if (days >= 90) out.push(['badge', 'Vétéran', 'Plus de 90 jours en ville']);
  else if (days >= 30) out.push(['badge', 'Ancien', 'Plus de 30 jours en ville']);
  if (msgs >= 500) out.push(['msg', 'Pilier du chat', '500 messages envoyés']);
  else if (msgs >= 100) out.push(['msg', 'Bavard', '100 messages envoyés']);
  if ((u.quiz || {}).passed) out.push(['file', 'Code en poche', 'Examen du code de la route réussi']);
  if (lic.length >= 3) out.push(['car', 'Multi-permis', '3 permis ou plus']);
  if (lic.includes('B') && (u.points == null || u.points === MAX_POINTS)) out.push(['check', 'Conducteur exemplaire', 'Permis B et 12 points sur 12']);
  if (Object.keys(FACTIONS).some(f => { const g = (u.grades || {})[f]; const r = g && rankList(f).find(x => x.n === g); return r && r.g === 0 && !FACTIONS[f].secret; })) out.push(['layers', 'Haut gradé', 'Membre du haut commandement d\'une branche']);
  if (isRich(u)) out.push(['diamond', hasRole(u, 'Milliardaire') ? 'Milliardaire' : 'Millionnaire', 'Membre du cercle privé']);
  const top = Object.keys(App.users).filter(k => monthMsgs(App.users[k]) > 0).sort((a, b) => monthMsgs(App.users[b]) - monthMsgs(App.users[a]))[0];
  if (top && App.users[top] === u) out.push(['trophy', 'Joueur du mois', 'Le plus actif sur la messagerie ce mois-ci']);
  return out;
}
const badgeChips = u => badgesOf(u).map(([ic, l, t]) => `<span class="chip badge-chip" title="${esc(t)}">${icon(ic, 14)}${esc(l)}</span>`).join('');

/* =========================================================================
 * Page profil
 * ========================================================================= */
Pages.profil = {
  title: r => { const u = userOf(r.arg || App.key); return u ? displayName(u) : 'Profil'; },
  render: r => {
    const k = r.arg || App.key, u = userOf(k), me = App.me;
    if (!u) return `<div class="card notice">${icon('user')}<span>Ce citoyen n'existe pas ou son compte a été supprimé.</span></div>`;
    const self = k === App.key;
    const color = u.color || '#3a3a3c';
    const grades = Object.entries(u.grades || {}).filter(([f, g]) => g && FACTIONS[f] && (canSeeBranch(me, f) || self) && (!FACTIONS[f].secret || self || seesSecrets(me)));
    const roles = visibleRoles(u, me);
    const canCasier = self || isPolice(me) || isStaff(me) || inBranch(me, 'justice');
    const canWarn = self || isStaff(me);
    const noteBranches = Object.keys(FACTIONS).filter(f => inBranch(u, f) && canManage(me, f) && (!self || isStaff(me)));
    const canNotes = isStaff(me) || noteBranches.length > 0;
    const casier = canCasier ? sub('casier/' + k, { limit: 50 }) : null;
    const warns = canWarn ? sub('warns/' + k, { limit: 50 }) : null;
    const notes = canNotes && !self ? sub('notes/' + k, { limit: 50 }) : null;
    const list = s => Object.values((s && s.data) || {}).sort((a, b) => b.ts - a.ts);
    const by = e => esc(displayName(userOf(e.by)) || 'Staff');
    return `
    <section class="profile-hero" style="--pc:${esc(color)}">
      <div class="profile-banner"></div>
      <div class="profile-main">
        ${avatar(u, 104, k)}
        <div class="profile-id">
          <h1>${esc(displayName(u))}</h1>
          <p>@${esc(u.pseudo)} · ${esc(titleOf(u, me) || 'Citoyen')}</p>
          ${u.status ? `<p class="profile-status">« ${esc(u.status)} »</p>` : ''}
        </div>
        <div class="btn-row profile-actions">
          ${isAbsent(u) ? `<span class="pill">${icon('clock', 13)} Absent jusqu'au ${fmtBirth(u.absence.to)}</span>` : `<span class="pill ${isOnline(k) ? 'pill-ok' : ''}">${isOnline(k) ? 'En ligne' : 'Vu ' + ago(App.presence[k])}</span>`}
          ${self ? '<a class="btn" href="#/settings">Modifier mon profil</a>' : `<button class="btn btn-primary" data-action="dm" data-key="${esc(k)}">${icon('msg', 16)} Message</button>`}
        </div>
      </div>
    </section>
    <div class="grid g-2">
      <section class="card"><h3 class="section-label">Bio</h3>${u.bio ? `<p class="bio">${esc(u.bio)}</p>` : `<p class="empty">${self ? 'Ajoutez une bio dans vos réglages.' : 'Pas de bio.'}</p>`}
        ${isAbsent(u) && u.absence.motif && (self || isStaff(me) || noteBranches.length) ? `<p class="muted small">Absence : ${esc(u.absence.motif)}</p>` : ''}</section>
      <section class="card"><h3 class="section-label">Badges</h3><div class="chips">${badgeChips(u) || '<span class="muted">Aucun badge pour le moment.</span>'}</div></section>
    </div>
    <div class="grid g-3">
      <section class="card stat"><span>Membre depuis</span><strong>${fmtDate(u.createdAt || now())}</strong></section>
      <section class="card stat"><span>Messages envoyés</span><strong>${(u.stats || {}).msgs || 0}</strong></section>
      <section class="card stat"><span>Permis</span><strong>${Object.keys(u.licenses || {}).join(' · ') || 'Aucun'}</strong></section>
    </div>
    ${grades.length || roles.length ? `<section class="card"><h3 class="section-label">Grades et rôles</h3>
      ${grades.length ? `<dl class="kv">${grades.map(([f, g]) => `<dt>${esc(FACTIONS[f].short)}</dt><dd>${esc(g)}</dd>`).join('')}</dl>` : ''}
      <div class="chips">${roles.map(roleChip).join('')}</div></section>` : ''}
    ${canCasier ? `<section class="card">
      <div class="card-head"><h3>${icon('file', 18)} Casier judiciaire</h3><span class="muted small">${self && !isPolice(me) && !isStaff(me) ? 'Visible par vous, la police et le staff' : ''}</span></div>
      ${(isPolice(me) || isStaff(me)) && !self ? `<form data-form="casier" data-key="${esc(k)}" class="row-form">
        <select name="type">${CASIER_TYPES.map(t => `<option>${t}</option>`).join('')}</select>
        <input name="motif" required maxlength="160" placeholder="Motif (ex : excès de vitesse, port d'arme illégal)">
        <input name="amount" type="number" min="0" step="50" placeholder="Montant $">
        <button class="btn btn-primary">Ajouter</button></form>` : ''}
      ${!casier.loaded ? '<div class="spinner"></div>' : list(casier).length ? `<ul class="history">${list(casier).map(e => `<li><span class="delta neg">${esc(e.type.slice(0, 3))}</span><div><strong>${esc(e.type)}${e.amount ? ` — ${Number(e.amount).toLocaleString('fr-FR')} $` : ''}</strong><p>${esc(e.motif)}</p><span>${fmtDate(e.ts)} · ${by(e)}</span></div></li>`).join('')}</ul>` : '<p class="empty">Casier vierge.</p>'}
    </section>` : ''}
    ${canWarn ? `<section class="card">
      <div class="card-head"><h3>${icon('alert', 18)} Avertissements du staff</h3><span class="muted small">Visible par le staff et le joueur</span></div>
      ${isStaff(me) && !self ? `<form data-form="warn" data-key="${esc(k)}" class="row-form">
        <select name="level">${SANCTIONS.map(s => `<option>${esc(s)}</option>`).join('')}</select>
        <input name="motif" required maxlength="200" placeholder="Motif (ex : No Fear lors du braquage)">
        <button class="btn btn-danger">Enregistrer</button></form>` : ''}
      ${!warns.loaded ? '<div class="spinner"></div>' : list(warns).length ? `<ul class="history">${list(warns).map(e => `<li><span class="delta neg">${icon('alert', 14)}</span><div><strong>${esc(e.level)}</strong><p>${esc(e.motif)}</p><span>${fmtDate(e.ts)} · ${by(e)}</span></div></li>`).join('')}</ul>` : '<p class="empty">Aucun avertissement.</p>'}
    </section>` : ''}
    ${notes ? `<section class="card">
      <div class="card-head"><h3>${icon('pen', 18)} Suivi et notes internes</h3><span class="muted small">Invisible pour le joueur</span></div>
      <form data-form="note" data-key="${esc(k)}" class="row-form">
        <select name="faction">${(isStaff(me) ? ['staff', ...Object.keys(FACTIONS).filter(f => inBranch(u, f))] : noteBranches).map(f => `<option value="${f}">${f === 'staff' ? 'Staff' : esc(FACTIONS[f].short)}</option>`).join('')}</select>
        <input name="text" required maxlength="400" placeholder="Évaluation de la semaine, comportement, activité…">
        <button class="btn btn-primary">Ajouter</button></form>
      ${!notes.loaded ? '<div class="spinner"></div>' : list(notes).filter(n => isStaff(me) || noteBranches.includes(n.faction)).length
        ? `<ul class="history">${list(notes).filter(n => isStaff(me) || noteBranches.includes(n.faction)).map(e => `<li><span class="delta pos">${esc(e.faction === 'staff' ? 'STF' : (FACTIONS[e.faction] || {}).short || '')}</span><div><p>${esc(e.text)}</p><span>${fmtDate(e.ts)} · ${by(e)}</span></div></li>`).join('')}</ul>` : '<p class="empty">Aucune note.</p>'}
    </section>` : ''}`;
  },
};

/* ---------- Réglages : profil ---------- */
function profileSettings() {
  const me = App.me;
  const a = me.absence || {};
  return `<section class="card">
    <h3 class="section-label">Mon profil</h3>
    <div class="photo-row">${avatar(me, 72, App.key)}
      <div class="btn-row"><label class="btn">${icon('camera', 16)} Changer la photo<input type="file" accept="image/*" id="photo-file" hidden></label>
      ${me.photo ? '<button class="btn btn-danger-ghost" data-action="photo-remove">Retirer</button>' : ''}
      <a class="btn btn-ghost" href="#/profil/${esc(App.key)}">Voir mon profil</a></div></div>
    <p class="muted small">La photo est recadrée en carré et compressée automatiquement.</p>
    <h4 class="section-label">Couleur du profil</h4>
    <div class="swatches">${PROFILE_COLORS.map(([n, c]) => `<button class="swatch ${me.color === c ? 'on' : ''}" style="--c:${c}" title="${n}" data-action="set-color" data-c="${c}"></button>`).join('')}</div>
    <form data-form="profile" class="form-stack">
      <div class="field"><label for="p-status">Statut</label><input id="p-status" name="status" maxlength="60" value="${esc(me.status || '')}" placeholder="Ex : En patrouille dans Manhattan"></div>
      <div class="field"><label for="p-bio">Bio</label><textarea id="p-bio" name="bio" rows="3" maxlength="400" placeholder="Quelques mots sur votre personnage">${esc(me.bio || '')}</textarea></div>
      <div><button class="btn btn-primary">Enregistrer le profil</button></div>
    </form>
  </section>
  <section class="card">
    <h3 class="section-label">Couleur d'accent du site</h3>
    <div class="swatches">${ACCENTS.map(([n, c]) => `<button class="swatch ${me.accent === c || (!me.accent && c === '#0071e3') ? 'on' : ''}" style="--c:${c}" title="${n}" data-action="set-accent" data-c="${c}"></button>`).join('')}</div>
  </section>
  <section class="card">
    <h3 class="section-label">Absence</h3>
    ${isAbsent(me) ? `<div class="notice inline">${icon('clock', 18)}<span>Vous êtes déclaré absent jusqu'au ${fmtBirth(a.to)}.</span></div>` : ''}
    <form data-form="absence" class="form-stack">
      <div class="row-3"><div class="field"><label for="ab-from">Du</label><input id="ab-from" name="from" type="date" required value="${esc(a.from || '')}"></div>
      <div class="field"><label for="ab-to">Au</label><input id="ab-to" name="to" type="date" required value="${esc(a.to || '')}"></div>
      <div class="field"><label for="ab-motif">Motif</label><input id="ab-motif" name="motif" maxlength="120" value="${esc(a.motif || '')}" placeholder="Vacances, examens…"></div></div>
      <div class="btn-row"><button class="btn btn-primary">Déclarer l'absence</button>${a.from ? '<button type="button" class="btn" data-action="absence-clear">Je suis de retour</button>' : ''}</div>
    </form>
  </section>`;
}

async function readPhoto(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error('Choisissez une image.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Image illisible.')); i.src = url; });
    const S = 160, s = Math.min(img.width, img.height);
    const c = document.createElement('canvas'); c.width = c.height = S;
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, S, S);
    return c.toDataURL('image/jpeg', .82);
  } finally { URL.revokeObjectURL(url); }
}
document.addEventListener('change', async e => {
  if (e.target.id !== 'photo-file' || !e.target.files[0]) return;
  try { const data = await readPhoto(e.target.files[0]); await DB.set(`users/${App.key}/photo`, data); toast('Photo de profil mise à jour.', 'ok'); }
  catch (ex) { toast(ex.message, 'error'); }
  e.target.value = '';
});

/* =========================================================================
 * Code de la route
 * ========================================================================= */
function newQuiz(mode) {
  const pool = mode === 'exam' ? shuffle(CODE_QUESTIONS).slice(0, QUIZ_SIZE) : shuffle(CODE_QUESTIONS);
  return { mode, i: 0, score: 0, picked: null, done: false, qs: pool.map(q => { const choices = shuffle(q.a.map((t, j) => ({ t, ok: j === 0 }))); return { q: q.q, choices }; }) };
}
Pages.code = {
  title: () => 'Code de la route',
  render: () => {
    const me = App.me, Q = App.ui.quiz, quiz = me.quiz || {};
    const wait = quiz.lastFail && now() - quiz.lastFail < QUIZ_COOLDOWN ? Math.ceil((QUIZ_COOLDOWN - (now() - quiz.lastFail)) / 60000) : 0;
    if (!Q) return `<div class="page-head"><p class="eyebrow">Auto-école de ${esc(CFG.city)}</p><h1>Code de la route.</h1>
      <p class="lead">L'examen est obligatoire pour demander un permis : ${QUIZ_SIZE} questions tirées au hasard, ${QUIZ_PASS} bonnes réponses minimum.</p></div>
      <div class="grid g-2">
        <section class="card quiz-card">${icon('book', 26)}<h3>Entraînement</h3><p class="muted">Toutes les questions, dans le désordre. La correction s'affiche après chaque réponse. Rien n'est enregistré.</p><button class="btn" data-action="quiz-start" data-mode="train">S'entraîner</button></section>
        <section class="card quiz-card">${icon('file', 26)}<h3>Examen</h3>
          <p class="muted">${quiz.passed ? `Réussi le ${fmtDate(quiz.passedTs)} avec ${quiz.best}/${QUIZ_SIZE}.` : quiz.best != null ? `Meilleur score : ${quiz.best}/${QUIZ_SIZE}.` : 'Pas encore passé.'}</p>
          ${quiz.passed ? '<span class="pill pill-ok">Code obtenu</span>' : wait ? `<span class="pill">Nouvelle tentative dans ${wait} min</span>` : '<button class="btn btn-primary" data-action="quiz-start" data-mode="exam">Passer l\'examen</button>'}</section>
      </div>`;
    if (Q.done) {
      const ok = Q.score >= QUIZ_PASS;
      return `<section class="card quiz-result">${icon(Q.mode === 'exam' ? (ok ? 'check' : 'x') : 'book', 34)}
        <h2>${Q.mode === 'exam' ? (ok ? 'Examen réussi' : 'Examen échoué') : 'Entraînement terminé'}</h2>
        <p class="big-score">${Q.score} / ${Q.qs.length}</p>
        <p class="muted">${Q.mode === 'exam' ? (ok ? 'Vous pouvez maintenant demander vos permis.' : `Il faut ${QUIZ_PASS} bonnes réponses. Nouvelle tentative possible dans ${QUIZ_COOLDOWN / 60000} minutes.`) : 'Continuez à réviser ou tentez l\'examen.'}</p>
        <div class="btn-row center-row"><button class="btn" data-action="quiz-quit">Retour</button>${ok && Q.mode === 'exam' ? '<a class="btn btn-primary" href="#/permis">Demander un permis</a>' : ''}</div></section>`;
    }
    const cur = Q.qs[Q.i];
    const showFix = Q.mode === 'train' && Q.picked != null;
    return `<div class="quiz-top"><span class="muted">${Q.mode === 'exam' ? 'Examen' : 'Entraînement'} · question ${Q.i + 1} / ${Q.qs.length}</span><button class="btn btn-sm" data-action="quiz-quit">Quitter</button></div>
      <div class="quiz-progress"><i style="width:${(Q.i / Q.qs.length) * 100}%"></i></div>
      <section class="card quiz-q"><h2>${esc(cur.q)}</h2>
        <div class="quiz-choices">${cur.choices.map((c, j) => {
          const cls = showFix ? (c.ok ? 'right' : j === Q.picked ? 'wrong' : '') : (Q.picked === j ? 'picked' : '');
          return `<button class="quiz-choice ${cls}" data-action="quiz-pick" data-j="${j}" ${showFix ? 'disabled' : ''}><b>${'ABCD'[j]}</b>${esc(c.t)}</button>`;
        }).join('')}</div>
        <div class="btn-row quiz-next"><button class="btn btn-primary" data-action="quiz-next" ${Q.picked == null ? 'disabled' : ''}>${Q.i + 1 === Q.qs.length ? 'Terminer' : 'Question suivante'}</button></div>
      </section>`;
  },
};

/* =========================================================================
 * Événements
 * ========================================================================= */
Pages.events = {
  title: () => 'Événements',
  render: () => {
    const me = App.me;
    const s = sub('events', { limit: 200 });
    const canCreate = isStaff(me) || Object.keys(FACTIONS).some(f => canManage(me, f));
    const scopes = ['all', ...Object.keys(FACTIONS).filter(f => canManage(me, f))];
    const all = Object.entries(s.data || {}).map(([id, e]) => Object.assign({ id }, e)).filter(e => e.faction === 'all' || canSeeBranch(me, e.faction));
    const t = now();
    const up = all.filter(e => new Date(e.when).getTime() >= t - 3 * 3600000).sort((a, b) => a.when.localeCompare(b.when));
    const past = all.filter(e => new Date(e.when).getTime() < t - 3 * 3600000).sort((a, b) => b.when.localeCompare(a.when)).slice(0, 10);
    return `<div class="page-head"><p class="eyebrow">Agenda</p><h1>Événements.</h1><p class="lead">Cérémonies, convois, opérations et soirées prévues en ville. Les événements d'une branche ne sont visibles que par ses membres.</p></div>
      ${canCreate ? `<section class="card"><div class="card-head"><h3>${icon('plus', 18)} Planifier un événement</h3></div>
        <form data-form="event" class="form-stack">
          <div class="row-2"><div class="field"><label for="ev-title">Titre</label><input id="ev-title" name="title" required maxlength="80" placeholder="Cérémonie de promotion NYPD"></div>
          <div class="field"><label for="ev-when">Date et heure</label><input id="ev-when" name="when" type="datetime-local" required></div></div>
          <div class="row-3"><div class="field"><label for="ev-type">Type</label><select id="ev-type" name="type">${EVENT_TYPES.map(x => `<option>${x}</option>`).join('')}</select></div>
          <div class="field"><label for="ev-place">Lieu</label><input id="ev-place" name="place" maxlength="60" placeholder="Commissariat central"></div>
          <div class="field"><label for="ev-scope">Visible par</label><select id="ev-scope" name="faction">${scopes.map(f => `<option value="${f}">${f === 'all' ? 'Tout le monde' : esc(FACTIONS[f].tab || FACTIONS[f].short)}</option>`).join('')}</select></div></div>
          <div class="field"><label for="ev-desc">Description</label><textarea id="ev-desc" name="desc" rows="2" maxlength="400"></textarea></div>
          <div><button class="btn btn-primary">Publier l'événement</button></div></form></section>` : ''}
      <h3 class="section-label">À venir</h3>
      ${!s.loaded ? '<div class="spinner"></div>' : up.length ? `<div class="events">${up.map(eventCard).join('')}</div>` : '<div class="card"><p class="empty">Aucun événement prévu.</p></div>'}
      ${past.length ? `<h3 class="section-label">Passés</h3><div class="events past">${past.map(eventCard).join('')}</div>` : ''}`;
  },
};
function eventCard(e) {
  const d = new Date(e.when);
  const going = Object.keys(e.going || {});
  const mine = going.includes(App.key);
  const canDel = isStaff(App.me) || e.by === App.key;
  return `<article class="card event">
    <div class="event-date"><strong>${d.getDate()}</strong><span>${d.toLocaleDateString('fr-FR', { month: 'short' })}</span></div>
    <div class="event-body">
      <div class="between"><h3>${esc(e.title)}</h3><span class="pill">${esc(e.faction === 'all' ? 'Public' : (FACTIONS[e.faction] || {}).short || '')}</span></div>
      <p class="muted small">${esc(e.type || '')} · ${d.toLocaleString('fr-FR', { weekday: 'long', hour: '2-digit', minute: '2-digit' })}${e.place ? ' · ' + esc(e.place) : ''}</p>
      ${e.desc ? `<p>${esc(e.desc)}</p>` : ''}
      <div class="between"><span class="muted small">${going.length} participant${going.length > 1 ? 's' : ''} · par ${esc(displayName(userOf(e.by)))}</span>
        <div class="btn-row"><button class="btn btn-sm ${mine ? 'btn-primary' : ''}" data-action="event-go" data-id="${esc(e.id)}">${mine ? icon('check', 14) + ' Je participe' : 'Participer'}</button>
        ${canDel ? `<button class="icon-btn danger" title="Supprimer" data-action="event-del" data-id="${esc(e.id)}">${icon('trash', 16)}</button>` : ''}</div></div>
    </div></article>`;
}

/* =========================================================================
 * Boîte à idées
 * ========================================================================= */
Pages.ideas = {
  title: () => 'Idées',
  render: () => {
    const s = sub('ideas', { limit: 200 });
    const score = e => Object.values(e.votes || {}).reduce((a, b) => a + b, 0);
    const list = Object.entries(s.data || {}).map(([id, e]) => Object.assign({ id }, e)).sort((a, b) => (a.status === 'no') - (b.status === 'no') || score(b) - score(a) || b.ts - a.ts);
    const staff = isStaff(App.me);
    return `<div class="page-head"><p class="eyebrow">Communauté</p><h1>Boîte à idées.</h1><p class="lead">Proposez des améliorations pour le serveur et votez pour celles des autres.</p></div>
      <section class="card"><form data-form="idea" class="form-stack">
        <div class="field"><label for="idea-title">Votre idée</label><input id="idea-title" name="title" required maxlength="90" placeholder="Ex : ajouter un métier de journaliste"></div>
        <div class="field"><label for="idea-text">Détails</label><textarea id="idea-text" name="text" rows="2" maxlength="600"></textarea></div>
        <div><button class="btn btn-primary">Proposer</button></div></form></section>
      ${!s.loaded ? '<div class="spinner"></div>' : list.length ? list.map(e => {
        const v = (e.votes || {})[App.key] || 0;
        const st = IDEA_STATUS[e.status || 'open'];
        return `<article class="card idea">
          <div class="vote"><button class="vote-btn ${v > 0 ? 'on' : ''}" data-action="idea-vote" data-id="${esc(e.id)}" data-v="1" title="Pour">${icon('thumbUp', 16)}</button><strong>${score(e)}</strong><button class="vote-btn ${v < 0 ? 'on down' : ''}" data-action="idea-vote" data-id="${esc(e.id)}" data-v="-1" title="Contre">${icon('thumbDown', 16)}</button></div>
          <div class="idea-body"><div class="between"><h3>${esc(e.title)}</h3><span class="pill ${st[1]}">${st[0]}</span></div>
            ${e.text ? `<p>${esc(e.text)}</p>` : ''}
            <div class="between"><span class="muted small">${esc(displayName(userOf(e.by)))} · ${ago(e.ts)}</span>
            ${staff ? `<div class="btn-row">${Object.entries(IDEA_STATUS).map(([k2, [l]]) => `<button class="btn btn-sm ${e.status === k2 ? 'btn-primary' : ''}" data-action="idea-status" data-id="${esc(e.id)}" data-s="${k2}">${l}</button>`).join('')}<button class="icon-btn danger" data-action="idea-del" data-id="${esc(e.id)}" title="Supprimer">${icon('trash', 16)}</button></div>` : ''}</div>
          </div></article>`;
      }).join('') : '<div class="card"><p class="empty">Aucune idée pour l\'instant. Lancez-vous !</p></div>'}`;
  },
};

/* =========================================================================
 * Classement
 * ========================================================================= */
Pages.classement = {
  title: () => 'Classement',
  render: () => {
    const keys = Object.keys(App.users);
    const month = keys.filter(k => monthMsgs(App.users[k]) > 0).sort((a, b) => monthMsgs(App.users[b]) - monthMsgs(App.users[a])).slice(0, 10);
    const total = keys.filter(k => ((App.users[k].stats || {}).msgs || 0) > 0).sort((a, b) => App.users[b].stats.msgs - App.users[a].stats.msgs).slice(0, 10);
    const drivers = keys.filter(k => Object.keys(App.users[k].licenses || {}).length).sort((a, b) => (App.users[b].points ?? MAX_POINTS) - (App.users[a].points ?? MAX_POINTS) || Object.keys(App.users[b].licenses).length - Object.keys(App.users[a].licenses).length).slice(0, 10);
    const row = (k, i, val) => `<li class="rank-row" data-action="profile" data-key="${esc(k)}"><span class="rank-pos p${i + 1}">${i + 1}</span>${avatar(App.users[k], 34, k)}<div class="person-txt"><strong>${esc(displayName(App.users[k]))}</strong><span>${esc(titleOf(App.users[k], App.me) || 'Citoyen')}</span></div><strong class="rank-val">${val}</strong></li>`;
    const card = (title, ic, arr, val) => `<section class="card"><div class="card-head"><h3>${icon(ic, 18)} ${title}</h3></div>${arr.length ? `<ol class="ranking">${arr.map((k, i) => row(k, i, val(k))).join('')}</ol>` : '<p class="empty">Pas encore de données.</p>'}</section>`;
    return `<div class="page-head"><p class="eyebrow">${new Date().toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</p><h1>Classement.</h1><p class="lead">Les citoyens les plus actifs de ${esc(CFG.city)}. Le premier du mois reçoit le badge « Joueur du mois ».</p></div>
      <div class="grid g-3">
        ${card('Messages du mois', 'trophy', month, k => monthMsgs(App.users[k]))}
        ${card('Messages au total', 'msg', total, k => App.users[k].stats.msgs)}
        ${card('Meilleurs conducteurs', 'car', drivers, k => (App.users[k].points ?? MAX_POINTS) + ' pts')}
      </div>`;
  },
};

/* =========================================================================
 * Recherche globale (Ctrl + K)
 * ========================================================================= */
function openSearch() {
  const pages = navItems().map(n => ({ label: n.label, href: '#/' + n.id, ic: n.icon })).concat([{ label: 'Code de la route', href: '#/code', ic: 'file' }, { label: 'Mon profil', href: '#/profil/' + App.key, ic: 'user' }]);
  const results = q => {
    q = q.trim().toLowerCase();
    if (!q) return '<p class="empty small">Tapez un nom, un salon ou une page.</p>';
    const people = Object.keys(App.users).filter(k => [displayName(App.users[k]), App.users[k].pseudo, App.users[k].idNumber].some(x => String(x || '').toLowerCase().includes(q))).slice(0, 6);
    const chans = myChannels().filter(c => c.name.includes(q) || c.desc.toLowerCase().includes(q)).slice(0, 4);
    const pg = pages.filter(p => p.label.toLowerCase().includes(q)).slice(0, 4);
    const sec = (t, items) => items.length ? `<p class="conv-section">${t}</p>${items.join('')}` : '';
    const out = sec('Citoyens', people.map(k => `<a class="search-item" href="#/profil/${esc(k)}" data-action="goto" data-href="#/profil/${esc(k)}">${avatar(App.users[k], 30, k)}<span><strong>${esc(displayName(App.users[k]))}</strong><small>@${esc(App.users[k].pseudo)}</small></span></a>`))
      + sec('Salons', chans.map(c => `<a class="search-item" href="#/messages/${c.id}" data-action="goto" data-href="#/messages/${c.id}"><span class="conv-ic sm">${icon('hash', 15)}</span><span><strong>#${esc(c.name)}</strong><small>${esc(c.desc)}</small></span></a>`))
      + sec('Pages', pg.map(p => `<a class="search-item" href="${p.href}" data-action="goto" data-href="${p.href}"><span class="conv-ic sm">${icon(p.ic, 15)}</span><span><strong>${esc(p.label)}</strong></span></a>`));
    return out || '<p class="empty small">Aucun résultat.</p>';
  };
  const m = openModal(`<div class="search big">${icon('search', 16)}<input id="global-search" placeholder="Rechercher un citoyen, un salon, une page…" autofocus autocomplete="off"></div><div class="search-results">${results('')}</div>`);
  const input = $('#global-search', m);
  input.addEventListener('input', () => { $('.search-results', m).innerHTML = results(input.value); });
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = $('.search-item', m); if (a) { closeModal(); go(a.dataset.href); } } });
}
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && App.me) { e.preventDefault(); openSearch(); } });

/* =========================================================================
 * Administration : statistiques, journal, modèles Discord
 * ========================================================================= */
function barChart(rows, unit = '') {
  const max = Math.max(1, ...rows.map(r => r[1]));
  return `<div class="bars">${rows.map(([l, v]) => `<div class="bar-row"><span class="bar-l">${esc(l)}</span><span class="bar-track"><i style="width:${(v / max) * 100}%"></i></span><span class="bar-v">${v}${unit}</span></div>`).join('')}</div>`;
}
function admStats() {
  const users = Object.values(App.users);
  const weeks = [];
  for (let w = 7; w >= 0; w--) {
    const end = now() - w * 7 * 86400000, start = end - 7 * 86400000;
    weeks.push([new Date(start).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit' }), users.filter(u => u.createdAt >= start && u.createdAt < end).length]);
  }
  const branches = Object.keys(FACTIONS).map(f => [FACTIONS[f].tab || FACTIONS[f].short, users.filter(u => inBranch(u, f)).length]);
  const lic = LICENSES.map(l => [l.name, users.filter(u => (u.licenses || {})[l.id]).length]);
  const msgs = users.reduce((n, u) => n + ((u.stats || {}).msgs || 0), 0);
  return `<div class="grid g-3">
      <section class="card stat"><span>Comptes</span><strong>${users.length}</strong></section>
      <section class="card stat"><span>En ligne</span><strong>${Object.keys(App.users).filter(isOnline).length}</strong></section>
      <section class="card stat"><span>Messages envoyés</span><strong>${msgs}</strong></section>
    </div>
    <div class="grid g-2">
      <section class="card"><h3 class="section-label">Nouveaux comptes par semaine</h3>${barChart(weeks)}</section>
      <section class="card"><h3 class="section-label">Membres par branche</h3>${barChart(branches)}</section>
    </div>
    <section class="card"><h3 class="section-label">Permis délivrés</h3>${barChart(lic)}</section>`;
}
function admJournal() {
  const s = sub('logs', { limit: 150 });
  const list = Object.values(s.data || {}).sort((a, b) => b.ts - a.ts);
  return `<section class="card"><div class="card-head"><h3>${icon('list', 18)} Journal d'activité</h3><span class="muted small">150 dernières actions</span></div>
    ${!s.loaded ? '<div class="spinner"></div>' : list.length ? `<ul class="history">${list.map(e => `<li><span class="delta pos">${icon('check', 13)}</span><div><p>${esc(e.text)}</p><span>${fmtDate(e.ts)} à ${fmtTime(e.ts)} · ${esc(displayName(userOf(e.by)))}</span></div></li>`).join('')}</ul>` : '<p class="empty">Aucune action enregistrée.</p>'}</section>`;
}
const TEMPLATES = {
  bienvenue: { label: 'Bienvenue (carte acceptée)', make: (n, d) => `🎉 **Bienvenue à ${CFG.city}, ${n} !**\nTa carte d'identité a été validée${d.extra ? ` (métier : ${d.extra})` : ''}. Connecte-toi au portail avec ton pseudo Roblox et le mot de passe provisoire reçu.` },
  promotion: { label: 'Promotion', make: (n, d) => `📈 **Promotion** — ${n} est promu au grade de **${d.extra || '…'}**. Félicitations !` },
  retrogradation: { label: 'Rétrogradation', make: (n, d) => `📉 **Rétrogradation** — ${n} est rétrogradé au grade de **${d.extra || '…'}**${d.reason ? `. Motif : ${d.reason}` : ''}.` },
  recrutement: { label: 'Recrutement', make: (n, d) => `🤝 **Recrutement** — ${n} rejoint ${d.extra || 'nos rangs'}. Bienvenue dans l'équipe !` },
  renvoi: { label: 'Renvoi', make: (n, d) => `🚪 **Renvoi** — ${n} ne fait plus partie de ${d.extra || 'la branche'}${d.reason ? `. Motif : ${d.reason}` : ''}.` },
  permis: { label: 'Permis délivré', make: (n, d) => `🚗 **Permis** — ${n} a obtenu le ${d.extra || 'permis'}. Bonne route !` },
  essai: { label: 'Fin de période d\'essai', make: (n, d) => `✅ **Période d'essai validée** — ${n} est confirmé${d.extra ? ` au sein de ${d.extra}` : ''}. Bravo !` },
  avertissement: { label: 'Avertissement', make: (n, d) => `⚠️ **Sanction** — ${n} reçoit : ${d.extra || 'un avertissement'}${d.reason ? `. Motif : ${d.reason}` : ''}.` },
};
function admModeles() {
  const t = TEMPLATES[App.ui.tplType] ? App.ui.tplType : 'bienvenue';
  const k = App.ui.tplUser && App.users[App.ui.tplUser] ? App.ui.tplUser : '';
  const name = k ? displayName(App.users[k]) : '[Nom]';
  const text = TEMPLATES[t].make(name, { extra: App.ui.tplExtra || '', reason: App.ui.tplReason || '' });
  return `<section class="card"><div class="card-head"><h3>${icon('msg', 18)} Modèles de messages Discord</h3></div>
    <div class="row-2"><div class="field"><label for="tpl-type">Message</label><select id="tpl-type" data-input="tpl-type">${Object.entries(TEMPLATES).map(([id, x]) => `<option value="${id}" ${id === t ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select></div>
    <div class="field"><label for="tpl-user">Joueur</label><select id="tpl-user" data-input="tpl-user"><option value="">—</option>${Object.keys(App.users).sort().map(x => `<option value="${esc(x)}" ${x === k ? 'selected' : ''}>${esc(displayName(App.users[x]))}</option>`).join('')}</select></div></div>
    <div class="row-2"><div class="field"><label for="tpl-extra">Grade, métier, branche ou permis</label><input id="tpl-extra" data-input="tpl-extra" value="${esc(App.ui.tplExtra || '')}" placeholder="Ex : Captain"></div>
    <div class="field"><label for="tpl-reason">Motif (facultatif)</label><input id="tpl-reason" data-input="tpl-reason" value="${esc(App.ui.tplReason || '')}"></div></div>
    <pre class="tpl-preview">${esc(text)}</pre>
    <div class="btn-row"><button class="btn btn-primary" data-action="copy" data-text="${esc(text)}">${icon('copy', 16)} Copier</button>
    ${(App.config || {}).webhook ? `<button class="btn" data-action="tpl-send" data-text="${esc(text)}">Envoyer sur Discord</button>` : ''}</div></section>`;
}
function admConfig() {
  const c = App.config || {};
  return `<section class="card"><h3 class="section-label">Message d'accueil épinglé</h3>
      <form data-form="pinned" class="form-stack"><div class="field"><label for="pin-text">Affiché en haut de l'accueil de tous les joueurs</label><textarea id="pin-text" name="text" rows="2" maxlength="400" placeholder="Ex : Événement ce soir à 21 h au port !">${esc((c.pinned || {}).text || '')}</textarea></div>
      <div class="btn-row"><button class="btn btn-primary">Épingler</button>${c.pinned ? '<button type="button" class="btn" data-action="pin-clear">Retirer</button>' : ''}</div></form></section>
    <section class="card"><h3 class="section-label">Webhook Discord</h3>
      <p class="muted small">Les promotions, cartes acceptées, annonces et événements publics sont postés automatiquement dans le salon Discord du webhook. Attention : l'adresse est lisible par les joueurs connectés, un joueur malveillant pourrait l'utiliser pour poster dans ce salon.</p>
      <form data-form="webhook" class="row-form"><input name="url" type="url" value="${esc(c.webhook || '')}" placeholder="https://discord.com/api/webhooks/…"><button class="btn btn-primary">Enregistrer</button>${c.webhook ? '<button type="button" class="btn" data-action="webhook-test">Tester</button>' : ''}</form></section>`;
}

/* =========================================================================
 * Actions et formulaires
 * ========================================================================= */
Object.assign(Actions, {
  'profile': el => go('#/profil/' + el.dataset.key),
  'open-search': () => openSearch(),
  'photo-remove': async () => { await DB.remove(`users/${App.key}/photo`); toast('Photo retirée.'); },
  'set-color': async el => { await DB.set(`users/${App.key}/color`, el.dataset.c); },
  'set-accent': async el => { await DB.set(`users/${App.key}/accent`, el.dataset.c === '#0071e3' ? null : el.dataset.c); },
  'absence-clear': async () => { await DB.remove(`users/${App.key}/absence`); toast('Bon retour parmi nous !', 'ok'); },
  'quiz-start': el => {
    const q = App.me.quiz || {};
    if (el.dataset.mode === 'exam' && q.lastFail && now() - q.lastFail < QUIZ_COOLDOWN) return toast('Attendez avant de repasser l\'examen.');
    App.ui.quiz = newQuiz(el.dataset.mode); render();
  },
  'quiz-quit': () => { App.ui.quiz = null; render(); },
  'quiz-pick': el => { const Q = App.ui.quiz; if (!Q || (Q.mode === 'train' && Q.picked != null)) return; Q.picked = +el.dataset.j; render(); },
  'quiz-next': async () => {
    const Q = App.ui.quiz; if (!Q || Q.picked == null) return;
    if (Q.qs[Q.i].choices[Q.picked].ok) Q.score++;
    Q.picked = null; Q.i++;
    if (Q.i >= Q.qs.length) {
      Q.done = true;
      if (Q.mode === 'exam') {
        const prev = App.me.quiz || {};
        const ok = Q.score >= QUIZ_PASS;
        await DB.set(`users/${App.key}/quiz`, { best: Math.max(prev.best || 0, Q.score), passed: !!prev.passed || ok, passedTs: prev.passedTs || (ok ? now() : null), lastFail: ok ? null : now() });
        if (ok) { notify(App.key, 'Code de la route réussi', `Score : ${Q.score}/${QUIZ_SIZE}. Vous pouvez demander vos permis.`, '#/permis'); logAction(`${displayName(App.me)} a réussi le code de la route (${Q.score}/${QUIZ_SIZE}).`); }
      }
    }
    render();
  },
  'event-go': async el => { const p = `events/${el.dataset.id}/going/${App.key}`; if ((await DB.get(p))) await DB.remove(p); else await DB.set(p, true); },
  'event-del': async el => { if (await confirmBox('Supprimer l\'événement', 'Il disparaîtra pour tout le monde.', 'Supprimer', true)) { await DB.remove('events/' + el.dataset.id); logAction('Événement supprimé.'); } },
  'idea-vote': async el => { const p = `ideas/${el.dataset.id}/votes/${App.key}`; const cur = await DB.get(p); const v = +el.dataset.v; if (cur === v) await DB.remove(p); else await DB.set(p, v); },
  'idea-status': async el => { await DB.set(`ideas/${el.dataset.id}/status`, el.dataset.s); const i = await DB.get('ideas/' + el.dataset.id); if (i) notify(i.by, 'Votre idée a été examinée', `« ${i.title} » : ${IDEA_STATUS[el.dataset.s][0]}.`, '#/ideas'); },
  'idea-del': async el => { if (await confirmBox('Supprimer l\'idée', 'Elle sera supprimée définitivement.', 'Supprimer', true)) DB.remove('ideas/' + el.dataset.id); },
  'pin-clear': async () => { await DB.remove('config/pinned'); logAction('Message d\'accueil retiré.'); },
  'webhook-test': () => { discord(`✅ Test du webhook depuis le portail ${CFG.serverName}.`); toast('Message de test envoyé. Vérifiez le salon Discord.'); },
  'tpl-send': el => { discord(el.dataset.text); toast('Envoyé sur Discord.', 'ok'); },
});
Object.assign(Inputs, {
  'tpl-type': el => { App.ui.tplType = el.value; scheduleRender(); },
  'tpl-user': el => { App.ui.tplUser = el.value; scheduleRender(); },
  'tpl-extra': el => { App.ui.tplExtra = el.value; scheduleRender(); },
  'tpl-reason': el => { App.ui.tplReason = el.value; scheduleRender(); },
});
Object.assign(Forms, {
  'profile': async f => { await DB.update('users/' + App.key, { status: f.status.value.trim(), bio: f.bio.value.trim() }); toast('Profil enregistré.', 'ok'); },
  'absence': async f => {
    const from = f.from.value, to = f.to.value;
    if (to < from) throw new Error('La date de fin doit être après la date de début.');
    await DB.set(`users/${App.key}/absence`, { from, to, motif: f.motif.value.trim() });
    toast('Absence déclarée.', 'ok');
  },
  'casier': async f => {
    const k = f.dataset.key, u = userOf(k);
    if (!isPolice(App.me) && !isStaff(App.me)) throw new Error('Réservé aux forces de l\'ordre.');
    const e = { type: f.type.value, motif: f.motif.value.trim(), amount: +f.amount.value || 0, by: App.key, ts: now() };
    await DB.push('casier/' + k, e);
    notify(k, 'Nouvelle inscription au casier', `${e.type}${e.amount ? ` de ${e.amount} $` : ''} — ${e.motif}`, '#/profil/' + k);
    logAction(`${e.type} pour ${displayName(u)} : ${e.motif}`);
    f.motif.value = ''; f.amount.value = '';
  },
  'warn': async f => {
    const k = f.dataset.key, u = userOf(k);
    if (!isStaff(App.me)) throw new Error('Réservé au staff.');
    const e = { level: f.level.value, motif: f.motif.value.trim(), by: App.key, ts: now() };
    await DB.push('warns/' + k, e);
    notify(k, 'Sanction du staff', `${e.level} — ${e.motif}`, '#/profil/' + k);
    logAction(`Sanction « ${e.level} » pour ${displayName(u)} : ${e.motif}`);
    f.motif.value = '';
  },
  'note': async f => {
    const k = f.dataset.key;
    await DB.push('notes/' + k, { faction: f.faction.value, text: f.text.value.trim(), by: App.key, ts: now() });
    f.text.value = '';
  },
  'event': async f => {
    const e = { title: f.title.value.trim(), when: f.when.value, type: f.type.value, place: f.place.value.trim(), faction: f.faction.value, desc: f.desc.value.trim(), by: App.key, ts: now() };
    if (e.faction !== 'all' && !canManage(App.me, e.faction)) throw new Error('Vous ne gérez pas cette branche.');
    if (e.faction === 'all' && !isStaff(App.me) && !Object.keys(FACTIONS).some(x => canManage(App.me, x))) throw new Error('Non autorisé.');
    await DB.push('events', e);
    logAction(`Événement « ${e.title} » publié.`);
    if (e.faction === 'all') discord(`📅 **${e.title}** — ${new Date(e.when).toLocaleString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}${e.place ? ` · ${e.place}` : ''}${e.desc ? `\n${e.desc}` : ''}`);
    f.reset(); toast('Événement publié.', 'ok');
  },
  'idea': async f => { await DB.push('ideas', { title: f.title.value.trim(), text: f.text.value.trim(), by: App.key, ts: now(), status: 'open' }); f.reset(); toast('Idée proposée. Merci !', 'ok'); },
  'pinned': async f => { await DB.set('config/pinned', { text: f.text.value.trim(), by: App.key, ts: now() }); logAction('Message d\'accueil épinglé.'); toast('Message épinglé.', 'ok'); },
  'webhook': async f => {
    const url = f.url.value.trim();
    if (url && !/^https:\/\/(discord|discordapp)\.com\/api\/webhooks\//.test(url)) throw new Error('Adresse de webhook Discord invalide.');
    await DB.set('config/webhook', url || null); logAction(url ? 'Webhook Discord configuré.' : 'Webhook Discord retiré.'); toast('Webhook enregistré.', 'ok');
  },
});
