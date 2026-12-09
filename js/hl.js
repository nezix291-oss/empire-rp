/* Connexion depuis le lanceur « Empire RP - Hors-la-loi ».
 * Le lanceur vérifie le compte, dépose le mot de passe chiffré (masque jetable) sous handoff/<code>
 * et ouvre #/hl/<code>.<masque>/<destination>. Le mot de passe n'apparaît jamais dans l'adresse,
 * et le code ne sert qu'une fois (supprimé dès la lecture, valable 2 minutes). */
PUBLIC_PAGES.push('hl');
const HL_DEST = { panel: '#/home', canal: '#/messages/ch_hl', hierarchie: '#/hierarchy' };
const HL = { busy: false, err: '', step: 'Connexion au réseau H.L…' };
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
async function hlHandoff(token, destName) {
  HL.busy = true; HL.err = '';
  const dest = HL_DEST[destName] || '#/home';
  try {
    const [code, pad] = String(token || '').split('.');
    if (!/^[A-Za-z0-9]{24,48}$/.test(code || '') || !pad) throw new Error('Lien invalide : relance le lanceur.');
    if (!DB.secure) throw new Error('Connexion indisponible sur cette version du site.');
    history.replaceState(null, '', location.pathname + location.search + '#/hl');
    const h = await DB.get('handoff/' + code).catch(() => null);
    DB.remove('handoff/' + code).catch(() => {});
    if (!h || !h.p || !h.k) throw new Error('Code expiré : relance le lanceur.');
    const c = b64u(h.p), m = b64u(pad);
    const bytes = c.map((x, i) => x ^ (m[i] || 0));
    let n = bytes.length; while (n && !bytes[n - 1]) n--;
    const pw = new TextDecoder().decode(bytes.slice(0, n));
    if (App.me && App.key === h.k) { location.hash = dest; return; }
    if (App.me) logout();
    HL.step = 'Identification…'; scheduleRender();
    if (h.e) {
      /* Connexion par code d'accès H.L : un identifiant à part, rattaché au compte. */
      try { await DB.impl.signIn(h.e, pw); } catch (e) { throw new Error("Code d'accès invalide ou révoqué."); }
      const key = await DB.get('logins/' + DB.impl.uid).catch(() => null);
      if (!key) { await DB.impl.signOut(); throw new Error("Code d'accès révoqué."); }
      const u = await DB.get('users/' + key);
      if (!u || u.banned) { await DB.impl.signOut(); throw new Error('Compte suspendu ou introuvable.'); }
      await startSession(key);
    } else await Forms.login({ pseudo: { value: h.k }, password: { value: pw } });
    location.hash = dest;
  } catch (e) {
    HL.err = e.message || 'Connexion impossible.';
    scheduleRender();
  } finally { HL.busy = false; }
}
Pages.hl = {
  title: () => 'Réseau H.L',
  immersive: true,
  render: r => {
    if (r.arg && !HL.busy && App.booted) { HL.busy = true; setTimeout(() => hlHandoff(r.arg, r.arg2), 0); }
    return `<div class="hl-gate"><div class="hl-box">
      <pre class="hl-logo">█ █ █     \n███ █     \n█ █ ███   </pre>
      <p class="hl-tag">EMPIRE RP // RÉSEAU CRYPTÉ</p>
      ${!r.arg && !HL.busy && !HL.err ? `<p class="hl-step">Lance « Empire RP - Hors-la-loi » pour te connecter.</p><a class="btn btn-sm" href="#/login">Se connecter normalement</a>` : HL.err ? `<p class="hl-err">[X] ${esc(HL.err)}</p><a class="btn btn-sm" href="#/login">Se connecter normalement</a>`
        : `<p class="hl-step"><span class="hl-cur"></span>${esc(HL.step)}</p><div class="hl-bar"><i></i></div>`}
    </div></div>`;
  },
};

/* ---------- Codes d'accès H.L ----------
 * Chaque membre reçoit un code (HL-XXXX-XXXX-XXXX) qui suffit à ouvrir son compte dans l'appli H.L.
 * Le code est un second identifiant Firebase rattaché au compte (logins/<uid> = compte) :
 * le vrai mot de passe ne change pas, et révoquer le code coupe seulement cet accès. */
const HL_ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const hlNorm = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const hlEmail = c => `hl-${sha256(hlNorm(c)).slice(0, 32)}@empire-rp.local`;
const isHLMember = u => !!u && (u.roles || []).some(r => r === 'Hors-la-loi' || r === 'Chef métiers Hors-la-loi');
function hlNewCode() {
  let s = Array.from(crypto.getRandomValues(new Uint8Array(12)), x => HL_ALPHA[x % 32]).join('');
  if (s[0] === 'H') s = 'K' + s.slice(1);  // évite « HL-H… » ambigu quand on tape le code sans tiret
  return `HL-${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}
function hlRow(k) {
  const u = App.users[k];
  if (!isFounder(App.me) && !isStaff(App.me)) return '';
  if (!isHLMember(u) && !u.isAdmin) return '';
  const a = (sub('hlAccess').data || {})[k];
  return `<div class="acct-row"><span class="acct-lbl">Code H.L</span><span class="acct-val">
    ${a ? `<span class="muted small">Actif · ${fmtDate(a.ts)}</span>` : '<span class="muted small">Aucun</span>'}
    <button class="link-btn" data-action="hl-code" data-key="${esc(k)}">${icon('key', 13)} ${a ? 'Nouveau' : 'Créer'}</button>
    ${a ? `<button class="link-btn" data-action="hl-revoke" data-key="${esc(k)}">${icon('x', 13)} Révoquer</button>` : ''}</span></div>`;
}
Object.assign(Actions, {
  'hl-code': async el => {
    if (!isStaff(App.me) || !DB.secure) return toast('Mode admin requis (site en ligne).', 'err');
    const k = el.dataset.key, old = await DB.get('hlAccess/' + k).catch(() => null);
    if (old && !await confirmBox('Nouveau code H.L', "L'ancien code ne marchera plus. Continuer ?", 'Créer le code')) return;
    const code = hlNewCode();
    const uid = await DB.impl.createLogin(hlEmail(code), hlNorm(code));
    const upd = { ['logins/' + uid]: k, ['hlAccess/' + k]: { uid, by: App.key, ts: now() } };
    if (old && old.uid) upd['logins/' + old.uid] = null;
    await DB.update('', upd);
    openModal(`<div class="folder-head"><h3>Code d'accès H.L</h3><button class="icon-btn" data-action="close-modal" aria-label="Fermer">${icon('x')}</button></div>
      <p class="muted" style="margin:0 0 12px">Pour <strong>${esc(displayName(App.users[k]))}</strong>. Donne-lui ce code : c'est tout ce qu'il tape dans l'appli Empire RP · H.L. Il ne sera plus affiché.</p>
      <div class="hl-code-box"><span>${code}</span><button class="btn btn-sm" data-action="copy" data-text="${code}">${icon('copy', 14)} Copier</button></div>`);
  },
  'hl-revoke': async el => {
    if (!isStaff(App.me)) return;
    const k = el.dataset.key, a = await DB.get('hlAccess/' + k).catch(() => null);
    if (!a || !await confirmBox('Révoquer le code', "Ce joueur ne pourra plus entrer dans l'appli H.L avec son code.", 'Révoquer', true)) return;
    await DB.update('', { ['logins/' + a.uid]: null, ['hlAccess/' + k]: null });
    toast('Code révoqué.', 'ok');
  },
});
