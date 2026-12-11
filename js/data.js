'use strict';
/* =========================================================================
 * Données du serveur RP : rôles, métiers, hiérarchies, salons, règlement.
 * Tout est modifiable ici sans toucher au reste du code.
 * ========================================================================= */

/* Rôles (repris du Discord). [nom, couleur de la pastille] */
const ROLE_GROUPS = [
  { name: 'Direction', roles: [['Fondateur', '#e6b800'], ['Co-Fondateur', '#c27c0e'], ['admin', '#2ecc40']] },
  { name: 'Chefs métiers', roles: [
    ['Chef métiers Policier', '#1f4fff'], ['Chef métiers Pompier', '#e74c3c'],
    ['Chef métiers Garde du corps', '#3a3a3c'], ['Chef métiers Infiltré', '#e6b800'],
    ['Chef métiers Hors-la-loi', '#ff2d2d']] },
  { name: 'Institutions', roles: [
    ['Maire', '#e91ec2'], ['Policier', '#1f4fff'], ['Pompier/EMS', '#e74c3c'],
    ['Garde frontières', '#206694'], ['Garde du corps', '#3a3a3c']] },
  { name: 'Illégal', roles: [['Hors-la-loi', '#ff2d2d'], ['Infiltré', '#e6b800']] },
  { name: 'Statut', roles: [['Citoyen', '#1abc9c'], ['Millionnaire', '#9b7bd0'], ['Milliardaire', '#6f4a9a']] },
  { name: 'Entreprises', roles: [
    ['PDG concessionnaire', '#1a237e'], ['PDG Immobilier', '#ff1493'],
    ['PDG Mécano', '#95a5a6'], ['Producteur de Film', '#2ecc71'], ['Agent immobilier', '#ad1457']] },
  { name: 'Justice', roles: [['Juge', '#8b5a2b'], ['Procureur', '#6b4f3a'], ['Avocat', '#a0785a']] },
  { name: 'Mairie', roles: [['Conseiller municipal', '#c2185b']] },
  { name: 'Métiers de la ville', roles: [
    ['Moniteur d\'auto-école', '#0a8a8f'], ['Chauffeur de taxi', '#d4a017'], ['Banquier', '#2e7d32'], ['Livreur', '#6d4c41']] },
  { name: 'Médias', roles: [['Journaliste', '#5b6b7f'], ['Animateur radio', '#455a64']] },
];
const ROLE_COLORS = {};
ROLE_GROUPS.forEach(g => g.roles.forEach(([n, c]) => { ROLE_COLORS[n] = c; }));

const STAFF_ROLES = ['Fondateur', 'Co-Fondateur', 'admin'];
/* Rôles masqués aux autres joueurs (sauf staff et infiltrés). */
const SECRET_ROLES = ['Infiltré', 'Chef métiers Infiltré'];

/* Métiers proposés dans la demande de carte d'identité. */
const METIERS = [
  { id: 'Policier', label: 'Policier', desc: 'NYPD — patrouilles, contrôles routiers, enquêtes.', faction: 'nypd', start: 'Officier' },
  { id: 'Pompier/EMS', label: 'Pompier / EMS', desc: 'Secours, incendies, soins et transport des blessés.', faction: 'ems', start: 'Stagiaire' },
  { id: 'Garde du corps', label: 'Garde du corps', desc: 'Protection rapprochée de personnalités.', faction: 'gdc', start: 'Garde du corps stagiaire' },
  { id: 'Garde frontières', label: 'Garde-frontières', desc: 'Contrôle des entrées et sorties de la ville.', faction: 'gf', start: 'Agent stagiaire' },
  { id: 'Hors-la-loi', label: 'Hors-la-loi', desc: 'Organisation H.L — braquages, trafics, territoires.', faction: 'hl', start: 'Recrue' },
  { id: 'Infiltré', label: 'Infiltré', desc: 'Agent sous couverture. Rôle confidentiel.', faction: 'inf', start: 'Agent en formation' },
  { id: 'Avocat', label: 'Avocat', desc: 'Défend les citoyens devant le tribunal.', faction: 'justice', start: 'Avocat stagiaire' },
  { id: 'Moniteur d\'auto-école', label: 'Moniteur d\'auto-école', desc: 'Fait passer et délivre les permis.', faction: 'autoecole', start: 'Moniteur stagiaire' },
  { id: 'Chauffeur de taxi', label: 'Chauffeur de taxi', desc: 'Transporte les citoyens à travers la ville.', faction: 'taxi', start: 'Chauffeur stagiaire' },
  { id: 'Banquier', label: 'Banquier', desc: 'Gère les comptes et les virements.', faction: 'banque', start: 'Guichetier' },
  { id: 'Livreur', label: 'Livreur', desc: 'Livre colis et commandes des entreprises.', faction: 'livraison', start: 'Livreur stagiaire' },
  { id: 'Agent immobilier', label: 'Agent immobilier', desc: 'Vend et loue les biens de la ville.', faction: 'immobilier', start: 'Agent stagiaire' },
  { id: 'Animateur radio', label: 'Animateur radio', desc: 'Anime la radio de la ville et les flashs info.', faction: 'medias', start: 'Stagiaire' },
];

