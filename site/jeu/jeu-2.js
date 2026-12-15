
/*
 * Bim Bim Crash — moteur de jeu (match-3)
 * Pur JavaScript, sans dépendance, sans accès réseau ni DOM : testable sous Node
 * et chargeable tel quel dans le navigateur (window.BimCrash.core).
 *
 * Règles (cahier de jeu validé, nov. 2026) :
 *  - 3 pièces alignées : elles partent vers l'objectif.
 *  - 4 alignées      : un BILLET (efface la ligne ou la colonne).
 *  - L ou T          : BIM BIM, la tortue super puissante : ses éclairs font partir
 *                      toutes les pièces de même nature et arrosent le sable dessous.
 *  - 5 alignées      : un CAURI D'OR (échangé avec une pièce, fait partir toutes
 *                      les pièces de cette nature).
 *  - Carré de 4      : des PIÈCES D'OR (itération 26, veille Royal Match / Candy Crush) : elles font
 *                      partir la croix autour d'elles puis s'envolent vers la case la plus utile
 *                      (sable, pièce de l'objectif). Priorité : cauri > Bim Bim > billet > pièces d'or.
 *  - Itération 26 : une pièce spéciale se déclenche dès qu'on la fait glisser, même sans alignement.
 *  - Itération 27 : fin de niveau « Pluie de billets » : chaque coup restant devient un billet posé sur le
 *                      plateau, puis toutes les pièces spéciales partent ; chacune rapporte FIN_POINTS.
 *  - Sable : couche sous une pièce, dégagée quand la pièce au-dessus part.
 *  - Itération 28 : CADENAS « dépense imprévue » (veille : verrou de réglisse de Candy Crush, chaînes de
 *                      Royal Match). La pièce sous un cadenas ne bouge pas et ne tombe pas (les autres passent
 *                      derrière). Le cadenas s'ouvre quand la pièce est prise dans un alignement, touchée par une
 *                      pièce spéciale, ou quand une pièce voisine (haut, bas, gauche, droite) part. La pièce reste.
 *  - Itération 29 : le moteur accepte tout plateau R × C (lignes ≠ colonnes) et toute forme (cases éteintes) :
 *                      c'est le parcours qui décide de la taille et de la forme du plateau, par monde et sous-monde.
 *  - Itération 30 : formes propres à chaque sous-monde d'Épargne (coffre, calendrier, calebasse) ; moteur inchangé.
 *  - Itération 31 : cadenas double (« gros imprévu ») : level.locks accepte '2' ; chaque coup qui le touche retire un tour.
 *  - Itération 32 : forme « arbre » pour le sous-monde Deux chemins (Mon avenir) ; moteur inchangé.
 *  - Itération 33 : FACTURES à payer (veille : boîte de Royal Match, glaçage de Candy Crush) : une case occupée
 *                   par une facture, sans pièce ; elle ne bouge pas et les pièces passent derrière. Elle est payée
 *                   (retirée) dès qu'une pièce part juste à côté (alignement, billet, Bim Bim, pièces d'or).
 *  - Itération 34 : FACTURE EN RETARD : level.boxes accepte '2' (deux paiements) ; chaque pièce qui part juste à
 *                   côté retire un paiement, au plus un par vague de la cascade (comme les caisses à couches).
 *  - Itération 38 : CRÉDIT QUI GROSSIT (veille : chocolat de Candy Crush, lierre et « slime » des jeux du genre) :
 *                   level.boxes accepte 'c'. Un crédit se rembourse comme une facture (une pièce part juste à côté).
 *                   Si aucun crédit n'est remboursé pendant un coup, les intérêts s'ajoutent : un crédit gagne une
 *                   case voisine (pièce simple, sans cadenas). L'objectif « box » grandit d'autant.
 *  - Compteur de coups, objectifs, étoiles = mesure de la maîtrise.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BimCrash = root.BimCrash || {}; root.BimCrash.core = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SP = { NONE: '', BILLET_H: 'billetH', BILLET_V: 'billetV', BIMBIM: 'bimbim', CAURI: 'cauriOr', OR: 'piecesOr' };
  var POINTS = { piece: 60, billet: 120, bimbim: 200, cauri: 300, or: 150, sand: 40, moveLeft: 150, lock: 100, box: 100 };

  // ---------- hasard reproductible (même graine = même plateau : tests, rejouer, entraide) ----------
  function rng(seed) {
    var a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function key(r, c) { return r * 64 + c; }
  function rc(k) { return [Math.floor(k / 64), k % 64]; }

  // ---------- création ----------
  /**
   * level = { rows, cols, mask: ['1111..'], types: n, moves, goals: [{kind:'collect', t, n}|{kind:'sand'}|{kind:'special', sp:'billet'|'bimbim'|'cauri', n}],
   *           sand: ['0101..'] (facultatif), seed, stars: [s1,s2,s3] }
   */
  function createGame(level) {
    var R = level.rows, C = level.cols, rand = rng(level.seed || 1);
    var g = {
      rows: R, cols: C, nTypes: level.types, rand: rand,
      mask: [], cells: [], sand: [], lock: [], box: [], credit: [], creditAdded: 0,
      moves: level.moves, score: 0, combo: 0,
      goals: (level.goals || []).map(function (x) { return Object.assign({ done: 0 }, x); }),
      stars: level.stars || [1000, 2000, 3000],
      collected: {}, specialsMade: 0, status: 'play', shuffles: 0,
      used: { billet: 0, bimbim: 0, cauri: 0, or: 0 } // itération 3 : pièces spéciales déclenchées (objectifs « fais partir 2 billets »)
    };
    for (var r = 0; r < R; r++) {
      g.mask.push([]); g.cells.push([]); g.sand.push([]); g.lock.push([]); g.box.push([]); g.credit.push([]);
      for (var c = 0; c < C; c++) {
        var on = !level.mask || (level.mask[r] && level.mask[r][c] === '1');
        g.mask[r].push(on);
        g.cells[r].push(null);
        g.sand[r].push(on && level.sand && level.sand[r] && level.sand[r][c] === '1' ? 1 : 0);
        g.lock[r].push(on && level.locks && level.locks[r] ? lockLevel(level.locks[r][c]) : 0); // itérations 28 et 31
        var bch = on && level.boxes && level.boxes[r] && !g.lock[r][c] ? level.boxes[r][c] : '0'; // itération 38 : 'c' = crédit
        g.box[r].push(bch === 'c' ? 1 : lockLevel(bch)); // itérations 33 et 34 ('2' = facture en retard)
        g.credit[r].push(bch === 'c' ? 1 : 0);
      }
    }
    fillNoMatch(g);
    ensureMove(g);
    syncGoals(g);
    return g;
  }

  function newPiece(g, avoid) {
    var t, guard = 0;
    do { t = Math.floor(g.rand() * g.nTypes); } while (avoid && avoid.indexOf(t) >= 0 && ++guard < 20);
    return { t: t, sp: SP.NONE, id: ++idSeq };
  }
  var idSeq = 0;

  function fillNoMatch(g) {
    for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) {
      if (!g.mask[r][c]) continue;
      if (boxed(g, r, c)) { g.cells[r][c] = null; continue; } // itération 33 : une facture n'a pas de pièce
      if (locked(g, r, c) && g.cells[r][c]) continue; // itération 28 : la pièce sous cadenas reste
      var avoid = [];
      if (c >= 2 && same(g, r, c - 1, r, c - 2)) avoid.push(g.cells[r][c - 1].t);
      if (r >= 2 && same(g, r - 1, c, r - 2, c)) avoid.push(g.cells[r - 1][c].t);
      if (squareAt(g, r, c)) avoid.push(g.cells[r][c - 1].t);
      g.cells[r][c] = newPiece(g, avoid);
    }
  }
  // itération 26 : les trois voisines haut-gauche de (r, c) sont pareilles (un carré se fermerait en (r, c))
  function squareAt(g, r, c) { return r >= 1 && c >= 1 && same(g, r - 1, c - 1, r - 1, c) && same(g, r - 1, c - 1, r, c - 1); }

  function at(g, r, c) { return r >= 0 && c >= 0 && r < g.rows && c < g.cols && g.mask[r][c] ? g.cells[r][c] : null; }
  /** Itération 28 : la case porte-t-elle un cadenas ? */
  function locked(g, r, c) { return !!(g.lock && g.lock[r] && g.lock[r][c] > 0); }
  /** Itération 33 : la case porte-t-elle une facture (case sans pièce, qui ne bouge pas) ? */
  function boxed(g, r, c) { return !!(g.box && g.box[r] && g.box[r][c] > 0); }
  function nearBox(g, r, c) { return boxed(g, r - 1, c) || boxed(g, r + 1, c) || boxed(g, r, c - 1) || boxed(g, r, c + 1); }
  // itération 31 : '1' = cadenas, '2' = cadenas double ; toute autre valeur = pas de cadenas (au plus 2 tours)
  function lockLevel(ch) { return ch === '1' ? 1 : ch === '2' ? 2 : 0; }
  function colorOf(p) { return p && p.sp !== SP.CAURI ? p.t : -1; }
  function same(g, r1, c1, r2, c2) {
    var a = at(g, r1, c1), b = at(g, r2, c2);
    return !!a && !!b && colorOf(a) >= 0 && colorOf(a) === colorOf(b);
  }

  // ---------- détection des alignements ----------
  function findRuns(g) {
    var runs = [], r, c, s;
    for (r = 0; r < g.rows; r++) {
      c = 0;
      while (c < g.cols) {
        s = c;
        while (c + 1 < g.cols && same(g, r, c, r, c + 1)) c++;
        if (c - s + 1 >= 3) runs.push({ dir: 'H', cells: range(s, c).map(function (x) { return [r, x]; }) });
        c++;
      }
    }
    for (c = 0; c < g.cols; c++) {
      r = 0;
      while (r < g.rows) {
        s = r;
        while (r + 1 < g.rows && same(g, r, c, r + 1, c)) r++;
        if (r - s + 1 >= 3) runs.push({ dir: 'V', cells: range(s, r).map(function (y) { return [y, c]; }) });
        r++;
      }
    }
    return runs;
  }
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) o.push(i); return o; }

  /** Itération 26 : carrés de 4 pièces pareilles (2 × 2). */
  function findSquares(g) {
    var out = [];
    for (var r = 0; r + 1 < g.rows; r++) for (var c = 0; c + 1 < g.cols; c++) {
      if (same(g, r, c, r, c + 1) && same(g, r, c, r + 1, c) && same(g, r, c, r + 1, c + 1)) out.push([[r, c], [r, c + 1], [r + 1, c], [r + 1, c + 1]]);
    }
    return out;
  }
  function hasMatch(g) { return findRuns(g).length > 0 || findSquares(g).length > 0; }

  /** Regroupe les alignements qui se touchent : un L ou un T = un H et un V qui partagent une case. */
  function findGroups(g) {
    var runs = findRuns(g), groups = [], owner = {};
    runs.forEach(function (run, i) {
      var hit = -1;
      run.cells.forEach(function (p) { var k = key(p[0], p[1]); if (owner[k] !== undefined && hit < 0) hit = owner[k]; });
      var grp = hit >= 0 ? groups[hit] : (groups.push({ runs: [], cells: {} }), groups[groups.length - 1]);
      var gi = hit >= 0 ? hit : groups.length - 1;
      grp.runs.push(run);
      run.cells.forEach(function (p) { var k = key(p[0], p[1]); grp.cells[k] = true; owner[k] = gi; });
    });
    // itération 26 : un carré rejoint l'alignement qu'il touche, ou forme son propre groupe
    findSquares(g).forEach(function (sq) {
      var hit = -1;
      sq.forEach(function (p) { var k = key(p[0], p[1]); if (owner[k] !== undefined && hit < 0) hit = owner[k]; });
      if (hit < 0) { groups.push({ runs: [], cells: {} }); hit = groups.length - 1; }
      groups[hit].square = true;
      sq.forEach(function (p) { var k = key(p[0], p[1]); groups[hit].cells[k] = true; owner[k] = hit; });
    });
    groups.forEach(function (grp) {
      var maxLen = 0, hasH = false, hasV = false;
      grp.runs.forEach(function (run) { maxLen = Math.max(maxLen, run.cells.length); if (run.dir === 'H') hasH = true; else hasV = true; });
      grp.kind = maxLen >= 5 ? SP.CAURI : (hasH && hasV) ? SP.BIMBIM : maxLen === 4 ? (grp.runs.filter(function (x) { return x.cells.length === 4; })[0].dir === 'H' ? SP.BILLET_V : SP.BILLET_H) : grp.square ? SP.OR : SP.NONE;
      grp.keys = Object.keys(grp.cells).map(Number);
      var k0 = rc(grp.keys[0]); grp.t = g.cells[k0[0]][k0[1]].t;
      // case du croisement pour le L/T
      if (hasH && hasV) {
        var hk = {}; grp.runs.filter(function (x) { return x.dir === 'H'; }).forEach(function (x) { x.cells.forEach(function (p) { hk[key(p[0], p[1])] = 1; }); });
        grp.cross = null;
        grp.runs.filter(function (x) { return x.dir === 'V'; }).forEach(function (x) { x.cells.forEach(function (p) { if (hk[key(p[0], p[1])]) grp.cross = key(p[0], p[1]); }); });
      }
    });
    return groups;
  }

  // ---------- coup du joueur ----------
  function adjacent(a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) === 1; }

  function swapCells(g, a, b) {
    var t = g.cells[a[0]][a[1]]; g.cells[a[0]][a[1]] = g.cells[b[0]][b[1]]; g.cells[b[0]][b[1]] = t;
  }

  /** Le coup est-il permis ? (sans modifier la partie) */
  function isValidSwap(g, a, b) {
    if (!adjacent(a, b)) return false;
    var pa = at(g, a[0], a[1]), pb = at(g, b[0], b[1]);
    if (!pa || !pb) return false;
    if (locked(g, a[0], a[1]) || locked(g, b[0], b[1])) return false; // itération 28 : une pièce sous cadenas ne bouge pas
    if (pa.sp === SP.CAURI || pb.sp === SP.CAURI) return true;
    if (pa.sp || pb.sp) return true; // itération 26 : une pièce spéciale se déclenche dès qu'on la fait glisser
    swapCells(g, a, b);
    var ok = hasMatch(g);
    swapCells(g, a, b);
    return ok;
  }

  /**
   * Joue un coup. Retourne { ok, steps:[...] } : chaque étape décrit ce qui part, ce qui naît et
   * comment les pièces tombent, pour que l'interface anime sans recalculer les règles.
   */
  function play(g, a, b) {
    if (g.status !== 'play' || !isValidSwap(g, a, b)) return { ok: false, steps: [] };
    swapCells(g, a, b);
    g.moves--; g.combo = 0; g._creditPaid = false;
    var steps = [], pa = g.cells[a[0]][a[1]], pb = g.cells[b[0]][b[1]];
    var forced = null;
    if (pa.sp === SP.CAURI || pb.sp === SP.CAURI || (pa.sp && pb.sp)) forced = comboSwap(g, a, b, pa, pb);
    else if (pa.sp || pb.sp) {
      // itération 26 : la pièce spéciale glissée part tout de suite si elle n'est pas prise dans un alignement
      var sk = pa.sp ? key(a[0], a[1]) : key(b[0], b[1]);
      if (!findGroups(g).some(function (grp) { return grp.cells[sk]; })) forced = [sk];
    }
    var first = true;
    while (true) {
      var st = resolveOnce(g, first ? [a, b] : null, forced);
      forced = null; first = false;
      if (!st) break;
      steps.push(st);
      if (steps.length > 60) break; // garde-fou
    }
    var grow = creditGrow(g); if (grow) steps.push(grow); // itération 38 : les intérêts s'ajoutent
    if (!hasMove(g)) { shuffle(g); steps.push({ shuffle: true, grid: snapshot(g) }); }
    syncGoals(g);
    updateStatus(g);
    return { ok: true, steps: steps };
  }

  /** Échange de pièces spéciales entre elles ou avec le cauri d'or. */
  function comboSwap(g, a, b, pa, pb) {
    var clear = {};
    var add = function (r, c) { if (at(g, r, c)) clear[key(r, c)] = true; };
    if (pa.sp === SP.CAURI && pb.sp === SP.CAURI) {
      for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) add(r, c); // tout le plateau
    } else if (pa.sp === SP.CAURI || pb.sp === SP.CAURI) {
      var other = pa.sp === SP.CAURI ? pb : pa, cp = pa.sp === SP.CAURI ? a : b;
      add(cp[0], cp[1]); add(a[0], a[1]); add(b[0], b[1]);
      eachPiece(g, function (p, r, c) {
        if (p.t === other.t && p.sp !== SP.CAURI) {
          if (locked(g, r, c)) { add(r, c); return; } // itération 28 : sous cadenas, la pièce ne se transforme pas
          // cauri d'or + billet : chaque pièce de la couleur devient un billet
          if (other.sp === SP.BILLET_H || other.sp === SP.BILLET_V) p.sp = (r + c) % 2 ? SP.BILLET_H : SP.BILLET_V;
          else if (other.sp === SP.OR) p.sp = SP.OR; // cauri d'or + pièces d'or : chaque pièce de la couleur s'envole
          add(r, c);
        }
      });
    } else if (pa.sp === SP.OR || pb.sp === SP.OR) {
      // itération 26 : les pièces d'or emportent l'autre spéciale vers la case la plus utile
      var mate = pa.sp === SP.OR && pb.sp === SP.OR ? null : (pa.sp === SP.OR ? pb : pa);
      var mateSp = mate ? mate.sp : null, fl = [], lt = [];
      [a, b].forEach(function (p) { add(p[0], p[1]); cross(g, p).forEach(function (k) { clear[k] = true; }); });
      [pa, pb].forEach(function (p) { var kd = spKind(p.sp); g.score += POINTS[kd]; g.used[kd]++; p.sp = SP.NONE; });
      for (var f = 0; f < (mate ? 1 : 3); f++) {
        var tg = flyTarget(g, clear, null); if (!tg) break;
        fl.push([b, tg]);
        var tt = g.cells[tg[0]][tg[1]].t;
        add(tg[0], tg[1]);
        if (!mate) cross(g, tg).forEach(function (k) { clear[k] = true; });
        else if (mateSp === SP.BILLET_H) for (var c2 = 0; c2 < g.cols; c2++) add(tg[0], c2);
        else if (mateSp === SP.BILLET_V) for (var r2 = 0; r2 < g.rows; r2++) add(r2, tg[1]);
        else if (mateSp === SP.BIMBIM) eachPiece(g, function (q, r3, c3) { if (q.t === tt && !clear[key(r3, c3)]) { add(r3, c3); lt.push([tg, [r3, c3]]); } });
      }
      g._fl = fl; g._lt = lt;
    } else {
      // deux spéciales : croix large (3 lignes + 3 colonnes autour de b)
      add(a[0], a[1]); add(b[0], b[1]);
      var w = (pa.sp === SP.BIMBIM || pb.sp === SP.BIMBIM) ? 1 : 0;
      for (var d = -w; d <= w; d++) {
        for (var cc = 0; cc < g.cols; cc++) add(b[0] + d, cc);
        for (var rr = 0; rr < g.rows; rr++) add(rr, b[1] + d);
      }
    }
    return Object.keys(clear).map(Number);
  }

  /** Famille d'une pièce spéciale : billet (ligne ou colonne), bimbim, cauri, or. */
  function spKind(sp) { return sp === SP.CAURI ? 'cauri' : sp === SP.BIMBIM ? 'bimbim' : sp === SP.OR ? 'or' : sp ? 'billet' : ''; }

  /** Itération 26 : la case et ses 4 voisines (cases ouvertes seulement). */
  function cross(g, p) {
    var o = [];
    [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { if (at(g, p[0] + d[0], p[1] + d[1])) o.push(key(p[0] + d[0], p[1] + d[1])); });
    return o;
  }
  /**
   * Itération 26 : où s'envolent les pièces d'or ? Vers la case la plus utile à l'objectif :
   * sable restant (4), pièce à collecter (3), pièce spéciale à déclencher (1). À égalité : au hasard (graine du niveau).
   */
  function flyTarget(g, clear, skip) {
    var need = {}, sandGoal = false, lockGoal = false, boxGoal = false, best = [], bs = -1;
    g.goals.forEach(function (x) { if (x.kind === 'box' && x.done < x.n) boxGoal = true; }); // itération 33
    g.goals.forEach(function (x) { if (x.kind === 'collect' && x.done < x.n) need[x.t] = 1; if (x.kind === 'sand' && x.done < x.n) sandGoal = true; if (x.kind === 'lock' && x.done < x.n) lockGoal = true; });
    eachPiece(g, function (p, r, c) {
      var k = key(r, c); if (clear[k] || (skip && skip[k])) return;
      var s = 0;
      if (g.sand[r][c] > 0) s += sandGoal ? 4 : 1;
      if (locked(g, r, c)) s += lockGoal ? 4 : 1; // itération 28
      if (nearBox(g, r, c)) s += boxGoal ? 4 : 1; // itération 33 : la pièce part, la facture voisine est payée
      if (need[p.t] && !p.sp) s += 3;
      if (p.sp) s += 1;
      if (s > bs) { bs = s; best = [[r, c]]; } else if (s === bs) best.push([r, c]);
    });
    return best.length ? best[Math.floor(g.rand() * best.length)] : null;
  }

  function eachPiece(g, fn) {
    for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) { var p = at(g, r, c); if (p) fn(p, r, c); }
  }

  function resolveOnce(g, swapPair, forced) {
    var groups = forced ? [] : findGroups(g);
    if (!groups.length && !forced) return null;
    g.combo++;
    var clear = {}, spawns = [], lightning = (forced && g._lt) || [], flights = (forced && g._fl) || [];
    g._lt = g._fl = null;
    (forced || []).forEach(function (k) { clear[k] = true; });
    groups.forEach(function (grp) {
      grp.keys.forEach(function (k) { clear[k] = true; });
      if (grp.kind) {
        var pos = null;
        if (swapPair) swapPair.forEach(function (p) { var k = key(p[0], p[1]); if (grp.cells[k] && pos === null) pos = k; });
        if (pos === null && grp.cross != null) pos = grp.cross;
        if (pos === null) pos = grp.keys[Math.floor(grp.keys.length / 2)];
        // itération 28 : jamais de pièce spéciale sous un cadenas (la case libre la plus proche du choix)
        if (pos !== null && lockedKey(g, pos)) {
          var free0 = grp.keys.filter(function (k2) { return !lockedKey(g, k2); }), p1 = rc(pos);
          free0.sort(function (x, y) { var a1 = rc(x), b1 = rc(y); return (Math.abs(a1[0] - p1[0]) + Math.abs(a1[1] - p1[1])) - (Math.abs(b1[0] - p1[0]) + Math.abs(b1[1] - p1[1])) || x - y; });
          pos = free0.length ? free0[0] : null;
        }
        if (pos !== null) spawns.push({ k: pos, sp: grp.kind, t: grp.t });
      }
    });
    // déclenchement en chaîne des pièces spéciales prises dans l'effacement
    var queue = Object.keys(clear).map(Number), seen = {};
    while (queue.length) {
      var k = queue.shift(); if (seen[k]) continue; seen[k] = true;
      var p0 = rc(k), p = at(g, p0[0], p0[1]);
      if (!p || !p.sp) continue;
      var extra = [];
      if (p.sp === SP.BILLET_H) for (var c = 0; c < g.cols; c++) extra.push(key(p0[0], c));
      else if (p.sp === SP.BILLET_V) for (var r = 0; r < g.rows; r++) extra.push(key(r, p0[1]));
      else if (p.sp === SP.BIMBIM) eachPiece(g, function (q, r2, c2) { if (q.t === p.t) { extra.push(key(r2, c2)); lightning.push([p0, [r2, c2]]); } });
      else if (p.sp === SP.CAURI) { var t = mostCommon(g); eachPiece(g, function (q, r2, c2) { if (q.t === t) extra.push(key(r2, c2)); }); }
      else if (p.sp === SP.OR) {
        // itération 26 : la croix autour, puis l'envol vers la case la plus utile
        var near = {}; cross(g, p0).forEach(function (e) { near[e] = true; extra.push(e); });
        var tg = flyTarget(g, clear, near);
        if (tg) { extra.push(key(tg[0], tg[1])); flights.push([p0, tg]); }
      }
      var kind = spKind(p.sp);
      g.score += POINTS[kind];
      g.used[kind]++;
      extra.forEach(function (e) { var q = rc(e); if (at(g, q[0], q[1]) && !clear[e]) { clear[e] = true; queue.push(e); } });
    }
    // itération 28 : cadenas touchés (dans l'effacement, ou voisins d'une pièce qui part) : ils s'ouvrent, la pièce reste
    var hitLock = {}, lockOpened = [];
    Object.keys(clear).map(Number).forEach(function (k) { if (lockedKey(g, k)) hitLock[k] = true; });
    Object.keys(clear).map(Number).forEach(function (k) {
      if (hitLock[k]) return;
      var q = rc(k);
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { var r3 = q[0] + d[0], c3 = q[1] + d[1]; if (at(g, r3, c3) && locked(g, r3, c3)) hitLock[key(r3, c3)] = true; });
    });
    Object.keys(hitLock).map(Number).sort(function (x, y) { return x - y; }).forEach(function (k) {
      var q = rc(k); g.lock[q[0]][q[1]]--; g.score += POINTS.lock; lockOpened.push(q); delete clear[k];
    });
    // itération 33 : factures voisines d'une pièce qui part (pas d'une pièce restée sous son cadenas) : payées
    var hitBox = {}, boxPaid = [], creditPaid = [];
    Object.keys(clear).map(Number).forEach(function (k) {
      var q = rc(k); if (!at(g, q[0], q[1])) return;
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { var r5 = q[0] + d[0], c5 = q[1] + d[1]; if (boxed(g, r5, c5)) hitBox[key(r5, c5)] = true; });
    });
    Object.keys(hitBox).map(Number).sort(function (x, y) { return x - y; }).forEach(function (k) {
      var q = rc(k); g.box[q[0]][q[1]]--; g.score += POINTS.box; boxPaid.push(q);
      if (!g.box[q[0]][q[1]] && credited(g, q[0], q[1])) { g.credit[q[0]][q[1]] = 0; creditPaid.push(q); g._creditPaid = true; } // itération 38
    });
    var spawnAt = {}; spawns.forEach(function (s) { spawnAt[s.k] = s; });
    var removed = [], sandCleared = [], mult = Math.min(g.combo, 5);
    Object.keys(clear).map(Number).forEach(function (k) {
      var q = rc(k), p = at(g, q[0], q[1]); if (!p) return;
      g.collected[p.t] = (g.collected[p.t] || 0) + 1;
      g.score += POINTS.piece * mult;
      if (g.sand[q[0]][q[1]] > 0) { g.sand[q[0]][q[1]]--; g.score += POINTS.sand; sandCleared.push(q); }
      removed.push({ r: q[0], c: q[1], t: p.t, sp: p.sp, id: p.id });
      if (spawnAt[k]) { g.cells[q[0]][q[1]] = { t: spawnAt[k].t, sp: spawnAt[k].sp, id: ++idSeq }; g.specialsMade++; }
      else g.cells[q[0]][q[1]] = null;
    });
    var falls = gravity(g);
    return { removed: removed, spawned: spawns.map(function (s) { var q = rc(s.k); return { r: q[0], c: q[1], sp: s.sp, t: s.t }; }),
             lightning: lightning, flights: flights, sandCleared: sandCleared, lockOpened: lockOpened, boxPaid: boxPaid, creditPaid: creditPaid, box: boxGrid(g), credit: creditGrid(g), falls: falls, combo: g.combo, grid: snapshot(g), score: g.score };
  }
  function lockedKey(g, k) { var q = rc(k); return locked(g, q[0], q[1]); }

  function mostCommon(g) {
    var n = {}, best = 0, bt = 0;
    eachPiece(g, function (p) { if (p.sp !== SP.CAURI) { n[p.t] = (n[p.t] || 0) + 1; if (n[p.t] > best) { best = n[p.t]; bt = p.t; } } });
    return bt;
  }

  /** Les pièces tombent dans les cases ouvertes de leur colonne ; de nouvelles arrivent par le haut. */
  function gravity(g) {
    var falls = [];
    for (var c = 0; c < g.cols; c++) {
      var open = [];
      for (var r = 0; r < g.rows; r++) if (g.mask[r][c] && !locked(g, r, c) && !boxed(g, r, c)) open.push(r); // itérations 28 et 33 : on passe derrière cadenas et factures
      var pieces = open.map(function (r) { return g.cells[r][c]; }).filter(Boolean);
      var missing = open.length - pieces.length;
      var fresh = [];
      for (var i = 0; i < missing; i++) fresh.push(newPiece(g));
      var col = fresh.concat(pieces);
      open.forEach(function (r, i) {
        var p = col[i], from;
        if (i < missing) from = -(missing - i);
        else { from = null; for (var rr = 0; rr < g.rows; rr++) if (g.cells[rr][c] === p) from = rr; }
        if (from !== r) falls.push({ id: p.id, c: c, from: from, to: r });
      });
      open.forEach(function (r, i) { g.cells[r][c] = col[i]; });
    }
    return falls;
  }

  // ---------- coups possibles, indice, mélange ----------
  function allMoves(g) {
    var out = [];
    for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) {
      if (!at(g, r, c)) continue;
      [[0, 1], [1, 0]].forEach(function (d) {
        var b = [r + d[0], c + d[1]];
        if (at(g, b[0], b[1]) && isValidSwap(g, [r, c], b)) out.push([[r, c], b]);
      });
    }
    return out;
  }
  function hasMove(g) { return allMoves(g).length > 0; }

  /** Indice : le coup qui fait partir le plus de pièces utiles à l'objectif. */
  function hint(g) {
    var best = null, bestScore = -1, need = {}, needSp = {};
    g.goals.forEach(function (x) { if (x.kind === 'collect' && x.done < x.n) need[x.t] = 1; if (x.kind === 'special' && x.done < x.n) needSp[x.sp] = 1; });
    allMoves(g).forEach(function (m) {
      var p1 = at(g, m[0][0], m[0][1]), p2 = at(g, m[1][0], m[1][1]);
      swapCells(g, m[0], m[1]);
      var s = (p1.sp ? 6 : 0) + (p2.sp ? 6 : 0);
      var lk = {};
      findGroups(g).forEach(function (grp) {
        s += grp.keys.length + (grp.kind ? 3 : 0) + (need[grp.t] ? 2 : 0) + (grp.kind && needSp[spKind(grp.kind)] ? 4 : 0);
        grp.keys.forEach(function (k) {
          var q = rc(k); if (g.sand[q[0]][q[1]] > 0) s += 2;
          // itération 28 : cadenas ouverts par ce coup (dans l'alignement ou juste à côté)
          [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { var r4 = q[0] + d[0], c4 = q[1] + d[1]; if ((at(g, r4, c4) && locked(g, r4, c4)) || (d[0] + d[1] !== 0 && boxed(g, r4, c4))) lk[key(r4, c4)] = 1; }); // itération 33 : factures payées
        });
      });
      s += Object.keys(lk).length * 3;
      Object.keys(lk).forEach(function (k) { var q = rc(Number(k)); if (credited(g, q[0], q[1])) s += 3; }); // itération 38
      swapCells(g, m[0], m[1]);
      if (s > bestScore) { bestScore = s; best = m; }
    });
    return best;
  }

  function shuffle(g) {
    var list = [];
    eachPiece(g, function (p, r0, c0) { if (!locked(g, r0, c0)) list.push(p); }); // itération 28 : les pièces sous cadenas restent
    var tries = 0;
    do {
      for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(g.rand() * (i + 1)); var t = list[i]; list[i] = list[j]; list[j] = t; }
      var n = 0;
      for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) if (g.mask[r][c] && !locked(g, r, c) && !boxed(g, r, c)) g.cells[r][c] = list[n++];
      tries++;
    } while ((hasMatch(g) || !hasMove(g)) && tries < 50);
    if (hasMatch(g) || !hasMove(g)) { var k5 = 0; do { fillNoMatch(g); } while (hasMatch(g) && ++k5 < 20); ensureMove(g); }
    g.shuffles++;
  }

  function ensureMove(g) {
    var n = 0;
    while (!hasMove(g) && n++ < 50) fillNoMatch(g);
  }

  // ---------- objectifs, étoiles, fin de partie ----------
  function sandLeft(g) { var n = 0; for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) n += g.sand[r][c]; return n; }
  function lockLeft(g) { var n = 0; for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) n += (g.lock && g.lock[r][c]) || 0; return n; }
  function boxLeft(g) { var n = 0; for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) n += (g.box && g.box[r][c]) || 0; return n; }
  function boxGrid(g) { return (g.box || []).map(function (row) { return row.slice(); }); }
  // itération 38 : crédits qui grossissent
  function credited(g, r, c) { return !!(g.credit && g.credit[r] && g.credit[r][c] > 0); }
  function creditLeft(g) { var n = 0; for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) n += credited(g, r, c) ? 1 : 0; return n; }
  function creditGrid(g) { return (g.credit || []).map(function (row) { return row.slice(); }); }
  /** Aucun crédit remboursé pendant ce coup : un crédit gagne une case voisine (pièce simple, sans cadenas ni facture). */
  function creditGrow(g) {
    if (g._creditPaid || g.moves <= 0 || !creditLeft(g)) return null;
    var cand = [], seen = {};
    for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) {
      if (!credited(g, r, c)) continue;
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) {
        var r2 = r + d[0], c2 = c + d[1], p = at(g, r2, c2), k = key(r2, c2);
        if (p && !p.sp && !locked(g, r2, c2) && !boxed(g, r2, c2) && !seen[k]) { seen[k] = true; cand.push(k); }
      });
    }
    if (!cand.length) return null;
    cand.sort(function (x, y) { return x - y; });
    var q = rc(cand[Math.floor(g.rand() * cand.length)]), p0 = g.cells[q[0]][q[1]];
    g.cells[q[0]][q[1]] = null; g.box[q[0]][q[1]] = 1; g.credit[q[0]][q[1]] = 1; g.creditAdded++;
    return { creditGrow: [q], removed: [{ r: q[0], c: q[1], t: p0.t, sp: p0.sp, id: p0.id }], box: boxGrid(g), credit: creditGrid(g), grid: snapshot(g), score: g.score };
  }
  function syncGoals(g) {
    g.goals.forEach(function (x) {
      if (x.kind === 'collect') x.done = Math.min(x.n, g.collected[x.t] || 0);
      // comme les « commandes » des grands jeux du genre : une pièce spéciale compte quand elle part, pas quand elle naît
      if (x.kind === 'special') x.done = Math.min(x.n, g.used[x.sp] || 0);
      if (x.kind === 'sand') { if (x.n == null) x.n = sandLeft(g); x.done = x.n - sandLeft(g); }
      if (x.kind === 'lock') { if (x.n == null) x.n = lockLeft(g); x.done = x.n - lockLeft(g); } // itération 28
      if (x.kind === 'box') { if (x.n0 == null) x.n0 = x.n != null ? x.n : boxLeft(g); x.n = x.n0 + (g.creditAdded || 0); x.done = x.n - boxLeft(g); } // itérations 33 et 38 (un crédit qui grossit allonge l'objectif)
    });
  }
  function goalsMet(g) { return g.goals.every(function (x) { return x.done >= x.n; }); }
  function starsFor(g) {
    if (!goalsMet(g)) return 0;
    return g.score >= g.stars[2] ? 3 : g.score >= g.stars[1] ? 2 : 1;
  }
  function updateStatus(g) {
    if (goalsMet(g)) g.status = 'won';
    else if (g.moves <= 0) g.status = 'lost';
  }
  /** Pluie de cauris : chaque coup restant rapporte des points (fin de niveau gagné). */
  function finish(g) {
    if (g.status !== 'won') return { stars: 0, bonus: 0 };
    var bonus = g.moves * POINTS.moveLeft;
    g.score += bonus; g.movesLeftAtEnd = g.moves; g.moves = 0;
    return { stars: starsFor(g), bonus: bonus };
  }
  /**
   * Itération 27 — fin de niveau « Pluie de billets » (veille : « Sugar Crush » de Candy Crush, fin de niveau
   * de Royal Match). Une fois le niveau gagné, chaque coup restant transforme une pièce ordinaire en billet
   * (au plus FIN_MAX, au hasard de la graine), puis toutes les pièces spéciales du plateau partent en chaîne.
   * Chaque pièce spéciale qui part rapporte FIN_POINTS (= l'ancien bonus par coup restant) ; les coups au-delà
   * de FIN_MAX rapportent FIN_POINTS chacun sans animation. Les pièces effacées ne rapportent rien de plus :
   * l'équilibre des étoiles reste celui de 0.26.0, sauf les spéciales gardées par le joueur, désormais payées.
   * Les compteurs du joueur (pièces spéciales jouées, créées, collectées) sont rétablis : la fête ne compte
   * ni pour la mission du jour ni pour la poche Projet.
   * Retour : { stars, bonus, fired, born:[{r,c,sp,id}], steps:[…mêmes étapes que play…] }.
   */
  var FIN_MAX = 12, FIN_POINTS = POINTS.moveLeft;
  function finale(g) {
    if (g.status !== 'won') return { stars: 0, bonus: 0, fired: 0, born: [], steps: [] };
    var left = Math.max(0, g.moves | 0), s0 = g.score;
    var used0 = JSON.parse(JSON.stringify(g.used)), made0 = g.specialsMade, coll0 = JSON.parse(JSON.stringify(g.collected));
    var spent = function () { var n = 0; for (var k in g.used) n += g.used[k] - (used0[k] || 0); return n; };
    // 1. les coups restants deviennent des billets
    var free = [];
    eachPiece(g, function (p, r, c) { if (!p.sp && !locked(g, r, c)) free.push([r, c]); });
    for (var i = free.length - 1; i > 0; i--) { var j = Math.floor(g.rand() * (i + 1)); var t = free[i]; free[i] = free[j]; free[j] = t; }
    var nb = Math.min(left, FIN_MAX, free.length), born = [];
    for (var b = 0; b < nb; b++) {
      var q = free[b], p = g.cells[q[0]][q[1]];
      p.sp = b % 2 ? SP.BILLET_V : SP.BILLET_H;
      born.push({ r: q[0], c: q[1], sp: p.sp, id: p.id });
    }
    var extra = left - nb, steps = [{ born: born, grid: snapshot(g), score: s0 }];
    g.moves = 0;
    // 2. toutes les pièces spéciales partent, en chaîne, jusqu'à ce qu'il n'en reste plus (8 vagues au plus)
    for (var wave = 0; wave < 8; wave++) {
      var keys = [];
      eachPiece(g, function (p2, r2, c2) { if (p2.sp) keys.push(key(r2, c2)); });
      if (!keys.length) break;
      var forced = keys, n = 0, st;
      g.combo = 0;
      while ((st = resolveOnce(g, null, forced)) && n++ < 40) {
        forced = null;
        st.finale = true;
        st.score = g.score = s0 + spent() * FIN_POINTS;
        steps.push(st);
      }
    }
    var fired = spent();
    g.score = s0 + (fired + extra) * FIN_POINTS;
    g.used = used0; g.specialsMade = made0; g.collected = coll0;
    syncGoals(g);
    g.movesLeftAtEnd = left;
    return { stars: starsFor(g), bonus: g.score - s0, fired: fired, born: born, steps: steps, extra: extra };
  }

  /** Coups en plus (proposés en cas d'échec de peu, payés en cauris virtuels). */
  // +n coups : après un échec (la partie reprend) ou au départ (coup de pouce, itération 4). Jamais après une victoire.
  function addMoves(g, n) {
    n = Math.max(0, Math.min(10, Math.floor(Number(n) || 0)));
    if (g.status === 'won' || !n) return;
    g.moves += n; g.status = 'play';
  }

  function snapshot(g) {
    return g.cells.map(function (row, r) { return row.map(function (p, c) { return g.mask[r][c] && p ? { t: p.t, sp: p.sp, id: p.id, sand: g.sand[r][c], lock: (g.lock && g.lock[r][c]) || 0 } : null; }); });
  }


  // ---------- itération 2 : coups guidés (tutoriels) et pièces de départ (série de victoires) ----------
  /**
   * Motifs de tutoriel : cases à remplir avec la couleur visée, puis le coup à jouer (from → to).
   * Coordonnées relatives à une ancre (r, c) ; le coup crée exactement la mécanique à apprendre.
   */
  var TUTO = {
    match3: { cells: [[0, 0], [0, 1], [1, 2]], from: [1, 2], to: [0, 2], expect: SP.NONE, w: 3, h: 2, top: 0 },
    sable:  { cells: [[0, 0], [0, 1], [1, 2]], from: [1, 2], to: [0, 2], expect: SP.NONE, w: 3, h: 2, top: 0 },
    billet: { cells: [[0, 0], [0, 1], [0, 3], [1, 2]], from: [1, 2], to: [0, 2], expect: 'billet', w: 4, h: 2, top: 0 },
    cauri:  { cells: [[0, 0], [0, 1], [0, 3], [0, 4], [1, 2]], from: [1, 2], to: [0, 2], expect: SP.CAURI, w: 5, h: 2, top: 0 },
    bimbim: { cells: [[0, 0], [0, 1], [1, 2], [2, 2], [-1, 2]], from: [-1, 2], to: [0, 2], expect: SP.BIMBIM, w: 3, h: 4, top: 1 },
    carre:  { cells: [[0, 0], [0, 1], [1, 0], [1, 2]], from: [1, 2], to: [1, 1], expect: SP.OR, w: 3, h: 2, top: 0 } // itération 26
  };

  function kindAfter(g, a, b) {
    swapCells(g, a, b);
    var groups = findGroups(g), k = null;
    groups.forEach(function (grp) { if (grp.cells[key(b[0], b[1])] || grp.cells[key(a[0], a[1])]) k = grp.kind; });
    swapCells(g, a, b);
    return k;
  }

  /**
   * Prépare le plateau pour un tutoriel : retourne le coup guidé [from, to] ou null.
   * Le plateau reste sans alignement au départ ; seul le moteur décide si le coup est valide.
   * kind : 'match3' | 'billet' | 'bimbim' | 'cauri' | 'sable' ; t : couleur visée.
   */
  function plantTutorial(g, kind, t) {
    var m = TUTO[kind]; if (!m) return null;
    t = (t >= 0 && t < g.nTypes) ? t : 0;
    // ancre : centrée ; pour le sable, dans la moitié basse (là où il se trouve)
    var anchors = [], r, c;
    for (r = m.top; r + m.h - m.top <= g.rows; r++) for (c = 0; c + m.w <= g.cols; c++) {
      var ok = true;
      m.cells.concat([m.to, m.from]).forEach(function (d) { if (!g.mask[r + d[0]] || !g.mask[r + d[0]][c + d[1]] || locked(g, r + d[0], c + d[1]) || boxed(g, r + d[0], c + d[1])) ok = false; });
      // sable : l'alignement final (ligne de l'ancre, 3 cases) doit couvrir du sable
      if (kind === 'sable' && ![[0, 0], [0, 1], [0, 2]].some(function (d) { return g.sand[r + d[0]][c + d[1]] > 0; })) ok = false;
      if (ok) anchors.push([r, c]);
    }
    if (!anchors.length) return null;
    var cr = (g.rows - 1) / 2, cc = (g.cols - m.w) / 2;
    anchors.sort(function (x, y) { return (Math.abs(x[0] - cr) + Math.abs(x[1] - cc)) - (Math.abs(y[0] - cr) + Math.abs(y[1] - cc)); });
    var an = anchors[0];
    var planted = {};
    m.cells.forEach(function (d) { planted[key(an[0] + d[0], an[1] + d[1])] = true; });
    var from = [an[0] + m.from[0], an[1] + m.from[1]], to = [an[0] + m.to[0], an[1] + m.to[1]];
    for (var tries = 0; tries < 300; tries++) {
      for (r = 0; r < g.rows; r++) for (c = 0; c < g.cols; c++) {
        if (!g.mask[r][c]) continue;
        var k = key(r, c);
        if (planted[k]) { g.cells[r][c] = { t: t, sp: SP.NONE, id: ++idSeq }; continue; }
        var avoid = [];
        if (k === key(to[0], to[1])) avoid.push(t);
        if (c >= 2 && same(g, r, c - 1, r, c - 2)) avoid.push(g.cells[r][c - 1].t);
        if (r >= 2 && same(g, r - 1, c, r - 2, c)) avoid.push(g.cells[r - 1][c].t);
        if (squareAt(g, r, c)) avoid.push(g.cells[r][c - 1].t);
        g.cells[r][c] = newPiece(g, avoid);
      }
      if (hasMatch(g)) continue;
      var got = kindAfter(g, from, to);
      if (got === null) continue;
      var want = m.expect === 'billet' ? (got === SP.BILLET_H || got === SP.BILLET_V) : got === m.expect;
      if (want && isValidSwap(g, from, to)) return [from, to];
    }
    fillNoMatch(g); ensureMove(g);
    return null;
  }

  /** Pose une pièce spéciale de départ (récompense de série) sur une case ordinaire ; retourne sa position. */
  function placeSpecial(g, sp) {
    var free = [];
    eachPiece(g, function (p, r, c) { if (!p.sp && !locked(g, r, c)) free.push([r, c]); });
    if (!free.length) return null;
    var q = free[Math.floor(g.rand() * free.length)], p = g.cells[q[0]][q[1]];
    p.sp = sp; p.id = ++idSeq;
    ensureMove(g);
    return q;
  }

  return {
    SP: SP, POINTS: POINTS, rng: rng, createGame: createGame, play: play, isValidSwap: isValidSwap,
    findGroups: findGroups, allMoves: allMoves, hasMove: hasMove, hint: hint, shuffle: shuffle,
    starsFor: starsFor, finish: finish, addMoves: addMoves, snapshot: snapshot, sandLeft: sandLeft, goalsMet: goalsMet,
    plantTutorial: plantTutorial, placeSpecial: placeSpecial, findRuns: findRuns, spKind: spKind,
    findSquares: findSquares, hasMatch: hasMatch, flyTarget: flyTarget, finale: finale, FIN_MAX: FIN_MAX, FIN_POINTS: FIN_POINTS, lockLeft: lockLeft, locked: locked, lockLevel: lockLevel, boxed: boxed, boxLeft: boxLeft, creditLeft: creditLeft, credited: credited, VERSION: '0.44.0'
  };
});

