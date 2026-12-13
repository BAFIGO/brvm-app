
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
    'Grande étape': 'Grande étape : tout ce que tu as appris dans ce sous-monde, sur un seul plateau.'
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
  function shape(world, R, C, step) {
    var m = [];
    for (var r = 0; r < R; r++) {
      var row = '';
      for (var c = 0; c < C; c++) {
        var on = true, last = R - 1, lc = C - 1;
        var corner = (r === 0 || r === last) && (c === 0 || c === lc);
        if (world === 'Épargne' && step >= 2) on = !corner;                                        // coffre aux coins arrondis
        if (world === 'Mon avenir' && step >= 2) on = !((c === 0 || c === lc) && Math.abs(r - last / 2) < 1); // sablier
        if (world === 'Bourse' && step >= 2) on = !(corner || ((r === 0 || r === last) && (c === 1 || c === lc - 1)) && step >= 6); // marches
        row += on ? '1' : '0';
      }
      m.push(row);
    }
    return m;
  }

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
    var mask = shape(L.world, size, size, step);
    var withSand = step >= 4 || L.last;
    var sand = withSand ? sandPattern(mask, L.last ? 0.3 : 0.16 + (step % 3) * 0.04, 7919 * n) : null;
    var moves = Math.max(20, 26 - Math.floor(i / 20)) + (L.last ? 4 : 0) + (size >= 8 ? 2 : 0) + D.moves + (tune[0] || 0);
    var goals = [];
    var t0 = tkey ? set.indexOf(tkey) : 0;
    var amount = Math.round((10 + Math.floor(i / 8) + Math.floor(step / 2)) * D.amount * (tune[1] || 1));
    goals.push({ kind: 'collect', t: t0, n: amount });
    if (L.last) goals.push({ kind: 'collect', t: (t0 + 1) % types, n: Math.round(amount * 0.8) });
    if (withSand) goals.push({ kind: 'sand' });
    // Itération 3 : objectifs variés (comme les « commandes » de pièces spéciales) pour réviser les mécaniques apprises
    if (si > 0 && step === 3) goals.push({ kind: 'special', sp: 'billet', n: si >= 5 ? 2 : 1 });
    if (si > 0 && step === 7) goals.push({ kind: 'special', sp: 'bimbim', n: 1 });
    var base = 3000 + i * 80;
    return {
      n: n, world: L.world, sub: L.sub, label: L.label, step: step, last: L.last, color: WORLD_COLORS[L.world],
      tier: tier, tierLabel: D.label,
      rows: size, cols: size, mask: mask, sand: sand, types: types, pieces: set, moves: moves,
      goals: goals, stars: [base, Math.round(base * 1.8), Math.round(base * 2.7)], seed: 104729 * n + 17,
      tip: TIPS[L.label] || TIPS_SUB[L.sub], subTip: TIPS_SUB[L.sub],
      tutorial: TUTORIALS[n] ? { kind: TUTORIALS[n].kind, text: TUTORIALS[n].text, t: t0 } : null
    };
  }

  return { DIFF: DIFF, tierOf: tierOf, TUTORIALS: TUTORIALS, WORLD_COLORS: WORLD_COLORS, SUBS: SUBS, PIECES: PIECES, LEVELS: LEVELS, level: level, count: LEVELS.length, CARDS: CARDS };
});

