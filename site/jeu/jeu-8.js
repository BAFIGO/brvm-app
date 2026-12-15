
/*
 * Bim Bim Crash — effets de matière (itération 39, 0.39.0), chute progressive (itération 40, 0.40.0),
 *  entrée en scène et mélange animé (itération 41, 0.41.0), collecte vers l'objectif (itération 42, 0.42.0),
 *  rayons des pièces spéciales et alerte des derniers coups (itération 43, 0.43.0),
 *  combinaisons de pièces spéciales (itération 44, 0.44.0),
 *  indice qui montre le coup (itération 45, 0.45.0) ; inchangé en 0.46.0 (stabilisation).
 *  fête de fin « Pluie de billets » (itération 49, 0.47.0).
 *  transition carte → niveau plus courte (itération 50, 0.48.0).
 *  carte « Objectif » à l'ouverture du niveau (itération 51, 0.49.0).
 *  étoiles de la barre de score qui s'allument (itération 52, 0.50.0).
 *  écran de victoire : étoiles qui se posent pendant que le score défile (itération 53, 0.51.0).
 *  carte : le chemin se dessine sous les pas de l'avatar, le niveau suivant s'illumine (itération 54, 0.52.0).
 *  écran d'échec : l'objectif le plus proche mis en avant, compteur qui descend (itération 55, 0.53.0).
 *  sous-monde terminé : le coffre tombe, tremble, s'ouvre, les récompenses sortent une à une (itération 56, 0.54.0).
 *  fiche du niveau : la silhouette du plateau se remplit, les objectifs comptent jusqu'à leur nombre (itération 57, 0.55.0).
 *  nouveau monde : la porte se déverrouille, s'entrouvre, les sous-mondes arrivent un par un (itération 58, 0.56.0).
 *  écran d'accueil en scène : le titre tombe lettre par lettre, Bim Bim saute, « Jouer » s'allume (itération 59, 0.57.0).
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
  // itération 43 : rayons des pièces spéciales (Candy Crush : le bonbon rayé lance un trait le long de sa ligne,
  // la bombe de couleur lance des rayons). removed = pièces parties pendant une étape ({ r, c, sp }) ; mask = cases
  // ouvertes du plateau (G.mask : lignes de booléens, ou chaînes '1'/'0'). Un billet parti donne un trait qui va du
  // billet jusqu'aux bords ouverts de sa ligne (billetH) ou de sa colonne (billetV) ; un cauri d'or parti donne des
  // rayons vers les autres pièces parties (les plus proches d'abord). Tout est borné ; entrées invalides ignorées.
  var BEAM = { dur: 340, stagger: 70, max: 6, thick: 0.42,
    ray: { max: 24, stagger: 12, maxDelay: 200, dur: 420 },
    sound: { sweep: [2200, 600, 0.24], vol: 0.05, ray: [[1318.51, 0.2, 0], [1567.98, 0.24, 0.06]], rayVol: 0.035 } };
  function openAt(mask, r, c) { var row = mask[r]; return !!(row && (typeof row === 'string' ? row.charAt(c) === '1' : row[c] === true || row[c] === 1)); }
  function beams(removed, mask) {
    var out = { lines: [], rays: [], count: 0, total: 0 };
    if (!Array.isArray(removed) || !Array.isArray(mask) || !mask.length || mask.length > 64) return out;
    var rows = mask.length, cols = 0;
    mask.forEach(function (m) { if (m && (typeof m === 'string' || Array.isArray(m)) && m.length > cols) cols = Math.min(64, m.length); });
    var list = removed.filter(function (p) { return p && okInt(p.r) && okInt(p.c) && p.r >= 0 && p.c >= 0 && p.r < rows && p.c < cols; });
    list.forEach(function (p) {
      if (out.lines.length >= BEAM.max || (p.sp !== 'billetH' && p.sp !== 'billetV')) return;
      var h = p.sp === 'billetH', n = h ? cols : rows, a = -1, b = -1, o = h ? p.c : p.r;
      for (var i = 0; i < n; i++) if (h ? openAt(mask, p.r, i) : openAt(mask, i, p.c)) { if (a < 0) a = i; b = i; }
      if (a < 0) return;
      if (o < a) a = o; if (o > b) b = o;
      out.lines.push({ k: h ? 'h' : 'v', r: p.r, c: p.c, a: a, b: b, delay: out.lines.length * BEAM.stagger, dur: BEAM.dur });
    });
    var cauri = null;
    for (var j = 0; j < list.length; j++) if (list[j].sp === 'cauriOr') { cauri = list[j]; break; }
    if (cauri) {
      var d2 = function (p) { return (p.r - cauri.r) * (p.r - cauri.r) + (p.c - cauri.c) * (p.c - cauri.c); };
      list.filter(function (p) { return d2(p) > 0; })
        .sort(function (x, y) { return d2(x) - d2(y) || x.r - y.r || x.c - y.c; })
        .slice(0, BEAM.ray.max)
        .forEach(function (p, i) { out.rays.push({ from: [cauri.r, cauri.c], to: [p.r, p.c], delay: Math.min(BEAM.ray.maxDelay, i * BEAM.ray.stagger), dur: BEAM.ray.dur }); });
    }
    out.count = out.lines.length + out.rays.length;
    out.lines.concat(out.rays).forEach(function (l) { if (l.delay + l.dur > out.total) out.total = l.delay + l.dur; });
    return out;
  }
  // itération 43 : alerte des derniers coups (Candy Crush : « 5 moves left! »). Renvoie le nombre de coups restants
  // quand le compteur vient de passer un seuil (5, 3, 1) en descendant, sinon 0. Après « 5 coups de plus », le
  // compteur remonte : le seuil sera annoncé à nouveau.
  var LOW = { at: [5, 3, 1], notes: [[880, 0.1, 0], [698.46, 0.16, 0.11]], vol: 0.04, pulse: 950 };
  function lowMoves(prev, now) {
    if (!okInt(prev) || !okInt(now) || now <= 0 || now >= prev) return 0;
    for (var i = 0; i < LOW.at.length; i++) if (now <= LOW.at[i] && prev > LOW.at[i]) return now;
    return 0;
  }
  // itération 44 : combinaisons de pièces spéciales (Candy Crush : rayé + rayé = croix, rayé + emballé = croix
  // géante, deux bombes de couleur = tout le plateau). Le moteur (comboSwap) fait déjà le travail ; ce plan le
  // MONTRE : nom, bulle de Bim Bim, bandes de lumière, onde de choc, tremblement, son. Même ordre que comboSwap :
  // cauri d'or d'abord, puis pièces d'or, puis croix (large si un Bim Bim est de la partie).
  var COMBO = {
    kinds: {
      croix: { name: 'Grande croix !', say: 'Billet + billet : une ligne et une colonne !', w: 0, shake: 3, ring: 2 },
      croixLarge: { name: 'Croix géante !', say: 'Billet + Bim Bim : 3 lignes et 3 colonnes !', w: 1, shake: 5, ring: 3 },
      doubleBim: { name: 'Double Bim Bim !', say: 'Deux Bim Bim : 3 lignes et 3 colonnes !', w: 1, shake: 5, ring: 3 },
      billetsPartout: { name: 'Billets partout !', say: 'Cauri d’or + billet : tout devient billet !', w: -1, shake: 5, ring: 3.5 },
      coupMaitre: { name: 'Coup de maître !', say: 'Cauri d’or + Bim Bim : toute une nature part !', w: -1, shake: 5, ring: 3.5 },
      envolDore: { name: 'Envol doré !', say: 'Cauri d’or + or : toute une nature s’envole !', w: -1, shake: 4, ring: 3.5 },
      grandMenage: { name: 'Grand ménage !', say: 'Deux cauris d’or : tout le plateau part !', w: -1, shake: 7, ring: 5 },
      tripleEnvol: { name: 'Triple envol !', say: 'Deux pièces d’or : trois envols !', w: -1, shake: 3, ring: 2.5 },
      envolSpecial: { name: 'Envol spécial !', say: 'L’or emporte ta spéciale vers l’objectif !', w: -1, shake: 3, ring: 2.5 }
    },
    band: { dur: 480, stagger: 45, thick: 0.86 }, ringDur: 560, shakeDur: 380,
    sound: { notes: [[523.25, 0.12, 0], [659.25, 0.12, 0.07], [783.99, 0.14, 0.14], [1046.5, 0.24, 0.21]], vol: 0.05,
      sweep: [320, 2600, 0.32], sweepVol: 0.06, thump: [98, 0.28], thumpVol: 0.07 }
  };
  var COMBO_SP = { billetH: 1, billetV: 1, bimbim: 1, cauriOr: 1, piecesOr: 1 };
  function comboKind(sa, sb) {
    if (typeof sa !== 'string' || typeof sb !== 'string' || !COMBO_SP.hasOwnProperty(sa) || !COMBO_SP.hasOwnProperty(sb)) return '';
    var bil = function (s) { return s === 'billetH' || s === 'billetV'; };
    if (sa === 'cauriOr' && sb === 'cauriOr') return 'grandMenage';
    if (sa === 'cauriOr' || sb === 'cauriOr') { var o = sa === 'cauriOr' ? sb : sa; return bil(o) ? 'billetsPartout' : o === 'bimbim' ? 'coupMaitre' : 'envolDore'; }
    if (sa === 'piecesOr' && sb === 'piecesOr') return 'tripleEnvol';
    if (sa === 'piecesOr' || sb === 'piecesOr') return 'envolSpecial';
    if (sa === 'bimbim' && sb === 'bimbim') return 'doubleBim';
    if (sa === 'bimbim' || sb === 'bimbim') return 'croixLarge';
    return 'croix';
  }
  /**
   * comboPlan(sa, sb, center, mask) → { kind, name, say, bands: [{ k 'h'|'v', r, c, a, b, delay, dur }],
   *   ring: { r, c, size, dur }, shake: { px, dur }, count, total }
   * sa, sb : pièces spéciales échangées (chaînes SP) ; center : case d'arrivée du coup [r, c] (comboSwap centre la
   * croix sur b) ; mask : cases ouvertes. Pas une combinaison, ou entrée invalide → kind '' et rien à montrer.
   */
  function comboPlan(sa, sb, center, mask) {
    var out = { kind: '', name: '', say: '', bands: [], ring: null, shake: null, count: 0, total: 0 };
    var kind = comboKind(sa, sb);
    if (!kind || !Array.isArray(center) || !Array.isArray(mask) || !mask.length || mask.length > 64) return out;
    var r0 = center[0], c0 = center[1], rows = mask.length, cols = 0;
    mask.forEach(function (m) { if (m && (typeof m === 'string' || Array.isArray(m)) && m.length > cols) cols = Math.min(64, m.length); });
    if (!okInt(r0) || !okInt(c0) || r0 < 0 || c0 < 0 || r0 >= rows || c0 >= cols || !openAt(mask, r0, c0)) return out;
    var K = COMBO.kinds[kind], B = COMBO.band;
    out.kind = kind; out.name = K.name; out.say = K.say;
    for (var d = -K.w; K.w >= 0 && d <= K.w; d++) {
      var r = r0 + d, c = c0 + d, a, b, i, dl = Math.abs(d) * B.stagger;
      if (r >= 0 && r < rows) { a = -1; b = -1; for (i = 0; i < cols; i++) if (openAt(mask, r, i)) { if (a < 0) a = i; b = i; } if (a >= 0) out.bands.push({ k: 'h', r: r, c: c0, a: a, b: b, delay: dl, dur: B.dur }); }
      if (c >= 0 && c < cols) { a = -1; b = -1; for (i = 0; i < rows; i++) if (openAt(mask, i, c)) { if (a < 0) a = i; b = i; } if (a >= 0) out.bands.push({ k: 'v', r: r0, c: c, a: a, b: b, delay: dl, dur: B.dur }); }
    }
    out.ring = { r: r0, c: c0, size: K.ring, dur: COMBO.ringDur };
    out.shake = { px: K.shake, dur: COMBO.shakeDur };
    out.count = out.bands.length + 1;
    out.total = Math.max(COMBO.ringDur, COMBO.shakeDur, out.bands.reduce(function (m, x) { return Math.max(m, x.delay + x.dur); }, 0));
    return out;
  }
  // itération 45 : l'indice montre le coup (Candy Crush : les deux pièces se balancent l'une vers l'autre et celles
  // qui partiront avec elles brillent ; Royal Match : deux boosters voisins sont montrés en premier, en doré).
  // Module pur : lit une copie du plateau (core.snapshot), ne modifie rien, n'appelle pas le moteur.
  var HINT = { nudge: 0.2, period: 1200, maxPartners: 40,
    rank: ['grandMenage', 'coupMaitre', 'billetsPartout', 'envolDore', 'doubleBim', 'croixLarge', 'croix', 'tripleEnvol', 'envolSpecial'] };
  function hCell(grid, r, c) { var row = grid[r]; var p = Array.isArray(row) && r >= 0 && c >= 0 && c < 64 ? row[c] : null; return p && typeof p === 'object' ? p : null; }
  function hSp(p) { return p && typeof p.sp === 'string' && COMBO_SP.hasOwnProperty(p.sp) ? p.sp : ''; }
  function hType(p) { return p && (typeof p.t === 'number' || typeof p.t === 'string') && hSp(p) !== 'cauriOr' ? p.t : null; }
  function hPos(grid, p) { return Array.isArray(p) && p.length === 2 && okInt(p[0]) && okInt(p[1]) && p[0] >= 0 && p[1] >= 0 && p[0] < grid.length && p[1] < 64; }
  // cases alignées (ligne, colonne ≥ 3) ou en carré de 4 avec la pièce arrivée en d, après l'échange a <-> b
  function hLines(grid, a, b, d) {
    var at2 = function (r, c) {
      if (r === a[0] && c === a[1]) return hCell(grid, b[0], b[1]);
      if (r === b[0] && c === b[1]) return hCell(grid, a[0], a[1]);
      return hCell(grid, r, c);
    };
    var t = hType(at2(d[0], d[1])), out = [], seen = {};
    if (t === null) return out;
    var same = function (r, c) { return hType(at2(r, c)) === t; };
    var add = function (q) { var k = q[0] * 64 + q[1]; if (!seen[k]) { seen[k] = 1; out.push(q); } };
    [[0, 1], [1, 0]].forEach(function (v) {
      var run = [[d[0], d[1]]];
      for (var s = -1; s <= 1; s += 2) for (var k = 1; k < 64; k++) { var r = d[0] + v[0] * s * k, c = d[1] + v[1] * s * k; if (same(r, c)) run.push([r, c]); else break; }
      if (run.length >= 3) run.forEach(add);
    });
    [[-1, -1], [-1, 0], [0, -1], [0, 0]].forEach(function (o) {
      var r0 = d[0] + o[0], c0 = d[1] + o[1], sq = [[r0, c0], [r0, c0 + 1], [r0 + 1, c0], [r0 + 1, c0 + 1]];
      if (sq.every(function (q) { return same(q[0], q[1]); })) sq.forEach(add);
    });
    return out;
  }
  /**
   * hintPlan(grid, a, b) → { move: [a, b], mover: [r, c], dx, dy, nudge, partners: [[r, c]…], combo, say }
   * grid : core.snapshot(g) ; a, b : coup conseillé (cases voisines). mover = la pièce qui « fait » le coup
   * (spéciale, cauri d'or, ou celle dont l'arrivée aligne le plus) ; (dx, dy) = sens de son déplacement ;
   * partners = pièces qui partiront avec elle (hors a et b, ≤ 40) ; combo = nom interne si deux spéciales.
   * Entrée invalide → move null et rien à montrer.
   */
  function hintPlan(grid, a, b) {
    var out = { move: null, mover: null, dx: 0, dy: 0, nudge: HINT.nudge, partners: [], combo: '', say: '' };
    if (!Array.isArray(grid) || !grid.length || grid.length > 64 || !hPos(grid, a) || !hPos(grid, b)) return out;
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) !== 1) return out;
    var pa = hCell(grid, a[0], a[1]), pb = hCell(grid, b[0], b[1]);
    if (!pa || !pb) return out;
    var sa = hSp(pa), sb = hSp(pb), from = a, to = b, seen = {};
    var push = function (q) {
      var k = q[0] * 64 + q[1];
      if (seen[k] || (q[0] === a[0] && q[1] === a[1]) || (q[0] === b[0] && q[1] === b[1]) || out.partners.length >= HINT.maxPartners) return;
      seen[k] = 1; out.partners.push([q[0], q[1]]);
    };
    out.move = [[a[0], a[1]], [b[0], b[1]]];
    if (sa && sb) {
      out.combo = comboKind(sa, sb); out.say = COMBO.kinds[out.combo].say;
    } else if (sa === 'cauriOr' || sb === 'cauriOr') {
      var o = sa === 'cauriOr' ? pb : pa, ot = hType(o);
      if (sa !== 'cauriOr') { from = b; to = a; }
      grid.forEach(function (row, r) { if (Array.isArray(row)) row.forEach(function (p, c) { if (c < 64 && ot !== null && hType(p) === ot) push([r, c]); }); });
    } else if (sa || sb) {
      if (!sa) { from = b; to = a; } // la pièce spéciale part dès qu'on la fait glisser (itération 26)
    } else {
      var la = hLines(grid, a, b, b), lb = hLines(grid, a, b, a); // la : pièce de a arrivée en b ; lb : l'inverse
      if (lb.length > la.length) { from = b; to = a; }
      la.concat(lb).forEach(push);
    }
    out.mover = [from[0], from[1]]; out.dx = to[1] - from[1]; out.dy = to[0] - from[0];
    return out;
  }
  /**
   * hintPick(grid, move) → le coup à montrer : la meilleure combinaison de deux spéciales voisines (hors cadenas,
   * ordre HINT.rank, puis lecture ligne par ligne), sinon le coup du moteur (move), sinon null.
   */
  function hintPick(grid, move) {
    var best = null, br = HINT.rank.length;
    if (Array.isArray(grid) && grid.length <= 64) grid.forEach(function (row, r) {
      if (!Array.isArray(row) || row.length > 64) return;
      row.forEach(function (p, c) {
        var s1 = hSp(p); if (!s1 || p.lock) return;
        [[0, 1], [1, 0]].forEach(function (d) {
          var q = hCell(grid, r + d[0], c + d[1]), s2 = hSp(q); if (!s2 || q.lock) return;
          var k = HINT.rank.indexOf(comboKind(s1, s2));
          if (k >= 0 && k < br) { br = k; best = [[r, c], [r + d[0], c + d[1]]]; }
        });
      });
    });
    if (best) return best;
    return Array.isArray(move) && move.length === 2 && hPos(grid, move[0]) && hPos(grid, move[1]) ? move : null;
  }
  /* fin49 { */
  // itération 49 (0.47.0) : fête de fin « Pluie de billets » (Candy Crush « Sugar Crush », Royal Match).
  // Plans purs et bornés : la page joue des traits et des éclats réduits, une note qui monte à chaque vague,
  // et fait tomber une pluie de billets sur le plateau (début de la fête et gros lot).
  var FINALE = { beamMax: 3, rayMax: 8, sparkMax: 9, base: 523.25, noteDur: 0.16, vol: 0.045,
    rain: { max: 16, per: 1.25, stagger: 55, maxDelay: 900, dur: [900, 1300], sway: 0.6, spin: 200, size: 0.62 },
    jackpot: [[523.25, 0.14, 0], [659.25, 0.14, 0.08], [783.99, 0.14, 0.16], [1046.5, 0.34, 0.24]], jackVol: 0.05 };
  function finaleNote(i) {
    var k = okInt(i) ? Math.max(0, Math.min(PENTA.length - 1, i)) : 0;
    return Math.round(FINALE.base * Math.pow(2, PENTA[k] / 12) * 100) / 100;
  }
  function finaleTrim(bm) {
    var out = { lines: [], rays: [], count: 0, total: 0 };
    if (!bm || typeof bm !== 'object') return out;
    out.lines = (Array.isArray(bm.lines) ? bm.lines : []).slice(0, FINALE.beamMax);
    out.rays = (Array.isArray(bm.rays) ? bm.rays : []).slice(0, FINALE.rayMax);
    out.count = out.lines.length + out.rays.length;
    out.lines.concat(out.rays).forEach(function (l) { if (l.delay + l.dur > out.total) out.total = l.delay + l.dur; });
    return out;
  }
  function finaleSparks(list) { return Array.isArray(list) ? list.slice(0, FINALE.sparkMax) : []; }
  /**
   * rainPlan(cols, rows, n?, seed?) → { drops: [{ x, delay, dur, sway, spin, rot }], count, total, size, rows }
   * x en cases (0..cols-1, réparti sur la largeur), délais mélangés par un générateur fixe (même graine = même pluie).
   */
  function rainPlan(cols, rows, n, seed) {
    var R = FINALE.rain, out = { drops: [], count: 0, total: 0, size: R.size, rows: 0 };
    if (!okInt(cols) || !okInt(rows) || cols < 1 || rows < 1 || cols > 64 || rows > 64) return out;
    var m = okInt(n) ? Math.max(0, Math.min(R.max, n)) : Math.min(R.max, Math.round(cols * R.per));
    var s = (okInt(seed) ? seed : 49) >>> 0;
    var rnd = function () { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
    var order = [];
    for (var i = 0; i < m; i++) order.push(i);
    for (var j = m - 1; j > 0; j--) { var q = Math.floor(rnd() * (j + 1)), t = order[j]; order[j] = order[q]; order[q] = t; }
    for (var k = 0; k < m; k++) {
      var x = (k + 0.5) * cols / m - 0.5 + (rnd() - 0.5) * 0.6;
      out.drops.push({
        x: Math.round(Math.max(0, Math.min(cols - 1, x)) * 100) / 100,
        delay: Math.min(R.maxDelay, order[k] * R.stagger),
        dur: Math.round(R.dur[0] + rnd() * (R.dur[1] - R.dur[0])),
        sway: Math.round((rnd() - 0.5) * 2 * R.sway * 100) / 100,
        spin: Math.round((rnd() - 0.5) * 2 * R.spin),
        rot: Math.round((rnd() - 0.5) * 60)
      });
    }
    out.count = m; out.rows = rows;
    out.drops.forEach(function (d) { if (d.delay + d.dur > out.total) out.total = d.delay + d.dur; });
    return out;
  }
  /* } fin49 */
  /* rideau50 { */
  // itération 50 (0.48.0) : transition carte → niveau plus courte (Candy Crush, Royal Match : moins d'une seconde
  // entre « Jouer » et le plateau). Seule la 1re entrée dans un monde garde la longue page « Nouveau monde ».
  // Durées en ms : inDur (rideau qui se ferme), hold (attente, les pièces tombent à la fin), outDur (rideau qui
  // s'ouvre), skipMin (pas de passage d'un toucher avant ce délai, compté depuis le début du rideau).
  var TRANS = {
    world: { inDur: 430, hold: 2400, outDur: 420, skipMin: 1200 },
    first: { inDur: 320, hold: 1100, outDur: 360, skipMin: 500 },
    level: { inDur: 260, hold: 280, outDur: 320, skipMin: 0 },
    replay: { inDur: 220, hold: 140, outDur: 280, skipMin: 0 },
    maxTotal: 3300
  };
  /** curtainKind({ worldFirst, first, stars, again }) → 'world' | 'first' | 'replay' | 'level' (entrée invalide → 'level'). */
  function curtainKind(o) {
    if (!o || typeof o !== 'object') return 'level';
    if (o.worldFirst === true) return 'world';
    if (o.first === true) return 'first';
    if ((okInt(o.stars) && o.stars > 0) || o.again === true) return 'replay';
    return 'level';
  }
  /** curtainPlan(kind) → { kind, inDur, hold, outDur, openAt, end, skipAt, skipHint } ; sorte inconnue → 'level'. */
  function curtainPlan(kind) {
    var k = (kind === 'world' || kind === 'first' || kind === 'replay') ? kind : 'level', t = TRANS[k];
    var p = { kind: k, inDur: t.inDur, hold: t.hold, outDur: t.outDur };
    p.openAt = p.inDur + p.hold; p.end = p.openAt + p.outDur;
    p.skipAt = Math.max(p.inDur, t.skipMin); p.skipHint = p.hold >= 1000;
    return p;
  }
  /* } rideau50 */
  /* objectif51 { */
  // itération 51 (0.49.0) : carte « Objectif » posée sur le plateau à l'ouverture du niveau (Royal Match, Candy Crush :
  // ce qu'il faut faire au centre, puis chaque objectif s'envole vers sa place en haut de l'écran).
  // Durées en ms : inDur (la carte apparaît), hold (lecture ; holdKnown si le niveau est déjà réussi), fly (vol d'une
  // pastille), stagger (écart entre deux vols). Sons : deux notes douces à l'ouverture, un « tic » qui monte à chaque
  // pastille posée.
  var GCARD = {
    inDur: 220, hold: 950, holdKnown: 450, fly: 480, stagger: 90, max: 4, maxTotal: 2200,
    sound: { open: [[659.25, 0.16, 0], [987.77, 0.22, 0.1]], vol: 0.03, land: 1318.51, step: 1.122, landDur: 0.07, landVol: 0.018 }
  };
  /** goalCardPlan(n, { known }) → { count, inDur, hold, flyAt, flights: [{ i, delay, dur, note }], outAt, end } ;
   *  n = nombre d'objectifs (entier 1..GCARD.max), sinon count 0 et aucun vol. */
  function goalCardPlan(n, o) {
    var known = !!(o && typeof o === 'object' && o.known === true);
    var p = { count: 0, inDur: GCARD.inDur, hold: known ? GCARD.holdKnown : GCARD.hold, flyAt: 0, flights: [], outAt: 0, end: 0 };
    if (!okInt(n) || n < 1 || n > GCARD.max) return p;
    p.count = n; p.flyAt = p.inDur + p.hold;
    for (var i = 0; i < n; i++) {
      p.flights.push({ i: i, delay: p.flyAt + i * GCARD.stagger, dur: GCARD.fly, note: Math.round(GCARD.sound.land * Math.pow(GCARD.sound.step, i) * 100) / 100 });
    }
    p.outAt = p.flyAt + (n - 1) * GCARD.stagger + Math.round(GCARD.fly * 0.4);
    p.end = p.flyAt + (n - 1) * GCARD.stagger + GCARD.fly;
    return p;
  }
  /* } objectif51 */
  /* etoile52 { */
  // itération 52 (0.50.0) : étoiles de la barre de score (Candy Crush, Royal Match : la jauge monte pendant les
  // cascades et chaque étoile atteinte s'allume avec un éclat et une note qui monte d'une étoile à l'autre).
  // Durées en ms : pop (l'étoile grossit puis revient), stagger (écart si plusieurs étoiles d'un coup), shine (la
  // jauge brille), sparkDur (vol d'un éclat). Notes : accord de si bémol majeur (une note par étoile, plus une quinte
  // douce ; la 3e étoile ajoute l'octave). Volumes ≤ 0,03 : un son doux.
  var STARS = {
    pop: 560, stagger: 150, shine: 700, sparks: [8, 8, 12], dist: [16, 26], sparkDur: 520, sparkGap: 30, max: 36, span: 1.1,
    notes: [932.33, 1174.66, 1396.91], top: 1864.66, dur: 0.26, vol: 0.03, fifth: 1.5, fifthVol: 0.01, fifthAt: 0.04, topAt: 0.12, topVol: 0.016
  };
  function okSeuils(th) {
    if (!Array.isArray(th) || th.length !== 3) return false;
    for (var i = 0; i < 3; i++) if (typeof th[i] !== 'number' || !isFinite(th[i]) || th[i] <= 0 || (i && th[i] < th[i - 1])) return false;
    return true;
  }
  function okScore(s) { return typeof s === 'number' && isFinite(s) && s >= 0; }
  /** starCount(score, [s1, s2, s3]) → nombre d'étoiles atteintes (0..3) ; entrée invalide → 0. */
  function starCount(score, th) {
    if (!okScore(score) || !okSeuils(th)) return 0;
    var n = 0; for (var i = 0; i < 3; i++) if (score >= th[i]) n++;
    return n;
  }
  /** meterPct(score, seuils) → largeur de la jauge en % (0..100, au dixième) ; la 3e étoile est à 1 / STARS.span. */
  function meterPct(score, th) {
    if (!okScore(score) || !okSeuils(th)) return 0;
    return Math.min(100, Math.round(score / (th[2] * STARS.span) * 1000) / 10);
  }
  /** starsNew(avant, après) → étoiles à allumer, dans l'ordre (ex. 0, 2 → [1, 2]) ; entrées 0..3 entières sinon []. */
  function starsNew(a, b) {
    if (!okInt(a) || !okInt(b) || a < 0 || b > 3 || b <= a) return [];
    var out = []; for (var k = a + 1; k <= b; k++) out.push(k);
    return out;
  }
  /** starPlan(k, i) → { k, delay, pop, shine, notes: [[f, durée s, à s, volume]], sparks: [{ a, d, delay, dur }], total }
   *  k = étoile 1..3 ; i = rang parmi les étoiles allumées par la même cascade (0..2) ; k invalide → null. */
  function starPlan(k, i) {
    if (!okInt(k) || k < 1 || k > 3) return null;
    i = okInt(i) && i >= 0 && i <= 2 ? i : 0;
    var f = STARS.notes[k - 1], r2 = function (x) { return Math.round(x * 100) / 100; };
    var p = { k: k, delay: i * STARS.stagger, pop: STARS.pop, shine: STARS.shine, notes: [], sparks: [], total: 0 };
    p.notes.push([f, STARS.dur, 0, STARS.vol]);
    p.notes.push([r2(f * STARS.fifth), STARS.dur * 0.8, STARS.fifthAt, STARS.fifthVol]);
    if (k === 3) p.notes.push([STARS.top, STARS.dur * 1.4, STARS.topAt, STARS.topVol]);
    var n = STARS.sparks[k - 1];
    for (var j = 0; j < n; j++) {
      p.sparks.push({ a: Math.round(j * 360 / n + k * 15) % 360, d: STARS.dist[j % 2], delay: (j % 2) * STARS.sparkGap, dur: STARS.sparkDur });
    }
    p.total = Math.max(p.pop, p.shine, STARS.sparkGap + STARS.sparkDur);
    return p;
  }
  /* } etoile52 */
  /* victoire53 { */
  // itération 53 (0.51.0) : écran de victoire (Candy Crush : le score défile et chaque étoile se pose quand le
  // compteur passe son seuil ; un toucher termine tout de suite). Durées en ms : delay (le titre d'abord), count
  // (durée du compteur, plus longue avec plus d'étoiles), gap (écart minimum entre deux étoiles), after (accord final
  // après la dernière étoile), skipMin (un toucher trop tôt ne compte pas : il vient souvent de la fête de fin).
  // Notes et volumes : ceux de l'écran de victoire depuis l'itération 12 (rien de plus fort).
  var WIN = {
    delay: 300, count: [1100, 1700], perStar: 200, gap: 280, after: 320, land: 480, skipMin: 250, maxTotal: 3600,
    notes: [659, 784, 1046], noteDur: 0.22, noteVol: 0.09, octDur: 0.12, octVol: 0.03, chord: [523, 659, 784], chordDur: 0.5, chordVol: 0.04
  };
  function winEase(p) { return 1 - Math.pow(1 - p, 3); }
  function winInv(v) { return 1 - Math.pow(1 - v, 1 / 3); }
  /** winPlan(score, [s1, s2, s3], étoiles) → { score, delay, count, end, stars: [{ k, at, note: [f, d, v], oct: [f, d, v] }],
   *  marks: [3 positions de la jauge en %], meter (% final), chordAt, total } ; entrée invalide → null.
   *  étoiles : entier 0..3, jamais plus que celles du score (starCount). */
  function winPlan(score, th, stars) {
    if (!okScore(score) || !okSeuils(th) || !okInt(stars) || stars < 0 || stars > 3) return null;
    stars = Math.min(stars, starCount(score, th));
    var count = Math.min(WIN.count[1], WIN.count[0] + stars * WIN.perStar), p = {
      score: Math.round(score), delay: WIN.delay, count: count, end: WIN.delay + count, stars: [],
      marks: [meterPct(th[0], th), meterPct(th[1], th), meterPct(th[2], th)], meter: meterPct(score, th), chordAt: 0, total: 0
    };
    var prev = -Infinity;
    for (var k = 1; k <= stars; k++) {
      var v = score > 0 ? Math.min(1, th[k - 1] / score) : 1;
      var at = Math.max(Math.ceil(WIN.delay + count * winInv(v)), prev + WIN.gap);
      p.stars.push({ k: k, at: at, note: [WIN.notes[k - 1], WIN.noteDur, WIN.noteVol], oct: [WIN.notes[k - 1] * 2, WIN.octDur, WIN.octVol] });
      prev = at;
    }
    p.chordAt = Math.max(p.end, prev + WIN.land) + WIN.after;
    p.total = p.chordAt + Math.round(WIN.chordDur * 1000);
    if (p.total > WIN.maxTotal) return null;
    return p;
  }
  /** winValue(plan, t) → score affiché t ms après le début (0 avant delay, score à la fin, entier) ; invalide → 0. */
  function winValue(p, t) {
    if (!p || typeof t !== 'number' || !isFinite(t) || !okScore(p.score)) return 0;
    var q = Math.max(0, Math.min(1, (t - p.delay) / p.count));
    return q >= 1 ? p.score : Math.floor(p.score * winEase(q));
  }
  /* } victoire53 */
  /* chemin54 { */
  // itération 54 (0.52.0) : après une victoire, le chemin doré se dessine sous les pas de l'avatar, le niveau suivant
  // s'illumine puis s'ouvre avec une gerbe (Candy Crush : la route se remplit jusqu'au niveau suivant ; Royal Match :
  // le niveau suivant brille avant de s'ouvrir). Le tracé suit la marche de la page (même moment, même durée, même
  // courbe ease-in-out). Durées en ms ; notes plus douces que les pas de la marche (volume 0,04).
  var TRAIL = {
    hops: 3, ease: [0.42, 0, 0.58, 1], maxW: 4096, maxH: 40000, maxLen: 4000, maxTotal: 6000,
    foot: { r: 3.4, life: 900 },
    beacon: { size: 132, glow: 0.9 },
    burst: { rays: 8, sparks: 10, dist: [30, 50], ray: 560, dur: 620, stagger: 16, maxDelay: 160 },
    sound: { notes: [1318.51, 1567.98, 2093], gap: 70, lead: 60, dur: 0.24, vol: 0.018 }
  };
  function trailBez(p1, p2, u) { var v = 1 - u; return 3 * v * v * u * p1 + 3 * v * u * u * p2 + u * u * u; }
  /** trailEase(x) → position (0..1) de l'avatar au temps x (0..1) de sa marche : cubic-bezier(.42, 0, .58, 1). */
  function trailEase(x) {
    if (typeof x !== 'number' || !(x > 0)) return 0;
    if (x >= 1) return 1;
    var e = TRAIL.ease, lo = 0, hi = 1, u = x;
    for (var i = 0; i < 40; i++) { u = (lo + hi) / 2; if (trailBez(e[0], e[2], u) < x) lo = u; else hi = u; }
    return trailBez(e[1], e[3], u);
  }
  function trailPt(p) { return !!p && typeof p.x === 'number' && typeof p.y === 'number' && isFinite(p.x) && isFinite(p.y) && p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= TRAIL.maxH; }
  function trailMs(v) { return typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v >= 0 && v <= TRAIL.maxTotal; }
  function trailR(v) { return Math.round(v * 10) / 10; }
  /** trailPlan(a, b, largeur, { walkAt, unlockAt, end }) → { w, x1, y1, x2, y2, len, draw: { delay, dur, ease },
   *  feet: [{ x, y, at, q }], beacon: { at, peak, end, size, glow }, burst: { at, rays: [{ a, dur }], sparks: [{ a, d, delay, dur }] },
   *  sounds: [{ f, at, d, v }], total } ; a = niveau gagné, b = niveau suivant, { x en % de la largeur, y en px }
   *  comme sur la carte ; largeur en px (100..4096) ; moments en ms (entiers, walkAt < unlockAt ≤ end ≤ 6000).
   *  Entrée invalide → null. */
  function trailPlan(a, b, w, t) {
    if (!trailPt(a) || !trailPt(b) || typeof w !== 'number' || !isFinite(w) || w < 100 || w > TRAIL.maxW || !t || typeof t !== 'object') return null;
    if (!trailMs(t.walkAt) || !trailMs(t.unlockAt) || !trailMs(t.end) || t.unlockAt <= t.walkAt || t.end < t.unlockAt) return null;
    var x1 = trailR(a.x * w / 100), y1 = trailR(a.y), x2 = trailR(b.x * w / 100), y2 = trailR(b.y);
    var len = trailR(Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1)));
    if (!(len > 0) || len > TRAIL.maxLen) return null;
    var dur = t.unlockAt - t.walkAt, B = TRAIL.burst, S = TRAIL.sound, i;
    var p = {
      w: Math.round(w), x1: x1, y1: y1, x2: x2, y2: y2, len: len,
      draw: { delay: t.walkAt, dur: dur, ease: 'cubic-bezier(' + TRAIL.ease.join(', ') + ')' },
      feet: [], beacon: { at: t.walkAt, peak: t.unlockAt, end: t.end, size: TRAIL.beacon.size, glow: TRAIL.beacon.glow },
      burst: { at: t.unlockAt, rays: [], sparks: [] }, sounds: [], total: 0
    };
    for (i = 1; i < TRAIL.hops; i++) {
      var q = trailEase(i / TRAIL.hops);
      p.feet.push({ x: trailR(x1 + (x2 - x1) * q), y: trailR(y1 + (y2 - y1) * q), at: t.walkAt + Math.round(dur * i / TRAIL.hops), q: Math.round(q * 1000) / 1000 });
    }
    for (i = 0; i < B.rays; i++) p.burst.rays.push({ a: Math.round(360 * i / B.rays), dur: B.ray });
    for (i = 0; i < B.sparks; i++) p.burst.sparks.push({ a: Math.round(360 * i / B.sparks + (i % 2 ? 18 : 0)), d: B.dist[i % 2], delay: Math.min(B.maxDelay, i * B.stagger), dur: B.dur });
    for (i = 0; i < S.notes.length; i++) p.sounds.push({ f: S.notes[i], at: t.unlockAt + S.lead + i * S.gap, d: S.dur, v: S.vol });
    p.total = Math.max(t.end, t.unlockAt + B.maxDelay + B.dur, p.sounds[p.sounds.length - 1].at + Math.round(S.dur * 1000));
    return p;
  }
  /* } chemin54 */
  /* echec55 { */
  // itération 55 (0.53.0) : écran d'échec, l'objectif le plus proche est mis en avant (Candy Crush : l'objectif qui
  // manque en grand avant « Continuer » ; Royal Match : objectifs restants en grand, offre « Play On » qui brille).
  // Durées en ms. Sons plus doux que le son d'échec de la page (sinus 0,05) : jamais au-dessus de 0,03.
  var FAIL = {
    max: 4, maxN: 999, focusAt: 240, inDur: 320, count: [520, 1100], perStep: 70, ticks: 12,
    blink: { gap: 140, n: 2, period: 440 },
    bars: { delay: 320, stagger: 150, dur: 900 },
    offer: { gap: 180, pulse: 1400, n: 2 },
    skipMin: 250, maxTotal: 3600,
    sound: { tick: 783.99, tickDur: 0.05, tickVol: 0.012, tickMax: 6, blink: [659.25, 587.33], blinkDur: 0.2, blinkVol: 0.025,
             offer: [523.25, 783.99], offerGap: 110, offerDur: 0.22, offerVol: 0.03 }
  };
  function failGoal(x) {
    return !!x && typeof x === 'object' && typeof x.done === 'number' && typeof x.total === 'number' && Math.floor(x.done) === x.done && Math.floor(x.total) === x.total &&
      x.total >= 1 && x.total <= FAIL.maxN && x.done >= 0 && x.done <= x.total;
  }
  /** failFocus(goals) → indice de l'objectif non atteint le plus avancé (à égalité : le moins de pièces restantes),
   *  -1 si tous sont atteints ou si l'entrée est invalide. goals = [{ done, total }] (1 à 4, entiers). */
  function failFocus(goals) {
    if (!Array.isArray(goals) || !goals.length || goals.length > FAIL.max || !goals.every(failGoal)) return -1;
    var best = -1, br = 0, bl = 0;
    for (var i = 0; i < goals.length; i++) {
      var q = goals[i], left = q.total - q.done, r = q.done / q.total;
      if (!left) continue;
      if (best < 0 || r > br || (r === br && left < bl)) { best = i; br = r; bl = left; }
    }
    return best;
  }
  /** failPlan(goals, { offer }) → { focus, from, to, inAt, inDur, ticks: [{ v, at }], countEnd, blink: { at, n, period },
   *  bars: [{ i, w, delay, dur }], offer: { at, pulse, n } | null, sounds: [{ f, at, d, v, type }], skipMin, total }
   *  ou null (entrée invalide ou aucun objectif manquant). offer seulement si opts.offer === true. */
  function failPlan(goals, opts) {
    var focus = failFocus(goals);
    if (focus < 0) return null;
    var S = FAIL.sound, q = goals[focus], from = q.total, to = q.total - q.done, steps = from - to, i;
    var dur = Math.min(FAIL.count[1], Math.max(FAIL.count[0], steps * FAIL.perStep));
    var start = FAIL.focusAt + FAIL.inDur, K = Math.min(FAIL.ticks, steps);
    var p = { focus: focus, from: from, to: to, inAt: FAIL.focusAt, inDur: FAIL.inDur, ticks: [], countEnd: start, blink: null, bars: [], offer: null, sounds: [], skipMin: FAIL.skipMin, total: 0 };
    for (i = 1; i <= K; i++) { // ease-out : les valeurs défilent vite au début, puis ralentissent
      var u = i / K, at = start + Math.round(dur * (1 - Math.sqrt(1 - u)));
      p.ticks.push({ v: from - Math.round(steps * u), at: at });
    }
    if (K) p.countEnd = p.ticks[K - 1].at;
    var tickSounds = p.ticks.slice(Math.max(0, K - S.tickMax)); // seulement les dernières valeurs : un petit cliquetis
    for (i = 0; i < tickSounds.length; i++) p.sounds.push({ f: S.tick, at: tickSounds[i].at, d: S.tickDur, v: S.tickVol, type: 'sine' });
    p.blink = { at: p.countEnd + FAIL.blink.gap, n: FAIL.blink.n, period: FAIL.blink.period };
    for (i = 0; i < S.blink.length; i++) p.sounds.push({ f: S.blink[i], at: p.blink.at + i * FAIL.blink.period, d: S.blinkDur, v: S.blinkVol, type: 'sine' });
    for (i = 0; i < goals.length; i++) p.bars.push({ i: i, w: Math.round(goals[i].done / goals[i].total * 100), delay: FAIL.bars.delay + i * FAIL.bars.stagger, dur: FAIL.bars.dur });
    var end = Math.max(p.blink.at + FAIL.blink.n * FAIL.blink.period, FAIL.bars.delay + (goals.length - 1) * FAIL.bars.stagger + FAIL.bars.dur);
    if (opts && opts.offer === true) {
      p.offer = { at: p.blink.at + FAIL.blink.n * FAIL.blink.period + FAIL.offer.gap, pulse: FAIL.offer.pulse, n: FAIL.offer.n };
      for (i = 0; i < S.offer.length; i++) p.sounds.push({ f: S.offer[i], at: p.offer.at + i * S.offerGap, d: S.offerDur, v: S.offerVol, type: 'triangle' });
      end = Math.max(end, p.offer.at); // le bouton continue de briller (CSS), l'écran est déjà lisible
    }
    for (i = 0; i < p.sounds.length; i++) end = Math.max(end, p.sounds[i].at + Math.round(p.sounds[i].d * 1000));
    p.total = end; // ≤ FAIL.maxTotal pour toute entrée valide (compteur ≤ count[1], au plus 2 clignotements)
    return p;
  }
  /* } echec55 */
  /* coffre56 { */
  // itération 56 (0.54.0) : coffre du sous-monde qui s'ouvre en plusieurs temps (Royal Match : le coffre tombe, tremble
  // trois fois, saute en s'ouvrant dans un éclat de lumière, les récompenses sortent une par une). Durées en ms.
  // Sons doux : jamais au-dessus de 0,035 (l'arpège d'avant était à 0,08).
  var CHESTFX = {
    maxGifts: 3,
    drop: { at: 120, dur: 460 },
    shake: { n: 3, at: 700, gap: 300, dur: 220, amp: [4, 7, 11] },
    open: { after: 140, dur: 420 },
    burst: { rays: 10, sparks: 14, dist: [70, 118], dur: 760, stagger: 18, maxDelay: 220 },
    gift: { first: 260, gap: 380, dur: 520 },
    rest: { after: 260, stagger: 90, dur: 350, n: 4 },
    skipMin: 300, maxTotal: 4600,
    sound: { knock: [196, 220, 246.94], knockDur: 0.09, knockVol: 0.03, open: [523.25, 659.25, 783.99], openDur: 0.5, openVol: 0.03,
             hiss: [700, 3000, 0.35, 0.02], gift: [783.99, 987.77, 1174.66], giftDur: 0.22, giftVol: 0.035, oct: 0.015 }
  };
  /** chestPlan(n) → { n, drop: { at, dur }, shakes: [{ at, dur, amp, dir }], open: { at, dur }, burst: { at, dur,
   *  rays: [{ a, delay }], sparks: [{ a, d, delay, dur }] }, gifts: [{ i, at, dur, land, note }], restAt,
   *  rest: [{ i, at, dur }], sounds: [{ f, at, d, v, type }], hiss: { f0, f1, at, d, v }, skipMin, total }
   *  ou null si n n'est pas un entier de 1 à CHESTFX.maxGifts (n = nombre de récompenses montrées). */
  function chestPlan(n) {
    if (typeof n !== 'number' || Math.floor(n) !== n || n < 1 || n > CHESTFX.maxGifts) return null;
    var X = CHESTFX, S = X.sound, i, p = { n: n, drop: { at: X.drop.at, dur: X.drop.dur }, shakes: [], open: null, burst: null, gifts: [], restAt: 0, rest: [], sounds: [], hiss: null, skipMin: X.skipMin, total: 0 };
    for (i = 0; i < X.shake.n; i++) {
      var at = X.shake.at + i * X.shake.gap;
      p.shakes.push({ at: at, dur: X.shake.dur, amp: X.shake.amp[i], dir: i % 2 ? -1 : 1 });
      p.sounds.push({ f: S.knock[i], at: at, d: S.knockDur, v: S.knockVol, type: 'triangle' });
    }
    var last = p.shakes[p.shakes.length - 1], openAt = last.at + last.dur + X.open.after;
    p.open = { at: openAt, dur: X.open.dur };
    p.burst = { at: openAt, dur: X.burst.dur, rays: [], sparks: [] };
    for (i = 0; i < X.burst.rays; i++) p.burst.rays.push({ a: Math.round(i * 360 / X.burst.rays), delay: Math.min(X.burst.maxDelay, i * X.burst.stagger) });
    for (i = 0; i < X.burst.sparks; i++) p.burst.sparks.push({ a: Math.round(i * 360 / X.burst.sparks + (i % 3) * 7), d: X.burst.dist[i % 2], delay: Math.min(X.burst.maxDelay, i * X.burst.stagger), dur: X.burst.dur });
    for (i = 0; i < S.open.length; i++) p.sounds.push({ f: S.open[i], at: openAt + i * 40, d: S.openDur, v: S.openVol, type: 'sine' });
    p.hiss = { f0: S.hiss[0], f1: S.hiss[1], at: openAt, d: S.hiss[2], v: S.hiss[3] };
    for (i = 0; i < n; i++) {
      var g = openAt + X.gift.first + i * X.gift.gap, land = g + X.gift.dur, f = S.gift[i];
      p.gifts.push({ i: i, at: g, dur: X.gift.dur, land: land, note: f });
      p.sounds.push({ f: f, at: land, d: S.giftDur, v: S.giftVol, type: 'triangle' });
      p.sounds.push({ f: f * 2, at: land, d: S.giftDur, v: S.oct, type: 'sine' });
    }
    p.restAt = p.gifts[n - 1].at + X.rest.after;
    for (i = 0; i < X.rest.n; i++) p.rest.push({ i: i, at: p.restAt + i * X.rest.stagger, dur: X.rest.dur });
    var end = Math.max(p.burst.at + X.burst.maxDelay + X.burst.dur, p.gifts[n - 1].land, p.rest[X.rest.n - 1].at + X.rest.dur, p.hiss.at + Math.round(p.hiss.d * 1000));
    for (i = 0; i < p.sounds.length; i++) end = Math.max(end, p.sounds[i].at + Math.round(p.sounds[i].d * 1000));
    p.total = end; // ≤ CHESTFX.maxTotal pour n = 1 à 3
    return p;
  }
  /* } coffre56 */
  /* fiche57 { */
  // itération 57 (0.55.0) : fiche du niveau qui se remplit (Royal Match / Candy Crush : le plateau se pose case par case,
  // les obstacles sautent en dernier, les objectifs arrivent un par un avec une note douce). Durées en ms.
  // Les grandes cases gardent les moments du CSS de l'itération 17 (120 ms + 70 ms × rang, durée 380 ms).
  var SHEET = {
    maxRows: 12, maxCols: 12,
    wave: { at: 140, per: 26, dur: 240, maxDelay: 520 },
    obst: { after: 60, stagger: 25, max: 10, dur: 340 },
    goals: { first: 120, gap: 70, pop: 380, count: 420, steps: 8, max: 5, maxValue: 9999 },
    sound: { notes: [659.25, 783.99, 880, 1046.5, 1174.66], dur: 0.14, vol: 0.018, fill: 1318.51, fillDur: 0.2, fillVol: 0.012 },
    maxTotal: 1600
  };
  function sheetInt(v, lo, hi) { return typeof v === 'number' && Math.floor(v) === v && v >= lo && v <= hi; }
  /** sheetPlan(lignes, colonnes, masque, obstacles, valeurs) → { cells: [{ r, c, delay, dur }], waveEnd,
   *  obst: [{ r, c, delay, dur }], boxes: [{ i, at, pop, to, ticks: [{ v, at }] }], sounds: [{ f, at, d, v }], total }
   *  ou null si les dimensions ou le masque sont invalides. masque = tableau de chaînes ('1' = case ouverte) ;
   *  obstacles = [[r, c], …] (cases ouvertes seulement, les autres sont ignorées) ; valeurs = nombres des grandes cases
   *  (coups puis objectifs) : un entier 0..9999 compte depuis 0, toute autre valeur (« Tout ») ne compte pas (to null). */
  function sheetPlan(rows, cols, mask, obst, values) {
    var X = SHEET, i, r, c;
    if (!sheetInt(rows, 1, X.maxRows) || !sheetInt(cols, 1, X.maxCols) || !Array.isArray(mask) || mask.length !== rows) return null;
    for (r = 0; r < rows; r++) if (typeof mask[r] !== 'string' || mask[r].length !== cols) return null;
    var p = { cells: [], waveEnd: 0, obst: [], boxes: [], sounds: [], total: 0 }, seen = {};
    for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) {
      if (mask[r].charAt(c) !== '1') continue;
      var d = X.wave.at + Math.min(X.wave.maxDelay, (r + c) * X.wave.per);
      p.cells.push({ r: r, c: c, delay: d, dur: X.wave.dur });
      p.waveEnd = Math.max(p.waveEnd, d + X.wave.dur);
    }
    if (!p.cells.length) return null;
    var list = Array.isArray(obst) ? obst : [];
    for (i = 0; i < list.length; i++) {
      var o = list[i];
      if (!Array.isArray(o) || !sheetInt(o[0], 0, rows - 1) || !sheetInt(o[1], 0, cols - 1) || mask[o[0]].charAt(o[1]) !== '1') continue;
      var k = o[0] * 64 + o[1];
      if (seen[k]) continue;
      seen[k] = 1;
      var j = Math.min(p.obst.length, X.obst.max - 1);
      p.obst.push({ r: o[0], c: o[1], delay: p.waveEnd + X.obst.after + j * X.obst.stagger, dur: X.obst.dur });
    }
    var vals = Array.isArray(values) ? values.slice(0, X.goals.max) : [];
    for (i = 0; i < vals.length; i++) {
      var at = X.goals.first + i * X.goals.gap, b = { i: i, at: at, pop: X.goals.pop, to: null, ticks: [] };
      if (sheetInt(vals[i], 0, X.goals.maxValue)) {
        b.to = vals[i];
        var t0 = at + Math.round(X.goals.pop / 2), last = -1;
        for (var s = 0; s <= X.goals.steps; s++) {
          var x = s / X.goals.steps, v = Math.round(b.to * (1 - Math.pow(1 - x, 3)));
          if (v === last) continue;
          last = v;
          b.ticks.push({ v: v, at: t0 + Math.round(s * X.goals.count / X.goals.steps) });
        }
      }
      p.boxes.push(b);
      p.sounds.push({ f: X.sound.notes[Math.min(i, X.sound.notes.length - 1)], at: at + Math.round(X.goals.pop * 0.4), d: X.sound.dur, v: X.sound.vol });
    }
    p.sounds.push({ f: X.sound.fill, at: p.waveEnd, d: X.sound.fillDur, v: X.sound.fillVol });
    var end = p.waveEnd;
    for (i = 0; i < p.obst.length; i++) end = Math.max(end, p.obst[i].delay + p.obst[i].dur);
    for (i = 0; i < p.boxes.length; i++) {
      end = Math.max(end, p.boxes[i].at + p.boxes[i].pop);
      if (p.boxes[i].ticks.length) end = Math.max(end, p.boxes[i].ticks[p.boxes[i].ticks.length - 1].at);
    }
    for (i = 0; i < p.sounds.length; i++) end = Math.max(end, p.sounds[i].at + Math.round(p.sounds[i].d * 1000));
    p.total = Math.min(end, X.maxTotal);
    return p;
  }
  /* } fiche57 */
  /* porte58 { */
  // itération 58 (0.56.0) : la porte du nouveau monde se déverrouille en plusieurs temps (Royal Match : la porte se pose,
  // le cadenas tremble trois fois puis saute dans un éclat de lumière ; Candy Crush : la scène se dévoile élément par
  // élément, un toucher la termine). Durées en ms. Sons doux : jamais au-dessus de 0,04 (les 4 notes d'avant : 0,08).
  var GATEFX = {
    maxSubs: 4, maxWorlds: 6,
    drop: { at: 120, dur: 480 },
    knock: { n: 3, at: 700, gap: 280, dur: 220, amp: [6, 10, 15] },
    lock: { after: 120, dur: 420 },
    open: { after: 140, dur: 560, scale: 0.62 },
    burst: { rays: 10, sparks: 12, dist: [56, 96], dur: 720, stagger: 18, maxDelay: 200 },
    hop: { after: 200, dur: 700 },
    subs: { first: 260, gap: 200, dur: 380 },
    road: { after: 120, gap: 150, dur: 320 },
    skipMin: 250, maxTotal: 4200,
    sound: { knock: [293.66, 329.63, 369.99], knockDur: 0.09, knockVol: 0.028, click: 1318.51, clickDur: 0.08, clickVol: 0.02,
             open: [392, 587.33, 783.99], openDur: 0.5, openVol: 0.03, hiss: [500, 2400, 0.4, 0.018],
             subs: [392, 523.25, 659.25, 783.99], subDur: 0.22, subVol: 0.04, cur: 1046.5, curDur: 0.2, curVol: 0.015 }
  };
  function gateInt(v, lo, hi) { return typeof v === 'number' && Math.floor(v) === v && v >= lo && v <= hi; }
  /** gatePlan(sousMondes, monde, mondes) → { drop: { at, dur }, knocks: [{ i, at, dur, amp, dir }], lock: { at, dur },
   *  open: { at, dur, scale }, burst: { at, dur, rays: [{ a, delay }], sparks: [{ a, d, delay, dur }] }, hop: { at, dur },
   *  subs: [{ i, at, dur, note }], road: [{ i, at, dur, cur }], sounds: [{ f, at, d, v, type }], hiss: { f0, f1, at, d, v },
   *  skipMin, total } ou null si sousMondes n'est pas un entier 1..GATEFX.maxSubs, mondes un entier 1..GATEFX.maxWorlds
   *  ou monde un entier 0..mondes-1 (monde = rang du monde où l'on entre). */
  function gatePlan(nSubs, cur, nWorlds) {
    var X = GATEFX, S = X.sound, i;
    if (!gateInt(nSubs, 1, X.maxSubs) || !gateInt(nWorlds, 1, X.maxWorlds) || !gateInt(cur, 0, nWorlds - 1)) return null;
    var p = { drop: { at: X.drop.at, dur: X.drop.dur }, knocks: [], lock: null, open: null, burst: null, hop: null, subs: [], road: [], sounds: [], hiss: null, skipMin: X.skipMin, total: 0 };
    for (i = 0; i < X.knock.n; i++) {
      var at = X.knock.at + i * X.knock.gap;
      p.knocks.push({ i: i, at: at, dur: X.knock.dur, amp: X.knock.amp[i], dir: i % 2 ? -1 : 1 });
      p.sounds.push({ f: S.knock[i], at: at, d: S.knockDur, v: S.knockVol, type: 'triangle' });
    }
    var last = p.knocks[p.knocks.length - 1], lockAt = last.at + last.dur + X.lock.after, openAt = lockAt + X.open.after;
    p.lock = { at: lockAt, dur: X.lock.dur };
    p.sounds.push({ f: S.click, at: lockAt, d: S.clickDur, v: S.clickVol, type: 'sine' });
    p.open = { at: openAt, dur: X.open.dur, scale: X.open.scale };
    p.burst = { at: openAt, dur: X.burst.dur, rays: [], sparks: [] };
    for (i = 0; i < X.burst.rays; i++) p.burst.rays.push({ a: Math.round(i * 360 / X.burst.rays), delay: Math.min(X.burst.maxDelay, i * X.burst.stagger) });
    for (i = 0; i < X.burst.sparks; i++) p.burst.sparks.push({ a: Math.round(i * 360 / X.burst.sparks + (i % 3) * 7), d: X.burst.dist[i % 2], delay: Math.min(X.burst.maxDelay, i * X.burst.stagger), dur: X.burst.dur });
    for (i = 0; i < S.open.length; i++) p.sounds.push({ f: S.open[i], at: openAt + i * 40, d: S.openDur, v: S.openVol, type: 'sine' });
    p.hiss = { f0: S.hiss[0], f1: S.hiss[1], at: openAt, d: S.hiss[2], v: S.hiss[3] };
    p.hop = { at: openAt + X.hop.after, dur: X.hop.dur };
    for (i = 0; i < nSubs; i++) {
      var s = openAt + X.subs.first + i * X.subs.gap;
      p.subs.push({ i: i, at: s, dur: X.subs.dur, note: S.subs[i] });
      p.sounds.push({ f: S.subs[i], at: s, d: S.subDur, v: S.subVol, type: 'triangle' });
    }
    var roadAt = p.subs[nSubs - 1].at + X.road.after;
    for (i = 0; i < nWorlds; i++) {
      var r = roadAt + i * X.road.gap;
      p.road.push({ i: i, at: r, dur: X.road.dur, cur: i === cur });
      if (i === cur) p.sounds.push({ f: S.cur, at: r + Math.round(X.road.dur / 2), d: S.curDur, v: S.curVol, type: 'sine' });
    }
    var end = Math.max(p.burst.at + X.burst.maxDelay + X.burst.dur, p.hop.at + p.hop.dur, p.open.at + p.open.dur, p.hiss.at + Math.round(p.hiss.d * 1000),
      p.subs[nSubs - 1].at + X.subs.dur, p.road[nWorlds - 1].at + X.road.dur);
    for (i = 0; i < p.sounds.length; i++) end = Math.max(end, p.sounds[i].at + Math.round(p.sounds[i].d * 1000));
    p.total = end; // ≤ GATEFX.maxTotal pour 4 sous-mondes et 6 mondes
    return p;
  }
  /* } porte58 */
  /* accueil59 { */
  // itération 59 (0.57.0) : l'écran d'accueil entre en scène (Candy Crush : le logo arrive lettre par lettre en
  // rebondissant, le personnage saute dans le décor, le bouton « Jouer » s'allume en dernier ; Royal Match : écran
  // titre de moins de 2 s qu'un toucher termine). Durées en ms. Aucun son : pas de son avant le premier toucher.
  var SPLASHFX = {
    maxLetters: 16, maxPieces: 6, maxPick: 4,
    sun: { at: 0, dur: 700 },
    letters: { at: 60, stagger: 45, dur: 560, drop: 48, gold: 90, maxDelay: 640 },
    hero: { at: 220, dur: 700, drop: 120 },
    pieces: { at: 620, stagger: 85, dur: 420 },
    who: { at: 760, dur: 460, hop: 300, hopDur: 480 },
    pick: { at: 760, stagger: 90, dur: 420 },
    btn: { at: 940, dur: 480 },
    idle: { wave: 4200, step: 60 },
    skipMin: 200, maxTotal: 2000
  };
  function splInt(v, lo, hi) { return typeof v === 'number' && Math.floor(v) === v && v >= lo && v <= hi; }
  /** splashPlan(lettres, debutOr, pieces, avatars) → { sun: { at, dur }, letters: [{ i, at, dur, drop, gold }],
   *  hero: { at, dur, drop }, pieces: [{ i, at, dur }], who: { at, dur, hopAt, hopDur } | null, pick: [{ i, at, dur }],
   *  btn: { at, dur }, idle: { at, wave, step }, skipMin, total } ou null si lettres n'est pas un entier
   *  1..SPLASHFX.maxLetters, debutOr un entier 0..lettres, pieces 0..maxPieces ou avatars 0..maxPick.
   *  debutOr = rang de la 1re lettre dorée (« Crash ») ; avatars = 0 → badge du joueur, sinon choix des avatars. */
  function splashPlan(nL, gold, nP, nPick) {
    var X = SPLASHFX, i;
    if (!splInt(nL, 1, X.maxLetters) || !splInt(gold, 0, nL) || !splInt(nP, 0, X.maxPieces) || !splInt(nPick, 0, X.maxPick)) return null;
    var p = { sun: { at: X.sun.at, dur: X.sun.dur }, letters: [], hero: { at: X.hero.at, dur: X.hero.dur, drop: X.hero.drop },
      pieces: [], who: null, pick: [], btn: { at: X.btn.at, dur: X.btn.dur }, idle: null, skipMin: X.skipMin, total: 0 };
    for (i = 0; i < nL; i++) {
      var g = i >= gold;
      p.letters.push({ i: i, at: X.letters.at + Math.min(X.letters.maxDelay, i * X.letters.stagger) + (g ? X.letters.gold : 0), dur: X.letters.dur, drop: X.letters.drop, gold: g });
    }
    for (i = 0; i < nP; i++) p.pieces.push({ i: i, at: X.pieces.at + i * X.pieces.stagger, dur: X.pieces.dur });
    if (nPick) for (i = 0; i < nPick; i++) p.pick.push({ i: i, at: X.pick.at + i * X.pick.stagger, dur: X.pick.dur });
    else p.who = { at: X.who.at, dur: X.who.dur, hopAt: X.who.at + X.who.hop, hopDur: X.who.hopDur };
    var end = Math.max(p.sun.at + p.sun.dur, p.hero.at + p.hero.dur, p.btn.at + p.btn.dur);
    for (i = 0; i < nL; i++) end = Math.max(end, p.letters[i].at + p.letters[i].dur);
    for (i = 0; i < nP; i++) end = Math.max(end, p.pieces[i].at + p.pieces[i].dur);
    for (i = 0; i < nPick; i++) end = Math.max(end, p.pick[i].at + p.pick[i].dur);
    if (p.who) end = Math.max(end, p.who.at + p.who.dur, p.who.hopAt + p.who.hopDur);
    p.total = end; // ≤ SPLASHFX.maxTotal
    p.idle = { at: end, wave: X.idle.wave, step: X.idle.step };
    return p;
  }
  /* } accueil59 */
  return { FAMILIES: FAMILIES, FAMILY: FAMILY, BASE: BASE, PENTA: PENTA, SPECIAL: SPECIAL, MAX_SPARKS: MAX_SPARKS,
    MAX_SOUNDS: MAX_SOUNDS, family: family, note: note, special: special, plan: plan, FALL: FALL, EASE: EASE, LAND: LAND, easeTime: easeTime, fall: fall,
    INTRO: INTRO, intro: intro, SHUF: SHUF, shufflePlan: shufflePlan, COLLECT: COLLECT, collectPlan: collectPlan,
    BEAM: BEAM, beams: beams, LOW: LOW, lowMoves: lowMoves, COMBO: COMBO, comboKind: comboKind, comboPlan: comboPlan, HINT: HINT, hintPlan: hintPlan, hintPick: hintPick, FINALE: FINALE, finaleNote: finaleNote, finaleTrim: finaleTrim, finaleSparks: finaleSparks, rainPlan: rainPlan, TRANS: TRANS, curtainKind: curtainKind, curtainPlan: curtainPlan, GCARD: GCARD, goalCardPlan: goalCardPlan, STARS: STARS, starCount: starCount, meterPct: meterPct, starsNew: starsNew, starPlan: starPlan, WIN: WIN, winPlan: winPlan, winValue: winValue, TRAIL: TRAIL, trailEase: trailEase, trailPlan: trailPlan, FAIL: FAIL, failFocus: failFocus, failPlan: failPlan, CHESTFX: CHESTFX, chestPlan: chestPlan, SHEET: SHEET, sheetPlan: sheetPlan, GATEFX: GATEFX, gatePlan: gatePlan, SPLASHFX: SPLASHFX, splashPlan: splashPlan, VERSION: '0.57.0' };
});
