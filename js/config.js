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

  firebase: null
  /* Exemple :
  firebase: {
    apiKey: "AIza...",
    authDomain: "mon-rp.firebaseapp.com",
    databaseURL: "https://mon-rp-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "mon-rp",
    appId: "1:123:web:abc"
  }
  */
};
