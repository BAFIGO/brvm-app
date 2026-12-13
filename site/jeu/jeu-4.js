
/*
 * Bim Bim Crash — illustrations des pièces sans image de maquette (itération 4).
 * Remplacent les émojis provisoires : un émoji change d'aspect d'un téléphone à l'autre (et manque sur
 * certains vieux Android) ; ces dessins sont identiques partout, légers (≈ 1 Ko) et fixes (animés par CSS).
 * Style des illustrations de la maquette : objet seul, couleurs franches, reflet en haut, ombre en bas.
 * Sécurité : SVG statiques écrits dans ce fichier, sans script ni lien externe ; affichés via <img>
 * (un SVG chargé par <img> ne peut exécuter aucun script). Aucune donnée extérieure n'y entre.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else { root.BimCrash = root.BimCrash || {}; root.BimCrash.pictos = factory(); }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // dégradé vertical clair -> foncé (relief) ; id unique par pièce pour éviter les collisions
  function lg(id, a, b) { return '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient>'; }
  function rg(id, a, b) { return '<radialGradient id="' + id + '" cx=".38" cy=".3" r=".75"><stop offset="0" stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></radialGradient>'; }
  var SH = '<ellipse cx="32" cy="58.5" rx="19" ry="3.2" fill="#000" opacity=".18"/>';           // ombre au sol
  var HL = function (x, y, w, h, r) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + (r || h / 2) + '" fill="#fff" opacity=".45"/>'; };
  var K = 'stroke="#1E2457" stroke-opacity=".28" stroke-width="1.4"';                          // contour doux

  var D = {
    // Santé : gélule rouge et blanche
    sante: [lg('a', '#FF8A80', '#D63A3A') + lg('b', '#FFFFFF', '#D9DEE8'),
      SH + '<g transform="rotate(-38 32 32)"><rect x="6" y="19" width="52" height="26" rx="13" fill="url(#b)" ' + K + '/>' +
      '<path d="M32 19h13a13 13 0 0 1 0 26H32z" fill="url(#a)"/>' + HL(11, 23, 40, 5) + '</g>'],
    // École : sac à dos orange
    ecole: [lg('a', '#FFB347', '#E07B12') + lg('b', '#FFD08A', '#F29A2E'),
      SH + '<path d="M24 14a8 8 0 0 1 16 0v3h-4v-3a4 4 0 0 0-8 0v3h-4z" fill="#B85E0A"/>' +
      '<rect x="14" y="16" width="36" height="40" rx="12" fill="url(#a)" ' + K + '/>' +
      '<rect x="20" y="36" width="24" height="16" rx="6" fill="url(#b)" ' + K + '/><rect x="29" y="39" width="6" height="3" rx="1.5" fill="#8A4508"/>' + HL(19, 20, 18, 5)],
    // Fête, cérémonie : djembé
    fete: [lg('a', '#C9783F', '#7E3F17') + lg('b', '#FFF3DC', '#EAD3A8'),
      SH + '<path d="M11 17h42l-11 21 5 18H17l5-18z" fill="url(#a)" ' + K + '/>' +
      '<path d="M14 22h36M20 28l22 18M44 28L20 46" stroke="#F6C35A" stroke-width="2.6" fill="none"/>' +
      '<ellipse cx="32" cy="16" rx="21" ry="7" fill="url(#b)" ' + K + '/>' + HL(19, 12, 18, 3.5)],
    // Crédit : carte bancaire
    credit: [lg('a', '#6F8BB8', '#33507F'),
      SH + '<rect x="9" y="17" width="46" height="32" rx="6" fill="url(#a)" ' + K + '/>' +
      '<rect x="9" y="23" width="46" height="6" fill="#1D2E4F"/><rect x="15" y="34" width="10" height="8" rx="2" fill="#F6C35A"/>' +
      '<rect x="30" y="38" width="18" height="3" rx="1.5" fill="#fff" opacity=".7"/>' + HL(13, 19, 30, 3)],
    // Salaire : mallette
    salaire: [lg('a', '#A8774E', '#6B4325'),
      SH + '<path d="M25 20v-4a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v4h-3v-3h-8v3z" fill="#4E2E16"/>' +
      '<rect x="10" y="20" width="44" height="34" rx="7" fill="url(#a)" ' + K + '/>' +
      '<rect x="10" y="32" width="44" height="3" fill="#4E2E16" opacity=".6"/><rect x="28" y="29" width="8" height="9" rx="2" fill="#F6C35A"/>' + HL(14, 23, 26, 4)],
    // Recette du jour : panier tressé de fruits
    recette: [lg('a', '#E8B962', '#B07A22'),
      SH + '<circle cx="24" cy="26" r="7" fill="#F2542D"/><circle cx="35" cy="23" r="7" fill="#FFC53D"/><circle cx="42" cy="29" r="6" fill="#5DBB46"/>' +
      '<path d="M10 30h44l-6 24H16z" fill="url(#a)" ' + K + '/>' +
      '<path d="M13 37h38M15 44h34M17 51h30" stroke="#8A5A12" stroke-width="1.8" opacity=".6"/>' + HL(14, 32, 30, 3)],
    // Argent reçu : téléphone avec flèche entrante
    recu: [lg('a', '#5BC0F0', '#1B78B8'),
      SH + '<rect x="19" y="7" width="26" height="48" rx="6" fill="url(#a)" ' + K + '/><rect x="22" y="13" width="20" height="34" rx="2.5" fill="#EAF7FF"/>' +
      '<path d="M32 18v17m-7-7l7 7 7-7" stroke="#2E9E6B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
      '<rect x="26" y="39" width="12" height="4" rx="2" fill="#2E9E6B"/><circle cx="32" cy="51" r="1.8" fill="#EAF7FF"/>' + HL(22, 9, 12, 2)],
    // Besoins : maison au toit rouge (l'essentiel)
    besoins: [lg('a', '#FF7A59', '#C9381B') + lg('b', '#FFF1DD', '#E9CFA9'),
      SH + '<rect x="15" y="30" width="34" height="26" rx="3" fill="url(#b)" ' + K + '/>' +
      '<path d="M8 32L32 11l24 21z" fill="url(#a)" ' + K + ' stroke-linejoin="round"/>' +
      '<rect x="27" y="40" width="10" height="16" rx="2" fill="#8A4A1E"/>' + HL(20, 22, 16, 3)],
    // Envies : cadeau rose
    envies: [lg('a', '#FF8FC4', '#D9408A') + lg('b', '#FFD95A', '#E8A50E'),
      SH + '<rect x="12" y="28" width="40" height="28" rx="5" fill="url(#a)" ' + K + '/><rect x="9" y="21" width="46" height="10" rx="4" fill="url(#a)" ' + K + '/>' +
      '<rect x="28" y="21" width="8" height="35" fill="url(#b)"/>' +
      '<path d="M32 21c-4-9-15-9-12-2 2 3 8 2 12 2zm0 0c4-9 15-9 12-2-2 3-8 2-12 2z" fill="url(#b)" ' + K + '/>' + HL(13, 23, 12, 3)],
    // Épargne : jarre (canari) avec pièces
    jarre: [rg('a', '#E39A63', '#A4552A'),
      SH + '<path d="M22 12h20v5c9 4 13 12 13 21 0 11-10 18-23 18S9 49 9 38c0-9 4-17 13-21z" fill="url(#a)" ' + K + '/>' +
      '<ellipse cx="32" cy="12" rx="11" ry="3.5" fill="#6E3518"/><circle cx="29" cy="10" r="3.4" fill="#FFC53D" stroke="#B9821B"/><circle cx="35" cy="9" r="3.4" fill="#FFD95A" stroke="#B9821B"/>' +
      '<path d="M14 34c10 4 26 4 36 0" stroke="#F6D2A8" stroke-width="2" fill="none" opacity=".8"/>' + HL(16, 22, 9, 14, 4.5)],
    // Coffre de sécurité
    coffre: [lg('a', '#4FC08D', '#1F7A52'),
      SH + '<rect x="10" y="12" width="44" height="42" rx="7" fill="url(#a)" ' + K + '/><rect x="15" y="17" width="34" height="32" rx="4" fill="#2A9466" stroke="#145A3B" stroke-opacity=".5"/>' +
      '<circle cx="32" cy="33" r="9" fill="#E9F7EF" stroke="#145A3B" stroke-width="2"/><path d="M32 26v7l5 3" stroke="#145A3B" stroke-width="2.4" stroke-linecap="round" fill="none"/>' +
      '<rect x="14" y="54" width="8" height="4" rx="1" fill="#145A3B"/><rect x="42" y="54" width="8" height="4" rx="1" fill="#145A3B"/>' + HL(14, 14, 24, 3)],
    // Mois : calendrier
    calendrier: [lg('a', '#5A62C9', '#252B6B'),
      SH + '<rect x="11" y="13" width="42" height="42" rx="7" fill="#FFFFFF" ' + K + '/><path d="M11 20a7 7 0 0 1 7-7h28a7 7 0 0 1 7 7v6H11z" fill="url(#a)"/>' +
      '<rect x="20" y="8" width="4" height="10" rx="2" fill="#1E2457"/><rect x="40" y="8" width="4" height="10" rx="2" fill="#1E2457"/>' +
      '<g fill="#C6CBEA"><rect x="17" y="31" width="7" height="6" rx="1.5"/><rect x="28" y="31" width="7" height="6" rx="1.5"/><rect x="39" y="31" width="7" height="6" rx="1.5"/><rect x="17" y="42" width="7" height="6" rx="1.5"/><rect x="28" y="42" width="7" height="6" rx="1.5"/></g>' +
      '<rect x="39" y="42" width="7" height="6" rx="1.5" fill="#F69E23"/>' + HL(15, 15, 20, 3)],
    // Imprévus : bouclier
    bouclier: [lg('a', '#6FB6F2', '#1F5FA8'),
      SH + '<path d="M32 7l20 7v15c0 13-9 23-20 27C21 52 12 42 12 29V14z" fill="url(#a)" ' + K + '/>' +
      '<path d="M32 12l15 5v12c0 10-7 18-15 21z" fill="#fff" opacity=".18"/>' +
      '<path d="M23 31l6 6 12-13" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' + HL(18, 15, 10, 3)],
    // Rentrée : pile de cahiers
    cartable: [lg('a', '#F25F5C', '#B8322F') + lg('b', '#4FB8F5', '#1F78B8') + lg('c', '#FFC53D', '#D99211'),
      SH + '<rect x="11" y="43" width="42" height="12" rx="3" fill="url(#a)" ' + K + '/><rect x="14" y="31" width="38" height="12" rx="3" fill="url(#b)" ' + K + '/>' +
      '<rect x="10" y="19" width="40" height="12" rx="3" fill="url(#c)" ' + K + '/>' +
      '<g fill="#FFF8EC"><rect x="47" y="45" width="4" height="8"/><rect x="16" y="33" width="4" height="8"/><rect x="45" y="21" width="3" height="8"/></g>' + HL(13, 21, 22, 2.5)],
    // Cercle d'épargne : trois amis autour d'une jarre commune
    cercle: [lg('a', '#F69E23', '#C46A0A') + lg('b', '#2E9E6B', '#1B6B47') + lg('c', '#7A5AE0', '#4E35A8'),
      SH + '<circle cx="32" cy="34" r="18" fill="none" stroke="#E8B962" stroke-width="3" stroke-dasharray="4 3"/>' +
      '<circle cx="32" cy="12" r="6" fill="#8A4A1E"/><path d="M22 30a10 10 0 0 1 20 0z" fill="url(#a)"/>' +
      '<circle cx="15" cy="38" r="6" fill="#5C2F12"/><path d="M5 56a10 10 0 0 1 20 0z" fill="url(#b)"/>' +
      '<circle cx="49" cy="38" r="6" fill="#A0622E"/><path d="M39 56a10 10 0 0 1 20 0z" fill="url(#c)"/>' +
      '<circle cx="32" cy="40" r="5" fill="#FFC53D" stroke="#B9821B"/>'],
    // Graine : graine qui germe dans sa motte
    graine: [rg('a', '#B07A48', '#6B4325') + lg('b', '#8FE07A', '#3E9E33'),
      SH + '<ellipse cx="32" cy="46" rx="20" ry="11" fill="url(#a)" ' + K + '/>' +
      '<path d="M32 44V27" stroke="#3E9E33" stroke-width="3.5" stroke-linecap="round"/>' +
      '<path d="M32 30c-2-9-11-12-16-9 2 7 9 10 16 9z" fill="url(#b)" ' + K + '/><path d="M32 27c3-8 11-10 15-7-2 6-8 8-15 7z" fill="url(#b)" ' + K + '/>' +
      '<ellipse cx="32" cy="45" rx="6" ry="4" fill="#F1D9A8"/>' + HL(18, 40, 8, 3)],
    // Arbre : baobab touffu
    arbre: [rg('a', '#7FD35E', '#2E8B2E') + lg('b', '#A8774E', '#6B4325'),
      SH + '<path d="M27 56c2-8 2-16 1-24h8c-1 8-1 16 1 24z" fill="url(#b)" ' + K + '/>' +
      '<circle cx="21" cy="26" r="12" fill="url(#a)"/><circle cx="43" cy="26" r="12" fill="url(#a)"/><circle cx="32" cy="17" r="13" fill="url(#a)" ' + K + '/>' +
      '<circle cx="32" cy="30" r="10" fill="url(#a)"/>' + HL(24, 9, 10, 4)],
    // Temps : sablier
    sablier: [lg('a', '#A8774E', '#6B4325'),
      SH + '<path d="M19 12h26c0 10-9 14-9 20s9 10 9 20H19c0-10 9-14 9-20s-9-10-9-20z" fill="#DDF1FF" stroke="#7FA6C4" stroke-width="1.4"/>' +
      '<path d="M23 16h18c-1 5-6 8-9 10-3-2-8-5-9-10z" fill="#FFC53D"/><path d="M32 34c-4 3-9 8-9 14h18c0-6-5-11-9-14z" fill="#FFC53D"/>' +
      '<rect x="15" y="7" width="34" height="6" rx="3" fill="url(#a)" ' + K + '/><rect x="15" y="51" width="34" height="6" rx="3" fill="url(#a)" ' + K + '/>' + HL(22, 14, 3, 12, 1.5)],
    // Hausse des prix : chariot et flèche rouge
    prix: [lg('a', '#FF6B5B', '#C42A1C'),
      SH + '<path d="M8 20h7l6 24h26l5-17H18" stroke="#3E4A7A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" fill="#E7EBF7"/>' +
      '<circle cx="24" cy="51" r="4" fill="#3E4A7A"/><circle cx="44" cy="51" r="4" fill="#3E4A7A"/>' +
      '<path d="M36 36V12m-8 8l8-8 8 8" stroke="url(#a)" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'],
    // Action : tableau avec courbe montante
    action: [lg('a', '#4F8EF0', '#1F4FA8'),
      SH + '<rect x="9" y="12" width="46" height="40" rx="7" fill="url(#a)" ' + K + '/>' +
      '<path d="M15 44l10-10 7 6 15-17" stroke="#7CF0A0" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' +
      '<path d="M40 22h8v8" stroke="#7CF0A0" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' + HL(13, 14, 24, 3)],
    // Obligation : parchemin scellé
    obligation: [lg('a', '#FFF3D6', '#E3CC98') + rg('b', '#F2574A', '#A8221A'),
      SH + '<rect x="14" y="12" width="36" height="40" rx="3" fill="url(#a)" ' + K + '/>' +
      '<rect x="10" y="8" width="44" height="8" rx="4" fill="#D9B870" ' + K + '/><rect x="10" y="48" width="44" height="8" rx="4" fill="#D9B870" ' + K + '/>' +
      '<g stroke="#9C7A3A" stroke-width="2" stroke-linecap="round"><path d="M20 24h24M20 30h24M20 36h14"/></g>' +
      '<circle cx="42" cy="41" r="6" fill="url(#b)"/>' + HL(13, 9, 22, 2.5)],
    // OPCVM : camembert (un panier de plusieurs titres)
    opcvm: [lg('a', '#9B7BF0', '#5A3CC0'),
      SH + '<circle cx="32" cy="33" r="21" fill="url(#a)" ' + K + '/>' +
      '<path d="M32 33V12a21 21 0 0 1 20 15z" fill="#FFC53D"/><path d="M32 33l20-6a21 21 0 0 1-10 24z" fill="#4FC0B0"/>' +
      '<circle cx="32" cy="33" r="7" fill="#fff" opacity=".9"/>' + HL(17, 20, 10, 4)],
    // SGI : bâtiment à colonnes
    sgi: [lg('a', '#5A62C9', '#252B6B') + lg('b', '#FFFFFF', '#D3D8E8'),
      SH + '<path d="M8 22L32 9l24 13z" fill="url(#a)" ' + K + ' stroke-linejoin="round"/><rect x="10" y="22" width="44" height="5" fill="#C6CBEA"/>' +
      '<g fill="url(#b)" stroke="#1E2457" stroke-opacity=".25"><rect x="13" y="27" width="6" height="21"/><rect x="24" y="27" width="6" height="21"/><rect x="35" y="27" width="6" height="21"/><rect x="46" y="27" width="6" height="21"/></g>' +
      '<rect x="8" y="48" width="48" height="7" rx="2" fill="url(#a)"/><circle cx="32" cy="17" r="2.6" fill="#F69E23"/>'],
    // Dividende : pile de pièces d'or
    dividende: [lg('a', '#FFE07A', '#E0A112'),
      SH + '<g ' + K + '><ellipse cx="26" cy="50" rx="15" ry="5" fill="#C98A0E"/><rect x="11" y="42" width="30" height="8" fill="url(#a)"/><ellipse cx="26" cy="42" rx="15" ry="5" fill="#FFE07A"/>' +
      '<rect x="11" y="34" width="30" height="8" fill="url(#a)"/><ellipse cx="26" cy="34" rx="15" ry="5" fill="#FFE07A"/>' +
      '<rect x="11" y="26" width="30" height="8" fill="url(#a)"/><ellipse cx="26" cy="26" rx="15" ry="5" fill="#FFEB9E"/></g>' +
      '<circle cx="45" cy="25" r="11" fill="url(#a)" ' + K + '/><text x="45" y="30" font-family="Arial,sans-serif" font-weight="700" font-size="13" fill="#A86E06" text-anchor="middle">F</text>' + HL(16, 24, 10, 2.5)],
    // Cap : boussole
    boussole: [rg('a', '#7FE0E0', '#1F8C94'),
      SH + '<circle cx="32" cy="32" r="22" fill="url(#a)" ' + K + '/><circle cx="32" cy="32" r="16" fill="#F4FBFB"/>' +
      '<path d="M32 18l5 14h-10z" fill="#E0453A"/><path d="M32 46l5-14h-10z" fill="#3E4A7A"/><circle cx="32" cy="32" r="2.6" fill="#1E2457"/>' + HL(18, 15, 12, 4)]
  };

  var SVG = {};
  Object.keys(D).forEach(function (k) {
    // ids préfixés par la pièce : plusieurs SVG dans la même page ne se gênent pas
    var defs = D[k][0].replace(/id="(\w)"/g, 'id="' + k + '$1"');
    var body = D[k][1].replace(/url\(#(\w)\)/g, 'url(#' + k + '$1)');
    SVG[k] = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="4 5 56 56"><defs>' + defs + '</defs>' + body + '</svg>';
  });
  /** Adresse data: d'une pièce (pour <img src>), ou null si la pièce n'a pas de dessin. */
  function uri(key) { return SVG[key] ? 'data:image/svg+xml,' + encodeURIComponent(SVG[key]) : null; }
  return { SVG: SVG, uri: uri, keys: Object.keys(SVG) };
});

