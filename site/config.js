// Paramètres publics de l'application (aucun secret ici).
// La clé « publishable » est faite pour être visible : l'accès aux données est protégé par les
// règles de sécurité (RLS) de la base Supabase. Ne mettez JAMAIS la clé secrète dans ce fichier.
//
// Deux environnements, choisis selon l'adresse du site (aucun fichier à changer entre test et production) :
//   - production : bafibourse.com et toute autre adresse non listée ci-dessous ;
//   - test : le domaine de test stagingbafifinance.com, les adresses commençant par test., staging. ou dev.,
//     les adresses provisoires
//     de Hostinger (….hostingersite.com), versions de branche de Cloudflare (ex. dev.brvm-app.pages.dev),
//     et l'ordinateur local.
// TEST contient l'adresse et la clé publique du projet Supabase de test (bafi-finance-staging).
const BAFI_PROD = { supabaseUrl: "https://ejdrhpxkzwipmkjqjhjx.supabase.co", supabaseKey: "sb_publishable_t9ioJzVSUWRDik4e55QxMg_QU6dXFDb" };
const BAFI_TEST = { supabaseUrl: "https://sisumzamtwmqjhjtsuxo.supabase.co", supabaseKey: "sb_publishable_kbLnzLlOXoX-Fc7yAa0inw_nFDQUdwg" };
const BAFI_HOTE = location.hostname;
const BAFI_DOMAINES_TEST = ["stagingbafifinance.com", "www.stagingbafifinance.com"];
const BAFI_EST_TEST = BAFI_DOMAINES_TEST.includes(BAFI_HOTE) || /^(test|staging|dev)\./.test(BAFI_HOTE) || /\.hostingersite\.com$/.test(BAFI_HOTE)
  || /^[^.]+\.[^.]+\.pages\.dev$/.test(BAFI_HOTE) || ["localhost", "127.0.0.1"].includes(BAFI_HOTE);
window.BRVM_CONFIG = {
  ...(BAFI_EST_TEST && BAFI_TEST.supabaseUrl ? BAFI_TEST : BAFI_PROD),
  // « test » : base de test ; « test-sur-production » : version de test sans base de test, branchée sur la production (prudence)
  environnement: BAFI_EST_TEST ? (BAFI_TEST.supabaseUrl ? "test" : "test-sur-production") : "production",
  fraisCourtage: 0.013,
  // Connexion par numéro de téléphone avec un code WhatsApp (itérations 9 et 12).
  //   whatsapp       : BAFI_EST_TEST = ouvert sur le site de test seulement (crochet WhatsApp branché sur la base de test) ;
//                    true pour l'ouvrir aussi en production, une fois le crochet branché sur la base de production.
  //                    Pour essayer avant : ouvrez l'application avec ?whatsapp=essai (cet onglet seulement).
  //   ajoutNumero    : proposer aux comptes créés avec un e-mail de confirmer leur numéro (false pour le couper seul).
  //   numeroWhatsApp : numéro WhatsApp Business de Bafi Finance, chiffres seulement (ex. "221771234567") : bouton « Ouvrir WhatsApp ».
  //   longueurCode   : nombre de chiffres du code (6 par défaut, comme dans Supabase).
  connexion: { whatsapp: BAFI_EST_TEST, ajoutNumero: true, numeroWhatsApp: "", longueurCode: 6 },
  // Jeu Bim Bim Crash dans l'application (rubrique « Bim Bim Crash » du menu, écran #jeu) :
  //   BAFI_EST_TEST = site de test seulement ; true pour l'ouvrir aussi en production.
  jeu: BAFI_EST_TEST,
  vapidPublique: "BMicomj2VSAFjpnSgPx3QX-Oj4H_fIv_7QCDXg06sCtQDrQ-C6hqgJsOcGxsvpzZ8Z-ALlNJLa0Uu4mgWNa5_kU",   // clé publique des notifications (rappels du soir)
  // Paiement des abonnements, en attendant l'agrégateur : numéros marchands affichés à l'utilisateur.
  // Laissez vide un moyen non utilisé : il n'est pas proposé.
  // enLigne : true dès que PayDunya est configuré (secrets et fonctions « paiement » et « paiement-ipn » déployés).
  // Sinon, l'application propose le paiement par Wave ou Orange Money aux numéros ci-dessous, activé depuis la console.
  paiement: { enLigne: false, wave: "", orange_money: "", beneficiaire: "Bafi Finance" },
  // Contact et réseaux sociaux (pied de page de la vitrine) : seuls les liens remplis s'affichent.
  contact: { email: "contact@bafigo.sn", whatsapp: "+221 77 338 80 68" },
  reseaux: { facebook: "", instagram: "", linkedin: "", tiktok: "", youtube: "", x: "" },
};
