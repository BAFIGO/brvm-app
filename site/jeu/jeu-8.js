
/*
 * Bim Bim Crash — effets de matière (itération 39, 0.39.0), chute progressive (itération 40, 0.40.0),
 *  entrée en scène et mélange animé (itération 41, 0.41.0), collecte vers l'objectif (itération 42, 0.42.0).
 *  - Veille : Candy Crush fait monter les notes d'une cascade sur une gamme ; Royal Match et Toon Blast donnent à
 *    chaque objet un bruit de « matière » (bois, verre, métal) et des éclats de sa couleur. Ici, chaque pièce du jeu
 *    appartient à une famille (métal, papier, bois, végétal, tissu, énergie, verre) : un timbre et des éclats propres.
 *  - Module pur (aucun accès au DOM ni au son) : la page joue ce que plan() décrit. Testable dans Node.
 *  - Tout est fixe et déterministe (aucun hasard) ; listes fermées ; aucune donnée personnelle.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BimCrash = root.BimCrash || {}; root.BimCrash.effets = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  // wave : forme d'onde ; harm : harmoniques (multiples de la note) ; dur : durée (s) ; bend : glissé de hauteur ;
  // noise : souffle filtré ajouté (papier, tissu) ; shard : forme des éclats (classe CSS, liste fermée).
  var FAMILIES = {
    metal: { name: 'métal', color: '#F2C14E', shard: 'disc', wave: 'sine', harm: [1, 2.76, 5.4], dur: 0.32, bend: 1, noise: 0 },
    papier: { name: 'papier', color: '#5FC99A', shard: 'rect', wave: 'triangle', harm: [1], dur: 0.14, bend: 1.06, noise: 0.5 },
    bois: { name: 'bois', color: '#C98B4E', shard: 'chip', wave: 'triangle', harm: [1, 1.5], dur: 0.09, bend: 0.94, noise: 0 },
    vegetal: { name: 'végétal', color: '#5DBB63', shard: 'leaf', wave: 'sine', harm: [1, 2], dur: 0.2, bend: 1.12, noise: 0 },
    tissu: { name: 'tissu', color: '#F27BA6', shard: 'dot', wave: 'sine', harm: [1], dur: 0.12, bend: 0.97, noise: 0.35 },
    energie: { name: 'énergie', color: '#4FA3F0', shard: 'spark', wave: 'square', harm: [1, 2], dur: 0.13, bend: 1.5, noise: 0 },
    verre: { name: 'verre', color: '#A68BDB', shard: 'star', wave: 'sine', harm: [1, 3, 4.2], dur: 0.4, bend: 1, noise: 0 }
  };
  var FAMILY = {
    nourriture: 'vegetal', habits: 'tissu', transport: 'energie', electricite: 'energie', abonnements: 'papier',
    sante: 'verre', ecole: 'papier', fete: 'tissu', credit: 'papier', salaire: 'metal', recette: 'bois', recu: 'energie',
    besoins: 'bois', envies: 'tissu', jarre: 'bois', coffre: 'metal', calendrier: 'papier', bouclier: 'metal',
    maison: 'bois', cartable: 'papier', cercle: 'bois', graine: 'vegetal', arbre: 'vegetal', sablier: 'verre',
    prix: 'papier', action: 'energie', obligation: 'papier', opcvm: 'bois', sgi: 'metal', dividende: 'metal', boussole: 'verre'
  };
  // note de départ de chaque famille ; la cascade monte sur une gamme pentatonique (toujours juste, jamais criarde)
  var BASE = { metal: 659.25, papier: 392, bois: 293.66, vegetal: 440, tissu: 349.23, energie: 523.25, verre: 783.99 };
  var PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
  // sons des pièces spéciales et des obstacles : suites de notes { f, d (s), at (s), wave, vol }, plus un souffle éventuel
  var SPECIAL = {
    billet: { notes: [[523.25, 0.1, 0], [783.99, 0.14, 0.06]], wave: 'triangle', sweep: [600, 3200, 0.22] },
    bimbim: { notes: [[880, 0.08, 0], [1318.51, 0.08, 0.05], [1760, 0.16, 0.1]], wave: 'square', sweep: [2400, 400, 0.18] },
    cauriOr: { notes: [[783.99, 0.3, 0], [987.77, 0.3, 0.07], [1174.66, 0.3, 0.14], [1567.98, 0.4, 0.21]], wave: 'sine', sweep: null },
    piecesOr: { notes: [[1318.51, 0.2, 0], [1760, 0.24, 0.08]], wave: 'sine', sweep: null },
    cadenas: { notes: [[1046.5, 0.05, 0], [1567.98, 0.07, 0.07]], wave: 'square', sweep: null },
    facture: { notes: [[1567.98, 0.18, 0], [2093, 0.28, 0.12]], wave: 'sine', sweep: null },
    credit: { notes: [[659.25, 0.12, 0], [783.99, 0.12, 0.09], [1046.5, 0.22, 0.18]], wave: 'triangle', sweep: null }
  };
  var MAX_SPARKS = 24, PER_PIECE = 3, MAX_SOUNDS = 2;
  var has = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  function family(key) { return has(FAMILY, key) ? FAMILY[key] : 'verre'; }
  function note(fam, combo) {
    var i = Math.max(0, Math.min(PENTA.length - 1, (combo | 0) - 1));
    return Math.round((has(BASE, fam) ? BASE[fam] : BASE.verre) * Math.pow(2, PENTA[i] / 12) * 100) / 100;
  }
  function special(sp) {
    if (sp === 'billetH' || sp === 'billetV') sp = 'billet';
    return has(SPECIAL, sp) ? SPECIAL[sp] : null;
  }
  /**
   * plan(removed, pieces, combo) → { fam, sounds: [...], sparks: [...] }
   * removed : [{ r, c, t, sp }] (étape de core.play) ; pieces : L.pieces (t → clé de pièce) ; combo : vague de cascade.
   */
  function plan(removed, pieces, combo) {
    var list = Array.isArray(removed) ? removed : [], count = {}, order = [];
    list.forEach(function (p) {
      var f = family(pieces && p ? pieces[p.t] : null);
      if (!has(count, f)) { count[f] = 0; order.push(f); }
      count[f]++;
    });
    order.sort(function (a, b) { return count[b] - count[a] || order.indexOf(a) - order.indexOf(b); });
    var top = order.slice(0, MAX_SOUNDS), vol = top.length > 1 ? 0.06 : 0.08;
    var sounds = top.map(function (f) {
      var F = FAMILIES[f];
      return { fam: f, f: note(f, combo), wave: F.wave, harm: F.harm.slice(), dur: F.dur, bend: F.bend, noise: F.noise, vol: vol };
    });
    var sparks = [], n = list.length, take = Math.min(n, Math.floor(MAX_SPARKS / PER_PIECE));
    for (var i = 0; i < take; i++) {
      var p = list[Math.floor(i * n / take)], f = family(pieces ? pieces[p.t] : null), F = FAMILIES[f];
      for (var j = 0; j < PER_PIECE; j++) {
        var a = ((j * 120 + i * 37 + 15) % 360) * Math.PI / 180, d = 0.55 + ((i + j) % 3) * 0.15;
        sparks.push({ r: p.r, c: p.c, fam: f, shard: F.shard, color: F.color,
          dx: Math.round(Math.cos(a) * d * 100) / 100, dy: Math.round(Math.sin(a) * d * 100) / 100 });
      }
    }
    return { fam: order[0] || null, sounds: sounds, sparks: sparks };
  }
  // itération 40 : chute progressive des pièces (comme Candy Crush). Pur et déterministe : la page applique le plan.
  // base + perSqrt × √(hauteur) ms (plafond max) ; gap ms d'écart entre deux pièces d'une même colonne (plafond maxDelay) ;
  // Une nouvelle pièce reste invisible au-dessus du plateau et apparaît (fondu de fade ms) quand elle n'est plus qu'à
  // enter case du haut de sa colonne : elle semble « entrer » dans le plateau, sans passer sur le score. land : rebond.
  // EASE : courbe « pesanteur » (lente au départ, rapide à l'arrivée), la même que la transition CSS de la page.
  var FALL = { base: 110, perSqrt: 85, max: 520, gap: 32, maxDelay: 256, fade: 80, enter: 0.8, land: 240 };
  var EASE = [0.5, 0, 0.85, 0.45];
  // part du temps de chute (0..1) au bout de laquelle la courbe EASE a parcouru la part p du trajet
  function easeTime(p) {
    if (!(p > 0)) return 0; if (p >= 1) return 1;
    var bz = function (a, b, s) { return 3 * a * s * (1 - s) * (1 - s) + 3 * b * s * s * (1 - s) + s * s * s; };
    for (var i = 1; i <= 200; i++) { var s = i / 200; if (bz(EASE[1], EASE[3], s) >= p) return bz(EASE[0], EASE[2], s); }
    return 1;
  }
  var LAND = { f: 196, dur: 0.07, vol: 0.03, bend: 0.85 }; // « toc » doux à l'atterrissage (Sol grave, sinus)
  function okInt(x) { return typeof x === 'number' && isFinite(x) && Math.floor(x) === x && Math.abs(x) < 4096; }
  /**
   * fall(falls) → { items: { id: { from, to, c, dist, delay, dur, fresh, fade, fadeAt } }, count, total, first }
   * falls : étape de core.play ([{ id, c, from, to }], from < 0 pour une nouvelle pièce qui arrive par le haut).
   * Une nouvelle pièce part juste au-dessus de la première case ouverte de sa colonne (plateaux en forme).
   */
  function fall(falls) {
    var list = Array.isArray(falls) ? falls : [], byCol = {}, cols = [], items = {}, count = 0, total = 0, first = 0;
    list.forEach(function (f) {
      if (!f || !okInt(f.c) || !okInt(f.from) || !okInt(f.to) || f.to < 0 || (typeof f.id !== 'number' && typeof f.id !== 'string')) return;
      if (!has(byCol, f.c)) { byCol[f.c] = []; cols.push(f.c); }
      byCol[f.c].push(f);
    });
    cols.sort(function (a, b) { return a - b; });
    cols.forEach(function (c) {
      var col = byCol[c], top = null;
      col.forEach(function (f) { if (f.from < 0 && (top === null || f.to < top)) top = f.to; });
      col.sort(function (a, b) { return b.to - a.to; }); // la plus basse part la première
      var k = 0;
      col.forEach(function (f) {
        var fresh = f.from < 0, start = fresh ? top + f.from : f.from, dist = f.to - start;
        if (dist <= 0 || has(items, f.id)) return;
        var dur = Math.min(FALL.max, Math.round(FALL.base + FALL.perSqrt * Math.sqrt(dist))), delay = Math.min(FALL.maxDelay, k * FALL.gap);
        var fadeAt = fresh ? Math.round(dur * easeTime(Math.max(0, -f.from - FALL.enter) / dist)) : 0;
        items[f.id] = { from: start, to: f.to, c: c, dist: dist, delay: delay, dur: dur, fresh: fresh, fade: fresh ? Math.max(40, Math.min(FALL.fade, dur - fadeAt)) : 0, fadeAt: fadeAt }; // visible au plus tard en touchant le fond
        k++; count++;
        if (delay + dur > total) total = delay + dur;
        if (!first || delay + dur < first) first = delay + dur;
      });
    });
    return { items: items, count: count, total: total, first: first };
  }
  // itération 41 : entrée en scène (comme Candy Crush, les pièces tombent dans le plateau quand le niveau s'ouvre).
  // Chaque colonne tombe d'un bloc depuis juste au-dessus de sa première case ouverte : on réutilise fall() (pesanteur,
  // la plus basse d'abord, fondu d'entrée), puis on décale chaque colonne de colGap ms (de gauche à droite, plafond maxCol).
  // held[r][c] vrai = la pièce reste en place (cadenas). Pur et déterministe.
  var INTRO = { colGap: 20, maxCol: 180 };
  function isId(x) { return typeof x === 'number' ? x >= 0 && x < 1e9 && Math.floor(x) === x : typeof x === 'string' && /^[0-9A-Za-z_-]{1,24}$/.test(x); }
  function eachCell(grid, f) {
    (Array.isArray(grid) ? grid : []).forEach(function (row, r) {
      if (!Array.isArray(row) || !okInt(r)) return;
      row.forEach(function (p, c) { if (p && okInt(c) && isId(p.id)) f(p.id, r, c); });
    });
  }
  function intro(grid, held) {
    var cols = {}, keys = [], falls = [], seen = {};
    eachCell(grid, function (id, r, c) {
      if (has(seen, id) || (held && Array.isArray(held[r]) && held[r][c])) return;
      seen[id] = 1;
      if (!has(cols, c)) { cols[c] = []; keys.push(c); }
      cols[c].push({ id: id, r: r });
    });
    keys.sort(function (a, b) { return a - b; });
    keys.forEach(function (c) {
      var col = cols[c], top = Infinity, bot = -1;
      col.forEach(function (x) { if (x.r < top) top = x.r; if (x.r > bot) bot = x.r; });
      var H = bot - top + 1; // la colonne part juste au-dessus de sa première case ouverte
      col.forEach(function (x) { falls.push({ id: x.id, c: c, from: x.r - H - top, to: x.r }); });
    });
    var pl = fall(falls), shift = {};
    keys.forEach(function (c, i) { shift[c] = Math.min(INTRO.maxCol, i * INTRO.colGap); });
    pl.total = 0; pl.first = 0;
    Object.keys(pl.items).forEach(function (id) {
      var it = pl.items[id], e;
      it.delay += shift[it.c]; e = it.delay + it.dur;
      if (e > pl.total) pl.total = e;
      if (!pl.first || e < pl.first) pl.first = e;
    });
    pl.intro = true;
    return pl;
  }
  // itération 41 : mélange animé. Les pièces qui changent de place glissent vers le centre (rapetissent, tournent),
  // puis repartent vers leur nouvelle place ; les plus éloignées du centre partent un peu plus tard (stagger ms par case).
  // Une pièce qui ne bouge pas (cadenas) n'est pas dans le plan. Une pièce nouvelle (repli du moteur) arrive en fondu.
  var SHUF = { gather: 260, hold: 110, spread: 400, stagger: 14, maxStagger: 140, scale: 0.5, spin: 160,
    sound: { up: [260, 1500, 0.28], down: [1500, 320, 0.4], vol: 0.06, chime: [523, 0.14, 0.035] } };
  function shufflePlan(before, after) {
    var pb = {}, R = 0, C = 0, items = {}, count = 0, g = 0, s = 0;
    eachCell(before, function (id, r, c) { pb[id] = [r, c]; if (r + 1 > R) R = r + 1; if (c + 1 > C) C = c + 1; });
    eachCell(after, function (id, r, c) { if (r + 1 > R) R = r + 1; if (c + 1 > C) C = c + 1; });
    var center = [(R - 1) / 2, (C - 1) / 2];
    var dl = function (r, c) { return Math.min(SHUF.maxStagger, Math.round(Math.sqrt((r - center[0]) * (r - center[0]) + (c - center[1]) * (c - center[1])) * SHUF.stagger)); };
    eachCell(after, function (id, r, c) {
      if (has(items, id)) return;
      var f = has(pb, id) ? pb[id] : null;
      if (f && f[0] === r && f[1] === c) return;
      var d1 = f ? dl(f[0], f[1]) : 0, d2 = dl(r, c);
      items[id] = { from: f, to: [r, c], d1: d1, d2: d2, spin: ((r * 7 + c * 3) % 2 ? 1 : -1) * SHUF.spin, fresh: !f };
      count++;
      if (f && d1 + SHUF.gather > g) g = d1 + SHUF.gather;
      if (d2 + SHUF.spread > s) s = d2 + SHUF.spread;
    });
    return { items: items, center: center, count: count, gather: g, spread: s, total: count ? g + SHUF.hold + s : 0 };
  }
  // itération 42 : collecte vers l'objectif (Royal Match, Candy Crush : les pièces demandées s'envolent vers le compteur).
  // removed = pièces parties pendant une étape ({ r, c, t }) ; goals = objectifs du niveau ; left = ce qui reste AFFICHÉ
  // pour chaque objectif avant cette étape. Le moteur compte chaque pièce partie dans g.collected[t] : dec[i] est donc
  // exactement la baisse du compteur, bornée par ce qui reste. Au plus perGoal vols par objectif et max par étape ;
  // chaque vol porte n = sa part de dec (la somme des n d'un objectif vaut dec[i]).
  var COLLECT = { perGoal: 5, max: 10, stagger: 55, dur: 520, bump: 280,
    tick: { f: 1046.5, step: 1.0595, maxStep: 7, dur: 0.07, vol: 0.022 },
    done: { notes: [[783.99, 0.16, 0], [1046.5, 0.18, 0.07], [1318.51, 0.28, 0.14]], vol: 0.05 } };
  function collectPlan(removed, goals, left) {
    var out = { flights: [], dec: [], done: [], count: 0, total: 0 };
    if (!Array.isArray(removed) || !Array.isArray(goals) || !Array.isArray(left)) return out;
    goals.forEach(function (x, i) {
      out.dec[i] = 0;
      if (!x || x.kind !== 'collect' || !okInt(x.t) || x.t < 0) return;
      var l = left[i]; if (!okInt(l) || l <= 0) return;
      var mine = removed.filter(function (p) { return p && p.t === x.t && okInt(p.r) && okInt(p.c) && p.r >= 0 && p.c >= 0; });
      if (!mine.length) return;
      var dec = Math.min(l, mine.length); out.dec[i] = dec;
      if (dec === l) out.done.push(i);
      mine.sort(function (a, b) { return a.r - b.r || a.c - b.c; });
      var n = Math.min(dec, COLLECT.perGoal, COLLECT.max - out.flights.length);
      if (n <= 0) { out.flights.push({ i: i, r: mine[0].r, c: mine[0].c, n: dec, delay: 0, dur: 0, note: 0, last: true, silent: true }); return; }
      for (var j = 0; j < n; j++) {
        var p = mine[Math.floor(j * mine.length / n)], k = out.flights.length;
        out.flights.push({ i: i, r: p.r, c: p.c, n: Math.floor(dec / n) + (j < dec % n ? 1 : 0), delay: k * COLLECT.stagger, dur: COLLECT.dur,
          note: Math.round(COLLECT.tick.f * Math.pow(COLLECT.tick.step, Math.min(j, COLLECT.tick.maxStep)) * 100) / 100, last: j === n - 1 });
      }
    });
    out.flights.forEach(function (f) { if (!f.silent) { out.count++; out.total = Math.max(out.total, f.delay + f.dur); } });
    return out;
  }
  return { FAMILIES: FAMILIES, FAMILY: FAMILY, BASE: BASE, PENTA: PENTA, SPECIAL: SPECIAL, MAX_SPARKS: MAX_SPARKS,
    MAX_SOUNDS: MAX_SOUNDS, family: family, note: note, special: special, plan: plan, FALL: FALL, EASE: EASE, LAND: LAND, easeTime: easeTime, fall: fall,
    INTRO: INTRO, intro: intro, SHUF: SHUF, shufflePlan: shufflePlan, COLLECT: COLLECT, collectPlan: collectPlan, VERSION: '0.42.0' };
});
