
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
 *  - Sable : couche sous une pièce, dégagée quand la pièce au-dessus part.
 *  - Compteur de coups, objectifs, étoiles = mesure de la maîtrise.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BimCrash = root.BimCrash || {}; root.BimCrash.core = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SP = { NONE: '', BILLET_H: 'billetH', BILLET_V: 'billetV', BIMBIM: 'bimbim', CAURI: 'cauriOr' };
  var POINTS = { piece: 60, billet: 120, bimbim: 200, cauri: 300, sand: 40, moveLeft: 150 };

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
      mask: [], cells: [], sand: [],
      moves: level.moves, score: 0, combo: 0,
      goals: (level.goals || []).map(function (x) { return Object.assign({ done: 0 }, x); }),
      stars: level.stars || [1000, 2000, 3000],
      collected: {}, specialsMade: 0, status: 'play', shuffles: 0,
      used: { billet: 0, bimbim: 0, cauri: 0 } // itération 3 : pièces spéciales déclenchées (objectifs « fais partir 2 billets »)
    };
    for (var r = 0; r < R; r++) {
      g.mask.push([]); g.cells.push([]); g.sand.push([]);
      for (var c = 0; c < C; c++) {
        var on = !level.mask || (level.mask[r] && level.mask[r][c] === '1');
        g.mask[r].push(on);
        g.cells[r].push(null);
        g.sand[r].push(on && level.sand && level.sand[r] && level.sand[r][c] === '1' ? 1 : 0);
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
      var avoid = [];
      if (c >= 2 && same(g, r, c - 1, r, c - 2)) avoid.push(g.cells[r][c - 1].t);
      if (r >= 2 && same(g, r - 1, c, r - 2, c)) avoid.push(g.cells[r - 1][c].t);
      g.cells[r][c] = newPiece(g, avoid);
    }
  }

  function at(g, r, c) { return r >= 0 && c >= 0 && r < g.rows && c < g.cols && g.mask[r][c] ? g.cells[r][c] : null; }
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
    groups.forEach(function (grp) {
      var maxLen = 0, hasH = false, hasV = false;
      grp.runs.forEach(function (run) { maxLen = Math.max(maxLen, run.cells.length); if (run.dir === 'H') hasH = true; else hasV = true; });
      grp.kind = maxLen >= 5 ? SP.CAURI : (hasH && hasV) ? SP.BIMBIM : maxLen === 4 ? (grp.runs[0].dir === 'H' ? SP.BILLET_V : SP.BILLET_H) : SP.NONE;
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
    if (pa.sp === SP.CAURI || pb.sp === SP.CAURI) return true;
    if (pa.sp && pb.sp) return true; // deux pièces spéciales : elles se combinent
    swapCells(g, a, b);
    var ok = findRuns(g).length > 0;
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
    g.moves--; g.combo = 0;
    var steps = [], pa = g.cells[a[0]][a[1]], pb = g.cells[b[0]][b[1]];
    var forced = null;
    if (pa.sp === SP.CAURI || pb.sp === SP.CAURI || (pa.sp && pb.sp)) forced = comboSwap(g, a, b, pa, pb);
    var first = true;
    while (true) {
      var st = resolveOnce(g, first ? [a, b] : null, forced);
      forced = null; first = false;
      if (!st) break;
      steps.push(st);
      if (steps.length > 60) break; // garde-fou
    }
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
          // cauri d'or + billet : chaque pièce de la couleur devient un billet
          if (other.sp === SP.BILLET_H || other.sp === SP.BILLET_V) p.sp = (r + c) % 2 ? SP.BILLET_H : SP.BILLET_V;
          add(r, c);
        }
      });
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

  /** Famille d'une pièce spéciale : billet (ligne ou colonne), bimbim, cauri. */
  function spKind(sp) { return sp === SP.CAURI ? 'cauri' : sp === SP.BIMBIM ? 'bimbim' : sp ? 'billet' : ''; }

  function eachPiece(g, fn) {
    for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) { var p = at(g, r, c); if (p) fn(p, r, c); }
  }

  function resolveOnce(g, swapPair, forced) {
    var groups = forced ? [] : findGroups(g);
    if (!groups.length && !forced) return null;
    g.combo++;
    var clear = {}, spawns = [], lightning = [];
    (forced || []).forEach(function (k) { clear[k] = true; });
    groups.forEach(function (grp) {
      grp.keys.forEach(function (k) { clear[k] = true; });
      if (grp.kind) {
        var pos = null;
        if (swapPair) swapPair.forEach(function (p) { var k = key(p[0], p[1]); if (grp.cells[k] && pos === null) pos = k; });
        if (pos === null && grp.cross != null) pos = grp.cross;
        if (pos === null) pos = grp.keys[Math.floor(grp.keys.length / 2)];
        spawns.push({ k: pos, sp: grp.kind, t: grp.t });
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
      var kind = spKind(p.sp);
      g.score += POINTS[kind];
      g.used[kind]++;
      extra.forEach(function (e) { var q = rc(e); if (at(g, q[0], q[1]) && !clear[e]) { clear[e] = true; queue.push(e); } });
    }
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
             lightning: lightning, sandCleared: sandCleared, falls: falls, combo: g.combo, grid: snapshot(g), score: g.score };
  }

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
      for (var r = 0; r < g.rows; r++) if (g.mask[r][c]) open.push(r);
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
      swapCells(g, m[0], m[1]);
      var s = 0;
      findGroups(g).forEach(function (grp) {
        s += grp.keys.length + (grp.kind ? 3 : 0) + (need[grp.t] ? 2 : 0) + (grp.kind && needSp[spKind(grp.kind)] ? 4 : 0);
        grp.keys.forEach(function (k) { var q = rc(k); if (g.sand[q[0]][q[1]] > 0) s += 2; });
      });
      swapCells(g, m[0], m[1]);
      if (s > bestScore) { bestScore = s; best = m; }
    });
    return best;
  }

  function shuffle(g) {
    var list = [];
    eachPiece(g, function (p) { list.push(p); });
    var tries = 0;
    do {
      for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(g.rand() * (i + 1)); var t = list[i]; list[i] = list[j]; list[j] = t; }
      var n = 0;
      for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) if (g.mask[r][c]) g.cells[r][c] = list[n++];
      tries++;
    } while ((findRuns(g).length || !hasMove(g)) && tries < 50);
    if (findRuns(g).length || !hasMove(g)) { fillNoMatch(g); ensureMove(g); }
    g.shuffles++;
  }

  function ensureMove(g) {
    var n = 0;
    while (!hasMove(g) && n++ < 50) fillNoMatch(g);
  }

  // ---------- objectifs, étoiles, fin de partie ----------
  function sandLeft(g) { var n = 0; for (var r = 0; r < g.rows; r++) for (var c = 0; c < g.cols; c++) n += g.sand[r][c]; return n; }
  function syncGoals(g) {
    g.goals.forEach(function (x) {
      if (x.kind === 'collect') x.done = Math.min(x.n, g.collected[x.t] || 0);
      // comme les « commandes » des grands jeux du genre : une pièce spéciale compte quand elle part, pas quand elle naît
      if (x.kind === 'special') x.done = Math.min(x.n, g.used[x.sp] || 0);
      if (x.kind === 'sand') { if (x.n == null) x.n = sandLeft(g); x.done = x.n - sandLeft(g); }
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
  /** Coups en plus (proposés en cas d'échec de peu, payés en cauris virtuels). */
  // +n coups : après un échec (la partie reprend) ou au départ (coup de pouce, itération 4). Jamais après une victoire.
  function addMoves(g, n) {
    n = Math.max(0, Math.min(10, Math.floor(Number(n) || 0)));
    if (g.status === 'won' || !n) return;
    g.moves += n; g.status = 'play';
  }

  function snapshot(g) {
    return g.cells.map(function (row, r) { return row.map(function (p, c) { return g.mask[r][c] && p ? { t: p.t, sp: p.sp, id: p.id, sand: g.sand[r][c] } : null; }); });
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
    bimbim: { cells: [[0, 0], [0, 1], [1, 2], [2, 2], [-1, 2]], from: [-1, 2], to: [0, 2], expect: SP.BIMBIM, w: 3, h: 4, top: 1 }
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
      m.cells.concat([m.to, m.from]).forEach(function (d) { if (!g.mask[r + d[0]] || !g.mask[r + d[0]][c + d[1]]) ok = false; });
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
        g.cells[r][c] = newPiece(g, avoid);
      }
      if (findRuns(g).length) continue;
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
    eachPiece(g, function (p, r, c) { if (!p.sp) free.push([r, c]); });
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
    plantTutorial: plantTutorial, placeSpecial: placeSpecial, findRuns: findRuns, spKind: spKind
  };
});