/* Hiérarchies. "alt" = grade équivalent dans l'unité d'élite. */
const FACTIONS = {
  nypd: {
    name: 'New York Police Department', short: 'NYPD', altLabel: 'Unité d\'élite', roles: ['Policier'], chef: 'Chef métiers Policier',
    desc: 'Les forces de l\'ordre de la ville. Chaque grade a son équivalent dans l\'unité d\'élite.',
    groups: [
      { name: 'Haut Commandement', ranks: [
        { n: 'Police Commissioner' }, { n: 'Deputy Commissioner' }, { n: 'First Deputy Commissioner' },
        { n: 'Chief Of Department' }, { n: 'Bureau Chief', alt: 'Commander' }] },
      { name: 'Commandement', ranks: [
        { n: 'Assistant Chief', alt: 'Assistant Commander' }, { n: 'Deputy Chief', alt: 'Deputy Commander' }] },
      { name: 'Supervision', ranks: [
        { n: 'Senior Inspector', alt: 'Senior Supervisor' }, { n: 'Inspector', alt: 'Supervisor' },
        { n: 'Deputy Inspector', alt: 'Deputy Supervisor' }] },
      { name: 'Agents', ranks: [
        { n: 'Captain', alt: 'Specialist' }, { n: 'Lieutenant', alt: 'Senior Operator' },
        { n: 'Sergent', alt: 'Operator' }, { n: 'Officier', alt: 'Recruit' }] },
    ],
  },
  ems: {
    name: 'Pompiers & Services Médicaux d\'Urgence', short: 'EMS', tab: 'Pompiers/EMS', roles: ['Pompier/EMS'], chef: 'Chef métiers Pompier',
    desc: 'Secours, lutte contre les incendies et soins d\'urgence. Ils sauvent des vies, pas de camp.',
    groups: [
      { name: 'Direction', ranks: [{ n: 'Directeur des secours', d: 'Dirige l\'ensemble des pompiers et EMS' }, { n: 'Directeur adjoint' }] },
      { name: 'Commandement', ranks: [{ n: 'Colonel' }, { n: 'Commandant' }, { n: 'Capitaine' }] },
      { name: 'Officiers & médecins', ranks: [{ n: 'Lieutenant' }, { n: 'Médecin-chef' }, { n: 'Médecin' }] },
      { name: 'Équipes', ranks: [{ n: 'Sergent' }, { n: 'Caporal' }, { n: 'Infirmier' }, { n: 'Ambulancier' }, { n: 'Sapeur-pompier' }, { n: 'Stagiaire' }] },
    ],
  },
  gdc: {
    name: 'Agence de protection rapprochée', short: 'GDC', tab: 'Garde du corps', roles: ['Garde du corps'], chef: 'Chef métiers Garde du corps',
    desc: 'Protection des personnalités : maire, chefs d\'entreprise, fortunes de la ville.',
    groups: [
      { name: 'Direction', ranks: [{ n: 'Directeur de la sécurité', d: 'Responsable de l\'agence' }, { n: 'Directeur adjoint' }] },
      { name: 'Encadrement', ranks: [{ n: 'Chef de mission', d: 'Organise les escortes' }, { n: 'Chef d\'équipe' }] },
      { name: 'Agents', ranks: [{ n: 'Garde du corps senior' }, { n: 'Garde du corps' }, { n: 'Garde du corps stagiaire' }] },
    ],
  },
  gf: {
    name: 'Garde-frontières', short: 'G.F', tab: 'Garde-frontières', roles: ['Garde frontières'],
    desc: 'Contrôle des entrées et sorties de la ville, lutte contre la contrebande.',
    groups: [
      { name: 'Commandement', ranks: [{ n: 'Commandant des frontières' }, { n: 'Commandant adjoint' }] },
      { name: 'Officiers', ranks: [{ n: 'Capitaine' }, { n: 'Lieutenant' }] },
      { name: 'Agents', ranks: [{ n: 'Brigadier-chef' }, { n: 'Brigadier' }, { n: 'Agent' }, { n: 'Agent stagiaire' }] },
    ],
  },
  inf: {
    name: 'Unité d\'infiltration', short: 'INF', tab: 'Infiltrés', secret: true, roles: ['Infiltré'], chef: 'Chef métiers Infiltré',
    desc: 'Agents sous couverture. Cette page est confidentielle : ne rien divulguer.',
    groups: [
      { name: 'Direction', ranks: [{ n: 'Directeur des opérations' }, { n: 'Officier traitant', d: 'Supervise les agents sur le terrain' }] },
      { name: 'Agents', ranks: [{ n: 'Agent confirmé' }, { n: 'Agent' }, { n: 'Agent en formation' }] },
    ],
  },
  justice: {
    name: 'Tribunal de New York', short: 'Justice', tab: 'Justice', roles: ['Juge', 'Procureur', 'Avocat'],
    desc: 'Juges, procureurs et avocats : chaque affaire passe devant le tribunal.',
    groups: [
      { name: 'Magistrature', ranks: [{ n: 'Président du tribunal' }, { n: 'Juge' }] },
      { name: 'Parquet', ranks: [{ n: 'Procureur général' }, { n: 'Procureur' }, { n: 'Substitut du procureur' }] },
      { name: 'Barreau', ranks: [{ n: 'Bâtonnier' }, { n: 'Avocat associé' }, { n: 'Avocat' }, { n: 'Avocat stagiaire' }] },
    ],
  },
  mairie: {
    name: 'Mairie de New York', short: 'Mairie', tab: 'Mairie', roles: ['Maire', 'Conseiller municipal'],
    desc: 'Le Maire et son conseil municipal décident pour la ville.',
    groups: [
      { name: 'Exécutif', ranks: [{ n: 'Maire' }, { n: 'Premier adjoint' }] },
      { name: 'Conseil', ranks: [{ n: 'Adjoint' }, { n: 'Conseiller municipal' }, { n: 'Secrétaire de mairie' }] },
    ],
  },
  autoecole: {
    name: 'Auto-école de New York', short: 'Auto-école', tab: 'Auto-école', roles: ['Moniteur d\'auto-école'],
    desc: 'Les moniteurs font passer les examens et délivrent les permis.',
    groups: [
      { name: 'Direction', ranks: [{ n: 'Directeur de l\'auto-école' }] },
      { name: 'Moniteurs', ranks: [{ n: 'Moniteur principal' }, { n: 'Moniteur' }, { n: 'Moniteur stagiaire' }] },
    ],
  },
  taxi: {
    name: 'Yellow Taxi NYC', short: 'Taxi', tab: 'Taxi', roles: ['Chauffeur de taxi'],
    desc: 'La compagnie de taxis de la ville.',
    groups: [
      { name: 'Direction', ranks: [{ n: 'Gérant' }] },
      { name: 'Chauffeurs', ranks: [{ n: 'Chef d\'équipe' }, { n: 'Chauffeur' }, { n: 'Chauffeur stagiaire' }] },
    ],
  },
  banque: {
    name: 'Banque centrale de New York', short: 'Banque', tab: 'Banque', roles: ['Banquier'],
    desc: 'Comptes, virements et coffres de la ville.',
    groups: [
      { name: 'Direction', ranks: [{ n: 'Directeur de la banque' }, { n: 'Directeur adjoint' }] },
      { name: 'Cadres', ranks: [{ n: 'Directeur financier' }, { n: 'Responsable des coffres' }, { n: "Chef d'agence" }] },
      { name: 'Personnel', ranks: [{ n: 'Conseiller bancaire' }, { n: 'Guichetier' }] },
    ],
  },
  livraison: {
    name: 'NY Express Livraison', short: 'Livraison', tab: 'Livraison', roles: ['Livreur'],
    desc: 'Colis et commandes livrés partout en ville.',
    groups: [
      { name: 'Direction', ranks: [{ n: 'Gérant' }] },
      { name: 'Livreurs', ranks: [{ n: 'Chef livreur' }, { n: 'Livreur' }, { n: 'Livreur stagiaire' }] },
    ],
  },
  immobilier: {
    name: 'Empire Immobilier', short: 'Immobilier', tab: 'Immobilier', roles: ['Agent immobilier'], chef: 'PDG Immobilier',
    desc: 'Ventes et locations de maisons, appartements et locaux.',
    groups: [
      { name: 'Direction', ranks: [{ n: 'PDG Immobilier' }, { n: "Directeur d'agence" }] },
      { name: 'Agents', ranks: [{ n: 'Agent immobilier senior' }, { n: 'Agent immobilier' }, { n: 'Agent stagiaire' }] },
    ],
  },
  medias: {
    name: 'Médias de New York', short: 'Médias', tab: 'Médias', roles: ['Journaliste', 'Animateur radio'],
    desc: 'Le journal et la radio de la ville.',
    groups: [
      { name: 'Direction', ranks: [{ n: 'Rédacteur en chef' }] },
      { name: 'Équipe', ranks: [{ n: 'Journaliste' }, { n: 'Animateur radio' }, { n: 'Stagiaire' }] },
    ],
  },
  hl: {
    name: 'Hors-la-loi', short: 'H.L', tab: 'Hors-la-loi', roles: ['Hors-la-loi'], chef: 'Chef métiers Hors-la-loi',
    desc: 'L\'organisation criminelle de la ville. Discipline, loyauté, silence.',
    groups: [
      { name: 'Ω · Haut Commandement', ranks: [{ n: 'Maréchal' }, { n: 'Général' }] },
      { name: 'α · Officiers Supérieurs', ranks: [{ n: 'Colonel' }, { n: 'Lieutenant-Colonel' }, { n: 'Commandant' }, { n: 'Vice-Commandant' }] },
      { name: 'β · Officiers Subalternes', ranks: [{ n: 'Capitaine' }, { n: 'Lieutenant' }, { n: 'Sous-Lieutenant' }, { n: 'Aspirant' }] },
      { name: 'π · Sous-Officiers', ranks: [{ n: 'Major' }, { n: 'Adjudant-Chef' }, { n: 'Adjudant' }, { n: 'Sergent-Chef' }, { n: 'Sergent' }] },
      { name: 'δ · Hommes du rang', ranks: [{ n: 'Caporal-Chef' }, { n: 'Caporal' }, { n: 'Soldat' }, { n: 'Recrue' }] },
    ],
  },
  fear: {
    name: 'F.E.A.R', short: 'F.E.A.R',
    desc: 'Agence fédérale d\'intervention.',
    groups: [
      { name: 'État-Major', ranks: [
        { n: 'Président', d: 'Fondateur de l\'agence' }, { n: 'Général', d: 'Responsable de l\'agence' },
        { n: 'Colonel', d: 'Manager de l\'agence' }, { n: 'Lieutenant-Colonel', d: 'Second du Colonel' }, { n: 'Major' }] },
      { name: 'Commandement', ranks: [{ n: 'Commander' }, { n: '2nd Commander' }, { n: 'Executive Commander' }, { n: 'Captain' }] },
      { name: 'Officiers', ranks: [{ n: 'Lieutenant' }, { n: 'Master Sergent' }, { n: 'Sergent' }, { n: 'Corporal' }] },
      { name: 'Hommes du rang', ranks: [{ n: 'Special Agent' }, { n: 'Agent' }, { n: 'Recruit Agent' }, { n: 'Initiate' }] },
    ],
  },
  usg: {
    name: 'United States Government', short: 'U.S.G', tab: 'Gouvernement', roles: ['Maire'],
    desc: 'Supervise les forces de l\'ordre et le respect des procédures.',
    groups: [
      { name: 'Gouvernement', ranks: [
        { n: 'Member - U.S.G', d: 'S\'assure du bon fonctionnement des forces de l\'ordre.' },
        { n: 'Assistant U.S.G', d: 'Veille au respect des procédures. Étape indispensable pour devenir Member.' }] },
    ],
  },
};

