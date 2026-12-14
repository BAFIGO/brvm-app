
/*
 * Bim Bim Crash — progression du joueur (virtuelle : aucun lien avec l'argent réel ni le rendement).
 * - Niveaux joués dans l'ordre : le niveau n s'ouvre quand n-1 est réussi (≥ 1 étoile).
 * - Poche Sécurité remplie par les points ; poche Projet remplie par les combinaisons cachées
 *   (Bim Bim, cauri d'or). Poches pleines = la porte du monde Bourse s'ouvre.
 * - Bonus de constance : jours d'affilée avec au moins un niveau réussi (récompense la régularité).
 * - 5 vies, une vie revient toutes les 30 minutes.
 * - Itération 2 : série de victoires (comme les « win streaks » des grands jeux du genre) :
 *   1 victoire = un billet au départ, 2 = billet + Bim Bim, 3 et plus = Super Bim Bim
 *   (billet + Bim Bim + cauri d'or). Un échec remet la série à 0 ; les niveaux guidés la mettent en pause.
 * - Suivi de difficulté par niveau : essais et réussites (pour l'équilibrage, aucune donnée personnelle).
 * - Itération 4 : coup de pouce de Bim Bim. Sur un niveau pas encore réussi, après 3 échecs : +3 coups ;
 *   après 5 échecs : +5 coups et un billet au départ. (Veille : les grands jeux du genre plafonnent un pic
 *   difficile autour de 2,5 essais et offrent des coups à qui bloque ; ici c'est gratuit, sans pub ni achat.)
 * - Itération 5 : coffre de sous-monde et carnet de Bim Bim. Veille : chez Royal Match, finir une zone ouvre un
 *   coffre de récompenses, et une collection de cartes donne un but au-delà du niveau. Ici : réussir la Grande étape
 *   d'un sous-monde ouvre son coffre (une seule fois : +50 cauris virtuels et toutes les vies) et ajoute au carnet
 *   la carte-leçon du sous-monde. Le carnet se déduit des étoiles : seul « coffre ouvert » est mémorisé.
 * - Itération 6 : mission du jour. Veille : Candy Crush et Royal Match donnent chaque jour de petites quêtes
 *   avec une récompense à récupérer ; une récompense à collecter attire plus doucement qu'une série à ne pas casser.
 *   Ici : 2 tâches de jeu (réussir un niveau + une tâche qui tourne chaque jour : billet, Bim Bim ou 3 étoiles)
 *   et, dans l'appli Bafi Finance seulement, « noter une dépense ou un revenu » (signalé par l'appli).
 *   Toutes faites : +30 cauris virtuels et 1 vie, une fois par jour. Rien n'est perdu si on saute un jour.
 * - Itération 7 : étoiles de maîtrise. Veille : Candy Crush Friends (« Star Chaser ») compte les étoiles gagnées, y compris
 *   en rejouant un niveau pour passer de 1 à 3 étoiles ; Bejeweled Stars range les étoiles en constellations qui donnent
 *   des récompenses. Rejouer pour mieux faire devient un but. Ici : chaque sous-monde compte ses étoiles (30 au plus) ;
 *   paliers à 10, 20 et 30 étoiles (+10, +15, +25 cauris virtuels, une fois chacun, donnés tout seuls à la victoire) ;
 *   30/30 = médaille « Maîtrise complète » sur la carte du carnet. Aucun niveau ajouté ni déplacé.
 * État sérialisable en JSON ; aucune donnée personnelle.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BimCrash = root.BimCrash || {}; root.BimCrash.progress = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX_LIVES = 5, LIFE_MS = 30 * 60 * 1000;
  var POCHE = { securite: 100000, projet: 30000 };
  var BOURSE_FIRST_LEVEL = 81;
  var EXTRA_MOVES_PRICE = 100; // cauris virtuels
  var SERIE_MAX = 3;
  var SERIE_BOOSTS = [[], ['billetH'], ['billetH', 'bimbim'], ['billetH', 'bimbim', 'cauriOr']];
  var CHEST = { cauris: 50 }, SUBS_N = 11;
  var MISSION = { cauris: 30, lives: 1 }, MISSION_TURN = ['billet', 'bimbim', 'etoiles'];
  var MAITRISE = [{ at: 10, cauris: 10 }, { at: 20, cauris: 15 }, { at: 30, cauris: 25 }];
  var ASSIST = [{ after: 5, moves: 5, boosts: ['billetH'], level: 2 }, { after: 3, moves: 3, boosts: [], level: 1 }];

  function fresh(now) {
    return { v: 1, stars: {}, best: {}, cauris: 100, lives: MAX_LIVES, livesAt: now || 0,
             streak: 0, lastWinDay: null, poches: { securite: 0, projet: 0 }, played: 0,
             serie: 0, stats: {}, coffres: {}, mission: null, maitrise: {}, daily: null, week: null };
  }

  function sanitize(s, now) {
    // un état abîmé ou modifié à la main ne doit jamais casser le jeu
    var f = fresh(now);
    if (!s || typeof s !== 'object' || s.v !== 1) return f;
    var num = function (x, d, lo, hi) { x = Number(x); return isFinite(x) ? Math.max(lo, Math.min(hi, x)) : d; };
    f.cauris = num(s.cauris, f.cauris, 0, 1e7);
    f.lives = num(s.lives, MAX_LIVES, 0, MAX_LIVES);
    f.livesAt = num(s.livesAt, now || 0, 0, 1e15);
    f.streak = num(s.streak, 0, 0, 10000);
    f.lastWinDay = typeof s.lastWinDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.lastWinDay) ? s.lastWinDay : null;
    f.played = num(s.played, 0, 0, 1e9);
    if (s.poches) { f.poches.securite = num(s.poches.securite, 0, 0, 1e9); f.poches.projet = num(s.poches.projet, 0, 0, 1e9); }
    f.serie = num(s.serie, 0, 0, 1e6);
    // itération 5 : seuls les coffres 0 à 10 existent ; toute autre clé ou valeur est ignorée
    if (s.coffres && typeof s.coffres === 'object') for (var k = 0; k < SUBS_N; k++) if (own(s.coffres, k) && s.coffres[k] === true) f.coffres[k] = true;
    // itération 6 : mission du jour — un jour au bon format et des cases strictement vraies, rien d'autre
    if (s.mission && typeof s.mission === 'object' && typeof s.mission.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.mission.d))
      f.mission = { d: s.mission.d, w: s.mission.w === true, x: s.mission.x === true, n: s.mission.n === true, c: s.mission.c === true };
    // itération 7 : paliers de maîtrise — sous-mondes 0 à 10, entier de 0 à 3, rien d'autre
    if (s.maitrise && typeof s.maitrise === 'object') for (var q = 0; q < SUBS_N; q++) {
      var pq = own(s.maitrise, q) ? Number(s.maitrise[q]) : 0;
      if (pq >= 1 && pq <= MAITRISE.length && pq % 1 === 0) f.maitrise[q] = pq;
    }
    for (var n = 1; n <= 110; n++) {
      if (s.stats && s.stats[n] && typeof s.stats[n] === 'object') {
        var a = num(s.stats[n].a, 0, 0, 1e7), w = num(s.stats[n].w, 0, 0, 1e7);
        if (a || w) f.stats[n] = { a: Math.max(a, w), w: w };
      }
      if (s.stars && s.stars[n]) f.stars[n] = num(s.stars[n], 0, 0, 3);
      if (s.best && s.best[n]) f.best[n] = num(s.best[n], 0, 0, 1e9);
    }
    // itération 17 : cadeau du jour — un jour au bon format et un rang entier de 1 à 7, rien d'autre
    if (s.daily && typeof s.daily === 'object' && typeof s.daily.d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.daily.d)) {
      var dk = Number(s.daily.k);
      if (dk >= 1 && dk <= 7 && dk % 1 === 0) f.daily = { d: s.daily.d, k: dk };
    }
    // itération 25 : défi de la semaine — un lundi au bon format, des entiers bornés, un drapeau strictement vrai
    if (s.week && typeof s.week === 'object' && typeof s.week.w === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.week.w)) {
      var wp = Number(s.week.p), wg = Number(s.week.g);
      f.week = { w: s.week.w, p: wp >= 0 && wp <= WEEK_CAP && wp % 1 === 0 ? wp : 0,
                 g: wg >= 0 && wg <= WEEK.length && wg % 1 === 0 ? wg : 0, seen: s.week.seen === true };
    }
    return f;
  }

  // itération 7 : seules les propriétés propres comptent (un prototype piégé est ignoré)
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function current(s) { var n = 1; while (n <= 110 && s.stars[n] > 0) n++; return n; }

  function pochesFull(s) { return s.poches.securite >= POCHE.securite && s.poches.projet >= POCHE.projet; }

  /** Peut-on jouer ce niveau ? retourne { ok, reason } */
  function canPlay(s, n, now) {
    regen(s, now);
    if (n < 1 || n > 110) return { ok: false, reason: 'niveau' };
    if (n > current(s)) return { ok: false, reason: 'ordre' };
    if (n >= BOURSE_FIRST_LEVEL && !s.stars[n] && !pochesFull(s)) return { ok: false, reason: 'poches' };
    if (s.lives <= 0) return { ok: false, reason: 'vies' };
    return { ok: true };
  }

  function regen(s, now) {
    if (!now) return;
    if (s.lives >= MAX_LIVES) { s.livesAt = now; return; }
    var k = Math.floor((now - s.livesAt) / LIFE_MS);
    if (k > 0) { s.lives = Math.min(MAX_LIVES, s.lives + k); s.livesAt += k * LIFE_MS; }
  }
  function nextLifeIn(s, now) { return s.lives >= MAX_LIVES ? 0 : Math.max(0, LIFE_MS - (now - s.livesAt)); }

  function dayOf(now) { var d = new Date(now); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function pad(x) { return x < 10 ? '0' + x : '' + x; }
  function yesterday(day) { var d = new Date(day + 'T12:00:00'); d.setDate(d.getDate() - 1); return dayOf(d.getTime()); }

  /** Enregistre un niveau réussi ; retourne ce qui a été gagné (pour l'écran de récompense). */
  function stat(s, n) { return s.stats[n] || (s.stats[n] = { a: 0, w: 0 }); }
  /** Pièces spéciales offertes au départ du niveau selon la série (aucune sur un niveau guidé). */
  function serieBoosts(s, guided) { return guided ? [] : SERIE_BOOSTS[Math.min(s.serie || 0, SERIE_MAX)].slice(); }

  /** opts.guided : niveau guidé (la série est en pause : elle ne monte ni ne retombe). */
  function win(s, n, result, now, opts) {
    var st = stat(s, n); st.a++; st.w++;
    if (!(opts && opts.guided)) s.serie = (s.serie || 0) + 1;
    var day = dayOf(now), gained = { cauris: 0, constance: 0, firstTime: !s.stars[n], newStars: 0 };
    var prev = s.stars[n] || 0;
    gained.newStars = Math.max(0, result.stars - prev);
    s.stars[n] = Math.max(prev, result.stars);
    s.best[n] = Math.max(s.best[n] || 0, result.score);
    gained.cauris = 10 * gained.newStars + (gained.firstTime ? 20 : 5);
    if (s.lastWinDay !== day) {
      s.streak = s.lastWinDay === yesterday(day) ? s.streak + 1 : 1;
      s.lastWinDay = day;
      gained.constance = 10 * Math.min(s.streak, 7);   // bonus de constance, plafonné à 7 jours
    }
    s.cauris += gained.cauris + gained.constance;
    gained.maitrise = maitriseAward(s, Math.floor((n - 1) / 10));
    s.poches.securite += result.score;
    s.poches.projet += 1000 * (result.specials || 0);
    s.played++;
    return gained;
  }

  function lose(s, now, n, opts) {
    if (n >= 1 && n <= 110) stat(s, n).a++;
    if (!(opts && opts.guided)) s.serie = 0;
    regen(s, now); if (s.lives >= MAX_LIVES) s.livesAt = now; s.lives = Math.max(0, s.lives - 1); s.played++; }

  /** Échecs sur un niveau pas encore réussi (0 si réussi). */
  function fails(s, n) { if (s.stars[n]) return 0; var st = s.stats[n]; return st ? Math.max(0, st.a - st.w) : 0; }
  /** Coup de pouce au départ du niveau n, ou null. Aucun sur un niveau guidé (tutoriel). */
  function assist(s, n, guided) {
    if (guided) return null;
    var f = fails(s, n);
    for (var i = 0; i < ASSIST.length; i++) if (f >= ASSIST[i].after) return { level: ASSIST[i].level, moves: ASSIST[i].moves, boosts: ASSIST[i].boosts.slice(), fails: f };
    return null;
  }

  /** Niveau de la Grande étape du sous-monde k (0…10). */
  function bigStep(k) { return 10 * (k + 1); }
  /** Carnet : 11 cartes, débloquées par la Grande étape réussie ; coffre ouvert ou non. */
  function carnet(s) {
    var out = [];
    for (var k = 0; k < SUBS_N; k++) out.push({ k: k, unlocked: !!s.stars[bigStep(k)], chest: !!s.stars[bigStep(k)] && !s.coffres[k] });
    return out;
  }
  function carnetCount(s) { var n = 0; for (var k = 0; k < SUBS_N; k++) if (s.stars[bigStep(k)]) n++; return n; }
  /** Ouvre le coffre du sous-monde k s'il est gagné et pas encore ouvert ; retourne les gains ou null. */
  function openChest(s, k, now) {
    k = Number(k);
    if (!(k >= 0 && k < SUBS_N && k % 1 === 0) || !s.stars[bigStep(k)] || s.coffres[k]) return null;
    s.coffres[k] = true;
    regen(s, now);
    var lives = MAX_LIVES - s.lives;
    s.lives = MAX_LIVES; s.livesAt = now || s.livesAt;
    s.cauris += CHEST.cauris;
    return { k: k, cauris: CHEST.cauris, lives: lives };
  }

  // ---------- itération 6 : mission du jour ----------
  /** Tâche tournante du jour : la même pour tout le monde un jour donné (billet, Bim Bim, 3 étoiles). */
  function missionTurn(day) {
    var t = Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) / 86400000;
    return MISSION_TURN[((Math.floor(t) % 3) + 3) % 3];
  }
  function missionToday(s, now) {
    var day = dayOf(now);
    if (!s.mission || s.mission.d !== day) s.mission = { d: day, w: false, x: false, n: false, c: false };
    return s.mission;
  }
  /** État de la mission. inApp : le jeu tourne dans l'appli Bafi Finance (la tâche « noter » existe alors). */
  function mission(s, now, inApp) {
    var m = missionToday(s, now), turn = missionTurn(m.d);
    var tasks = [{ id: 'win', done: m.w }, { id: turn, done: m.x }];
    if (inApp) tasks.push({ id: 'note', done: m.n });
    var done = tasks.filter(function (t) { return t.done; }).length;
    return { day: m.d, turn: turn, tasks: tasks, done: done, total: tasks.length,
             ready: done === tasks.length && !m.c, claimed: m.c, reward: { cauris: MISSION.cauris, lives: MISSION.lives } };
  }
  /** ev = { win, stars, used: { billet, bimbim }, note } — tout autre champ est ignoré. */
  function missionTrack(s, now, ev) {
    var m = missionToday(s, now), turn = missionTurn(m.d);
    ev = ev || {};
    var used = ev.used || {};
    if (ev.win === true) m.w = true;
    if (turn === 'billet' && Number(used.billet) >= 1) m.x = true;
    if (turn === 'bimbim' && Number(used.bimbim) >= 1) m.x = true;
    if (turn === 'etoiles' && ev.win === true && Number(ev.stars) >= 3) m.x = true;
    if (ev.note === true) m.n = true;
    return mission(s, now, false);
  }
  /** Récupère la récompense si toutes les tâches sont faites ; une fois par jour. Retourne les gains ou null. */
  function claimMission(s, now, inApp) {
    var x = mission(s, now, inApp);
    if (!x.ready) return null;
    s.mission.c = true;
    regen(s, now);
    var lives = Math.min(MISSION.lives, MAX_LIVES - s.lives);
    s.lives += lives; if (s.lives >= MAX_LIVES) s.livesAt = now || s.livesAt;
    s.cauris += MISSION.cauris;
    return { cauris: MISSION.cauris, lives: lives };
  }

  // ---------- itération 7 : étoiles de maîtrise ----------
  /** Étoiles gagnées dans le sous-monde k (0…10) : 30 au plus. */
  // itération 19 : porte k (1 à 10) = entrée du sous-monde k ; ouverte quand la Grande étape du sous-monde k-1 est réussie.
  // Dans la Bourse (niveau 81 et plus), il faut aussi les deux poches pleines, sauf si le sous-monde est déjà commencé :
  // exactement la règle de canPlay. Porte 0 = départ.
  function gateOpen(s, k) {
    if (typeof k !== 'number' || k % 1 !== 0 || k < 0 || k >= SUBS_N) return false;
    if (k === 0) return true;
    if (!(s.stars[bigStep(k - 1)] > 0)) return false;
    if (10 * k + 1 >= BOURSE_FIRST_LEVEL && !(s.stars[10 * k + 1] > 0) && !pochesFull(s)) return false;
    return true;
  }

  function subStars(s, k) { var t = 0; for (var n = 10 * k + 1; n <= 10 * k + 10; n++) t += Math.min(3, s.stars[n] || 0); return t; }
  /** État de maîtrise du sous-monde k : étoiles, paliers déjà donnés, prochain palier (ou null), médaille. */
  function maitriseOf(s, k) {
    var st = subStars(s, k), got = (s.maitrise && s.maitrise[k]) || 0, next = null;
    for (var i = 0; i < MAITRISE.length; i++) if (st < MAITRISE[i].at) { next = MAITRISE[i].at; break; }
    return { k: k, stars: st, max: 30, paliers: got, next: next, medal: st >= MAITRISE[MAITRISE.length - 1].at };
  }
  function maitrise(s) { var out = []; for (var k = 0; k < SUBS_N; k++) out.push(maitriseOf(s, k)); return out; }
  // Itération 18 : bilan d'un sous-monde pour l'écran « Sous-monde terminé » (lecture seule, ne modifie rien).
  function subSummary(s, k) {
    if (typeof k !== 'number' || !(k >= 0 && k < SUBS_N && k % 1 === 0)) return null;
    var levels = [], perfect = 0;
    for (var n = 10 * k + 1; n <= 10 * k + 10; n++) {
      var st = Math.max(0, Math.min(3, Number(s.stars[n]) || 0));
      levels.push({ n: n, stars: st }); if (st === 3) perfect++;
    }
    var m = maitriseOf(s, k), last = k + 1 >= SUBS_N;
    return { k: k, done: !!s.stars[bigStep(k)], stars: m.stars, max: m.max, medal: m.medal, next: m.next, perfect: perfect,
             levels: levels, nextSub: last ? null : k + 1, nextLevel: last ? null : bigStep(k) + 1 };
  }
  /** Donne les paliers atteints et pas encore donnés (une fois chacun). Retourne la liste des gains. */
  function maitriseAward(s, k) {
    k = Number(k);
    if (!(k >= 0 && k < SUBS_N && k % 1 === 0)) return [];
    if (!s.maitrise || typeof s.maitrise !== 'object') s.maitrise = {};
    var st = subStars(s, k), got = s.maitrise[k] || 0, out = [];
    for (var i = got; i < MAITRISE.length && st >= MAITRISE[i].at; i++) {
      s.cauris += MAITRISE[i].cauris;
      s.maitrise[k] = i + 1;
      out.push({ k: k, palier: i + 1, at: MAITRISE[i].at, cauris: MAITRISE[i].cauris, medal: i + 1 === MAITRISE.length });
    }
    return out;
  }

  function buyMoves(s) { if (s.cauris < EXTRA_MOVES_PRICE) return false; s.cauris -= EXTRA_MOVES_PRICE; return true; }

  // ---------- itération 16 : boosters choisis avant le niveau ----------
  // Veille : Candy Crush (« boosters » cochés dans la fiche du niveau) et Royal Match (fusée, TNT, boule de lumière
  // avant la partie) : le joueur décide lui-même d'un coup de main, payé avec la monnaie du jeu, jamais en argent réel.
  // Ici : cauris virtuels seulement ; aucun booster sur un niveau guidé ; un booster déjà offert par la série n'est pas vendu.
  var BOOST_PRICE = { billetH: 30, bimbim: 50, cauriOr: 80 };
  var BOOST_ORDER = ['billetH', 'bimbim', 'cauriOr'];
  /** Boosters proposés pour un départ : [{ id, price, free, can }] — free : déjà offert par la série. */
  function boostOffer(s, guided) {
    if (guided) return [];
    var serie = serieBoosts(s, false);
    return BOOST_ORDER.map(function (id) {
      var free = serie.indexOf(id) >= 0;
      return { id: id, price: BOOST_PRICE[id], free: free, can: !free && s.cauris >= BOOST_PRICE[id] };
    });
  }
  /** Paie les boosters choisis ; retourne la liste achetée (ordre fixe) ou null si refus (rien n'est débité). */
  function buyBoosts(s, list, guided) {
    if (!Array.isArray(list) || list.length > BOOST_ORDER.length) return null;
    if (!list.length) return [];
    if (guided) return null;
    var serie = serieBoosts(s, false), want = {}, total = 0;
    for (var i = 0; i < list.length; i++) {
      var id = list[i];
      if (typeof id !== 'string' || !own(BOOST_PRICE, id) || want[id] || serie.indexOf(id) >= 0) return null;
      want[id] = true; total += BOOST_PRICE[id];
    }
    if (!(s.cauris >= total)) return null;
    s.cauris -= total;
    return BOOST_ORDER.filter(function (x) { return want[x]; });
  }

  // ---------- itération 17 : cadeau du jour (calendrier de 7 jours) ----------
  // Veille : Candy Crush, Homescapes, Royal Match et la plupart des jeux du genre montrent 7 cases de cadeaux, le
  // 7e jour étant le plus beau. Bonne pratique retenue (moins de frustration qu'un retour brutal à zéro) : un jour
  // manqué est pardonné, la série continue ; au-delà, on repart du jour 1. Cauris et vies virtuels seulement.
  var DAILY = [{ cauris: 20, lives: 0 }, { cauris: 30, lives: 0 }, { cauris: 20, lives: 1 }, { cauris: 40, lives: 0 },
               { cauris: 50, lives: 0 }, { cauris: 40, lives: 1 }, { cauris: 100, lives: MAX_LIVES }];
  var DAILY_GRACE = 1;
  function dayNum(day) { return Math.floor(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) / 86400000); }
  /** État du cadeau : { day, k (case du jour, 1…7), ready, reset, missed, rewards }. */
  function daily(s, now) {
    var day = dayOf(now), d = s.daily, k = 1, ready = true, reset = false, missed = 0;
    if (d) {
      var gap = dayNum(day) - dayNum(d.d);
      if (!(gap > 0)) { k = d.k; ready = false; }                 // déjà pris aujourd'hui (ou horloge reculée)
      else if (gap - 1 <= DAILY_GRACE) { k = d.k % DAILY.length + 1; missed = gap - 1; }
      else { reset = true; }
    }
    return { day: day, k: k, ready: ready, reset: reset, missed: missed,
             rewards: DAILY.map(function (r) { return { cauris: r.cauris, lives: r.lives }; }) };
  }
  /** Donne le cadeau du jour, une fois par jour. Retourne { k, cauris, lives, reset } ou null. */
  function claimDaily(s, now) {
    var x = daily(s, now);
    if (!x.ready) return null;
    var r = DAILY[x.k - 1];
    s.daily = { d: x.day, k: x.k };
    regen(s, now);
    var lives = Math.min(r.lives, MAX_LIVES - s.lives);
    s.lives += lives; if (s.lives >= MAX_LIVES) s.livesAt = now || s.livesAt;
    s.cauris += r.cauris;
    return { k: x.k, cauris: r.cauris, lives: lives, reset: x.reset };
  }

  // ---------- itération 25 : défi de la semaine ----------
  // Veille : Royal Match (« Book of Treasure », « Mission Pursuit ») et Candy Crush épinglent sur l'écran principal
  // un événement à paliers qui se remplit en jouant, renouvelé chaque semaine. Ici : chaque niveau réussi apporte
  // ses étoiles (1 à 3, rejouer compte) ; 4 coffres virtuels à 5, 12, 21 et 33 étoiles, donnés tout seuls.
  // Lundi -> dimanche, heure du téléphone. Une horloge reculée ne remet rien à zéro (pas de coffres gagnés deux fois).
  var WEEK = [{ at: 5, cauris: 20, lives: 0 }, { at: 12, cauris: 40, lives: 1 }, { at: 21, cauris: 60, lives: 2 },
              { at: 33, cauris: 120, lives: MAX_LIVES }];
  var WEEK_CAP = 999;
  /** Lundi de la semaine de `now` (AAAA-MM-JJ, heure locale). */
  function weekOf(now) { var d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return dayOf(d.getTime()); }
  function weekCur(s, now) {
    var w = weekOf(now), x = s.week;
    if (x && x.w >= w) return x;                       // même semaine (ou horloge reculée : on garde l'état)
    return { w: w, p: 0, g: 0, seen: false };
  }
  /** État du défi (lecture seule). */
  function week(s, now) {
    var x = weekCur(s, now), end = new Date(x.w + 'T00:00:00'); end.setDate(end.getDate() + 7);
    var nx = x.g < WEEK.length ? WEEK[x.g] : null;
    return { w: x.w, points: x.p, given: x.g, seen: x.seen, max: WEEK[WEEK.length - 1].at,
             paliers: WEEK.map(function (r, i) { return { k: i, at: r.at, cauris: r.cauris, lives: r.lives, done: i < x.g }; }),
             next: nx ? nx.at : null, need: nx ? Math.max(0, nx.at - x.p) : 0,
             leftMs: Math.max(0, end.getTime() - (now || 0)), tip: ((Math.floor(dayNum(x.w) / 7) % 4) + 4) % 4 };
  }
  function weekHold(s, now) { var x = weekCur(s, now); if (s.week !== x) s.week = x; return x; }
  /** Ajoute les étoiles d'un niveau réussi (entier 1 à 3, sinon rien) ; donne les coffres atteints. Retourne les gains. */
  function weekTrack(s, now, stars) {
    stars = Number(stars);
    if (!(stars >= 1 && stars <= 3 && stars % 1 === 0)) return [];
    var x = weekHold(s, now), out = [];
    x.p = Math.min(WEEK_CAP, x.p + stars);
    while (x.g < WEEK.length && x.p >= WEEK[x.g].at) {
      var r = WEEK[x.g];
      regen(s, now);
      var lives = Math.min(r.lives, MAX_LIVES - s.lives);
      s.lives += lives; if (s.lives >= MAX_LIVES) s.livesAt = now || s.livesAt;
      s.cauris += r.cauris;
      out.push({ k: x.g, at: r.at, cauris: r.cauris, lives: lives });
      x.g++;
    }
    return out;
  }
  /** Le joueur a vu le défi de cette semaine (la pastille « nouveau » s'éteint). */
  function weekSeen(s, now) { weekHold(s, now).seen = true; }

  return { MAX_LIVES: MAX_LIVES, LIFE_MS: LIFE_MS, POCHE: POCHE, BOURSE_FIRST_LEVEL: BOURSE_FIRST_LEVEL, EXTRA_MOVES_PRICE: EXTRA_MOVES_PRICE,
           fresh: fresh, sanitize: sanitize, current: current, canPlay: canPlay, win: win, lose: lose, regen: regen,
           nextLifeIn: nextLifeIn, buyMoves: buyMoves, pochesFull: pochesFull, dayOf: dayOf,
           SERIE_MAX: SERIE_MAX, serieBoosts: serieBoosts, fails: fails, assist: assist,
           CHEST: CHEST, bigStep: bigStep, carnet: carnet, carnetCount: carnetCount, openChest: openChest,
           MISSION: MISSION, missionTurn: missionTurn, mission: mission, missionTrack: missionTrack, claimMission: claimMission,
           MAITRISE: MAITRISE, subStars: subStars, maitriseOf: maitriseOf, maitrise: maitrise, maitriseAward: maitriseAward,
           BOOST_PRICE: BOOST_PRICE, boostOffer: boostOffer, buyBoosts: buyBoosts,
           DAILY_GRACE: DAILY_GRACE, daily: daily, claimDaily: claimDaily, subSummary: subSummary, gateOpen: gateOpen,
           WEEK: WEEK, weekOf: weekOf, week: week, weekTrack: weekTrack, weekSeen: weekSeen };
});

