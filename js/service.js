'use strict';
/* =========================================================================
 * Service (prise de service, appels, rapports), Urgences, Avis de recherche,
 * Galerie, Journal de la ville, amendes à payer.
 * ========================================================================= */

const SERVICE_BRANCHES = ['nypd', 'ems', 'gdc', 'gf', 'fear', 'taxi', 'livraison'];
const CALL_TYPES = { police: { label: 'Police', branches: ['nypd', 'fear', 'gf'], c: '#1f4fff', icon: 'shield' }, ems: { label: 'Pompiers / EMS', branches: ['ems'], c: '#d63a3a', icon: 'siren' },
  taxi: { label: 'Taxi', branches: ['taxi'], c: '#d4a017', icon: 'car', service: true }, livraison: { label: 'Livraison', branches: ['livraison'], c: '#6d4c41', icon: 'download', service: true } };
const weekNo = (t = now()) => Math.floor((t - Date.UTC(1970, 0, 5)) / (7 * 86400000));
const myServiceBranches = u => SERVICE_BRANCHES.filter(f => inBranch(u, f));
const isServiceMember = u => !!u && (myServiceBranches(u).length > 0);
const isLaw = u => isStaff(u) || ['nypd', 'fear', 'gf'].some(f => inBranch(u, f));
const isWriter = u => isStaff(u) || hasRole(u, 'Journaliste');
function myService() { const s = App.service || {}; return s[App.key] || null; }
function weekMs(s) { if (!s) return 0; let ms = s.total && s.total.wk === weekNo() ? s.total.ms : 0; if (s.on && s.since) ms += now() - s.since; return ms; }
const fmtDur = ms => { const m = Math.floor(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
function onDuty(branches) { return Object.entries(App.service || {}).filter(([k, s]) => s && s.on && branches.includes(s.faction) && App.users[k]).map(([k]) => k); }

async function compressImage(file, max = 900, q = .72) {
  if (!file || !/^image\//.test(file.type)) throw new Error('Choisissez une image.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Image illisible.')); i.src = url; });
    const s = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', q);
  } finally { URL.revokeObjectURL(url); }
}
const safeImg = s => typeof s === 'string' && s.startsWith('data:image/') ? s : '';

/* ---------- Service ---------- */
Pages.service = {
  title: () => 'Service',
  render: () => {
    const me = App.me, mine = myServiceBranches(me);
    if (!mine.length && !isStaff(me)) return `<div class="card notice">${icon('lock')}<span>Le service est réservé aux métiers : NYPD, Pompiers/EMS, Garde du corps, Garde-frontières, F.E.A.R, Taxi et Livraison.</span></div>`;
    const s = myService(), on = s && s.on;
    const branches = mine.length ? mine : SERVICE_BRANCHES;
    const callTypes = Object.entries(CALL_TYPES).filter(([, t]) => isStaff(me) || t.branches.some(f => mine.includes(f)));
    const calls = sub('calls', { limit: 60 });
    const list = Object.entries(calls.data || {}).map(([id, c]) => Object.assign({ id }, c))
      .filter(c => callTypes.some(([k]) => k === c.type) && c.status !== 'done').sort((a, b) => b.ts - a.ts);
    const rep = sub('reports', { limit: 100 });
    const reports = Object.values(rep.data || {}).filter(r => r.by === App.key || isStaff(me) || canManage(me, r.faction)).sort((a, b) => b.ts - a.ts).slice(0, 10);
    const duty = onDuty(branches);
    return `
    <section class="card duty ${on ? 'on' : ''}">
      <div><p class="eyebrow">${on ? 'En service' : 'Hors service'}${on ? ' · ' + esc(branchLabel(s.faction)) : ''}</p>
        <strong class="duty-time">${on ? fmtDur(now() - s.since) : '—'}</strong>
        <span class="muted small">${fmtDur(weekMs(s))} cette semaine</span></div>
      <div class="duty-act">
        ${!on && branches.length > 1 ? `<select id="duty-branch" aria-label="Branche">${branches.map(f => `<option value="${f}">${esc(branchLabel(f))}</option>`).join('')}</select>` : ''}
        <button class="btn ${on ? 'btn-light' : 'btn-primary'}" data-action="duty-toggle">${on ? 'Fin de service' : 'Prendre mon service'}</button>
      </div>
    </section>
    <div class="grid g-2">
      <section class="card"><div class="card-head"><h3>${icon('siren', 18)} Appels en cours</h3><span class="muted small">${list.length}</span></div>
        ${!calls.loaded ? '<div class="spinner"></div>' : list.length ? `<ul class="calls">${list.map(callRow).join('')}</ul>` : '<p class="empty">Aucun appel en cours. La ville est calme.</p>'}</section>
      <section class="card"><div class="card-head"><h3>${icon('users', 18)} En service maintenant</h3><span class="muted small">${duty.length}</span></div>
        ${duty.length ? `<ul class="people">${duty.map(k => personRow(k, `<span class="small muted">${esc(branchLabel(App.service[k].faction))} · ${fmtDur(now() - App.service[k].since)}</span>`)).join('')}</ul>` : '<p class="empty">Personne en service.</p>'}</section>
    </div>
    <section class="card"><div class="card-head"><h3>${icon('file', 18)} Rapport d'intervention</h3></div>
      <form data-form="report" class="form-stack">
        <div class="row-2"><div class="field"><label for="rp-title">Intervention</label><input id="rp-title" name="title" required maxlength="80" placeholder="Braquage de la supérette"></div>
        <div class="field"><label for="rp-lieu">Lieu</label><input id="rp-lieu" name="lieu" maxlength="60" placeholder="5th Avenue"></div></div>
        <div class="row-2"><div class="field"><label for="rp-branch">Branche</label><select id="rp-branch" name="faction">${branches.map(f => `<option value="${f}">${esc(branchLabel(f))}</option>`).join('')}</select></div>
        <div class="field"><label for="rp-people">Personnes impliquées</label><input id="rp-people" name="people" maxlength="120" placeholder="Suspects, victimes, agents"></div></div>
        <div class="field"><label for="rp-text">Déroulé</label><textarea id="rp-text" name="text" rows="3" required maxlength="1500"></textarea></div>
        <div><button class="btn btn-primary">Envoyer le rapport</button></div></form>
      ${reports.length ? `<h4 class="section-label">Derniers rapports</h4><ul class="history">${reports.map(r => `<li><span class="delta pos">${esc((FACTIONS[r.faction] || {}).short || '')}</span><div><strong>${esc(r.title)}${r.lieu ? ' — ' + esc(r.lieu) : ''}</strong><p>${esc(r.text)}</p>${r.people ? `<p class="muted small">Impliqués : ${esc(r.people)}</p>` : ''}<span>${fmtDate(r.ts)} à ${fmtTime(r.ts)} · ${esc(displayName(userOf(r.by)))}</span></div></li>`).join('')}</ul>` : ''}
    </section>`;
  },
};
function callRow(c) {
  const t = CALL_TYPES[c.type] || CALL_TYPES.police;
  const takers = Object.keys(c.takers || {});
  const mine = takers.includes(App.key);
  return `<li class="call"><span class="call-dot ${c.status === 'open' ? 'open' : ''}"></span>
    <div class="call-body"><strong>${esc(c.motif)}</strong><span class="muted small">${esc(t.label)} · ${esc(c.lieu || 'lieu inconnu')} · ${ago(c.ts)} · ${takers.length} en route</span>
    <span class="muted small">Appel de ${esc(displayName(userOf(c.from)))}</span></div>
    <div class="btn-row">${mine ? `<button class="btn btn-sm" data-action="call-done" data-id="${esc(c.id)}">Terminé</button>` : `<button class="btn btn-sm btn-primary" data-action="call-take" data-id="${esc(c.id)}">J'y vais</button>`}</div></li>`;
}

/* ---------- Urgences (tout le monde) ---------- */
Pages.urgences = {
  title: () => 'Urgences',
  render: () => {
    const calls = sub('calls', { limit: 60 });
    const mine = Object.entries(calls.data || {}).map(([id, c]) => Object.assign({ id }, c)).filter(c => c.from === App.key).sort((a, b) => b.ts - a.ts).slice(0, 8);
    
    return `<div class="page-head"><p class="eyebrow">Numéro d'urgence</p><h1>Urgences.</h1><p class="lead">Police, secours, taxi ou livraison : les équipes en service reçoivent ton appel tout de suite.</p></div>
      <form class="card form-card" data-form="call">
        <div class="call-pick">${Object.entries(CALL_TYPES).map(([k, t], i) => { const n = onDuty(t.branches).length; return `<label class="choice"><input type="radio" name="type" value="${k}" ${i ? '' : 'required checked'}><span><strong>${icon(t.icon, 18)} ${esc(t.label)}</strong><small>${n} en service</small></span></label>`; }).join('')}</div>
        <div class="field"><label for="call-motif">Que se passe-t-il ?</label><input id="call-motif" name="motif" required maxlength="100" placeholder="Accident sur le pont, deux blessés"></div>
        <div class="field"><label for="call-lieu">Où ?</label><input id="call-lieu" name="lieu" maxlength="60" placeholder="Pont de Brooklyn"></div>
        <p class="form-error"></p>
        <button class="btn btn-danger btn-block btn-lg">Appeler</button>
      </form>
      ${mine.length ? `<section class="card"><h3 class="section-label">Mes appels</h3><ul class="history">${mine.map(c => `<li><span class="delta ${c.status === 'done' ? 'pos' : 'neg'}">${c.status === 'open' ? '…' : c.status === 'taken' ? icon('car', 14) : icon('check', 14)}</span><div><strong>${esc(c.motif)}</strong><p>${c.status === 'open' ? 'En attente d\'une équipe' : c.status === 'taken' ? `${Object.keys(c.takers || {}).length} équipe(s) en route` : 'Intervention terminée'}</p><span>${ago(c.ts)}</span></div></li>`).join('')}</ul></section>` : ''}`;
  },
};

/* ---------- Avis de recherche ---------- */
Pages.wanted = {
  title: () => 'Avis de recherche',
  render: () => {
    const s = sub('wanted', { limit: 60 });
    const list = Object.entries(s.data || {}).map(([id, w]) => Object.assign({ id }, w)).filter(w => w.active).sort((a, b) => (b.prime || 0) - (a.prime || 0) || b.ts - a.ts);
    const law = isLaw(App.me);
    return `<div class="page-head"><p class="eyebrow">Forces de l'ordre</p><h1>Recherchés.</h1><p class="lead">Vous avez vu l'une de ces personnes ? Passez par l'appli Urgences.</p></div>
      ${law ? `<section class="card"><div class="card-head"><h3>${icon('plus', 18)} Publier un avis</h3></div>
        <form data-form="wanted" class="form-stack">
          <div class="row-2"><div class="field"><label for="wa-name">Nom ou surnom</label><input id="wa-name" name="name" required maxlength="50"></div>
          <div class="field"><label for="wa-prime">Prime ($)</label><input id="wa-prime" name="prime" type="number" min="0" step="100"></div></div>
          <div class="field"><label for="wa-motif">Motif</label><input id="wa-motif" name="motif" required maxlength="120" placeholder="Braquage à main armée, délit de fuite"></div>
          <div class="field"><label for="wa-desc">Signalement</label><input id="wa-desc" name="desc" maxlength="160" placeholder="Vu à Queens, berline noire"></div>
          <div class="btn-row"><label class="btn">${icon('camera', 16)} Photo<input type="file" accept="image/*" id="wanted-photo" hidden></label><span class="muted small" id="wanted-photo-state">${App.ui.wantedPhoto ? 'Photo ajoutée' : 'Facultatif'}</span><button class="btn btn-primary">Publier</button></div>
        </form></section>` : ''}
      ${!s.loaded ? '<div class="spinner"></div>' : list.length ? `<div class="wanted-grid">${list.map(w => `<article class="card wanted">
        <div class="wanted-photo">${safeImg(w.photo) ? `<img src="${esc(w.photo)}" alt="">` : icon('user', 46)}</div>
        <div class="wanted-body"><span class="wanted-tag">Recherché</span><h3>${esc(w.name)}</h3><p>${esc(w.motif)}</p>${w.desc ? `<p class="muted small">${esc(w.desc)}</p>` : ''}
          ${w.prime ? `<strong class="wanted-prime">Prime : ${Number(w.prime).toLocaleString('fr-FR')} $</strong>` : ''}
          <span class="muted small">Publié ${ago(w.ts)} par ${esc(displayName(userOf(w.by)))}</span>
          ${law ? `<button class="btn btn-sm" data-action="wanted-close" data-id="${esc(w.id)}">${icon('check', 14)} Arrêté / retirer</button>` : ''}</div></article>`).join('')}</div>`
        : '<div class="card"><p class="empty">Personne n\'est recherché pour le moment.</p></div>'}`;
  },
};

/* ---------- Galerie ---------- */
Pages.gallery = {
  title: () => 'Galerie',
  render: () => {
    const s = sub('gallery', { limit: 60 });
    const list = Object.entries(s.data || {}).map(([id, g]) => Object.assign({ id }, g)).sort((a, b) => b.ts - a.ts);
    return `<div class="page-head"><p class="eyebrow">Souvenirs</p><h1>Galerie.</h1><p class="lead">Les plus belles captures de la ville. Les 60 dernières sont gardées.</p></div>
      <section class="card"><form data-form="gallery" class="row-form">
        <label class="btn">${icon('camera', 16)} Choisir une photo<input type="file" accept="image/*" id="gallery-photo" hidden></label>
        <input name="caption" maxlength="120" placeholder="Légende (facultatif)">
        <button class="btn btn-primary" ${App.ui.galleryPhoto ? '' : 'disabled'}>Publier</button></form>
        ${App.ui.galleryPhoto ? `<img class="gallery-preview" src="${esc(App.ui.galleryPhoto)}" alt="Aperçu">` : ''}</section>
      ${!s.loaded ? '<div class="spinner"></div>' : list.length ? `<div class="gallery">${list.map(g => {
        const likes = Object.keys(g.likes || {}), liked = likes.includes(App.key);
        return `<figure class="card shot">${safeImg(g.img) ? `<img src="${esc(g.img)}" alt="${esc(g.caption || 'Capture')}" loading="lazy">` : ''}
          <figcaption><div><strong class="link-name" data-action="profile" data-key="${esc(g.by)}">${esc(displayName(userOf(g.by)))}</strong>${g.caption ? `<p>${esc(g.caption)}</p>` : ''}</div>
          <div class="btn-row"><button class="btn btn-sm ${liked ? 'btn-primary' : ''}" data-action="shot-like" data-id="${esc(g.id)}" aria-label="J'aime">${icon('star', 14)} ${likes.length}</button>
          ${g.by === App.key || isStaff(App.me) ? `<button class="icon-btn danger" data-action="shot-del" data-id="${esc(g.id)}" aria-label="Supprimer">${icon('trash', 16)}</button>` : ''}</div></figcaption></figure>`;
      }).join('')}</div>` : '<div class="card"><p class="empty">Aucune photo pour l\'instant. Partage la première !</p></div>'}`;
  },
};

/* ---------- Journal de la ville ---------- */
Pages.news = {
  title: () => 'Journal',
  render: () => {
    const s = sub('news', { limit: 40 });
    const list = Object.entries(s.data || {}).map(([id, n]) => Object.assign({ id }, n)).sort((a, b) => b.ts - a.ts);
    return `<div class="page-head"><p class="eyebrow">${esc(CFG.city)} Daily</p><h1>Le Journal.</h1><p class="lead">L'actualité de la ville, écrite par les journalistes RP.${isWriter(App.me) ? '' : ' Pour écrire, demande le rôle Journaliste au staff.'}</p></div>
      ${isWriter(App.me) ? `<section class="card"><form data-form="news" class="form-stack">
        <div class="field"><label for="nw-title">Titre</label><input id="nw-title" name="title" required maxlength="100" placeholder="Braquage spectaculaire à la banque centrale"></div>
        <div class="field"><label for="nw-text">Article</label><textarea id="nw-text" name="text" rows="4" required maxlength="3000"></textarea></div>
        <div><button class="btn btn-primary">Publier l'article</button></div></form></section>` : ''}
      ${!s.loaded ? '<div class="spinner"></div>' : list.length ? list.map((n, i) => `<article class="card article ${i === 0 ? 'lead-article' : ''}">
        <p class="eyebrow">${new Date(n.ts).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })} · par ${esc(displayName(userOf(n.by)))}</p>
        <h2>${esc(n.title)}</h2><p class="article-txt">${esc(n.text)}</p>
        ${n.by === App.key || isStaff(App.me) ? `<button class="btn btn-sm btn-danger-ghost" data-action="news-del" data-id="${esc(n.id)}">Supprimer</button>` : ''}</article>`).join('')
        : '<div class="card"><p class="empty">Aucun article pour le moment.</p></div>'}`;
  },
};

/* ---------- Amendes (affichées dans le portefeuille / carte d'identité) ---------- */
function finesSection() {
  const s = sub('casier/' + App.key, { limit: 50 });
  const fines = Object.entries(s.data || {}).map(([id, e]) => Object.assign({ id }, e)).filter(e => e.type === 'Amende' && e.amount > 0).sort((a, b) => !!a.paid - !!b.paid || b.ts - a.ts);
  const due = fines.filter(f => !f.paid).reduce((n, f) => n + f.amount, 0);
  return `<section class="card"><div class="card-head"><h3>${icon('wallet', 18)} Amendes</h3><span class="muted small">${due ? `${due.toLocaleString('fr-FR')} $ à payer` : 'Rien à payer'}</span></div>
    ${!s.loaded ? '<div class="spinner"></div>' : fines.length ? `<ul class="fines">${fines.map(f => `<li><div><strong>${esc(f.motif)}</strong><span class="muted small">${fmtDate(f.ts)} · par ${esc(displayName(userOf(f.by)))}</span></div>
      <strong class="${f.paid ? 'muted' : ''}">${Number(f.amount).toLocaleString('fr-FR')} $</strong>
      ${f.paid ? '<span class="pill pill-ok">Réglée</span>' : `<button class="btn btn-sm btn-primary" data-action="fine-pay" data-id="${esc(f.id)}">Payer</button>`}</li>`).join('')}</ul>` : '<p class="empty">Aucune amende.</p>'}</section>`;
}

/* ---------- Actions ---------- */
document.addEventListener('change', async e => {
  const id = e.target.id;
  if ((id !== 'wanted-photo' && id !== 'gallery-photo') || !e.target.files[0]) return;
  try {
    const data = await compressImage(e.target.files[0], id === 'wanted-photo' ? 360 : 900, id === 'wanted-photo' ? .75 : .72);
    if (id === 'wanted-photo') App.ui.wantedPhoto = data; else App.ui.galleryPhoto = data;
    scheduleRender();
  } catch (ex) { toast(ex.message, 'error'); }
  e.target.value = '';
});
Object.assign(Actions, {
  'duty-toggle': async () => {
    const s = myService() || {}, wk = weekNo();
    if (s.on) {
      const base = s.total && s.total.wk === wk ? s.total.ms : 0;
      await DB.set('service/' + App.key, { on: false, faction: s.faction, total: { wk, ms: base + (now() - s.since) } });
      logAction(`${displayName(App.me)} termine son service (${fmtDur(now() - s.since)}).`);
      toast('Fin de service. Bon repos !', 'ok');
    } else {
      const sel = $('#duty-branch'), faction = sel ? sel.value : (myServiceBranches(App.me)[0] || 'nypd');
      await DB.set('service/' + App.key, { on: true, faction, since: now(), total: s.total && s.total.wk === wk ? s.total : { wk, ms: 0 } });
      logAction(`${displayName(App.me)} prend son service (${branchLabel(faction)}).`);
      toast('Bon service !', 'ok');
    }
  },
  'call-take': async el => {
    const c = await DB.get('calls/' + el.dataset.id); if (!c) return;
    await DB.update('calls/' + el.dataset.id, { status: 'taken', ['takers/' + App.key]: now() });
    notify(c.from, 'Une équipe arrive', `${displayName(App.me)} se rend sur place : ${c.motif}.`, '#/urgences');
  },
  'call-done': async el => { await DB.update('calls/' + el.dataset.id, { status: 'done', doneBy: App.key, doneTs: now() }); toast('Intervention terminée.', 'ok'); },
  'wanted-close': async el => { if (await confirmBox('Retirer l\'avis', 'La personne a été arrêtée ou n\'est plus recherchée ?', 'Retirer')) { await DB.update('wanted/' + el.dataset.id, { active: false, closedBy: App.key }); logAction('Avis de recherche retiré.'); } },
  'shot-like': async el => { const p = `gallery/${el.dataset.id}/likes/${App.key}`; if (await DB.get(p)) await DB.remove(p); else await DB.set(p, true); },
  'shot-del': async el => { if (await confirmBox('Supprimer la photo', 'Elle disparaîtra de la galerie.', 'Supprimer', true)) DB.remove('gallery/' + el.dataset.id); },
  'news-del': async el => { if (await confirmBox('Supprimer l\'article', 'Il disparaîtra du journal.', 'Supprimer', true)) DB.remove('news/' + el.dataset.id); },
  'fine-pay': async el => {
    const f = await DB.get(`casier/${App.key}/${el.dataset.id}`); if (!f || f.paid) return;
    await moveMoney(App.key, -f.amount, `Amende : ${f.motif}`);
    await DB.set(`casier/${App.key}/${el.dataset.id}/paid`, now());
    logAction(`${displayName(App.me)} a payé une amende de ${f.amount} $.`); toast('Amende réglée depuis ton compte en banque.', 'ok');
  },
});
Object.assign(Forms, {
  'call': async f => {
    const type = f.type.value, t = CALL_TYPES[type];
    const c = { from: App.key, type, motif: f.motif.value.trim(), lieu: f.lieu.value.trim(), ts: now(), status: 'open' };
    await DB.push('calls', c);
    let targets = onDuty(t.branches);
    if (!targets.length) targets = Object.keys(App.users).filter(k => t.branches.some(b => inBranch(App.users[k], b)));
    await Promise.all(targets.filter(k => k !== App.key).map(k => notify(k, `Appel ${t.label}`, `${c.motif}${c.lieu ? ' — ' + c.lieu : ''}`, '#/service')));
    f.motif.value = ''; f.lieu.value = '';
    toast(targets.length ? 'Appel transmis aux équipes.' : 'Appel enregistré : personne n\'est en service pour le moment.', 'ok');
  },
  'report': async f => {
    await DB.push('reports', { faction: f.faction.value, title: f.title.value.trim(), lieu: f.lieu.value.trim(), people: f.people.value.trim(), text: f.text.value.trim(), by: App.key, ts: now() });
    logAction(`Rapport d'intervention : ${f.title.value.trim()}.`);
    f.title.value = ''; f.lieu.value = ''; f.people.value = ''; f.text.value = '';
    toast('Rapport envoyé.', 'ok');
  },
  'wanted': async f => {
    if (!isLaw(App.me)) throw new Error('Réservé aux forces de l\'ordre.');
    const w = { name: f.name.value.trim(), motif: f.motif.value.trim(), desc: f.desc.value.trim(), prime: +f.prime.value || 0, photo: App.ui.wantedPhoto || '', by: App.key, ts: now(), active: true };
    await DB.push('wanted', w);
    App.ui.wantedPhoto = null; f.reset();
    logAction(`Avis de recherche publié : ${w.name}.`);
    discord(`🚨 **Avis de recherche** — ${w.name} : ${w.motif}${w.prime ? ` · prime ${w.prime} $` : ''}`);
    toast('Avis publié.', 'ok');
  },
  'gallery': async f => {
    if (!App.ui.galleryPhoto) throw new Error('Choisissez une photo.');
    await DB.push('gallery', { by: App.key, img: App.ui.galleryPhoto, caption: f.caption.value.trim(), ts: now() });
    App.ui.galleryPhoto = null; f.caption.value = '';
    toast('Photo publiée.', 'ok');
  },
  'news': async f => {
    if (!isWriter(App.me)) throw new Error('Réservé aux journalistes.');
    const n = { by: App.key, title: f.title.value.trim(), text: f.text.value.trim(), ts: now() };
    await DB.push('news', n);
    f.reset();
    logAction(`Article publié : ${n.title}.`);
    discord(`📰 **${n.title}**\n${n.text.slice(0, 300)}${n.text.length > 300 ? '…' : ''}`);
    toast('Article publié.', 'ok');
  },
});