/* Haut commandement : le grade le plus haut de chaque branche et les grades juste en dessous
   (un « Chef métiers » doit aussi avoir son grade pour y accéder). HC_DEPTH = nombre de grades comptés à partir du sommet
   (4 = le chef + les 3 grades en dessous). Ils ont accès aux applis Commandement et Liaison.
   Après un changement ici : node tools/build-rules.js puis firebase deploy --only database. */
const HC_DEPTH = 4;

/* Salons de discussion. Le staff voit tout. */
const CHANNELS = [
  { id: 'ch_annonces', name: 'annonces', desc: 'Annonces officielles du serveur', all: true, write: 'staff' },
  { id: 'ch_general', name: 'général', desc: 'Discussion libre entre citoyens', all: true },
  { id: 'ch_nypd', name: 'nypd', desc: 'Radio interne de la police', roles: ['Policier', 'Chef métiers Policier'], factions: ['nypd'] },
  { id: 'ch_ems', name: 'pompiers-ems', desc: 'Coordination des secours', roles: ['Pompier/EMS', 'Chef métiers Pompier'], factions: ['ems'] },
  { id: 'ch_gdc', name: 'garde-du-corps', desc: 'Missions de protection rapprochée', roles: ['Garde du corps', 'Chef métiers Garde du corps'], factions: ['gdc'] },
  { id: 'ch_frontieres', name: 'garde-frontières', desc: 'Postes frontières et contrôles', roles: ['Garde frontières'], factions: ['gf'] },
  { id: 'ch_hl', name: 'hors-la-loi', desc: 'Canal crypté de l\'organisation', roles: ['Hors-la-loi', 'Chef métiers Hors-la-loi'], factions: ['hl'] },
  { id: 'ch_hl_ops', name: 'hl-opérations', desc: 'H.L · préparation des coups et des missions', roles: ['Hors-la-loi', 'Chef métiers Hors-la-loi'], factions: ['hl'] },
  { id: 'ch_hl_marche', name: 'hl-marché-noir', desc: 'H.L · achats, ventes et trafics', roles: ['Hors-la-loi', 'Chef métiers Hors-la-loi'], factions: ['hl'] },
  { id: 'ch_hl_recrues', name: 'hl-recrues', desc: 'H.L · accueil et formation des nouveaux', roles: ['Hors-la-loi', 'Chef métiers Hors-la-loi'], factions: ['hl'] },
  { id: 'ch_hl_em', name: 'hl-état-major', desc: 'H.L · réservé aux chefs de l\'organisation', roles: ['Chef métiers Hors-la-loi'] },
  { id: 'ch_infiltres', name: 'infiltrés', desc: 'Canal confidentiel — ne rien divulguer', roles: ['Infiltré', 'Chef métiers Infiltré'], factions: ['inf'], secret: true },
  { id: 'ch_fear', name: 'f-e-a-r', desc: 'Agence fédérale', factions: ['fear'] },
  { id: 'ch_gouv', name: 'gouvernement', desc: 'Mairie et U.S. Government', roles: ['Maire'], factions: ['usg'] },
  { id: 'ch_cercle', name: 'cercle-privé', desc: 'Réservé aux millionnaires et milliardaires', roles: ['Millionnaire', 'Milliardaire'] },
  { id: 'ch_entreprises', name: 'entreprises', desc: 'Chefs d\'entreprise de la ville', roles: ['PDG concessionnaire', 'PDG Immobilier', 'PDG Mécano', 'Producteur de Film'] },
  { id: 'ch_tribunal', name: 'tribunal', desc: 'Juges, procureurs et avocats', roles: ['Juge', 'Procureur', 'Avocat'], factions: ['justice'] },
  { id: 'ch_mairie', name: 'conseil-municipal', desc: 'Le Maire et ses conseillers', roles: ['Maire', 'Conseiller municipal'], factions: ['mairie'] },
  { id: 'ch_autoecole', name: 'auto-école', desc: 'Moniteurs et examens', roles: ['Moniteur d\'auto-école'], factions: ['autoecole'] },
  { id: 'ch_taxi', name: 'taxi', desc: 'Radio des chauffeurs', roles: ['Chauffeur de taxi'], factions: ['taxi'] },
  { id: 'ch_banque', name: 'banque', desc: 'Personnel de la banque', roles: ['Banquier'], factions: ['banque'] },
  { id: 'ch_livraison', name: 'livraison', desc: 'Tournées des livreurs', roles: ['Livreur'], factions: ['livraison'] },
  { id: 'ch_immobilier', name: 'immobilier', desc: 'Agents et biens en vente', roles: ['Agent immobilier', 'PDG Immobilier'], factions: ['immobilier'] },
  { id: 'ch_medias', name: 'médias', desc: 'Rédaction et radio', roles: ['Journaliste', 'Animateur radio'], factions: ['medias'] },
  { id: 'ch_staff', name: 'staff', desc: 'Équipe d\'administration', staffOnly: true },
];

