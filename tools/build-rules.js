/* Génère database.rules.json à partir des branches et grades de js/data.js.
   Lancer : node tools/build-rules.js */
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const ctx = {};
vm.runInNewContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8') + '\n;this.FACTIONS = FACTIONS; this.HC_DEPTH = HC_DEPTH;', ctx);
const F = ctx.FACTIONS, HC_DEPTH = ctx.HC_DEPTH;

const ME = "root.child('logins/' + auth.uid).val()";
const MY = p => `root.child('users/' + ${ME} + '/${p}')`;
const AUTH = `(auth != null && root.child('logins/' + auth.uid).exists() && ${MY('banned')}.val() !== true)`;
const OWNER = k => `${k} === ${ME}`;
const or = a => a.length ? '(' + a.join(' || ') + ')' : 'false';
const q = s => '"' + s.replace(/"/g, '') + '"';
const hasRole = r => or(Array.from({ length: 15 }, (_, i) => `${MY('roles/' + i)}.val() === ${q(r)}`));
const gradeIn = (f, names) => or(names.map(n => `${MY('grades/' + f)}.val() === ${q(n)}`));
const ranksOf = (f, groups) => F[f].groups.filter((g, i) => groups.includes(i)).flatMap(g => g.ranks.flatMap(r => r.alt ? [r.n, r.alt] : [r.n]));
const inBranch = f => or([`${MY('grades/' + f)}.exists()`, ...(F[f].roles || []).map(hasRole), ...(F[f].chef ? [hasRole(F[f].chef)] : [])]);
const manager = f => or([gradeIn(f, ranksOf(f, [0])), ...(F[f].chef ? [hasRole(F[f].chef)] : [])]);
const anyManager = or(Object.keys(F).map(manager));
/* Haut commandement : l'un des HC_DEPTH premiers grades de la branche (les grades « alt » comptent comme leur équivalent). */
const hcRanks = f => { let i = 0; const out = []; F[f].groups.forEach(g => g.ranks.forEach(r => { if (i < HC_DEPTH) { out.push(r.n); if (r.alt) out.push(r.alt); } i++; })); return out; };
const HC = f => gradeIn(f, hcRanks(f));
const LIAISON = Object.keys(F).filter(f => !F[f].secret);
const ANY_HC = or(LIAISON.map(HC));
/* $v vaut le nom d'une branche : vrai si je suis du haut commandement de cette branche. */
const HC_OF = v => or(LIAISON.map(f => `(${v} === ${q(f)} && ${HC(f)})`));
const POLICE = or([hasRole('Policier'), hasRole('Chef métiers Policier'), `${MY('grades/nypd')}.exists()`]);
const JUSTICE = inBranch('justice');
const INSTRUCTOR = inBranch('autoecole');
const BANKER = inBranch('banque');
const BANK_BOSS = gradeIn('banque', ranksOf('banque', [0, 1]));
const BANK_DIR = gradeIn('banque', ranksOf('banque', [0]));
const and = (...a) => a.join(' && ');

const open = { '.read': AUTH, '.write': AUTH };
const ownerOnly = { '.write': and(AUTH, OWNER('$k')) };

const users = { '$k': {} };
['status', 'bio', 'absence', 'accent', 'color', 'photo', 'quiz', 'mustChange', 'stats'].forEach(c => { users.$k[c] = ownerOnly; });
users.$k.licReq = { '$l': { '.write': and(AUTH, or([OWNER('$k'), INSTRUCTOR])) } };
users.$k.licenses = { '$l': { '.write': and(AUTH, `$k !== ${ME}`, INSTRUCTOR) } };
users.$k.points = { '.write': and(AUTH, `$k !== ${ME}`, POLICE), '.validate': 'newData.isNumber() && newData.val() >= 0 && newData.val() <= 12' };
users.$k.prisonUntil = { '.write': and(AUTH, `$k !== ${ME}`, JUSTICE) };
users.$k.roles = { '.write': and(AUTH, `$k !== ${ME}`, anyManager) };
users.$k.grades = {};
Object.keys(F).forEach(f => { users.$k.grades[f] = { '.write': and(AUTH, `$k !== ${ME}`, manager(f)) }; });

const bal = "newData.val()", old = "data.val()";
const balance = {
  '.write': and(AUTH, or([
    `(!data.exists() && ${bal} === 2500)`,
    `(data.exists() && newData.exists() && ${bal} < ${old} && (${OWNER('$k')} || ${BANK_BOSS}))`,
    `(data.exists() && ${bal} > ${old} && $k !== ${ME} && ${BANK_BOSS})`,
    `(data.exists() && ${bal} > ${old} && $k !== ${ME} && newData.parent().parent().child(${ME}).child('balance').val() === root.child('bank/' + ${ME} + '/balance').val() - (${bal} - ${old}))`,
  ])),
  '.validate': 'newData.isNumber() && newData.val() >= 0',
};

const ADMIN = `(auth != null && ${MY('isAdmin')}.val() === true)`;
const FOUNDER = and(ADMIN, or([hasRole('Fondateur'), hasRole('Co-Fondateur')]));
const rules = {
  '.write': `auth != null && ${MY('isAdmin')}.val() === true`,
  accounts: { '.read': true },
  logins: { '$uid': {
    '.read': 'auth != null && auth.uid === $uid',
    /* Code H.L perso : le nouvel identifiant se rattache au compte s'il a été « réclamé » par la session H.L du joueur,
       et le joueur peut supprimer l'ancien identifiant H.L de son propre compte (jamais son identifiant principal). */
    '.write': `auth != null && (
      (!data.exists() && auth.uid === $uid && newData.isString() && root.child('hlAccess/' + newData.val() + '/claim').val() === auth.uid)
      || (!newData.exists() && data.val() === ${ME} && $uid !== auth.uid && root.child('hlAccess/' + data.val() + '/uid').val() === $uid))`,
  } },
  users: Object.assign({ '.read': AUTH }, users),
  presence: { '.read': AUTH, '$k': ownerOnly },
  service: { '.read': AUTH, '$k': ownerOnly },
  notifs: { '.read': AUTH, '$k': { '$id': { '.write': and(AUTH, or(['!data.exists()', OWNER('$k')])) } } },
  pointsLog: { '.read': AUTH, '$k': { '$id': { '.write': and(AUTH, '!data.exists()') } } },
  logs: { '.read': AUTH, '$id': { '.write': and(AUTH, '!data.exists()') } },
  casier: { '.read': AUTH, '$k': { '$id': { '.write': and(AUTH, '!data.exists()', or([POLICE, JUSTICE])), paid: { '.write': and(AUTH, OWNER('$k')) } } } },
  warns: { '.read': AUTH },
  config: { '.read': AUTH },
  bank: { '.read': AUTH, '$k': { balance } },
  bankLog: { '.read': AUTH, '$k': { '$id': { '.write': and(AUTH, '!data.exists()', `newData.child('by').val() === ${ME}`) } } },
  bankReq: { '.read': AUTH, '$id': { '.write': and(AUTH, or([and('!data.exists()', `newData.child('by').val() === ${ME}`, BANKER), and('data.exists()', BANK_DIR)])) } },
  requests: { id: { '$code': {
    '.read': true,
    '.write': "!data.exists() && newData.child('status').val() === 'pending'",
    tempPassword: { '.write': and(AUTH, '!newData.exists()', `${MY('requestCode')}.val() === $code`) },
  } } },
};
['messages', 'convMeta', 'userConvs', 'reads', 'notes', 'promotions', 'events', 'ideas', 'applications', 'calls', 'wanted', 'reports', 'gallery', 'news', 'cases', 'radio', 'radioLive', 'properties'].forEach(n => { rules[n] = open; });

/* Haut commandement : annonces de branche et liaison entre branches. */
rules.command = {};
Object.keys(F).forEach(f => { rules.command[f] = { '.read': and(AUTH, HC(f)), '$id': { '.write': and(AUTH, HC(f)) } }; });
const msgRule = who => ({ '.read': and(AUTH, who), '$id': { '.write': and(AUTH, who, or(['!data.exists()', `data.child('from').val() === ${ME}`, `(newData.exists() && data.child('kind').val() === 'soutien')`])) } });
rules.liaison = {
  c: { conseil: msgRule(ANY_HC) },
  i: Object.fromEntries(Object.keys(F).map(f => [f, msgRule(HC(f))])),
  p: { '$a': { '$b': msgRule(and('$a < $b', or([HC_OF('$a'), HC_OF('$b')]))) } },
};

rules.hlAccess = { '$k': {  // codes d'accès H.L : gérés par les admins ; le joueur lit le sien et peut passer à un code perso
  '.read': and(AUTH, OWNER('$k')),
  claim: { '.write': and(AUTH, OWNER('$k'), "(!newData.exists() || newData.val().length < 64)") },
  uid: { '.write': and(AUTH, OWNER('$k'), "newData.val() === auth.uid", "data.parent().child('claim').val() === auth.uid") },
  temp: { '.write': and(AUTH, OWNER('$k'), '!newData.exists()') },
} };
rules.adminNotes = {};  // notes admin sur les joueurs : admins seulement (lecture ajoutée ci-dessous, écriture par la règle racine)
/* Plus de lecture globale : les admins lisent chaque rubrique (sauf le coffre). */
Object.keys(rules).forEach(n => {
  if (n.startsWith('.') || n === 'accounts') return;
  const r = rules[n];
  r['.read'] = r['.read'] ? or([r['.read'], ADMIN]) : ADMIN;
});
/* Coffre : mots de passe provisoires, lisibles seulement par les fondateurs et co-fondateurs. */
const ownerClears = { '.write': and(AUTH, OWNER('$k'), '!newData.exists()') };
rules.vault = { '.read': FOUNDER, '$k': { pw: ownerClears, ts: ownerClears, by: ownerClears } };

/* Passerelle du lanceur Hors-la-loi : code à usage unique, lisible 2 minutes par qui connaît le code. */
/* Salon vocal H.L : présence et signalisation WebRTC, réservées aux membres qui ont un accès H.L. */
const HLM = "root.child('hlAccess/' + root.child('logins/' + auth.uid).val()).exists()";
rules.voice = { '$room': {
  '.read': and(AUTH, HLM),
  members: { '$k': { '.write': and(AUTH, HLM, OWNER('$k')),
    '.validate': "newData.hasChildren(['ts', 'muted']) && newData.child('ts').isNumber() && newData.child('muted').isBoolean()" } },
  signal: { '$to': { '$id': {
    '.write': and(AUTH, HLM, `((!data.exists() && newData.child('from').val() === ${ME}) || (!newData.exists() && $to === ${ME}))`),
    '.validate': "newData.hasChildren(['from', 't', 'd', 'ts']) && newData.child('d').isString() && newData.child('d').val().length < 20000 && newData.child('t').val().matches(/^(offer|answer|ice|bye)$/)" } } },
} };
rules.handoff = { '$c': {
  '.read': "$c.matches(/^[A-Za-z0-9]{24,48}$/) && data.child('ts').val() > now - 120000",
  '.write': "$c.matches(/^[A-Za-z0-9]{24,48}$/) && ((!data.exists() && auth != null && newData.child('uid').val() === auth.uid && newData.child('ts').val() === now) || (data.exists() && !newData.exists()))",
  '.validate': "newData.hasChildren(['uid', 'k', 'p', 'ts']) && newData.child('p').isString() && newData.child('p').val().length < 200 && newData.child('k').isString() && newData.child('k').val().length < 60",
} };
fs.writeFileSync(path.join(root, 'database.rules.json'), JSON.stringify({ rules }, null, 2) + '\n');
console.log('database.rules.json généré :', Object.keys(rules).length, 'entrées,', fs.statSync(path.join(root, 'database.rules.json')).size, 'octets');
