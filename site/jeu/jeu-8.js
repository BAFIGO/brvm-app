
/*
 * Bim Bim Crash — effets de matière (itération 39, 0.39.0).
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
  return { FAMILIES: FAMILIES, FAMILY: FAMILY, BASE: BASE, PENTA: PENTA, SPECIAL: SPECIAL, MAX_SPARKS: MAX_SPARKS,
    MAX_SOUNDS: MAX_SOUNDS, family: family, note: note, special: special, plan: plan, VERSION: '0.39.0' };
});