/* Permis. Les points sont communs (12 maximum). */
const LICENSES = [
  { id: 'B', name: 'Permis B', desc: 'Voitures' },
  { id: 'VL', name: 'Permis VL', desc: 'Véhicules légers et utilitaires' },
  { id: 'PL', name: 'Permis PL', desc: 'Poids lourds' },
  { id: 'H', name: 'Permis H', desc: 'Hélicoptères' },
  { id: 'P', name: 'Permis P', desc: 'Pilote d\'avion' },
];
const MAX_POINTS = 12;

const INFRACTIONS = [
  { label: 'Excès de vitesse < 20 km/h', pts: 1 },
  { label: 'Excès de vitesse de 20 à 30 km/h', pts: 2 },
  { label: 'Excès de vitesse de 30 à 50 km/h', pts: 3 },
  { label: 'Excès de vitesse > 50 km/h', pts: 6 },
  { label: 'Feu rouge ou stop non respecté', pts: 4 },
  { label: 'Téléphone au volant', pts: 3 },
  { label: 'Circulation en sens interdit', pts: 4 },
  { label: 'Conduite dangereuse', pts: 3 },
  { label: 'Stationnement dangereux', pts: 3 },
  { label: 'Conduite sous l\'emprise de l\'alcool / stupéfiants', pts: 6 },
  { label: 'Délit de fuite', pts: 6 },
  { label: 'Refus d\'obtempérer', pts: 6 },
  { label: 'Autre infraction', pts: 1 },
];

