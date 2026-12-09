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
    history.replaceState(null, '', location.pathname + location.search + '#/hl');
    if (!DB.secure) throw new Error('Connexion indisponible sur cette version du site.');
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
    await Forms.login({ pseudo: { value: h.k }, password: { value: pw } });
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
    if (r.arg && !HL.busy) setTimeout(() => hlHandoff(r.arg, r.arg2), 0);
    return `<div class="hl-gate"><div class="hl-box">
      <pre class="hl-logo">█ █ █     \n███ █     \n█ █ ███   </pre>
      <p class="hl-tag">EMPIRE RP // RÉSEAU CRYPTÉ</p>
      ${!r.arg && !HL.busy && !HL.err ? `<p class="hl-step">Lance « Empire RP - Hors-la-loi » pour te connecter.</p><a class="btn btn-sm" href="#/login">Se connecter normalement</a>` : HL.err ? `<p class="hl-err">[X] ${esc(HL.err)}</p><a class="btn btn-sm" href="#/login">Se connecter normalement</a>`
        : `<p class="hl-step"><span class="hl-cur"></span>${esc(HL.step)}</p><div class="hl-bar"><i></i></div>`}
    </div></div>`;
  },
};
