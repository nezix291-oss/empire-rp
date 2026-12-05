# Empire RP — Portail citoyen

Site pour serveur roleplay Roblox : messagerie façon téléphone, carte d'identité,
permis à points, hiérarchies, cercle privé et panneau d'administration.
100 % statique (HTML/CSS/JS) : il se publie tel quel sur **GitHub Pages**.

## Compte administrateur par défaut

| Pseudo  | Mot de passe |
|---------|--------------|
| `admin` | mot de passe défini par le propriétaire du serveur |

Changez-le dès la première connexion (Réglages → Mot de passe).

## Fonctionnalités

- **Connexion par pseudo + mot de passe.** Le premier mot de passe est généré aléatoirement ;
  le joueur est invité à le remplacer et peut le modifier à tout moment dans les réglages.
- **Demande de carte d'identité** (sans compte) : nom RP, prénom RP, date de naissance RP,
  pseudo Roblox, métier voulu, micro. Le joueur reçoit un **code de suivi**.
  Quand le staff accepte, le compte est créé automatiquement (pseudo = pseudo Roblox) et le joueur
  récupère son mot de passe provisoire avec son code dans « Suivi ».
- **Messagerie** : messages privés + salons par métier (#nypd, #pompiers-ems, #garde-du-corps,
  #garde-frontières, #hors-la-loi, #infiltrés, #f-e-a-r, #gouvernement, #cercle-privé,
  #entreprises, #staff, #annonces, #général). Chacun ne voit que les salons de ses rôles.
  Pastilles « non lu », notifications et alertes du navigateur.
- **Présence en ligne** : point vert sur les avatars, liste « En ligne maintenant ».
- **Permis** : B, VL, PL, H, P. Demande → validation staff. Solde de 12 points en temps réel,
  historique des infractions. Les policiers ont un module **Contrôle routier** pour retirer des
  points (barème intégré) : le joueur est notifié instantanément. À 0 point, le permis est suspendu.
- **Hiérarchies** : NYPD (avec grades équivalents de l'unité d'élite), Hors-la-loi (H.L),
  F.E.A.R, U.S. Government et Direction du serveur, avec les membres de chaque grade.
- **Cercle privé** pour les rôles Millionnaire / Milliardaire.
- **Règlement RP** : Fear RP, Pain RP, Freekill, VDM, Metagaming, Powergaming, NLR, Fail RP…
- **Administration** : demandes de carte, création de comptes, rôles, grades, permis, points,
  bannissement, réinitialisation de mot de passe, annonces, export/import des données.
- Le rôle **Infiltré** est caché aux autres joueurs (seuls le staff et les infiltrés le voient).
- Mode clair / sombre, adapté au téléphone.

Tout le contenu RP (rôles, métiers, grades, salons, règlement, barème des infractions)
se modifie dans `js/data.js`. Le nom du serveur et la ville se règlent dans `js/config.js`.

## Mettre en ligne sur GitHub Pages

1. Créez un dépôt sur GitHub et envoyez-y tous les fichiers de ce dossier.
2. Dans le dépôt : **Settings → Pages → Source : Deploy from a branch**, branche `main`, dossier `/ (root)`.
3. Le site est disponible à `https://<votre-pseudo>.github.io/<nom-du-depot>/`.

## Base de données Firebase (déjà configurée)

Le site est relié au projet Firebase **Empire RP** (`empire-rp-f2808`, Realtime Database en Belgique).
La configuration est dans `js/config.js` et les règles de sécurité appliquées sont dans
`database.rules.json` (à recoller dans Firebase → Realtime Database → Règles si vous les modifiez).

## Utiliser un autre projet Firebase

Sans configuration (`firebase: null`), le site fonctionne en **mode local** : les données restent dans le navigateur
de chaque personne, donc les joueurs ne se voient pas entre eux. Pour un vrai site partagé :

1. Allez sur <https://console.firebase.google.com> → **Ajouter un projet**.
2. Menu **Build → Realtime Database → Créer une base de données** (choisissez la région Europe).
3. Onglet **Règles**, collez le contenu du fichier `database.rules.json` et cliquez sur **Publier**.
4. **Paramètres du projet → Vos applications → Web (`</>`)** : enregistrez une application et
   copiez l'objet `firebaseConfig`.
5. Collez-le dans `js/config.js` à la place de `firebase: null` (vérifiez que `databaseURL` est présent).
6. Envoyez la modification sur GitHub. Au premier chargement, le compte `admin` est créé avec le mot de passe par défaut prévu dans le code : changez-le immédiatement.

Astuce : si vous avez déjà des données en mode local, exportez-les (Administration → Données)
puis importez-les une fois Firebase configuré.

## À savoir sur la sécurité

Ce site n'a pas de serveur : toute la logique tourne dans le navigateur. Les mots de passe sont
hachés (SHA-256 salé), mais avec les règles Firebase ci-dessus, quelqu'un de malin qui ouvre
la console du navigateur peut lire ou modifier la base. C'est suffisant pour un serveur RP entre
amis, mais :

- n'utilisez **jamais** un mot de passe que vous utilisez ailleurs ;
- faites des exports réguliers (Administration → Données) pour pouvoir restaurer en cas d'abus.

Pour aller plus loin, il faudrait passer par Firebase Authentication et des règles de sécurité
par utilisateur.

## Tester en local

Ouvrez simplement `index.html` dans un navigateur, ou lancez un petit serveur :

```
python -m http.server 8000
```

puis ouvrez <http://localhost:8000>.

## Sécurité (connexions Firebase)

- Chaque joueur a un vrai compte Firebase (adresse technique `pseudo@empire-rp.local`, jamais utilisée pour des mails).
- `accounts/{pseudo}` donne l'adresse de connexion, `logins/{uid}` relie le compte Firebase au joueur.
- Les règles de la base sont générées depuis les branches et grades de `js/data.js` :
  après avoir ajouté ou renommé une branche, un grade ou un rôle, lancer
  `node tools/build-rules.js` puis `firebase deploy --only database`.
- Seul `isAdmin` donne les droits d'administration (coché automatiquement pour Fondateur, Co-Fondateur et admin).
