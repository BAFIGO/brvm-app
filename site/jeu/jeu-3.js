
/*
 * Bim Bim Crash — le NOUVEAU parcours (maquette « 5 · Nouveau parcours », déc. 2026)
 * 4 mondes · 11 sous-mondes · 10 niveaux chacun = 110 niveaux, joués dans l'ordre :
 *   Budget (Dépenses → Revenus → Équilibrer) → Épargne (Coffre et sécurité → Mes projets →
 *   Cercles d'épargne) → Mon avenir (Deux chemins → Âge de liberté) → Bourse (Les bases →
 *   Lire un titre → Garder le cap).
 * Itération 5 : carnet de Bim Bim (CARDS), une carte-leçon par sous-monde ; l'ordre des niveaux ne change pas.
 * Chaque niveau est généré de façon déterministe (même niveau = même plateau de départ).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BimCrash = root.BimCrash || {}; root.BimCrash.parcours = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var WORLD_COLORS = { 'Budget': '#E8902A', 'Épargne': '#2E9E6B', 'Mon avenir': '#7A5AE0', 'Bourse': '#2B6FD9' };

  // Sous-mondes et étapes : repris tels quels de la maquette validée (ne pas réordonner).
  var SUBS = [
    ['Budget', 'Dépenses', ['Nourriture', 'Santé', 'École', 'Eau, électricité', 'Abonnements', 'Habits', 'Sorties', 'Fête, cérémonie', 'Crédit', 'Grande étape']],
    ['Budget', 'Revenus', ['Salaire', 'Recette du jour', 'Argent reçu', 'Les 3 revenus', 'Entrée ou sortie', 'Entrée ou sortie', 'Entrée ou sortie', 'Entrée ou sortie', 'Entrée ou sortie', 'Grande étape']],
    ['Budget', 'Équilibrer', ['Besoins', 'Envies', 'Épargne et avenir', 'Profil Bâtisseur', 'Budget prévu', 'Ma semaine', 'Mon coffre', 'Plaisirs du mois', 'Gagné, dépensé, gardé', 'Grande étape']],
    ['Épargne', 'Coffre et sécurité', ['Je garde', 'Plan du mois', "J'ai repris", 'Dépenses fixes', 'Mois couverts', 'Imprévus', "Mois d'affilée", 'Ma régularité', 'Envoyer à ma SGI', 'Grande étape']],
    ['Épargne', 'Mes projets', ['Ajouter un projet', 'Tabaski', 'Korité', 'Magal', 'Rentrée scolaire', 'Maison', 'À ce rythme', "La sécurité d'abord", 'Deux projets', 'Grande étape']],
    ['Épargne', "Cercles d'épargne", ['Un cercle', '1 sur 5 a gardé', 'Le cercle a tenu', "J'encourage", 'Les oublis', '3 jours', '5 jours', 'Argent qui dort', '7 jours', 'Grande étape']],
    ['Mon avenir', 'Deux chemins', ['Argent qui dort', 'Hausse des prix', 'Argent placé', 'Deux jauges', 'Dividendes', "Le prix d'attendre", 'Dans 10 ans', 'Dans 20 et 30 ans', 'Dans 40 ans', 'Grande étape']],
    ['Mon avenir', 'Âge de liberté', ['Mon âge', 'Je garde', 'Je dépense', "J'ai déjà", "Ce qu'il me faut", 'Rendement', 'Âge de liberté', 'Garder plus', 'Dépenser moins', 'Grande étape']],
    ['Bourse', 'Les bases', ["L'action", "L'obligation", "L'OPCVM", 'La SGI', 'Disponible et placé', 'Total chez ma SGI', 'Noter un achat', 'Importer un avis', 'Chemin de mon argent', 'Grande étape']],
    ['Bourse', 'Lire un titre', ['Cours et séance', 'Tendance', 'Notation', 'Score Bafi Finance', 'Dividende', 'Plancher', 'Sortie à examiner', 'Diagnostic', 'Sur 5 ans', 'Grande étape']],
    ['Bourse', 'Garder le cap', ['Les 3 profils', 'Répartition', 'Simuler', "Plus d'actions", 'BRVM 30', 'Séance ou 3 mois', 'Comprendre mon gain', 'Gain depuis le début', 'Titres à regarder', 'Grande étape']]
  ];

  // Catalogue des pièces. img = illustration de la maquette ; sinon un pictogramme sur pastille colorée.
  var PIECES = {
    nourriture: { name: 'Nourriture', img: 'nourriture', bg: '#F6D8B0' },
    habits: { name: 'Habits', img: 'habits', bg: '#F8C9D8' },
    transport: { name: 'Transport', img: 'transport', bg: '#C9D6F8' },
    electricite: { name: 'Eau, électricité', img: 'electricite', bg: '#FCE8A6' },
    abonnements: { name: 'Abonnements', img: 'abonnements', bg: '#DCD0F8' },
    sante: { name: 'Santé', ico: '💊', bg: '#D4F1E4' },
    ecole: { name: 'École', ico: '🎒', bg: '#FFE0C2' },
    fete: { name: 'Fête, cérémonie', ico: '🎉', bg: '#FFD6E7' },
    credit: { name: 'Crédit', ico: '💳', bg: '#D9E3EE' },
    salaire: { name: 'Salaire', ico: '💼', bg: '#E5D8C8' },
    recette: { name: 'Recette du jour', ico: '🧺', bg: '#F4E2B8' },
    recu: { name: 'Argent reçu', ico: '📲', bg: '#CFE8F7' },
    besoins: { name: 'Besoins', ico: '🏠', bg: '#F9DCC4' },
    envies: { name: 'Envies', ico: '🎁', bg: '#F6CFE2' },
    jarre: { name: 'Épargne', ico: '🏺', bg: '#EBD9C6' },
    coffre: { name: 'Coffre', ico: '🔐', bg: '#D3EBDD' },
    calendrier: { name: 'Mois', ico: '📅', bg: '#E2E6F3' },
    bouclier: { name: 'Imprévus', ico: '🛡️', bg: '#D6E4F0' },
    maison: { name: 'Maison', img: 'maison', ico: '🏡', bg: '#DDEFD2' },   // itération 4 : illustration de la maquette
    cartable: { name: 'Rentrée', ico: '📚', bg: '#F3E3C9' },
    cercle: { name: 'Cercle', ico: '🤝', bg: '#F5DCC9' },
    graine: { name: 'Graine', ico: '🌱', bg: '#DCF2D6' },
    arbre: { name: 'Arbre', ico: '🌳', bg: '#CFE9CF' },
    sablier: { name: 'Temps', ico: '⏳', bg: '#F2E6C4' },
    prix: { name: 'Hausse des prix', ico: '🛒', bg: '#F7D9D3' },
    action: { name: 'Action', ico: '📈', bg: '#D3E2F7' },
    obligation: { name: 'Obligation', ico: '📜', bg: '#F1E7D0' },
    opcvm: { name: 'OPCVM', ico: '🧺', bg: '#E5DEF5' },
    sgi: { name: 'SGI', ico: '🏦', bg: '#DDE3EA' },
    dividende: { name: 'Dividende', ico: '💰', bg: '#F5E8B8' },
    boussole: { name: 'Cap', ico: '🧭', bg: '#D7ECEF' }
  };

  // Pièces de chaque sous-monde (les 4 premières dès le début, 5e et 6e quand la difficulté monte).
  var SETS = [
    ['nourriture', 'habits', 'transport', 'electricite', 'abonnements', 'sante'],
    ['salaire', 'recette', 'recu', 'nourriture', 'habits', 'transport'],
    ['besoins', 'envies', 'jarre', 'nourriture', 'abonnements', 'electricite'],
    ['coffre', 'jarre', 'calendrier', 'bouclier', 'nourriture', 'sante'],
    ['maison', 'fete', 'cartable', 'jarre', 'coffre', 'calendrier'],
    ['cercle', 'jarre', 'calendrier', 'coffre', 'recu', 'fete'],
    ['graine', 'arbre', 'sablier', 'prix', 'jarre', 'dividende'],
    ['sablier', 'jarre', 'arbre', 'graine', 'calendrier', 'coffre'],
    ['action', 'obligation', 'opcvm', 'sgi', 'dividende', 'jarre'],
    ['action', 'dividende', 'boussole', 'sgi', 'obligation', 'arbre'],
    ['boussole', 'action', 'opcvm', 'obligation', 'dividende', 'arbre']
  ];

  // Pièce visée par un niveau (le concept du niveau devient l'objectif du plateau).
  var TARGET = {
    'Nourriture': 'nourriture', 'Santé': 'sante', 'École': 'ecole', 'Eau, électricité': 'electricite',
    'Abonnements': 'abonnements', 'Habits': 'habits', 'Sorties': 'transport', 'Fête, cérémonie': 'fete', 'Crédit': 'credit',
    'Salaire': 'salaire', 'Recette du jour': 'recette', 'Argent reçu': 'recu',
    'Besoins': 'besoins', 'Envies': 'envies', 'Épargne et avenir': 'jarre', 'Mon coffre': 'coffre', 'Plaisirs du mois': 'envies',
    'Je garde': 'jarre', 'Plan du mois': 'calendrier', 'Dépenses fixes': 'calendrier', 'Mois couverts': 'coffre', 'Imprévus': 'bouclier',
    "Mois d'affilée": 'calendrier', 'Ma régularité': 'calendrier',
    'Ajouter un projet': 'maison', 'Tabaski': 'fete', 'Korité': 'fete', 'Magal': 'fete', 'Rentrée scolaire': 'cartable', 'Maison': 'maison',
    "La sécurité d'abord": 'coffre', 'Un cercle': 'cercle', 'Le cercle a tenu': 'cercle', "J'encourage": 'cercle',
    'Argent qui dort': 'jarre', 'Hausse des prix': 'prix', 'Argent placé': 'graine', 'Dividendes': 'dividende', "Le prix d'attendre": 'sablier',
    'Dans 10 ans': 'graine', 'Dans 20 et 30 ans': 'arbre', 'Dans 40 ans': 'arbre', 'Mon âge': 'sablier', 'Rendement': 'arbre', 'Âge de liberté': 'arbre',
    'Garder plus': 'jarre', "L'action": 'action', "L'obligation": 'obligation', "L'OPCVM": 'opcvm', 'La SGI': 'sgi', 'Total chez ma SGI': 'sgi',
    'Noter un achat': 'action', 'Dividende': 'dividende', 'Tendance': 'action', 'Les 3 profils': 'boussole', 'Répartition': 'opcvm',
    "Plus d'actions": 'action', 'BRVM 30': 'action', 'Gain depuis le début': 'dividende'
  };

  // Imagier : une phrase simple, à lire ou à écouter (message vocal d'1 min à venir, FR / wolof).
  var TIPS_SUB = {
    'Dépenses': 'Chaque dépense a sa catégorie. Quand tu la notes, tu vois où part ton argent.',
    'Revenus': "Tout l'argent qui entre compte : salaire, recette du jour, argent reçu.",
    'Équilibrer': "Ton revenu se range en trois enveloppes : besoins, envies, épargne et avenir.",
    'Coffre et sécurité': 'Le coffre de sécurité te protège des imprévus. Remplis-le petit à petit, chaque mois.',
    'Mes projets': "Un projet, c'est une somme, une date, et un peu chaque mois pour y arriver.",
    "Cercles d'épargne": "Dans un cercle, on garde ensemble et on s'encourage. La régularité de chacun fait la force de tous.",
    'Deux chemins': "L'argent qui dort perd de sa valeur quand les prix montent. L'argent placé peut grandir avec le temps.",
    'Âge de liberté': "Plus tu gardes tôt et régulièrement, plus ton âge de liberté arrive vite.",
    'Les bases': "Une action est une part d'entreprise, une obligation un prêt. Ta SGI achète pour toi à la BRVM.",
    'Lire un titre': 'Pour lire un titre, regarde son histoire : cours passés, dividendes, notation. Jamais une promesse.',
    'Garder le cap': 'Ton profil fixe ta répartition. Le cap se garde sur des années, pas sur une séance.'
  };
  var TIPS = {
    'Nourriture': 'La nourriture est un besoin : elle passe en premier dans ton budget.',
    'Santé': 'La santé est un besoin. Garder un peu chaque mois évite de tout payer d’un coup.',
    'École': "Les frais d'école reviennent chaque année : prévois-les en avance.",
    'Eau, électricité': "L'eau et l'électricité vont dans l'enveloppe Besoins.",
    'Abonnements': 'Un abonnement se paie tous les mois, même si tu ne l’utilises pas. Vérifie-les.',
    'Habits': 'Les habits peuvent être un besoin ou une envie : à toi de les ranger.',
    'Sorties': 'Les sorties sont des envies. Elles ont leur place, dans leur enveloppe.',
    'Fête, cérémonie': 'Une cérémonie se prépare : un projet avec une date, et un peu chaque mois.',
    'Crédit': 'Le crédit se rembourse avant les envies. Il va dans l’enveloppe Besoins.',
    'Salaire': 'Le salaire arrive à date fixe. Range-le dès qu’il arrive.',
    'Recette du jour': 'Pour un commerce, la recette du jour se note chaque soir.',
    'Argent reçu': "L'argent reçu de la famille est aussi un revenu : note-le.",
    'Entrée ou sortie': "Argent qui entre ou argent qui sort ? Range chaque pièce au bon endroit.",
    'Besoins': "Besoins : ce qu'il faut pour vivre. Nourriture, logement, santé, eau, électricité, crédit.",
    'Envies': 'Envies : ce qui fait plaisir. On peut les choisir sans culpabiliser.',
    'Épargne et avenir': 'Épargne et avenir : on se paie en premier, avant de dépenser.',
    'Imprévus': 'Un imprévu arrive toujours. Le coffre est là pour ça.',
    'Tabaski': 'La Tabaski se prépare des mois avant : un projet, une date, un montant chaque mois.',
    'Hausse des prix': "Quand les prix montent, l'argent qui dort achète moins de choses.",
    'Dividendes': "Un dividende est une part du bénéfice que l'entreprise te verse.",
    "L'action": "Une action est une petite part d'une entreprise cotée à la BRVM.",
    "L'obligation": "Une obligation est un prêt à un État ou à une entreprise, remboursé avec des intérêts.",
    "L'OPCVM": 'Un OPCVM (FCP, SICAV) rassemble l’argent de beaucoup de gens pour acheter plusieurs titres.',
    'La SGI': 'La SGI est la société qui passe tes ordres à la BRVM. Celles de ton pays sont retenues d’office.',
    'Notation': "Quand une agence agréée a noté l'entreprise, sa note passe en premier.",
    'Grande étape': 'Grande étape : tout le sous-monde en un plateau.' // itération 35 : ≤ 48 caractères (bulle sur 320 px)
  };

  // Itération 5 : carnet de Bim Bim — une carte-leçon par sous-monde, gagnée à sa Grande étape.
  // Phrases courtes, à lire ou à écouter ; savoir général, jamais un conseil d'achat ou de vente.
  var CARDS = [
    { title: 'Je note mes dépenses', text: 'Ce que je note, je le vois. Ce que je vois, je le maîtrise.' },
    { title: 'Je connais mes entrées', text: 'Salaire, recette du jour, argent reçu : tout ce qui entre compte.' },
    { title: 'Trois enveloppes', text: 'D’abord les besoins et l’épargne. Les envies ont leur place, dans leur enveloppe.' },
    { title: 'Mon coffre de sécurité', text: 'Quelques mois de dépenses fixes mis de côté : l’imprévu ne casse plus le budget.' },
    { title: 'Un projet, une date', text: 'Une somme, une date, et un peu chaque mois : la Tabaski ne surprend plus.' },
    { title: 'La force du cercle', text: 'Dans un cercle d’épargne, la régularité de chacun fait la force de tous.' },
    { title: 'L’argent qui dort', text: 'Quand les prix montent, l’argent qui dort achète moins. Placé, il peut grandir, avec un risque.' },
    { title: 'Mon âge de liberté', text: 'Garder un peu plus, ou dépenser un peu moins, rapproche mon âge de liberté.' },
    { title: 'Les mots de la Bourse', text: 'Action : une part d’entreprise. Obligation : un prêt. OPCVM : un panier. La SGI passe mes ordres à la BRVM.' },
    { title: 'Lire un titre', text: 'Un cours monte et descend. On regarde son histoire sur des années, jamais une promesse.' },
    { title: 'Garder le cap', text: 'Mon profil fixe ma répartition. Le cap se garde sur des années, pas sur une séance.' }
  ];

  // Formes du plateau par monde (les plateaux grandissent avec la difficulté).
  // Itération 29 : le monde Budget a aussi ses formes, par sous-monde (Dépenses reste carré : on y apprend les règles).
  //   Revenus : « porte-monnaie » (fermoir en haut, coins du bas arrondis) ; Équilibrer : « enveloppe » (rabat en V).
  function shape(world, R, C, step, si) {
    var m = [];
    for (var r = 0; r < R; r++) {
      var row = '';
      for (var c = 0; c < C; c++) {
        var on = true, last = R - 1, lc = C - 1;
        var corner = (r === 0 || r === last) && (c === 0 || c === lc);
        if (world === 'Budget' && si === 1 && step >= 2) on = !((r === last && (c === 0 || c === lc)) || (r === 0 && c === Math.floor(C / 2))); // porte-monnaie
        if (world === 'Budget' && si === 2 && step >= 2) on = !((r === 0 && (c <= 1 || c >= lc - 1)) || (r === 1 && (c === 0 || c === lc))); // enveloppe
        // Itération 30 : une forme par sous-monde d'Épargne, toujours 4 cases éteintes (même difficulté que le coffre) :
        //   Coffre et sécurité : coffre aux coins arrondis ; Mes projets : calendrier (anneaux en haut) ;
        //   Cercles d'épargne : calebasse (col étroit en haut).
        if (world === 'Épargne' && step >= 2) on = si === 4 ? !(r === 0 && (c === 0 || c === lc || c === 2 || c === lc - 2))
          : si === 5 ? !(r === 0 && (c <= 1 || c >= lc - 1)) : !corner;
        // Itération 32 : Deux chemins = « arbre » (feuillage sur toute la largeur, tronc plus étroit en bas, 4 cases éteintes) ;
        //   Âge de liberté garde le sablier.
        if (world === 'Mon avenir' && step >= 2) on = si === 6 ? !(r === last && (c <= 1 || c >= lc - 1))
          : !((c === 0 || c === lc) && Math.abs(r - last / 2) < 1); // sablier
        if (world === 'Bourse' && step >= 2) on = !(corner || ((r === 0 || r === last) && (c === 1 || c === lc - 1)) && step >= 6); // marches
        row += on ? '1' : '0';
      }
      m.push(row);
    }
    return m;
  }

  // Itération 29 : nom de la forme, montré sur la fiche du niveau et au-dessus du plateau.
  function shapeName(world, si, step) {
    if (step < 2) return 'carré';
    if (world === 'Budget') return si === 1 ? 'porte-monnaie' : si === 2 ? 'enveloppe' : 'carré';
    if (world === 'Épargne') return si === 4 ? 'calendrier' : si === 5 ? 'calebasse' : 'coffre'; // itération 30
    if (world === 'Mon avenir') return si === 6 ? 'arbre' : 'sablier'; // itération 32
    return step >= 6 ? 'marches' : 'coins taillés';
  }
  // Itération 29 : plateaux plus hauts que larges dans les cinq derniers sous-mondes (à partir du 6e niveau) :
  // une ligne de plus = plus de cases à surveiller. Format portrait, comme les grands jeux du genre sur téléphone.
  // Itération 30 : toutes les formes du jeu (bandeau « Nouvelle forme ! », mémorisé une fois par forme).
  var SHAPE_KINDS = ['carré', 'porte-monnaie', 'enveloppe', 'coffre', 'calendrier', 'calebasse', 'arbre', 'sablier', 'coins taillés', 'marches'];
  function tallRows(si, step) { return si >= 6 && step >= 5 ? 1 : 0; }
  // Rééquilibrage mesuré avec le joueur automatique (tools/bot29.js, 40 essais par niveau) : coups en plus ou en moins.
  var R29 = { 17: 1, 20: 1, 29: 2, 30: 1, 67: -1, 80: -1, 109: -1 };
  // Itération 30 : retouches des niveaux dont la forme change (Mes projets, Cercles d'épargne), tools/bot30.js.
  var R30 = { 47: 3, 50: -3, 59: 1, 60: 3 };
  // Itération 31 : coups rendus aux niveaux à cadenas doubles (joueur automatique, tools/bot31.js, 40 essais).
  var R31 = { 109: 2, 110: 2 };
  // Itération 32 : coup rendu aux deux niveaux difficiles de Deux chemins dont la forme change (tools/bot32.js, 80 essais).
  var R32 = { 67: 1, 70: 1 };

  function sandPattern(mask, density, seed) {
    var out = [], s = seed;
    for (var r = 0; r < mask.length; r++) {
      var row = '';
      for (var c = 0; c < mask[r].length; c++) {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        // sable plutôt dans la moitié basse : plus lisible, et les cascades l'atteignent
        var w = r >= mask.length / 2 ? density : 0;
        row += mask[r][c] === '1' && (s % 1000) / 1000 < w ? '1' : '0';
      }
      out.push(row);
    }
    return out;
  }

  // Itération 28 : cadenas « dépense imprévue ». Lignes 2 à avant-dernière (jamais la ligne du haut, d'où
  // arrivent les pièces), hors sable, au plus un cadenas par colonne et par ligne pour garder des coups.
  function lockPattern(mask, count, seed) {
    var R = mask.length, C = mask[0].length, cand = [], s = seed, out = [], usedR = {}, usedC = {}, n = 0, r, c;
    for (r = 1; r < R - 1; r++) for (c = 0; c < C; c++) if (mask[r][c] === '1') cand.push([r, c]);
    for (var i = cand.length - 1; i > 0; i--) { s = (s * 1103515245 + 12345) & 0x7fffffff; var j = s % (i + 1); var t = cand[i]; cand[i] = cand[j]; cand[j] = t; }
    var on = {};
    cand.forEach(function (p) { if (n < count && !usedR[p[0]] && !usedC[p[1]]) { on[p[0] * 64 + p[1]] = 1; usedR[p[0]] = usedC[p[1]] = 1; n++; } });
    for (r = 0; r < R; r++) { var row = ''; for (c = 0; c < C; c++) row += on[r * 64 + c] ? '1' : '0'; out.push(row); }
    return out;
  }
  // Niveaux à cadenas : à partir de « Imprévus » (niveau 36, Épargne → Coffre et sécurité), puis le 6e et le 9e niveau
  // de chaque sous-monde et la Grande étape dès « Mes projets ». Ils remplacent le sable sur ces niveaux (3 objectifs au plus).
  function lockCount(n, si, step, last) {
    if (n < 36) return 0;
    if (!(step === 5 || step === 8 || (last && si >= 4))) return 0;
    return Math.min(7, 3 + Math.floor((si - 3) / 2) + (last ? 1 : 0));
  }
  // Itération 31 : dans le monde Bourse, la moitié des cadenas sont doubles (« gros imprévu » : deux coups pour l'ouvrir).
  // Veille : Candy Crush (glaçage à plusieurs couches) et Royal Match (caisses à 2 ou 3 couches) font monter un obstacle
  // déjà connu d'un cran plutôt que d'en ajouter un nouveau ; mêmes cases que les cadenas simples de 0.30.0.
  // Itération 35 : le gros imprévu arrive aussi aux deux Grandes étapes de Mon avenir (70 « Deux chemins », 80 « Âge de
  // liberté ») : sur un long chemin, un gros imprévu finit par arriver. Veille : Royal Match et Candy Crush présentent
  // l'obstacle renforcé sur un niveau-jalon avant de le généraliser. Mêmes cases que les cadenas simples de 0.34.0.
  function lockDouble(n, si, step, last) { return si >= 8 || (last && (si === 6 || si === 7)) ? Math.floor(lockCount(n, si, step, last) / 2) : 0; }
  function doubleLocks(locks, nDouble) {
    var i = 0, d = 0;
    return locks.map(function (row) { return row.split('').map(function (ch) { if (ch !== '1') return ch; var two = d < nDouble && i++ % 2 === 0; if (two) d++; return two ? '2' : '1'; }).join(''); });
  }
  var LOCK_MOVES = 2; // coups rendus sur un niveau à cadenas (mesuré avec le joueur automatique, tools/bot28.js)
  // Itération 33 : FACTURES à payer dans le sous-monde « Équilibrer » (Budget) : les besoins, factures comprises,
  // passent avant les envies. Veille : la boîte de Royal Match arrive dans les 50 premiers niveaux et part en un
  // alignement voisin. 6e et 9e niveaux et Grande étape (26, 29, 30) ; elles remplacent le sable (3 objectifs au plus).
  // Mêmes règles de placement que les cadenas : jamais la ligne du haut, au plus une par ligne et par colonne.
  function boxCount(n, si, step, last) {
    if (si === 3) return last ? 5 : step === 4 ? 3 : 0; // itération 34 : Coffre et sécurité, niveaux 35 et 40
    if (si === 4) return step === 4 || step === 7 ? 3 : 0; // itération 36 : Mes projets, niveaux 45 et 48
    return si !== 2 ? 0 : last ? 5 : step === 8 ? 4 : step === 5 ? 3 : 0;
  }
  // Itération 34 : FACTURE EN RETARD dans « Coffre et sécurité » (Épargne) : un retard coûte plus cher, l'épargne de
  // sécurité sert à l'éviter. Veille : Royal Match (caisses à 2 couches juste après la caisse simple) et Candy Crush
  // (glaçage double) font monter un obstacle connu d'un cran. 35 « Mois couverts » : 3 factures dont 1 en retard ;
  // 40, Grande étape : 5 dont 2 en retard. Elles remplacent le sable (3 objectifs au plus), mêmes cases qu'avant.
  // Itération 36 : ÉCHÉANCE DE PROJET dans « Mes projets » (Épargne) : un projet a une date ; si l'on ne met pas un
  // peu chaque mois, l'échéance passe en retard. Veille : Candy Crush et Royal Match réutilisent un obstacle connu
  // dans un nouvel épisode avec une histoire nouvelle (pas de règle de plus à apprendre). 45 « Rentrée scolaire » et
  // 48 « La sécurité d'abord » : 3 échéances dont 1 en retard ; elles remplacent le sable, niveaux sans cadenas.
  function boxDouble(n, si, step, last) { return si === 3 ? (last ? 2 : step === 4 ? 1 : 0) : si === 4 && (step === 4 || step === 7) ? 1 : 0; }
  // coups rendus aux niveaux à factures (joueur automatique, tools/bot33.js, 160 essais) : 26 et 29 inchangés,
  // la Grande étape 30 (5 factures) passe de 28 % à 13 % sans retouche, 26 % avec 2 coups de plus
  var R33 = { 30: 2 };
  var R34 = {}; // itération 34 : coups rendus (tools/bot34.js, 160 essais)
  var R35 = {}; // itération 35 : coups rendus aux Grandes étapes 70 et 80 (tools/bot35.js, 160 essais)
  var R36 = {}; // itération 36 : coups rendus aux niveaux 45 et 48 (tools/bot36.js, 160 essais)
  // Itération 37 : RECALIBRAGE DES PICS. Veille : chez King (Candy Crush) et Dream Games (Royal Match), les niveaux
  // dont le taux de réussite tombe très bas font décrocher les joueurs ; on les retouche niveau par niveau, sans changer
  // l'ordre, pour garder la « dent de scie ». Mesure (tools/bot37.js, 160 essais, même joueur pour les 110 niveaux) :
  // 13 pics étaient sous 37 %, dont 57 « 5 jours » à 8 %. Cible : difficile et très difficile entre ≈ 40 % et 60 %.
  // [coups ajoutés APRÈS le plancher de 15 coups, facteur sur la quantité à collecter]
  var R37 = { 27: [2], 29: [3], 30: [2], 57: [4, 0.75], 59: [5], 60: [2], 77: [5], 87: [2], 89: [4], 97: [3], 99: [1], 107: [4], 109: [2] };
  // Itération 38 : CRÉDIT QUI GROSSIT dans « Âge de liberté » (Mon avenir) : un crédit non remboursé coûte des intérêts
  // et recule l'âge de liberté. Veille : le chocolat de Candy Crush (il gagne une case si l'on n'en casse aucun pendant le
  // coup) est l'obstacle « qui s'étend » le plus connu du genre ; il arrive après les obstacles fixes. 75 « Ce qu'il me faut » :
  // 2 crédits ; 78 « Garder plus » : 3. Ils remplacent le sable (même règle que les factures pour le remboursement).
  function creditCount(n, si, step, last) { return si !== 7 || last ? 0 : step === 4 ? 2 : step === 7 ? 3 : 0; }
  var R38 = {}; // coups rendus aux niveaux 75 et 78 (tools/bot38.js, 200 essais)
  // Itération 47 (0.46.0) : STABILISATION. Mesure des 110 niveaux (tools/bot38.js, 60 essais, docs/difficulte.md).
  // Règle : ne jamais durcir un niveau facile ; adoucir seulement doux/normal < 85 %, pics < 40 %, Grandes étapes < 35 %.
  // Coups rendus APRÈS le plancher de 15 coups (comme R37).
  var R47 = { 99: 2, 109: 2 };

  // Itération 2 : un niveau guidé par mécanique, dans l'ordre du parcours (le séquencement ne change pas).
  // Le premier coup est montré ; le joueur le fait lui-même (on apprend en faisant).
  var TUTORIALS = {
    1: { kind: 'match3', text: 'Fais glisser la pièce qui bouge : 3 pareilles alignées partent vers ton objectif.' },
    2: { kind: 'billet', text: '4 pareilles alignées font un billet. Il fait partir toute une ligne ou une colonne.' },
    3: { kind: 'bimbim', text: 'Un L ou un T fait venir Bim Bim. Ses éclairs font partir les pièces de même nature.' },
    4: { kind: 'cauri', text: "5 pareilles alignées font un cauri d'or. Échange-le avec une pièce : toutes les pareilles partent." },
    5: { kind: 'sable', text: 'Le sable est sous les pièces. Fais un alignement dessus pour le dégager.' }
  };

  // Itération 3 : courbe de difficulté « en dents de scie » (veille : Royal Match, Candy Crush Soda Saga).
  // Dans chaque sous-monde : un niveau d'entrée doux, des niveaux normaux, deux pics « difficiles » (niveaux 7 et 9)
  // séparés par un niveau de respiration (8), puis la Grande étape « très difficile ». Le niveau suivant redescend.
  // Le premier sous-monde (apprentissage) reste plus doux. Seuls les coups et les quantités changent : l'ordre du parcours ne bouge pas.
  var DIFF = {
    doux: { label: 'Doux', moves: 4, amount: 0.85 },
    normal: { label: 'Normal', moves: 0, amount: 1 },
    difficile: { label: 'Difficile', moves: -2, amount: 1.15, types: 1 },
    'tres-difficile': { label: 'Très difficile', moves: -3, amount: 1.2, types: 1 }
  };
  // Réglage mesuré avec le joueur automatique (tests/bot.js, 12 essais par niveau) : doux et normal ≈ 99 %,
  // difficile ≈ 63 % (≈ 1,6 essai), très difficile ≈ 50 % (≈ 2 essais). Repère : pics à 2,5 essais au plus chez Royal Match.
  // Réglage fin par niveau (coups en plus ou en moins), mesuré avec le joueur automatique (30 essais par niveau) :
  // ramène chaque pic entre ≈ 40 % et 75 % de réussite, comme le font les studios après analyse des données.
  // [coups en plus ou en moins, facteur sur la quantité à collecter, pièce en moins]
  var TUNE = { 17: [-1], 27: [-2], 29: [-3], 30: [-2], 47: [3], 57: [-4, 1.3], 59: [-2, 1.2], 60: [-3, 1.2], 69: [-5, 1, 1],
               77: [-3], 79: [3], 80: [2], 87: [-2], 89: [-2] };
  // Itération 26 : le carré et l'activation directe rendent le jeu nettement plus facile (joueur automatique,
  // 8 essais par niveau : difficile 30 % → 92 %, très difficile 34 % → 83 %). Comme les studios après une nouvelle
  // pièce spéciale, on reprend coups et quantités (hors niveaux guidés) : difficile ≈ 45 %, très difficile ≈ 36 %.
  var R26 = { doux: [-2, 1.1], normal: [-4, 1.2], difficile: [-5, 1.3], 'tres-difficile': [-5, 1.3] };
  function tierOf(n, si, step, last) {
    if (TUTORIALS[n] || step === 0) return 'doux';
    if (last) return si === 0 ? 'difficile' : 'tres-difficile';
    if (si > 0 && (step === 6 || step === 8)) return 'difficile';
    return 'normal';
  }

  var LEVELS = [];
  SUBS.forEach(function (s, si) {
    s[2].forEach(function (label, step) {
      LEVELS.push({ n: LEVELS.length + 1, world: s[0], sub: s[1], subIndex: si, step: step, label: label, last: step === s[2].length - 1 });
    });
  });

  /** Construit la définition jouable du niveau n (1…110). */
  function level(n) {
    var L = LEVELS[n - 1];
    if (!L) return null;
    var i = n - 1, step = L.step, si = L.subIndex;
    var size = si === 0 ? (step < 4 ? 6 : 7) : si < 3 ? 7 : si < 8 ? (step < 5 ? 7 : 8) : (step < 5 ? 8 : 9);
    var tier = tierOf(n, si, step, L.last), D = DIFF[tier];
    // une pièce de plus sur le plateau = moins de cascades : c'est le levier de difficulté le plus lisible du genre
    var tune = TUNE[n] || [];
    var types = Math.min(6, (step < 3 && si < 2 ? 4 : 5) + (D.types || 0) - (tune[2] || 0));
    var set = SETS[si].slice();
    var tkey = TARGET[L.label];
    if (tkey && set.indexOf(tkey) < 0) set[types - 1] = tkey;      // la pièce du concept entre sur le plateau
    if (tkey && set.indexOf(tkey) >= types) { var j = set.indexOf(tkey); set[j] = set[0]; set[0] = tkey; }
    set = set.slice(0, types);
    var rows = size + tallRows(si, step), cols = size; // itération 29
    var mask = shape(L.world, rows, cols, step, si);
    var cells = mask.join('').split('').filter(function (x) { return x === '1'; }).length;
    var nLocks = lockCount(n, si, step, L.last); // itération 28
    var nBoxes = boxCount(n, si, step, L.last); // itération 33
    var nCredits = creditCount(n, si, step, L.last); // itération 38
    var withSand = (step >= 4 || L.last) && !nLocks && !nBoxes && !nCredits;
    var sand = withSand ? sandPattern(mask, L.last ? 0.3 : 0.16 + (step % 3) * 0.04, 7919 * n) : null;
    var moves = Math.max(20, 26 - Math.floor(i / 20)) + (L.last ? 4 : 0) + (size >= 8 ? 2 : 0) + D.moves + (tune[0] || 0) + (TUTORIALS[n] ? 0 : R26[tier][0]);
    if (nLocks) moves += LOCK_MOVES;
    moves += R29[n] || 0; // itération 29
    moves += R30[n] || 0; // itération 30
    moves += R31[n] || 0; // itération 31
    moves += R32[n] || 0; // itération 32
    moves += R33[n] || 0; // itération 33
    moves += R34[n] || 0; // itération 34
    moves += R35[n] || 0; // itération 35
    moves += R36[n] || 0; // itération 36
    moves += R38[n] || 0; // itération 38
    moves = Math.max(15, moves); // itération 26 : jamais moins de 15 coups
    moves += (R37[n] || [])[0] || 0; // itération 37 : après le plancher, sinon le plancher absorbe les coups rendus
    moves += R47[n] || 0; // itération 47 (0.46.0) : adoucissements de la stabilisation
    var locks = nLocks ? lockPattern(mask, nLocks, 6007 * n + 3) : null;
    var nDouble = lockDouble(n, si, step, L.last); // itération 31
    if (locks && nDouble) locks = doubleLocks(locks, nDouble);
    var boxes = nBoxes ? lockPattern(mask, nBoxes, 4441 * n + 7) : null; // itération 33
    var nLate = boxDouble(n, si, step, L.last); // itération 34
    if (boxes && nLate) boxes = doubleLocks(boxes, nLate);
    if (nCredits && !boxes) boxes = lockPattern(mask, nCredits, 3929 * n + 11).map(function (row) { return row.replace(/1/g, 'c'); }); // itération 38
    var goals = [];
    var t0 = tkey ? set.indexOf(tkey) : 0;
    var amount = Math.round((10 + Math.floor(i / 8) + Math.floor(step / 2)) * D.amount * (tune[1] || 1) * (TUTORIALS[n] ? 1 : R26[tier][1]) * ((R37[n] || [])[1] || 1) * rows / cols); // itération 37
    goals.push({ kind: 'collect', t: t0, n: amount });
    if (L.last) goals.push({ kind: 'collect', t: (t0 + 1) % types, n: Math.round(amount * 0.8) });
    if (withSand) goals.push({ kind: 'sand' });
    if (nLocks) goals.push({ kind: 'lock' }); // itération 28 : ouvrir tous les cadenas
    if (nBoxes || nCredits) goals.push({ kind: 'box' }); // itérations 33 et 38 : payer les factures, rembourser les crédits
    // Itération 3 : objectifs variés (comme les « commandes » de pièces spéciales) pour réviser les mécaniques apprises
    if (si > 0 && step === 3) goals.push({ kind: 'special', sp: 'billet', n: si >= 5 ? 2 : 1 });
    if (si > 0 && step === 7) goals.push({ kind: 'special', sp: 'bimbim', n: 1 });
    if (si > 0 && step === 5) goals.push({ kind: 'special', sp: 'or', n: 1 }); // itération 26 : réviser le carré
    var base = 3000 + i * 80;
    return {
      n: n, world: L.world, sub: L.sub, label: L.label, step: step, last: L.last, color: WORLD_COLORS[L.world],
      tier: tier, tierLabel: D.label,
      rows: rows, cols: cols, mask: mask, sand: sand, locks: locks, boxes: boxes, types: types, pieces: set, moves: moves,
      shape: shapeName(L.world, si, step), cells: cells,
      goals: goals, stars: [base, Math.round(base * 1.8), Math.round(base * 2.7)], seed: 104729 * n + 17,
      tip: TIPS[L.label] || TIPS_SUB[L.sub], subTip: TIPS_SUB[L.sub],
      tutorial: TUTORIALS[n] ? { kind: TUTORIALS[n].kind, text: TUTORIALS[n].text, t: t0 } : null
    };
  }

  return { DIFF: DIFF, tierOf: tierOf, TUTORIALS: TUTORIALS, WORLD_COLORS: WORLD_COLORS, SUBS: SUBS, PIECES: PIECES, LEVELS: LEVELS, level: level, count: LEVELS.length, CARDS: CARDS, R26: R26, lockCount: lockCount, LOCK_MOVES: LOCK_MOVES, shapeName: shapeName, R30: R30, SHAPE_KINDS: SHAPE_KINDS, tallRows: tallRows, R29: R29, R31: R31, lockDouble: lockDouble, R35: R35, R32: R32, R33: R33, boxCount: boxCount, boxDouble: boxDouble, R34: R34, R36: R36, R37: R37, creditCount: creditCount, R38: R38, R47: R47 };
});