/* Règlement RP. */
const RULES = [
  { title: 'Fear RP', tag: 'Obligatoire',
    text: 'Votre personnage tient à sa vie. Face à une menace réelle (arme pointée, infériorité numérique), vous devez avoir peur et obéir.',
    ok: ['Lever les mains quand on vous braque', 'Négocier, supplier, gagner du temps', 'Fuir si l\'occasion est crédible'],
    ko: ['No Fear : sortir une arme alors que trois personnes vous visent', 'Insulter ou provoquer un braqueur armé', 'Foncer seul sur un groupe de policiers'] },
  { title: 'Pain RP', tag: 'Obligatoire',
    text: 'Les blessures se jouent. Après une balle, un accident ou une bagarre, votre personnage souffre et le montre.',
    ok: ['Boiter, demander un médecin, appeler les EMS', 'Jouer la convalescence après un accident'],
    ko: ['No Pain : continuer à courir et tirer après avoir été touché', 'Reprendre le volant comme si de rien n\'était'] },
  { title: 'Freekill / RDM', tag: 'Interdit',
    text: 'Tuer ou blesser un joueur sans raison RP valable et sans interaction préalable.',
    ok: ['Une action violente précédée d\'une vraie scène RP et d\'un motif'],
    ko: ['Tirer sur un passant au hasard', 'Tuer pour « tester une arme »'] },
  { title: 'VDM / Carkill', tag: 'Interdit',
    text: 'Utiliser un véhicule comme une arme sans contexte RP.',
    ok: ['Une poursuite scénarisée avec accident crédible'],
    ko: ['Écraser volontairement des joueurs', 'Percuter des véhicules pour le plaisir'] },
  { title: 'Metagaming', tag: 'Interdit',
    text: 'Utiliser en jeu une information obtenue hors RP (Discord, vocal externe, live, message privé HRP).',
    ok: ['Agir uniquement sur ce que votre personnage a vu ou entendu en jeu'],
    ko: ['Retrouver quelqu\'un grâce à son stream (streamhack)', 'Connaître le nom RP d\'un joueur sans qu\'il se soit présenté'] },
  { title: 'Powergaming', tag: 'Interdit',
    text: 'Réaliser une action impossible dans la réalité ou imposer une action à un autre joueur sans lui laisser le choix.',
    ok: ['Laisser à l\'autre joueur la possibilité de réagir'],
    ko: ['Se menotter soi-même pour échapper à la police', 'Annoncer « je t\'assomme » sans possibilité de réponse'] },
  { title: 'New Life Rule (NLR)', tag: 'Obligatoire',
    text: 'Après votre mort RP, vous oubliez la scène qui l\'a provoquée et vous ne revenez pas sur les lieux pendant 15 minutes.',
    ok: ['Reprendre votre vie ailleurs', 'Repartir sur une nouvelle scène'],
    ko: ['Revenir se venger (revenge kill)', 'Retourner sur la zone du braquage juste après'] },
  { title: 'Fail RP', tag: 'Interdit',
    text: 'Tout comportement irréaliste qui casse l\'immersion.',
    ok: ['Jouer un personnage cohérent avec son métier et son passé'],
    ko: ['Sauter d\'un toit sans conséquence', 'Parler HRP en pleine scène', 'Se déconnecter pendant une arrestation'] },
  { title: 'Zones sûres', tag: 'Règle',
    text: 'Aucune action illégale dans les zones sûres : hôpital, commissariat, mairie, point d\'apparition.',
    ok: ['Y circuler, s\'y soigner, y déposer plainte'],
    ko: ['Braquer, kidnapper ou tirer dans une zone sûre'] },
  { title: 'Braquages et prises d\'otage', tag: 'Règle',
    text: 'Un braquage se prépare. Un minimum de policiers en ligne est requis : 2 pour une supérette, 4 pour une bijouterie, 6 pour la banque.',
    ok: ['Négocier avec la police', 'Garder au maximum 3 otages consentants à la scène'],
    ko: ['Braquer sans policiers en ligne', 'Exécuter des otages sans raison'] },
  { title: 'Comportement HRP', tag: 'Obligatoire',
    text: 'Respect envers tous les joueurs et le staff. Le micro est fortement conseillé pour la police, les EMS et les gardes du corps.',
    ok: ['Régler un désaccord en ticket sur Discord'],
    ko: ['Insultes, harcèlement, discriminations', 'Exploiter un bug (usebug), utiliser un logiciel de triche'] },
];
const SANCTIONS = ['Avertissement', 'Exclusion temporaire (kick)', 'Bannissement temporaire', 'Bannissement définitif'];
