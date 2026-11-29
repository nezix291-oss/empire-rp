/*
 * Configuration du site.
 *
 * Sans Firebase, le site tourne en "mode local" : tout est enregistré dans le
 * navigateur (pratique pour tester, mais les joueurs ne se voient pas entre eux).
 *
 * Pour jouer à plusieurs, créez un projet Firebase (gratuit), activez
 * "Realtime Database" puis collez votre configuration ci-dessous.
 * Voir README.md, section "Activer le multijoueur".
 */
window.RP_CONFIG = {
  serverName: 'Empire RP',          // Nom affiché sur le site
  city: 'New York',                 // Ville du RP
  state: 'État de New York',        // Affiché sur la carte d'identité

  firebase: {
    apiKey: "AIzaSyCWz0rC7SLErFOrCW_bjpSjm128scgSROw",
    authDomain: "empire-rp-f2808.firebaseapp.com",
    databaseURL: "https://empire-rp-f2808-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "empire-rp-f2808",
    storageBucket: "empire-rp-f2808.firebasestorage.app",
    messagingSenderId: "669397068830",
    appId: "1:669397068830:web:56cb41ccf10d09c369120f"
  }
  /* Exemple de format :
  firebase: {
    apiKey: "AIza...",
    authDomain: "mon-rp.firebaseapp.com",
    databaseURL: "https://mon-rp-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "mon-rp",
    appId: "1:123:web:abc"
  }
  */
};
