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
    ${a ? `<span class="muted small">${a.temp ? 'Reçu' : 'Perso'} · ${fmtDate(a.ts)}</span>` : '<span class="muted small">Aucun</span>'}
    <button class="link-btn" data-action="hl-code" data-key="${esc(k)}">${icon('key', 13)} ${a ? 'Nouveau' : 'Créer'}</button>
    ${a ? `<button class="link-btn" data-action="hl-revoke" data-key="${esc(k)}">${icon('x', 13)} Révoquer</button>` : ''}</span></div>`;
}
const HL_MSG = code => `Ton code d'accès H.L : ${code}\n\nInstalle l'appli « Empire RP - H.L » et entre ce code : c'est tout ce qu'il faut pour te connecter. Dès ta première connexion, tu pourras le remplacer par un code perso.\n\nNe le partage avec personne.`;
/* Crée (ou remplace) le code d'un joueur et le lui envoie en message privé. Retourne le code. */
async function hlIssue(k) {
  const old = await DB.get('hlAccess/' + k).catch(() => null);
  const code = hlNewCode();
  const uid = await DB.impl.createLogin(hlEmail(code), hlNorm(code));
  const upd = { ['logins/' + uid]: k, ['hlAccess/' + k]: { uid, by: App.key, ts: now(), temp: true } };
  if (old && old.uid) upd['logins/' + old.uid] = null;
  await DB.update('', upd);
  if (k !== App.key) await sendMessage(dmId(App.key, k), HL_MSG(code));
  return code;
}
Object.assign(Actions, {
  'hl-code': async el => {
    if (!isStaff(App.me) || !DB.secure) return toast('Mode admin requis (site en ligne).', 'err');
    const k = el.dataset.key, old = await DB.get('hlAccess/' + k).catch(() => null);
    if (old && !await confirmBox('Nouveau code H.L', "L'ancien code ne marchera plus. Le nouveau sera envoyé au joueur en message privé.", 'Créer le code')) return;
    const code = await hlIssue(k);
    openModal(`<div class="folder-head"><h3>Code d'accès H.L</h3><button class="icon-btn" data-action="close-modal" aria-label="Fermer">${icon('x')}</button></div>
      <p class="muted" style="margin:0 0 12px">Pour <strong>${esc(displayName(App.users[k]))}</strong>. ${k === App.key ? 'Note-le : il ne sera plus affiché.' : 'Il lui a été envoyé en message privé.'}</p>
      <div class="hl-code-box"><span>${code}</span><button class="btn btn-sm" data-action="copy" data-text="${code}">${icon('copy', 14)} Copier</button></div>`);
  },
  'hl-codes-all': async () => {
    if (!isStaff(App.me) || !DB.secure) return toast('Mode admin requis (site en ligne).', 'err');
    const access = await DB.get('hlAccess').catch(() => null) || {};
    const keys = Object.keys(App.users).filter(k => isHLMember(App.users[k]) && !access[k] && !App.users[k].banned);
    if (!keys.length) return toast('Tous les Hors-la-loi ont déjà un code.', 'ok');
    if (!await confirmBox('Codes H.L', `Créer un code d'accès pour ${keys.length} membre${keys.length > 1 ? 's' : ''} Hors-la-loi et l'envoyer à chacun en message privé ?`, 'Créer et envoyer')) return;
    let ok = 0, mine = null; const fails = [];
    for (const k of keys) {
      try { const c = await hlIssue(k); ok++; if (k === App.key) mine = c; } catch (e) { console.error(e); fails.push(displayName(App.users[k])); }
    }
    toast(`${ok} code${ok > 1 ? 's' : ''} créé${ok > 1 ? 's' : ''} et envoyé${ok > 1 ? 's' : ''}.${fails.length ? ' Échec : ' + fails.join(', ') : ''}`, fails.length ? 'err' : 'ok');
    if (mine) openModal(`<div class="folder-head"><h3>Ton code H.L</h3><button class="icon-btn" data-action="close-modal" aria-label="Fermer">${icon('x')}</button></div>
      <p class="muted" style="margin:0 0 12px">Note-le : il ne sera plus affiché.</p><div class="hl-code-box"><span>${mine}</span><button class="btn btn-sm" data-action="copy" data-text="${mine}">${icon('copy', 14)} Copier</button></div>`);
  },
  'hl-revoke': async el => {
    if (!isStaff(App.me)) return;
    const k = el.dataset.key, a = await DB.get('hlAccess/' + k).catch(() => null);
    if (!a || !await confirmBox('Révoquer le code', "Ce joueur ne pourra plus entrer dans l'appli H.L avec son code.", 'Révoquer', true)) return;
    await DB.update('', { ['logins/' + a.uid]: null, ['hlAccess/' + k]: null });
    toast('Code révoqué.', 'ok');
  },
});
