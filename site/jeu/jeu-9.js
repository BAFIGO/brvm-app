
{
const core = BimCrash.core, P = BimCrash.parcours, PR = BimCrash.progress, PIC = BimCrash.pictos, FX = BimCrash.effets || null;
const ASSET = (n) => (window.BIM_ASSETS && BIM_ASSETS[n]) || ('../../assets/' + n + '.webp');
const $ = (id) => document.getElementById(id);
const KEY = 'bimcrash.v1';
const now = () => Date.now();
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------- état sauvegardé (navigateur du joueur ; synchronisation Supabase : itération suivante) ----------
let S;
try { S = PR.sanitize(JSON.parse(localStorage.getItem(KEY) || 'null'), now()); } catch (e) { S = PR.fresh(now()); }
// itération 8 : réglages lus champ par champ (aucune autre clé gardée) ; vibration désactivable comme dans les réglages des jeux du genre
let settings = { sound: true, vib: true, fs: false };
try { settings.fs = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches); } catch (e) {}
try { const r = JSON.parse(localStorage.getItem(KEY + '.reglages') || '{}') || {}; settings.sound = r.sound !== false; settings.vib = r.vib !== false; if (typeof r.fs === 'boolean') settings.fs = r.fs; } catch (e) {}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); localStorage.setItem(KEY + '.reglages', JSON.stringify({ sound: !!settings.sound, vib: !!settings.vib, fs: !!settings.fs })); } catch (e) {}
}
// L'appli Bafi Finance (brvm-app) peut écouter ces événements pour synchroniser la progression.
// Sécurité (itération 2) : on n'envoie qu'à une page parente dont l'origine est connue, jamais à '*'.
const PARENT_ORIGINS = ['https://bafifinance.com', 'https://www.bafifinance.com', 'https://stagingbafifinance.com', 'https://www.stagingbafifinance.com']; // localhost : construction dev uniquement
function parentOrigin() {
  try {
    if (window.parent === window) return null;
    const o = (location.ancestorOrigins && location.ancestorOrigins[0]) || (document.referrer ? new URL(document.referrer).origin : '');
    return PARENT_ORIGINS.indexOf(o) >= 0 ? o : null;
  } catch (e) { return null; }
}
function emit(type, data) {
  const o = parentOrigin();
  if (!o) return;
  try { window.parent.postMessage(Object.assign({ source: 'bim-crash', type: type }, data), o); } catch (e) {}
}

// ---------- 5 sens : son (WebAudio, aucun fichier) et vibration ----------
let ac = null, master = null, noiseBuf = null, lastNat = 0;
// itération 39 : une sortie commune avec limiteur (plusieurs sons à la fois ne saturent pas), réveil du son sur iPhone
function audio() {
  ac = ac || new (window.AudioContext || window.webkitAudioContext)();
  if (ac.state === 'suspended' && ac.resume) ac.resume().catch(() => {});
  if (!master) {
    master = ac.createGain(); master.gain.value = 0.9;
    const lim = ac.createDynamicsCompressor ? ac.createDynamicsCompressor() : null;
    if (lim) { lim.threshold.value = -14; lim.ratio.value = 12; master.connect(lim); lim.connect(ac.destination); } else master.connect(ac.destination);
  }
  return ac;
}
function tone(f, d, type, vol, at, bend) {
  if (!settings.sound) return;
  try {
    const a = audio(), t0 = a.currentTime + (at || 0);
    const o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
    if (bend && bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, t0 + d);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + d + 0.02);
  } catch (e) {}
}
// souffle filtré (papier, tissu, billet qui file) : un seul tampon de bruit, créé une fois
function hiss(f0, f1, d, vol, at) {
  if (!settings.sound) return;
  try {
    const a = audio(), t0 = a.currentTime + (at || 0);
    if (!noiseBuf) { noiseBuf = a.createBuffer(1, Math.floor(a.sampleRate * 0.4), a.sampleRate); const ch = noiseBuf.getChannelData(0); let x = 7; for (let i = 0; i < ch.length; i++) { x = (x * 16807) % 2147483647; ch[i] = x / 1073741823.5 - 1; } }
    const s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noiseBuf; bp.type = 'bandpass'; bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(f0, t0); bp.frequency.exponentialRampToValueAtTime(f1, t0 + d);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    s.connect(bp); bp.connect(g); g.connect(master);
    s.start(t0); s.stop(t0 + d + 0.02);
  } catch (e) {}
}
const buzz = (ms) => { if (!settings.vib) return; try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
const sfx = {
  match: (combo) => { tone(440 * Math.pow(1.122, Math.min(combo, 8)), 0.14, 'triangle'); buzz(12); },
  special: () => { tone(660, 0.12, 'square', 0.05); setTimeout(() => tone(990, 0.18, 'triangle'), 90); buzz(30); },
  bad: () => { tone(160, 0.15, 'sawtooth', 0.04); buzz([20, 30, 20]); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle'), i * 140)),
  lose: () => [392, 349].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.05), i * 220)), // itération 12 : plus doux
  // itération 39 : chaque famille de pièces a son timbre ; la note monte avec la cascade (gamme pentatonique)
  nature: (fp, combo) => {
    if (!FX || !fp || !fp.sounds.length) { sfx.match(combo); return; }
    buzz(12);
    const t = Date.now(); if (t - lastNat < 45) return; lastNat = t; // pas d'empilement de sons sur un même instant
    fp.sounds.forEach((s, k) => {
      const at = k * 0.03;
      s.harm.forEach((h, i) => tone(s.f * h, s.dur * (i ? 0.7 : 1), i ? 'sine' : s.wave, s.vol / (i + 1), at, s.bend));
      if (s.noise) hiss(s.f * 2, s.f * 4, s.dur, s.vol * s.noise, at);
    });
  },
  // itération 40 : un « toc » très doux quand les premières pièces touchent le fond
  land: (fl) => { if (!FX || !FX.LAND || !fl || !fl.count || finRun) return; const x = FX.LAND; tone(x.f, x.dur, 'sine', x.vol, fl.first / 1000, x.bend); },
  // itération 41 : mélange = souffle qui monte, puis redescend quand les pièces repartent, et un petit carillon
  shuffle: (pl) => {
    if (!FX || !FX.SHUF || !pl || !pl.count || finRun) return;
    const s = FX.SHUF.sound, at = (pl.gather + FX.SHUF.hold) / 1000;
    hiss(s.up[0], s.up[1], s.up[2], s.vol, 0); hiss(s.down[0], s.down[1], s.down[2], s.vol, at);
    tone(s.chime[0], s.chime[1], 'sine', s.chime[2], at); tone(s.chime[0] * 1.5, s.chime[1], 'sine', s.chime[2] * 0.8, at + 0.08);
  },
  // itération 42 : « tic » doux à l'arrivée d'une pièce sur l'objectif, accord de trois notes quand il est atteint
  goalTick: (f) => { if (!FX || !FX.COLLECT || !(f > 0) || finRun) return; const x = FX.COLLECT.tick; tone(f, x.dur, 'sine', x.vol); },
  // itération 51 : deux notes douces quand la carte « Objectif » apparaît, un « tic » qui monte à chaque pastille posée
  goalCard: () => { if (!FX || !FX.GCARD || finRun) return; const s = FX.GCARD.sound; s.open.forEach(([f, d, at]) => tone(f, d, 'sine', s.vol, at)); },
  goalCardLand: (f) => { if (!FX || !FX.GCARD || !(f > 0) || finRun) return; const s = FX.GCARD.sound; tone(f, s.landDur, 'sine', s.landVol); },
  // itération 52 : une note douce par étoile atteinte (si bémol, ré, fa), la 3e ajoute l'octave
  star: (pl) => { if (!FX || !FX.STARS || !pl || !Array.isArray(pl.notes) || (finRun && finSkip)) return; pl.notes.forEach(([f, d, at, v]) => tone(f, d, 'sine', v, at)); buzz(15); },
  goalDone: () => { if (!FX || !FX.COLLECT || finRun) return; const x = FX.COLLECT.done; x.notes.forEach(([f, d, at]) => tone(f, d, 'sine', x.vol, at)); buzz(18); },
  // itération 43 : souffle qui file le long du trait du billet ; deux notes cristallines pour les rayons du cauri d'or
  beam: (bm) => {
    if (!FX || !FX.BEAM || !bm || !bm.count || finRun) return;
    const s = FX.BEAM.sound;
    if (bm.lines.length) hiss(s.sweep[0], s.sweep[1], s.sweep[2], s.vol, 0);
    if (bm.rays.length) s.ray.forEach(([f, d, at]) => tone(f, d, 'sine', s.rayVol, at));
  },
  // itération 49 : fête de fin, une note qui monte à chaque vague ; accord du gros lot
  fin: (i) => { if (!FX || !FX.FINALE || !finRun || finSkip) return; const x = FX.FINALE, f = FX.finaleNote(i); tone(f, x.noteDur, 'sine', x.vol); tone(f / 2, x.noteDur, 'triangle', x.vol * 0.5); },
  jackpot: () => { if (!FX || !FX.FINALE || finSkip) return; const x = FX.FINALE; x.jackpot.forEach(([f, d, at]) => tone(f, d, 'sine', x.jackVol, at)); hiss(1800, 500, 0.4, 0.06, 0); buzz(30); },
  // itération 43 : derniers coups, deux notes douces qui descendent
  low: () => { if (!FX || !FX.LOW || finRun) return; const x = FX.LOW; x.notes.forEach(([f, d, at]) => tone(f, d, 'sine', x.vol, at)); buzz(20); },
  // itération 44 : combinaison de pièces spéciales, arpège qui monte et souffle ; grave sourd si le cauri d'or en est
  combo: (cp) => {
    if (!FX || !FX.COMBO || !cp || !cp.kind || finRun) return;
    const s = FX.COMBO.sound;
    s.notes.forEach(([f, d, at]) => tone(f, d, 'sine', s.vol, at));
    hiss(s.sweep[0], s.sweep[1], s.sweep[2], s.sweepVol, 0);
    if (cp.shake && cp.shake.px >= 4) tone(s.thump[0], s.thump[1], 'sine', s.thumpVol, 0, 0.6);
    buzz(cp.shake && cp.shake.px >= 5 ? 45 : 30);
  },
  spec: (k) => {
    const x = FX && FX.special(k); if (!x) { sfx.special(); return; }
    x.notes.forEach(([f, d, at]) => tone(f, d, x.wave, x.wave === 'square' ? 0.04 : 0.07, at));
    if (x.sweep) hiss(x.sweep[0], x.sweep[1], x.sweep[2], 0.09, 0);
    buzz(k === 'cadenas' ? 15 : 30);
  }
};
// itération 39 : éclats de la couleur et de la forme de la matière (aucune image, CSS seulement ; coupés si animations réduites)
const SHARDS = ['disc', 'rect', 'chip', 'leaf', 'dot', 'spark', 'star'];
function sparks(list) {
  if (!list || !list.length || RM() || (finRun && finSkip)) return; // itération 49 : éclats réduits pendant la fête
  const b = $('board'); if (!b || b.querySelectorAll('.spk').length > FX.MAX_SPARKS * 2) return;
  list.forEach((s) => {
    if (SHARDS.indexOf(s.shard) < 0 || !/^#[0-9A-F]{6}$/i.test(s.color)) return;
    const d = document.createElement('i'), x = (s.c + .5) * cs, y = (s.r + .5) * cs;
    d.className = 'spk s-' + s.shard; d.setAttribute('aria-hidden', 'true');
    d.style.setProperty('--col', s.color);
    d.style.setProperty('--x', x + 'px'); d.style.setProperty('--y', y + 'px');
    d.style.setProperty('--x2', (x + s.dx * cs) + 'px'); d.style.setProperty('--y2', (y + s.dy * cs) + 'px');
    b.appendChild(d); setTimeout(() => d.remove(), 650);
  });
}

// ---------- pièces ----------
function pieceHTML(key) {
  const p = P.PIECES[key];
  if (p.img) return '<img src="' + ASSET(p.img) + '" alt="">';
  // itération 4 : dessin SVG fixe (identique sur tous les téléphones) ; l'émoji ne sert plus que de secours
  const u = PIC && PIC.uri(key); if (u) return '<img src="' + u + '" alt="">';
  return '<span class="tile" style="background:' + p.bg + ';width:100%;height:100%;display:grid;place-items:center;border-radius:28%">' + p.ico + '</span>';
}
// itération 28 : dessin du cadenas (SVG statique écrit ici, affiché en <img> ou en fond : aucun script possible)
const CADENAS_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<g stroke-linecap="round" opacity=".92"><path d="M6 6L58 58M58 6L6 58" stroke="#5B3A1A" stroke-width="9"/><path d="M6 6L58 58M58 6L6 58" stroke="#B9824A" stroke-width="5" stroke-dasharray="7 4"/></g>' +
  '<path d="M24 34v-7a8 8 0 0 1 16 0v7" fill="none" stroke="#7A4E12" stroke-width="5"/>' +
  '<rect x="18" y="32" width="28" height="22" rx="5" fill="#F6C35A" stroke="#7A4E12" stroke-width="2.4"/>' +
  '<rect x="21" y="35" width="11" height="3" rx="1.5" fill="#fff" opacity=".6"/><circle cx="32" cy="42" r="3.2" fill="#7A4E12"/><rect x="30.6" y="43" width="2.8" height="7" rx="1.4" fill="#7A4E12"/></svg>');
// itération 31 : cadenas double (même cadenas, chaînes doublées, corps orangé et pastille « 2 ») : SVG statique, aucun script
const CADENAS2_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<g stroke-linecap="round" opacity=".95"><path d="M4 10L54 60M10 4L60 54M54 4L4 54M60 10L10 60" stroke="#4A2A10" stroke-width="7"/><path d="M4 10L54 60M10 4L60 54M54 4L4 54M60 10L10 60" stroke="#B9824A" stroke-width="3.6" stroke-dasharray="6 4"/></g>' +
  '<path d="M24 34v-7a8 8 0 0 1 16 0v7" fill="none" stroke="#6A2A06" stroke-width="5"/>' +
  '<rect x="18" y="32" width="28" height="22" rx="5" fill="#E8622A" stroke="#6A2A06" stroke-width="2.4"/>' +
  '<rect x="21" y="35" width="11" height="3" rx="1.5" fill="#fff" opacity=".55"/><circle cx="32" cy="42" r="3.2" fill="#6A2A06"/><rect x="30.6" y="43" width="2.8" height="7" rx="1.4" fill="#6A2A06"/>' +
  '<circle cx="50" cy="15" r="10" fill="#252B6B" stroke="#fff" stroke-width="2.5"/><path d="M46 11.5a4 4 0 0 1 8 .5c0 2.6-4.6 5-7.6 8.6h8" fill="none" stroke="#FFD166" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
// itération 33 : dessin de la facture (caisse en bois et feuille « à payer ») : SVG statique, aucun script possible
const FACTURE_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<rect x="4" y="6" width="56" height="52" rx="8" fill="#B07A44" stroke="#5B3A1A" stroke-width="3"/>' +
  '<path d="M6 22H58M6 42H58" stroke="#7A5230" stroke-width="2.5"/><path d="M10 10L54 54" stroke="#8C5E33" stroke-width="4" opacity=".55"/>' +
  '<path d="M18 13h22l7 7v31H18z" fill="#FFFDF6" stroke="#5B3A1A" stroke-width="2" stroke-linejoin="round"/><path d="M40 13v7h7" fill="#E9DCC4" stroke="#5B3A1A" stroke-width="2" stroke-linejoin="round"/>' +
  '<path d="M22 25h14M22 31h20M22 37h20" stroke="#8C93D9" stroke-width="2.4" stroke-linecap="round"/>' +
  '<circle cx="38" cy="45" r="6.5" fill="none" stroke="#D6453D" stroke-width="2.6"/><path d="M35 45h6M38 42v6" stroke="#D6453D" stroke-width="2.2" stroke-linecap="round"/></svg>');
// itération 38 : CRÉDIT qui grossit (carnet violet, « % » et flèche qui monte) : SVG statique, aucun script
const CREDIT_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<rect x="4" y="6" width="56" height="52" rx="10" fill="#6B3A8C" stroke="#33164A" stroke-width="3"/>' +
  '<path d="M8 20H56M8 44H56" stroke="#4E2768" stroke-width="2.5"/>' +
  '<path d="M15 13h24l8 8v30H15z" fill="#FFF4E8" stroke="#33164A" stroke-width="2" stroke-linejoin="round"/><path d="M39 13v8h8" fill="#EBD6F2" stroke="#33164A" stroke-width="2" stroke-linejoin="round"/>' +
  '<circle cx="24" cy="28" r="4" fill="none" stroke="#D6453D" stroke-width="3"/><circle cx="38" cy="42" r="4" fill="none" stroke="#D6453D" stroke-width="3"/><path d="M38 25L24 45" stroke="#D6453D" stroke-width="3.4" stroke-linecap="round"/>' +
  '<circle cx="50" cy="15" r="10" fill="#F69E23" stroke="#fff" stroke-width="2.5"/><path d="M50 21v-11M45.5 14.5L50 10l4.5 4.5" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>');
// itération 34 : facture EN RETARD (même caisse, feuille rouge, tampon « retard » et pastille « 2 ») : SVG statique, aucun script
const FACTURE2_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
  '<rect x="4" y="6" width="56" height="52" rx="8" fill="#8E5A2E" stroke="#4A2A10" stroke-width="3"/>' +
  '<path d="M6 22H58M6 42H58" stroke="#5B3A1A" stroke-width="2.5"/><path d="M10 10L54 54M54 10L10 54" stroke="#6E4422" stroke-width="4" opacity=".55"/>' +
  '<path d="M16 13h22l7 7v31H16z" fill="#FFE9E4" stroke="#4A2A10" stroke-width="2" stroke-linejoin="round"/><path d="M38 13v7h7" fill="#F3C9BF" stroke="#4A2A10" stroke-width="2" stroke-linejoin="round"/>' +
  '<path d="M20 25h14M20 31h20" stroke="#C98B80" stroke-width="2.4" stroke-linecap="round"/>' +
  '<g transform="rotate(-14 30 41)"><rect x="17" y="35.5" width="26" height="11" rx="2.5" fill="none" stroke="#D6453D" stroke-width="2.4"/><path d="M21 41h18" stroke="#D6453D" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="3 2.2"/></g>' +
  '<circle cx="50" cy="15" r="10" fill="#D6453D" stroke="#fff" stroke-width="2.5"/><path d="M46 11.5a4 4 0 0 1 8 .5c0 2.6-4.6 5-7.6 8.6h8" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>');
const SPECIAL_GOALS = { billet: { img: 'billet', one: 'billet', many: 'billets' }, bimbim: { img: 'bimbim', one: 'Bim Bim', many: 'Bim Bim' }, cauri: { img: 'cauri', one: 'cauri d’or', many: 'cauris d’or' },
  or: { img: 'pieces-or', one: 'tas de pièces d’or', many: 'tas de pièces d’or' } }; // itération 26
function goalIcon(L, x) {
  if (x.kind === 'sand') return '<img src="' + ASSET('sable') + '" alt="">';
  if (x.kind === 'lock') return '<img src="' + (lockDoubles(L) ? CADENAS2_SVG : CADENAS_SVG) + '" alt="">'; // itération 31
  if (x.kind === 'box') return '<img src="' + (creditOnly(L) ? CREDIT_SVG : boxDoubles(L) ? FACTURE2_SVG : FACTURE_SVG) + '" alt="">'; // itérations 33, 34 et 38
  if (x.kind === 'special') return '<img src="' + ASSET(SPECIAL_GOALS[x.sp].img) + '" alt="">';
  const key = L.pieces[x.t], p = P.PIECES[key], u = !p.img && PIC && PIC.uri(key);
  if (u) return '<img src="' + u + '" alt="">';
  return p.img ? '<img src="' + ASSET(p.img) + '" alt="">' : '<span class="ico" style="background:' + p.bg + '">' + p.ico + '</span>';
}
function goalName(L, x) {
  if (x.kind === 'special') { const s = SPECIAL_GOALS[x.sp]; return x.n > 1 ? s.many : s.one; }
  if (x.kind === 'lock') return lockDoubles(L) ? 'tours de clé' : 'cadenas'; // itération 31
  if (x.kind === 'box') return creditOnly(L) ? 'crédits' : boxDoubles(L) ? 'paiements' : 'factures'; // itérations 33, 34 et 38
  return x.kind === 'sand' ? 'sable' : P.PIECES[L.pieces[x.t]].name;
}
function goalText(L, x) { if (x.kind === 'box' && creditOnly(L)) return 'Rembourse les ' + Number(x.n != null ? x.n : creditTotal(L)) + ' crédits'; if (x.kind === 'box') return boxDoubles(L) ? 'Paie les ' + Number(boxTotal(L)) + ' factures : ' + Number(x.n != null ? x.n : boxLayers(L)) + ' paiements' : 'Paie les ' + Number(x.n != null ? x.n : boxTotal(L)) + ' factures'; return x.kind === 'lock' ? (lockDoubles(L) ? 'Ouvre tous les cadenas : ' + Number(x.n != null ? x.n : lockTotal(L)) + ' coups de clé' : 'Ouvre les ' + Number(x.n != null ? x.n : lockTotal(L)) + ' cadenas') : x.kind === 'sand' ? 'Tout le sable' : x.kind === 'special' ? 'Fais partir ' + x.n + ' ' + goalName(L, x) : x.n + ' ' + goalName(L, x); }
// itération 3 : niveau difficile annoncé à l'avance (comme les codes couleur des grands jeux du genre)
const MOVES_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.2 5.6 6 .4-4.6 3.9 1.5 5.9L12 15.6 6.9 18.8l1.5-5.9L3.8 9l6-.4z" fill="#F69E23" stroke="#B86A0A" stroke-width="1.3" stroke-linejoin="round"/><path d="M9.5 10.5l1.5 1.5 3-3" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const TIER_MSG = { difficile: 'Niveau difficile : prends ton temps, regarde bien avant de jouer.', 'tres-difficile': 'Niveau très difficile : il faut souvent plusieurs essais. La patience paie !' };

// ---------- carte ----------
const STEP_Y = 96, TOP = 280, BAND_H = 64;
// itération 19 : entre deux sous-mondes, une porte sur la route (espace GAP_SUB) ; entre deux mondes, le chemin est plus
// long (GAP_WORLD), comme entre deux mondes de Candy Crush. Porte 0 = départ ; en haut, l'arrivée.
const GAP_SUB = 170, GAP_WORLD = 204;
function layout() {
  // du bas (niveau 1) vers le haut, comme dans les maquettes : la carte se lit en montant
  const pts = [], gates = []; let y = 0;
  for (let i = 0; i < P.count; i++) {
    if (i % 10 === 0) {
      const k = i / 10, world = k > 0 && P.SUBS[k][0] !== P.SUBS[k - 1][0], gap = world ? GAP_WORLD : GAP_SUB;
      gates.push({ k, world, y: y + gap / 2 });
      y += gap;
    }
    const x = 50 + 30 * Math.sin(i * 0.9);
    pts.push({ x, y: y + STEP_Y / 2 }); y += STEP_Y;
  }
  const H = y + TOP;
  const flip = (p) => ({ x: p.x, y: H - p.y });
  const P2 = pts.map(flip);
  // la porte est posée sur la route : x pris sur le segment qui relie le dernier niveau d'avant et le premier d'après
  const G2 = gates.map((g) => {
    const a = g.k > 0 ? pts[g.k * 10 - 1] : { x: pts[0].x, y: 0 }, b = pts[g.k * 10], f = (g.y - a.y) / (b.y - a.y);
    return { k: g.k, world: g.world, x: a.x + (b.x - a.x) * f, y: H - g.y };
  });
  return { H, pts: P2, gates: G2, start: { x: pts[0].x, y: H }, end: { x: 50, y: 150 } };
}
const LAY = layout();
// itération 10 : décor propre à chaque monde, comme les épisodes des grands jeux du genre (images fixes, aucun réseau)
const WORLD_KEY = { 'Budget': 'budget', 'Épargne': 'epargne', 'Mon avenir': 'avenir', 'Bourse': 'bourse' };
function worldSpans() {
  const out = [];
  P.LEVELS.forEach((L, i) => { const last = out[out.length - 1]; if (last && last.world === L.world) last.i1 = i; else out.push({ world: L.world, i0: i, i1: i }); });
  return out;
}
function decoHTML() {
  return worldSpans().map((w, k, all) => {
    const top = k === all.length - 1 ? 0 : LAY.gates[(w.i1 + 1) / 10].y;
    const bottom = k === 0 ? LAY.H : LAY.gates[w.i0 / 10].y;
    return '<div class="deco w-' + WORLD_KEY[w.world] + '" aria-hidden="true" style="top:' + top + 'px;height:' + (bottom - top) + 'px"><span class="wt" style="bottom:' + (GAP_WORLD / 2 + 54) + 'px">Monde ' + esc(w.world) + '</span></div>';
  }).join('');
}
function renderMap(celeb) {
  celeb = celeb || null;
  PR.regen(S, now());
  renderLives(); $('hCauris').textContent = S.cauris; $('hStreak').textContent = S.streak;
  renderCarnetChip(); renderMissionChip(); renderDailyChip(); renderWeekChip();
  $('hSerie').textContent = Math.min(S.serie, PR.SERIE_MAX); $('hSerieChip').classList.toggle('hot', S.serie >= PR.SERIE_MAX);
  const ps = Math.min(1, S.poches.securite / PR.POCHE.securite), pp = Math.min(1, S.poches.projet / PR.POCHE.projet);
  $('pSec').textContent = Math.round(ps * 100) + ' %'; $('pPro').textContent = Math.round(pp * 100) + ' %';
  $('pSecBar').style.width = ps * 100 + '%'; $('pProBar').style.width = pp * 100 + '%';
  const cur = PR.current(S), path = $('path');
  path.style.height = LAY.H + 'px';
  let html = decoHTML();
  // chemin, puis les portes des sous-mondes (itération 19, à la place des bandeaux) et l'arrivée
  html += roadSVG(celeb && celeb.walk && cur > 1 && FX && FX.trailPlan ? cur - 1 : cur) + decorObjHTML(); // itération 54 : le dernier tronçon se dessine pendant la marche
  P.SUBS.forEach((s, si) => { html += gateHTML(si, celeb); });
  html += arriveHTML();
  P.LEVELS.forEach((L, i) => {
    const p = LAY.pts[i], n = i + 1, st = S.stars[n] || 0;
    const cls = (n === cur ? 'cur' : st ? 'done' : 'locked') + (celeb && celeb.walk && n === celeb.n + 1 ? ' unlock' : '');
    const inner = L.last ? '<img src="' + ASSET('maison') + '" alt="">' : n;
    const lv = P.level(n), hard = lv.tier === 'difficile' ? ' hard' : lv.tier === 'tres-difficile' ? ' vhard' : '';
    html += '<button class="node ' + cls + (L.last ? ' house' : '') + hard + '" data-n="' + n + '" style="left:' + p.x + '%;top:' + p.y + 'px" aria-label="Niveau ' + n + ', ' + L.label + (hard ? ', ' + lv.tierLabel.toLowerCase() : '') + (st ? ', ' + st + ' étoiles' : n === cur ? ', niveau en cours' : ', fermé') + '">' + inner +
      (st ? '<span class="st' + (celeb && celeb.n === n && celeb.drop ? ' drop' : '') + '">' + [1, 2, 3].map((k) => '<i' + (k > st ? ' class="e"' : '') + ' style="--k:' + (k - 1) + '">' + (k <= st ? STAR_ON : STAR_OFF) + '</i>').join('') + '</span>' : '') +
      (celeb && celeb.walk && n === celeb.n + 1 ? '<span class="lockfx" aria-hidden="true">' + LOCK_SVG + '</span>' : '') + '</button>';
    if (n === cur || L.last) html += '<span class="lab' + (n === cur ? ' cur' + (celeb && celeb.walk ? ' late' : '') : '') + '" style="left:' + p.x + '%;top:' + (p.y + 36) + 'px">' + (L.last ? 'Maison · ' + L.sub : L.label) + '</span>';
  });
  const cp = avatarPt(cur);
  html += '<img id="bbMap" src="' + ASSET('bimbim-marche') + '" alt="" style="left:calc(' + (cp.x > 50 ? cp.x - 24 : cp.x + 9) + '% );top:' + (cp.y - 40) + 'px">';
  html += '<button id="avPin" class="avpin" style="left:' + cp.x + '%;top:' + (cp.y - 96) + 'px" aria-label="Mon profil : niveau ' + Math.min(cur, P.count) + '"><span class="moi" aria-hidden="true">Moi</span>' + avatarHTML() + '</button>';
  path.innerHTML = html;
  if (!(picked >= 1 && picked <= P.count) || picked > cur) picked = Math.min(cur, P.count);
  paintPop(false);
  requestAnimationFrame(() => { const m = $('map'); m.style.scrollBehavior = 'auto'; m.scrollTop = cp.y - m.clientHeight * 0.6; m.style.scrollBehavior = ''; mapHud(); fitLabs(); });
}
// itération 54 (correctif) : une étiquette proche du bord est décalée vers l'intérieur (mesure en unités de mise en page,
// sans tenir compte des transformations ; rien si la carte est cachée).
function fitLabs() {
  const path = $('path'), W = path.clientWidth, pad = 4;
  if (!(W > 0)) return;
  path.querySelectorAll('.lab').forEach((e) => {
    const w = e.offsetWidth; if (!(w > 0)) return;
    const l = e.offsetLeft - (parseFloat(e.style.marginLeft) || 0) - w / 2, d = l + w > W - pad ? W - pad - (l + w) : l < pad ? pad - l : 0;
    e.style.marginLeft = d ? Math.round(d) + 'px' : '';
  });
}
// ---------- itération 5 : minuteur des vies, carnet de Bim Bim, coffre de sous-monde ----------
// Veille : les grands jeux affichent « prochaine vie dans … » ; finir une zone ouvre un coffre ; une collection donne un but.
function renderLives() {
  PR.regen(S, now());
  $('hLives').textContent = S.lives;
  const ms = PR.nextLifeIn(S, now());
  $('hLifeT').textContent = S.lives < PR.MAX_LIVES && ms > 0 ? ' · ' + Math.ceil(ms / 60000) + ' min' : '';
}
setInterval(() => { if ($('mapScreen').classList.contains('on')) renderLives(); }, 30000);
function renderCarnetChip() {
  $('hCarnetImg').src = ASSET('trophee');
  $('hCarnetN').textContent = PR.carnetCount(S);
  $('hCarnetDot').hidden = !PR.carnet(S).some((c) => c.chest);
}
function cardEl(k, unlocked) {
  const sub = P.SUBS[k], c = P.CARDS[k], d = document.createElement('div');
  d.className = 'card' + (unlocked ? '' : ' locked');
  if (unlocked) d.style.setProperty('--cc', P.WORLD_COLORS[sub[0]]);
  const sm = document.createElement('small'); sm.textContent = sub[0] + ' · ' + sub[1];
  const b = document.createElement('b'); b.textContent = unlocked ? c.title : 'Carte cachée';
  const p = document.createElement('p'); p.textContent = unlocked ? c.text : 'Réussis la Grande étape « ' + sub[1] + ' » (niveau ' + PR.bigStep(k) + ') pour la gagner.';
  d.append(sm, b, p);
  const m = PR.maitriseOf(S, k), ms = document.createElement('span');
  ms.className = 'ms' + (m.medal ? ' medal' : ''); ms.textContent = m.medal ? '★ Médaille de maîtrise · 30/30' : masteryText(m);
  ms.setAttribute('aria-label', m.stars + ' étoiles sur 30 dans ce sous-monde' + (m.medal ? ', médaille de maîtrise' : ''));
  d.append(ms);
  return d;
}
// ---------- itération 7 : étoiles de maîtrise ----------
// Veille : Candy Crush Friends compte les étoiles gagnées en rejouant ; Bejeweled Stars les range en constellations.
function masteryText(m) { return '★ ' + m.stars + '/' + m.max + (m.medal ? ' · Médaille de maîtrise' : ' · palier à ' + m.next); }
function masteryChip(g, sub) {
  return '<span class="chip"><span class="dot" style="background:#C98A0B">★</span>' + (g.medal ? 'Médaille de maîtrise « ' + esc(sub) + ' » (30/30 étoiles) : +' + g.cauris + ' cauris' : 'Maîtrise « ' + esc(sub) + ' » ' + g.at + '/30 étoiles : +' + g.cauris + ' cauris') + '</span>';
}
function chestText(g) { return '+' + g.cauris + ' cauris' + (g.lives ? ' et ' + g.lives + ' vie' + (g.lives > 1 ? 's' : '') : '') + ' : toutes tes vies sont pleines.'; }
function openCarnet() {
  const list = $('carnetList'); list.textContent = '';
  PR.carnet(S).forEach((x) => {
    const d = cardEl(x.k, x.unlocked);
    if (x.chest) {
      const btn = document.createElement('button'); btn.className = 'btn amb'; btn.textContent = 'Ouvrir le coffre';
      btn.onclick = () => { const g = PR.openChest(S, x.k, now()); if (!g) return; save(); sfx.win(); emit('chest-opened', { sub: x.k });
        btn.replaceWith(Object.assign(document.createElement('p'), { textContent: 'Coffre ouvert : ' + chestText(g) })); renderMap(); };
      d.append(btn);
    }
    list.append(d);
  });
  const n = PR.carnetCount(S);
  $('carnetP').textContent = n + ' carte' + (n > 1 ? 's' : '') + ' sur 11. Chaque Grande étape réussie ouvre un coffre et ajoute une leçon au carnet. Les étoiles d’un sous-monde donnent des paliers de maîtrise à 10, 20 et 30.';
  $('carnet').classList.add('on'); $('carnet').querySelector('.box').scrollTop = 0; $('carnetClose').focus({ preventScroll: true });
}
$('hCarnet').onclick = openCarnet;
$('carnetClose').onclick = () => { $('carnet').classList.remove('on'); $('hCarnet').focus(); };

// ---------- itération 6 : mission du jour ----------
// Veille : Candy Crush et Royal Match proposent chaque jour de petites quêtes avec une récompense à récupérer.
// Ici, la mission relie le jeu à la vraie vie : dans l'appli Bafi Finance, noter une dépense ou un revenu compte.
const inApp = () => parentOrigin() !== null;
const TASKS = {
  win: { img: 'trophee', text: 'Réussis un niveau' },
  billet: { img: 'billet', text: 'Fais partir un billet (4 pièces alignées)' },
  bimbim: { img: 'bimbim', text: 'Fais partir un Bim Bim (pièces en L ou en T)' },
  etoiles: { ic: '★', text: 'Réussis un niveau avec 3 étoiles' },
  note: { ic: '✎', text: 'Note une dépense ou un revenu dans Bafi Finance' }
};
function renderMissionChip() {
  const m = PR.mission(S, now(), inApp());
  $('hMissionN').textContent = m.claimed ? '✓' : m.done + '/' + m.total;
  $('hMissionDot').hidden = !m.ready;
  $('hMission').classList.toggle('ready', m.ready);
  $('hMission').setAttribute('aria-label', 'Mission du jour, ' + (m.claimed ? 'récompense récupérée' : m.done + ' tâche' + (m.done > 1 ? 's' : '') + ' faite' + (m.done > 1 ? 's' : '') + ' sur ' + m.total));
}
function openMission() {
  const m = PR.mission(S, now(), inApp()), list = $('missionList');
  list.textContent = '';
  m.tasks.forEach((t) => {
    const d = TASKS[t.id], li = document.createElement('li');
    if (t.done) li.className = 'done';
    let ic;
    if (d.img) { ic = document.createElement('img'); ic.src = ASSET(d.img); ic.alt = ''; }
    else { ic = document.createElement('span'); ic.className = 'ic'; ic.textContent = d.ic; }
    const tx = document.createElement('span'); tx.className = 't'; tx.textContent = d.text;
    const ok = document.createElement('span'); ok.className = 'ok'; ok.textContent = t.done ? '✓' : ''; ok.setAttribute('aria-label', t.done ? 'fait' : 'à faire');
    li.append(ic, tx);
    if (t.id === 'note' && !t.done) {
      const b = document.createElement('button'); b.className = 'btn alt'; b.textContent = 'Noter';
      b.onclick = () => emit('open-budget', {}); li.append(b);
    }
    li.append(ok); list.append(li);
  });
  $('missionP').textContent = m.claimed ? 'Bravo, mission accomplie ! Une nouvelle mission t’attend demain.' :
    'Fais ces ' + m.total + ' petites choses aujourd’hui : Bim Bim te donne +' + m.reward.cauris + ' cauris et 1 vie. Si tu sautes un jour, tu ne perds rien.';
  $('missionNote').textContent = inApp() ? 'Les cauris et les points du jeu restent virtuels.' : 'Dans l’appli Bafi Finance, noter une dépense ou un revenu fait aussi partie de la mission.';
  $('missionClaim').hidden = !m.ready;
  $('mission').classList.add('on');
  (m.ready ? $('missionClaim') : $('missionClose')).focus({ preventScroll: true });
}
$('hMission').onclick = openMission;
$('missionClose').onclick = () => { $('mission').classList.remove('on'); $('hMission').focus(); };
$('missionClaim').onclick = () => {
  const g = PR.claimMission(S, now(), inApp()); if (!g) return;
  save(); sfx.win(); emit('mission-done', { day: S.mission.d });
  openMission(); $('missionP').textContent = 'Mission accomplie : +' + g.cauris + ' cauris' + (g.lives ? ' et ' + g.lives + ' vie' : '') + '. À demain !';
  renderMap();
};
// L'appli Bafi Finance signale qu'une dépense ou un revenu vient d'être noté.
// Sécurité : seule la page parente, depuis une origine Bafi Finance connue, est écoutée ; le message ne transporte
// aucun montant ni libellé (rien de personnel) et seul son type est lu.
addEventListener('message', (e) => {
  if (window.parent === window || e.source !== window.parent || PARENT_ORIGINS.indexOf(e.origin) < 0) return;
  const d = e.data;
  if (!d || typeof d !== 'object' || d.source !== 'bafi-finance') return;
  if (d.type === 'profile') { applyProfil(d); return; } // itération 9 : l'appli peut transmettre l'avatar choisi (identifiant + initiales seulement)
  if (d.type !== 'entry-noted') return;
  PR.missionTrack(S, now(), { note: true }); save(); renderMissionChip();
  if ($('mission').classList.contains('on')) openMission();
});

// ---------- itération 17 : cadeau du jour (calendrier de 7 jours) ----------
// Sécurité : tous les textes passent par textContent ; seules des images du jeu sont posées ; le parent ne reçoit
// que le rang du jour (un nombre de 1 à 7).
function renderDailyChip() {
  const d = PR.daily(S, now());
  $('hDailyN').textContent = 'J' + d.k;
  $('hDailyDot').hidden = !d.ready;
  $('hDaily').classList.toggle('ready', d.ready);
  $('hDaily').setAttribute('aria-label', 'Cadeau du jour, jour ' + d.k + ' sur 7' + (d.ready ? ', à récupérer' : ', déjà récupéré'));
}
let dailyBack = null;
function openDaily(got) {
  const d = PR.daily(S, now()), list = $('dailyList');
  list.textContent = '';
  d.rewards.forEach((r, i) => {
    const k = i + 1, done = k < d.k || (!d.ready && k === d.k), today = d.ready && k === d.k;
    const li = document.createElement('li');
    li.className = 'dday' + (k === 7 ? ' big' : '') + (done ? ' done' : '') + (today ? ' today' : '') + (got === k ? ' got' : '');
    const dk = document.createElement('span'); dk.className = 'dk'; dk.textContent = 'Jour ' + k;
    const im = document.createElement('img'); im.alt = ''; im.src = ASSET(k === 7 ? 'pieces-or' : 'cauri');
    const dv = document.createElement('span'); dv.className = 'dv'; dv.textContent = '+' + r.cauris;
    li.append(dk, im, dv);
    if (r.lives) { const dl = document.createElement('span'); dl.className = 'dl'; dl.textContent = r.lives >= PR.MAX_LIVES ? '♥ pleines' : '+' + r.lives + ' ♥'; li.appendChild(dl); }
    li.setAttribute('aria-label', 'Jour ' + k + ' : ' + r.cauris + ' cauris' + (r.lives ? (r.lives >= PR.MAX_LIVES ? ' et toutes tes vies' : ' et ' + r.lives + ' vie') : '') + (done ? ', récupéré' : today ? ', à récupérer aujourd’hui' : ''));
    list.appendChild(li);
  });
  $('dailyP').textContent = d.ready
    ? (d.reset ? 'Tu as manqué quelques jours : on repart du jour 1. ' : d.missed ? 'Un jour manqué, ce n’est pas grave : ta série continue. ' : '') + 'Jour ' + d.k + ' sur 7 : ton cadeau t’attend.'
    : 'Reviens demain pour le jour ' + (d.k % 7 + 1) + ' !';
  $('dailyImg').src = ASSET(d.ready ? 'bimbim-joie' : 'bimbim-danse');
  $('dailyClaim').hidden = !d.ready;
  $('dailyClose').textContent = d.ready ? 'Plus tard' : 'Fermer';
  if (!$('daily').classList.contains('on')) dailyBack = document.activeElement;
  $('daily').classList.add('on');
  try { (d.ready ? $('dailyClaim') : $('dailyClose')).focus(); } catch (e) {}
}
function closeDaily() { $('daily').classList.remove('on'); const b = dailyBack && document.contains(dailyBack) ? dailyBack : $('hDaily'); try { b.focus(); } catch (e) {} }
$('hDaily').onclick = () => openDaily();
$('dailyClose').onclick = closeDaily;
$('dailyClaim').onclick = () => {
  const g = PR.claimDaily(S, now()); if (!g) { openDaily(); return; }
  save(); sfx.win(); buzz([20, 40, 20]); emit('daily', { k: g.k });
  openDaily(g.k);
  $('dailyP').textContent = 'Jour ' + g.k + ' : +' + g.cauris + ' cauris' + (g.lives ? ' et ' + g.lives + ' vie' + (g.lives > 1 ? 's' : '') : '') + '. À demain !';
  renderMap();
};
$('path').addEventListener('click', (e) => { if (e.target.closest('#avPin')) { openProfil(); return; } const b = e.target.closest('.node'); if (b) pickNode(+b.dataset.n); });




// ---------- itération 15 : objets dessinés de la maquette « 1 · La carte » (3 par monde) ----------
const DOBJ = {"Stall": "<rect x=\"-25\" y=\"-58\" width=\"2.5\" height=\"58\" fill=\"#7A4F2E\"/><rect x=\"22.5\" y=\"-58\" width=\"2.5\" height=\"58\" fill=\"#7A4F2E\"/><rect x=\"-28\" y=\"-28\" width=\"56\" height=\"7\" rx=\"2\" fill=\"#B07A45\"/><rect x=\"-28\" y=\"-22\" width=\"56\" height=\"3\" fill=\"#8A5A30\"/><circle cx=\"-17\" cy=\"-32\" r=\"5\" fill=\"#E8452C\"/><circle cx=\"-7\" cy=\"-32\" r=\"5\" fill=\"#F28C28\"/><circle cx=\"3\" cy=\"-32\" r=\"5\" fill=\"#E8452C\"/><circle cx=\"12\" cy=\"-32\" r=\"5\" fill=\"#7DBB42\"/><circle cx=\"20\" cy=\"-32\" r=\"4.5\" fill=\"#F2C12E\"/><g fill=\"#FFFFFF\" opacity=\"0.6\"><circle cx=\"-18.5\" cy=\"-34\" r=\"1.5\"/><circle cx=\"1.5\" cy=\"-34\" r=\"1.5\"/><circle cx=\"10.5\" cy=\"-34\" r=\"1.5\"/></g><path d=\"M-33 -60 H33 L29 -48 H-29Z\" fill=\"#F69E23\"/><path d=\"M-21 -60 h9 l-1 12 h-9z M-3 -60 h9 v12 h-9z M15 -60 h9 l1 12 h-9z\" fill=\"#FFFFFF\"/><g fill=\"#E8902A\"><circle cx=\"-25\" cy=\"-48\" r=\"4\"/><circle cx=\"-8\" cy=\"-48\" r=\"4\"/><circle cx=\"9\" cy=\"-48\" r=\"4\"/><circle cx=\"26\" cy=\"-48\" r=\"4\"/></g><g fill=\"#FFFFFF\"><circle cx=\"-16.5\" cy=\"-48\" r=\"4\"/><circle cx=\"0.5\" cy=\"-48\" r=\"4\"/><circle cx=\"17.5\" cy=\"-48\" r=\"4\"/></g>", "Basket": "<path d=\"M-16 -18 Q0 -46 16 -18\" stroke=\"#8A5A30\" stroke-width=\"3\" fill=\"none\"/><circle cx=\"-9\" cy=\"-22\" r=\"7\" fill=\"#F28C28\"/><ellipse cx=\"4\" cy=\"-24\" rx=\"8\" ry=\"6\" fill=\"#F2C12E\"/><circle cx=\"12\" cy=\"-20\" r=\"6\" fill=\"#7DBB42\"/><g fill=\"#FFFFFF\" opacity=\"0.6\"><circle cx=\"-11\" cy=\"-25\" r=\"2\"/><circle cx=\"1\" cy=\"-27\" r=\"2\"/></g><path d=\"M-21 -18 H21 L15 0 H-15Z\" fill=\"#C98B4A\" stroke=\"#8A5A30\" stroke-width=\"1.5\" stroke-linejoin=\"round\"/><path d=\"M-19 -12 H19 M-17 -6 H17 M-10 -18 L-8 0 M0 -18 V0 M10 -18 L8 0\" stroke=\"#8A5A30\" stroke-width=\"1\" opacity=\"0.7\"/>", "Sack": "<path d=\"M-16 0 C-21 -12 -19 -30 -12 -38 L12 -38 C19 -30 21 -12 16 0Z\" fill=\"#EFE3C8\" stroke=\"#BFA77A\" stroke-width=\"1.5\"/><path d=\"M8 -36 C14 -26 15 -12 12 -1 L16 0 C21 -12 19 -30 12 -38Z\" fill=\"#D9C79F\"/><path d=\"M-12 -38 Q0 -45 12 -38 Q0 -33 -12 -38Z\" fill=\"#D9C79F\"/><path d=\"M-5 -42 Q0 -50 5 -42\" stroke=\"#8A6A3B\" stroke-width=\"2.2\" fill=\"none\"/><rect x=\"-11\" y=\"-24\" width=\"22\" height=\"10\" rx=\"2\" fill=\"#2E9E6B\"/><path d=\"M-7 -19 h14\" stroke=\"#FFFFFF\" stroke-width=\"1.6\" stroke-linecap=\"round\"/><ellipse cx=\"-8\" cy=\"-30\" rx=\"3\" ry=\"6\" fill=\"#FFFFFF\" opacity=\"0.5\"/><g fill=\"#FFF7E8\"><ellipse cx=\"20\" cy=\"-1\" rx=\"1.6\" ry=\"0.9\"/><ellipse cx=\"24\" cy=\"0\" rx=\"1.6\" ry=\"0.9\"/><ellipse cx=\"22\" cy=\"-3\" rx=\"1.6\" ry=\"0.9\"/></g>", "Safe": "<path d=\"M-20 -42 l6 -5 h40 l-6 5z\" fill=\"#8E97AA\"/><path d=\"M20 -42 l6 -5 v38 l-6 5z\" fill=\"#3E4555\"/><rect x=\"-20\" y=\"-42\" width=\"40\" height=\"38\" rx=\"3\" fill=\"#5B6478\"/><rect x=\"-15\" y=\"-37\" width=\"30\" height=\"28\" rx=\"3\" fill=\"#6E788D\" stroke=\"#454C5C\" stroke-width=\"1.5\"/><circle cx=\"0\" cy=\"-23\" r=\"7.5\" fill=\"#F2C12E\" stroke=\"#B88A0B\" stroke-width=\"1.5\"/><path d=\"M0 -28.5 V-23 L4 -21\" stroke=\"#8A6A00\" stroke-width=\"1.6\" fill=\"none\" stroke-linecap=\"round\"/><rect x=\"-18\" y=\"-4\" width=\"6\" height=\"4\" fill=\"#3E4555\"/><rect x=\"12\" y=\"-4\" width=\"6\" height=\"4\" fill=\"#3E4555\"/><path d=\"M-17 -39 h12\" stroke=\"#FFFFFF\" stroke-width=\"2\" opacity=\"0.45\" stroke-linecap=\"round\"/>", "Jar": "<circle cx=\"0\" cy=\"-52\" r=\"5.5\" fill=\"#FFC53D\" stroke=\"#B8650F\" stroke-width=\"1.2\"/><path d=\"M-10 -40 h20 v4 C24 -32 26 -14 16 -3 Q0 3 -16 -3 C-26 -14 -24 -32 -10 -36Z\" fill=\"#C8653A\" stroke=\"#8C3F1E\" stroke-width=\"1.5\"/><path d=\"M10 -36 C22 -30 22 -12 14 -4 Q20 -16 12 -34Z\" fill=\"#A54E28\"/><ellipse cx=\"0\" cy=\"-40\" rx=\"11\" ry=\"3\" fill=\"#8C3F1E\"/><rect x=\"-4\" y=\"-41\" width=\"8\" height=\"2\" rx=\"1\" fill=\"#3B1A0A\"/><path d=\"M-20 -22 Q0 -15 20 -22\" stroke=\"#F3D3A6\" stroke-width=\"2.5\" fill=\"none\"/><path d=\"M-18 -16 Q0 -9 18 -16\" stroke=\"#F3D3A6\" stroke-width=\"1.5\" fill=\"none\" stroke-dasharray=\"2 3\"/><ellipse cx=\"-11\" cy=\"-26\" rx=\"3\" ry=\"7\" fill=\"#FFFFFF\" opacity=\"0.3\"/>", "Coins": "<rect x=\"-21\" y=\"-4.0\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"-13\" cy=\"-4.0\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"-21\" y=\"-8.2\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"-13\" cy=\"-8.2\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"-21\" y=\"-12.4\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"-13\" cy=\"-12.4\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"-21\" y=\"-16.6\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"-13\" cy=\"-16.6\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"-8\" y=\"-4.0\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"0\" cy=\"-4.0\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"-8\" y=\"-8.2\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"0\" cy=\"-8.2\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"-8\" y=\"-12.4\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"0\" cy=\"-12.4\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"-8\" y=\"-16.6\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"0\" cy=\"-16.6\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"-8\" y=\"-20.8\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"0\" cy=\"-20.8\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"-8\" y=\"-25.0\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"0\" cy=\"-25.0\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"-8\" y=\"-29.2\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"0\" cy=\"-29.2\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"5\" y=\"-4.0\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"13\" cy=\"-4.0\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"5\" y=\"-8.2\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"13\" cy=\"-8.2\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/><rect x=\"5\" y=\"-12.4\" width=\"16\" height=\"4.2\" fill=\"#C98510\"/><ellipse cx=\"13\" cy=\"-12.4\" rx=\"8\" ry=\"2.6\" fill=\"#FFD54F\" stroke=\"#B8780F\" stroke-width=\"0.8\"/>", "Sapling": "<path d=\"M-8 0 C-7 -22 -10 -38 -16 -52 L-6 -56 C-3 -44 0 -42 3 -56 L13 -52 C8 -38 6 -22 8 0 Z\" fill=\"#9A6A42\"/><path d=\"M-8 0 C-7 -22 -10 -38 -16 -52 L-11 -54 C-6 -36 -4 -20 -3 0Z\" fill=\"#7A4F2E\"/><ellipse cx=\"-16\" cy=\"-60\" rx=\"20\" ry=\"12\" fill=\"#4E8F34\"/><ellipse cx=\"6\" cy=\"-68\" rx=\"24\" ry=\"15\" fill=\"#5FA343\"/><ellipse cx=\"22\" cy=\"-58\" rx=\"14\" ry=\"9\" fill=\"#4E8F34\"/><ellipse cx=\"0\" cy=\"-74\" rx=\"12\" ry=\"6\" fill=\"#86C75B\"/>", "House": "<rect x=\"-20\" y=\"-26\" width=\"34\" height=\"26\" fill=\"#F4E4C8\"/><path d=\"M14 -26 l10 -6 v26 l-10 6z\" fill=\"#D9C29A\"/><path d=\"M-25 -25 L-3 -47 L19 -25Z\" fill=\"#C2452F\"/><path d=\"M-3 -47 L19 -25 L29 -31 L7 -53Z\" fill=\"#9C3424\"/><rect x=\"-6\" y=\"-15\" width=\"9\" height=\"15\" rx=\"1.5\" fill=\"#6E431E\"/><rect x=\"-17\" y=\"-21\" width=\"8\" height=\"7\" rx=\"1\" fill=\"#8FD3FA\" stroke=\"#FFFFFF\" stroke-width=\"1.2\"/><rect x=\"6\" y=\"-21\" width=\"6\" height=\"7\" rx=\"1\" fill=\"#8FD3FA\" stroke=\"#FFFFFF\" stroke-width=\"1.2\"/><circle cx=\"1\" cy=\"-8\" r=\"0.9\" fill=\"#F2C12E\"/>", "Hourglass": "<rect x=\"-13\" y=\"-48\" width=\"2.5\" height=\"44\" fill=\"#A87442\"/><rect x=\"10.5\" y=\"-48\" width=\"2.5\" height=\"44\" fill=\"#A87442\"/><path d=\"M-10 -48 H10 C10 -37 2 -31 2 -27 C2 -23 10 -17 10 -5 H-10 C-10 -17 -2 -23 -2 -27 C-2 -31 -10 -37 -10 -48Z\" fill=\"#E4F5FC\" stroke=\"#7BB7D6\" stroke-width=\"1.2\"/><path d=\"M-7 -43 H7 C6 -37 1 -32 0 -29 C-1 -32 -6 -37 -7 -43Z\" fill=\"#F2C12E\"/><path d=\"M0 -29 V-10\" stroke=\"#F2C12E\" stroke-width=\"1.2\"/><path d=\"M-8 -5 Q0 -15 8 -5Z\" fill=\"#F2C12E\"/><rect x=\"-16\" y=\"-53\" width=\"32\" height=\"5\" rx=\"2\" fill=\"#8A5A30\"/><rect x=\"-16\" y=\"-5\" width=\"32\" height=\"5\" rx=\"2\" fill=\"#8A5A30\"/><path d=\"M-6 -45 Q-7 -40 -4 -36\" stroke=\"#FFFFFF\" stroke-width=\"1.5\" fill=\"none\" opacity=\"0.8\"/>", "Exchange": "<rect x=\"-29\" y=\"-6\" width=\"58\" height=\"6\" fill=\"#B9BFD3\"/><rect x=\"-26\" y=\"-10\" width=\"52\" height=\"4\" fill=\"#DDE1EC\"/><rect x=\"-23\" y=\"-36\" width=\"5.5\" height=\"26\" fill=\"#F1F3F9\"/><rect x=\"-19.5\" y=\"-36\" width=\"2\" height=\"26\" fill=\"#C9CEDD\"/><rect x=\"-12.5\" y=\"-36\" width=\"5.5\" height=\"26\" fill=\"#F1F3F9\"/><rect x=\"-9.0\" y=\"-36\" width=\"2\" height=\"26\" fill=\"#C9CEDD\"/><rect x=\"-2.5\" y=\"-36\" width=\"5.5\" height=\"26\" fill=\"#F1F3F9\"/><rect x=\"1.0\" y=\"-36\" width=\"2\" height=\"26\" fill=\"#C9CEDD\"/><rect x=\"7.5\" y=\"-36\" width=\"5.5\" height=\"26\" fill=\"#F1F3F9\"/><rect x=\"11.0\" y=\"-36\" width=\"2\" height=\"26\" fill=\"#C9CEDD\"/><rect x=\"17.5\" y=\"-36\" width=\"5.5\" height=\"26\" fill=\"#F1F3F9\"/><rect x=\"21.0\" y=\"-36\" width=\"2\" height=\"26\" fill=\"#C9CEDD\"/><rect x=\"-28\" y=\"-42\" width=\"56\" height=\"6\" fill=\"#DDE1EC\"/><path d=\"M-30 -42 L0 -59 L30 -42Z\" fill=\"#F1F3F9\" stroke=\"#AEB4C8\" stroke-width=\"1.2\" stroke-linejoin=\"round\"/><path d=\"M-8 -46 l5 -4 l3 2.5 l6 -6\" stroke=\"#2E9E6B\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "Chart": "<rect x=\"-2\" y=\"-30\" width=\"4\" height=\"30\" fill=\"#7A4F2E\"/><rect x=\"-25\" y=\"-63\" width=\"50\" height=\"35\" rx=\"4\" fill=\"#252B6B\"/><rect x=\"-23\" y=\"-61\" width=\"46\" height=\"31\" rx=\"3\" fill=\"#FFFFFF\"/><rect x=\"-18\" y=\"-40\" width=\"6\" height=\"7\" fill=\"#9DD9BA\"/><rect x=\"-9\" y=\"-45\" width=\"6\" height=\"12\" fill=\"#6FC79B\"/><rect x=\"0\" y=\"-49\" width=\"6\" height=\"16\" fill=\"#3FB27C\"/><rect x=\"9\" y=\"-55\" width=\"6\" height=\"22\" fill=\"#2E9E6B\"/><path d=\"M-19 -46 L-6 -50 L3 -53 L16 -58\" stroke=\"#F69E23\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M12 -59 L17 -58.5 L15 -54\" stroke=\"#F69E23\" stroke-width=\"2\" fill=\"none\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "Tower": "<path d=\"M-12 -76 l8 -5 h24 l-8 5z\" fill=\"#8EA6EC\"/><path d=\"M12 -76 l8 -5 v76 l-8 5z\" fill=\"#3A56A8\"/><rect x=\"-12\" y=\"-76\" width=\"24\" height=\"76\" fill=\"#5B7BD6\"/><rect x=\"-9.0\" y=\"-68\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#FFE9A8\"/><rect x=\"-2.5\" y=\"-68\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"4.0\" y=\"-68\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"-9.0\" y=\"-59\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"-2.5\" y=\"-59\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"4.0\" y=\"-59\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#FFE9A8\"/><rect x=\"-9.0\" y=\"-50\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"-2.5\" y=\"-50\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#FFE9A8\"/><rect x=\"4.0\" y=\"-50\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"-9.0\" y=\"-41\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#FFE9A8\"/><rect x=\"-2.5\" y=\"-41\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"4.0\" y=\"-41\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"-9.0\" y=\"-32\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"-2.5\" y=\"-32\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"4.0\" y=\"-32\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#FFE9A8\"/><rect x=\"-9.0\" y=\"-23\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"-2.5\" y=\"-23\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#FFE9A8\"/><rect x=\"4.0\" y=\"-23\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"-9.0\" y=\"-14\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#FFE9A8\"/><rect x=\"-2.5\" y=\"-14\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><rect x=\"4.0\" y=\"-14\" width=\"4\" height=\"5\" rx=\"0.8\" fill=\"#CFE0FF\"/><path d=\"M0 -76 V-90\" stroke=\"#3A56A8\" stroke-width=\"1.6\"/><circle cx=\"0\" cy=\"-91\" r=\"2\" fill=\"#F4577A\"/>"};
const DOBJ_BY_WORLD = { 'Budget': ['Stall', 'Basket', 'Sack'], 'Épargne': ['Safe', 'Jar', 'Coins'], 'Mon avenir': ['Sapling', 'House', 'Hourglass'], 'Bourse': ['Exchange', 'Chart', 'Tower'] };
function decorObjHTML() {
  // un objet tous les 3 niveaux, du côté opposé au niveau (loin de la route), jamais sur un niveau « maison »
  let out = '', k = 0;
  P.LEVELS.forEach((L, i) => {
    if (i % 3 !== 1 || L.last) return;
    const p = LAY.pts[i], list = DOBJ_BY_WORLD[L.world] || [], name = list[k++ % list.length];
    if (!name) return;
    const x = p.x > 50 ? 13 : 87;
    out += '<svg class="dobj' + (x > 50 ? ' f' : '') + '" viewBox="-34 -86 68 92" aria-hidden="true" style="left:' + x + '%;top:' + (p.y + 12) + 'px">' +
      '<ellipse cx="0" cy="2" rx="26" ry="6" fill="#000" opacity=".16"/>' + DOBJ[name] + '</svg>';
  });
  return out;
}

// ---------- itération 14 : décor de la carte d'après la maquette « 1 · La carte » ----------
// Sécurité : tout vient des données du jeu ; textes posés avec textContent, nombres seulement dans les styles.
const STAR_PATH = 'M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17l-5.9 3.3 1.3-6.5-4.9-4.5 6.6-.8z';
const STAR_ON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + STAR_PATH + '" fill="#FFC53D" stroke="#C46F00" stroke-width="1.4" stroke-linejoin="round"/><path d="M8.5 9.5l2-1" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".85"/></svg>';
const STAR_OFF = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + STAR_PATH + '" fill="#E4E6F2" stroke="#9EA2C0" stroke-width="1.4" stroke-linejoin="round"/></svg>';
function roadSVG(cur) {
  const pts = (a) => a.map((p) => p.x + ',' + p.y).join(' ');
  const line = (p, stroke, w, extra) => '<polyline fill="none" points="' + p + '" stroke="' + stroke + '" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round" style="stroke-width:' + w + 'px"' + (extra || '') + '/>';
  const R = [LAY.start].concat(LAY.pts, [LAY.end]);
  const all = pts(R), done = pts(R.slice(0, Math.min(cur, P.count) + 1));
  return '<svg class="road" aria-hidden="true" style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none" viewBox="0 0 100 ' + LAY.H + '" preserveAspectRatio="none">' +
    '<g transform="translate(0 5)">' + line(all, 'rgba(60,110,40,.35)', 40) + '</g>' +
    line(all, '#C99A5B', 40) + line(all, '#FFF4DC', 37) + line(all, '#EFD3A0', 28) + line(all, '#F6E1B6', 14, ' opacity=".7"') +
    (cur > 1 ? line(done, '#FFC53D', 6, ' stroke-dasharray="10 9" opacity=".95"') : line(all, '#FFFFFF', 3, ' stroke-dasharray="8 10" opacity=".6"')) +
    (cur > 1 ? line(pts(R.slice(Math.min(cur, P.count))), '#FFFFFF', 3, ' stroke-dasharray="8 10" opacity=".6"') : '') + '</svg>';
}
// ---------- itération 19 : portes entre les sous-mondes et arrivée ----------
// Veille : Candy Crush marque chaque fin d'épisode sur la route et allonge le chemin entre deux mondes ; la fin du contenu
// est un panneau. Royal Match ouvre la zone suivante par une courte animation sur la carte. Ici : une porte dessinée
// (piliers aux couleurs du monde, icône du monde en clé de voûte, banderole au nom du sous-monde). Elle est fermée par un
// cadenas tant que la Grande étape d'avant n'est pas réussie (et, pour la Bourse, tant que les poches ne sont pas pleines).
// La 1re fois, ses battants s'ouvrent pendant la marche de l'avatar, qui la traverse.
// Sécurité : dessins fixes ; seuls des nombres calculés, des couleurs vérifiées (#RRGGBB) et des noms du parcours échappés.
const GATE_ICON = { 'Budget': 'billet', 'Épargne': 'cauri', 'Mon avenir': 'maison', 'Bourse': 'pieces-or' };
const hex = (c) => /^#[0-9A-Fa-f]{6}$/.test(c) ? c : '#252B6B';
function gateState(k) {
  if (PR.gateOpen(S, k)) return 'open';
  if (S.stars[PR.bigStep(k - 1)]) return 'poches';
  return Math.floor((PR.current(S) - 1) / 10) === k - 1 ? 'next' : 'locked';
}
function gateSVG(k, world) {
  const c = hex(P.WORLD_COLORS[world]), w = 'gw' + Number(k);
  const door = (x0, side) => '<g class="gdoor ' + side + '"><rect x="' + x0 + '" y="-60" width="38" height="60" rx="3" fill="url(#' + w + ')" stroke="#6B3E1E" stroke-width="2"/>' +
    '<path d="M' + (x0 + 12.5) + ' -57v54M' + (x0 + 25.5) + ' -57v54" stroke="#8A5530" stroke-width="1.6" opacity=".8"/>' +
    '<path d="M' + (x0 + 3) + ' -44h32M' + (x0 + 3) + ' -16h32" stroke="#4A2A12" stroke-width="3" opacity=".55"/>' +
    '<circle cx="' + (side === 'l' ? x0 + 32 : x0 + 6) + '" cy="-30" r="2.4" fill="#FFC53D"/></g>';
  const pillar = (x) => '<rect x="' + x + '" y="-72" width="16" height="72" rx="2" fill="' + c + '"/><rect x="' + x + '" y="-72" width="5" height="72" fill="#000" opacity=".16"/>' +
    '<rect x="' + (x - 3) + '" y="-79" width="22" height="9" rx="3" fill="#FFC53D" stroke="#C46F00" stroke-width="1.5"/>';
  return '<svg class="gsvg" viewBox="-62 -96 124 104" aria-hidden="true"><defs><linearGradient id="' + w + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#C98546"/><stop offset="1" stop-color="#8F5426"/></linearGradient></defs>' +
    '<ellipse cx="0" cy="2" rx="58" ry="7" fill="#000" opacity=".16"/>' +
    '<rect class="glow" x="-38" y="-60" width="76" height="60" fill="#FFF3C4" opacity=".9"/>' +
    door(-38, 'l') + door(0, 'r') +
    '<path d="M-46 -70A46 24 0 0 1 46 -70" fill="none" stroke="' + c + '" stroke-width="11"/><path d="M-46 -70A46 24 0 0 1 46 -70" fill="none" stroke="#FFE39A" stroke-width="2.5" opacity=".85"/>' +
    pillar(-54) + pillar(38) +
    '<circle cx="0" cy="-93" r="4" fill="#FFC53D" stroke="#C46F00" stroke-width="1.2"/>' +
    '<g class="gflag"><path d="M47 -79v-15" stroke="#7A4F2E" stroke-width="2" stroke-linecap="round"/><path d="M48 -94h11l-3 4 3 4H48z" fill="#FFC53D" stroke="#C46F00" stroke-width="1"/></g>' +
    '<g class="glock"><path d="M-6 -34v-5a6 6 0 0 1 12 0v5" fill="none" stroke="#A0521E" stroke-width="2.6" stroke-linecap="round"/><rect x="-9.5" y="-35" width="19" height="15" rx="3.5" fill="#FFC53D" stroke="#A0521E" stroke-width="1.8"/><circle cx="0" cy="-27.5" r="2" fill="#A0521E"/></g></svg>';
}
function gateHTML(k, celeb) {
  const g = LAY.gates[k], s = P.SUBS[k], st = gateState(k), c = hex(P.WORLD_COLORS[s[0]]);
  const opening = st === 'open' && !!celeb && !!celeb.walk && celeb.gate === k;
  const kick = k === 0 ? 'Départ · Monde ' + s[0] : g.world ? 'Nouveau monde · ' + s[0] : '';
  const small = st === 'open' ? masteryText(PR.maitriseOf(S, k))
    : st === 'poches' ? 'Remplis tes 2 poches pour ouvrir'
    : st === 'next' ? 'Grande étape ' + PR.bigStep(k - 1) + ' pour ouvrir' : 'Porte fermée';
  const ribX = 'clamp(124px,' + g.x.toFixed(2) + '%,calc(100% - 124px))';
  return '<div class="gate ' + st + (opening ? ' opening' : '') + (g.world ? ' wgate' : '') + '" data-gate="' + Number(k) + '" style="top:' + g.y.toFixed(1) + 'px;--gc:' + c + '">' +
    '<span class="gburst" style="left:' + g.x.toFixed(2) + '%;top:16px"></span>' +
    '<span style="position:absolute;left:' + g.x.toFixed(2) + '%;top:50px">' + gateSVG(k, s[0]) + '</span>' +
    '<div class="grib" style="left:' + ribX + ';top:-' + (g.world ? 84 : 80) + 'px">' + (kick ? '<span class="gk">' + esc(kick) + '</span>' : '') +
    '<span class="gr"><b><img src="' + esc(ASSET(GATE_ICON[s[0]] || 'cauri')) + '" alt="">' + esc(s[1]) + '</b><small>' + esc(small) + '</small></span>' +
    '<span class="sr">' + (st === 'open' ? 'Porte ouverte.' : 'Porte fermée.') + '</span></div></div>';
}
// l'avatar ne traverse pas une porte fermée : il attend à côté (cas de la Bourse quand les poches ne sont pas pleines)
function avatarPt(cur) {
  const n = Math.min(cur, P.count), k = (n - 1) / 10;
  if (k > 0 && k % 1 === 0 && !PR.gateOpen(S, k) && S.stars[n - 1]) { const g = LAY.gates[k]; return { x: g.x > 50 ? g.x - 31 : g.x + 31, y: g.y + 104 }; }
  return LAY.pts[n - 1];
}
function arriveHTML() {
  const e = LAY.end, all = !!S.stars[P.count];
  return '<div class="arrive' + (all ? ' won' : '') + '" style="left:' + e.x + '%;top:' + e.y + 'px"><img src="' + esc(ASSET('trophee')) + '" alt="">' +
    '<div class="grib"><span class="gr"><b>Arrivée</b><small>' + (all ? 'Parcours terminé, bravo !' : P.count + ' niveaux, 4 mondes') + '</small></span></div>' +
    (all ? '<button type="button" class="arBtn" id="arBtn" aria-label="Voir mon diplôme Bim Bim"></button>' : '') + '</div>';
}
let hudRaf = 0;
function mapHud() {
  hudRaf = 0;
  const m = $('map'); if (!m || !$('mapScreen').classList.contains('on')) return;
  const cy = m.scrollTop + m.clientHeight * 0.55;
  let i = 0, best = 1e9;
  LAY.pts.forEach((p, k) => { const d = Math.abs(p.y - cy); if (d < best) { best = d; i = k; } });
  const si = Math.floor(i / 10), L0 = P.level(si * 10 + 1);
  const done = P.LEVELS.slice(si * 10, si * 10 + 10).filter((x, k) => (S.stars[si * 10 + k + 1] || 0) > 0).length;
  const ms = PR.maitriseOf(S, si);
  $('fW').textContent = 'Monde ' + L0.world;
  $('fS').textContent = L0.sub + ' · ' + done + '/10';
  $('fM').textContent = '★ ' + ms.stars + '/' + ms.max;
  $('fB').style.width = done * 10 + '%';
  // rail : le haut de la carte = niveau 110 ; part dorée = niveaux réussis
  const cur = Math.min(PR.current(S), P.count), max = Math.max(1, m.scrollHeight - m.clientHeight);
  const frac = 1 - m.scrollTop / max;
  $('rDone').style.height = Math.round((cur - 1) / (P.count - 1) * 100) + '%';
  $('rTh').style.top = (100 - frac * 100) + '%'; $('rTl').style.top = (100 - frac * 100) + '%';
  $('rTl').textContent = (i + 1) + ' / ' + P.count;
  // bouton « Niveau en cours » quand le niveau en cours sort de l'écran
  const cp = LAY.pts[cur - 1], vis = cp.y > m.scrollTop + 40 && cp.y < m.scrollTop + m.clientHeight - 40;
  $('goCur').hidden = vis;
}
$('map').addEventListener('scroll', () => { if (!hudRaf) hudRaf = requestAnimationFrame(mapHud); }, { passive: true });
$('goCur').onclick = () => {
  const m = $('map'), cp = LAY.pts[Math.min(PR.current(S), P.count) - 1];
  m.style.scrollBehavior = RM() ? 'auto' : 'smooth'; m.scrollTop = cp.y - m.clientHeight * 0.6; m.style.scrollBehavior = '';
  setTimeout(() => { const b = document.querySelector('.node.cur'); if (b) try { b.focus({ preventScroll: true }); } catch (e) {} }, RM() ? 0 : 450);
};

// ---------- itération 13 : la carte avance après une victoire ----------
// Sécurité : aucune donnée extérieure ; seuls des nombres (niveau, étoiles) et des positions calculées.
const LOCK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="#A0521E" stroke-width="2.4" stroke-linecap="round"/><rect x="4.5" y="10.5" width="15" height="11" rx="3" fill="#E8902A" stroke="#A0521E" stroke-width="1.6"/><circle cx="12" cy="16" r="1.8" fill="#A0521E"/></svg>';
const WALK = { stars: 120, starStep: 200, walk: 900, hold: 450, gate: 950, gateWalk: 1400 };
let celebNext = null, walkAnims = [], walkT = [], walkDone = null;
function gateSay(c) { return c && c.gate !== null && c.gate !== undefined && P.SUBS[c.gate] ? 'Porte « ' + P.SUBS[c.gate][1] + ' » ouverte. ' : ''; }
function bbLeft(p) { return 'calc(' + (p.x > 50 ? p.x - 24 : p.x + 9) + '% )'; }
function celebTiming(c) {
  const starsEnd = c.drop ? WALK.stars + (c.stars - 1) * WALK.starStep + 450 : 0;
  const gated = !!c.walk && c.gate !== null && c.gate !== undefined; // itération 19 : porte à ouvrir
  const gateAt = gated ? Math.max(starsEnd, 250) : -1;
  const walkAt = c.walk ? (gated ? gateAt + WALK.gate : Math.max(starsEnd, 250)) : 0;
  const unlockAt = c.walk ? walkAt + (gated ? WALK.gateWalk : WALK.walk) : 0;
  return { gateAt, walkAt, unlockAt, end: Math.max(starsEnd, unlockAt) + (c.walk ? WALK.hold : 120) };
}
function finishWalk() {
  walkAnims.forEach((a) => { try { a.finish(); } catch (e) {} }); walkAnims = [];
  walkT.forEach(clearTimeout); walkT = [];
  $('map').classList.remove('walking');
  const f = walkDone; walkDone = null;
  if (f) { renderMap(); f(); }
}
// ---------- itération 54 : le chemin se dessine sous les pas de l'avatar, le niveau suivant s'illumine ----------
// Veille : Candy Crush (la route se remplit jusqu'au niveau suivant pendant que le pion avance, puis le niveau s'ouvre
// avec une gerbe) ; Royal Match (le niveau suivant brille avant de s'ouvrir). Le plan vient de BimCrash.effets.
// Tout est rangé dans walkAnims / walkT : un toucher sur la carte (finishWalk) termine et redessine la carte finale.
// Sécurité : éléments créés par createElement / createElementNS, nombres du plan vérifiés ; aucun texte, aucun HTML.
function trailFx(c, t) {
  const path = $('path'), road = path.querySelector('svg.road');
  if (!road || !FX || !FX.trailPlan || !(c.n >= 1 && c.n < P.count)) return;
  const R = [LAY.start].concat(LAY.pts, [LAY.end]), a = R[c.n], b = R[c.n + 1];
  const pl = FX.trailPlan(a, b, path.clientWidth, { walkAt: t.walkAt, unlockAt: t.unlockAt, end: t.end });
  if (!pl) return;
  const num = (v) => typeof v === 'number' && isFinite(v);
  const NS = road.namespaceURI; // espace de noms SVG de la route (aucune adresse écrite dans la page)
  const mk = (tag, at) => { const e = document.createElementNS(NS, tag); Object.keys(at).forEach((k) => { if (num(at[k]) || typeof at[k] === 'string') e.setAttribute(k, String(at[k])); }); return e; };
  const anim = (el, kf, o) => { try { walkAnims.push(el.animate(kf, Object.assign({ fill: 'both' }, o))); } catch (e) {} };
  const seg = { x1: pl.x1, y1: pl.y1, x2: pl.x2, y2: pl.y2 };
  // 1. tronçon doré révélé par un masque qui avance avec l'avatar (même moment, même durée, même courbe)
  const svg = mk('svg', { class: 'chemin', 'aria-hidden': 'true', viewBox: '0 0 ' + pl.w + ' ' + LAY.H, preserveAspectRatio: 'none' });
  const mask = mk('mask', { id: 'cheminMask', maskUnits: 'userSpaceOnUse', x: -20, y: 0, width: pl.w + 40, height: LAY.H });
  const ml = mk('line', Object.assign({ class: 'cMasque', stroke: '#fff', 'stroke-width': 24, 'stroke-dasharray': pl.len + ' ' + (pl.len + 40), 'stroke-dashoffset': pl.len }, seg));
  mask.appendChild(ml); svg.appendChild(mask);
  const g = mk('g', { mask: 'url(#cheminMask)' });
  const glow = mk('line', Object.assign({ class: 'cHalo', stroke: '#FFE07A', 'stroke-width': 16, 'stroke-linecap': 'round', opacity: 0.45 }, seg));
  g.appendChild(glow);
  g.appendChild(mk('line', Object.assign({ class: 'cOr', stroke: '#FFC53D', 'stroke-width': 6, 'stroke-dasharray': '10 9', 'stroke-linecap': 'round', opacity: 0.95 }, seg)));
  svg.appendChild(g);
  // 2. traces de pas : un petit éclat là où l'avatar retombe
  pl.feet.forEach((f) => {
    if (!num(f.x) || !num(f.y) || !num(f.at)) return;
    const d = mk('circle', { class: 'cPas', cx: f.x, cy: f.y, r: FX.TRAIL.foot.r, fill: '#FFF4C2', opacity: 0 });
    svg.appendChild(d);
    anim(d, [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.5)', offset: 0.3 }, { opacity: 0, transform: 'scale(2.4)' }], { delay: f.at, duration: FX.TRAIL.foot.life, easing: 'ease-out', fill: 'forwards' });
  });
  road.after(svg);
  anim(ml, [{ strokeDashoffset: pl.len + 'px' }, { strokeDashoffset: '0px' }], { delay: pl.draw.delay, duration: pl.draw.dur, easing: pl.draw.ease });
  anim(glow, [{ opacity: 0.45 }, { opacity: 0 }], { delay: pl.beacon.peak, duration: Math.max(1, pl.beacon.end - pl.beacon.peak) });
  // 3. le niveau suivant s'illumine pendant la marche (halo et rayons derrière lui), puis s'ouvre avec une gerbe
  const node = path.querySelector('.node[data-n="' + (c.n + 1) + '"]');
  if (node && num(b.x) && num(b.y)) {
    const span = pl.beacon.end - pl.beacon.at, pk = Math.max(0.05, Math.min(0.95, (pl.beacon.peak - pl.beacon.at) / span));
    const ph = document.createElement('span'); ph.className = 'phare'; ph.setAttribute('aria-hidden', 'true');
    ph.style.left = b.x + '%'; ph.style.top = b.y + 'px'; ph.style.setProperty('--bs', pl.beacon.size + 'px');
    const clip = () => { const w = document.createElement('span'); w.className = 'cClip'; w.setAttribute('aria-hidden', 'true'); return w; }; // rien ne dépasse de la carte
    const c1 = clip(); c1.appendChild(ph); node.before(c1);
    anim(ph, [{ opacity: 0, transform: 'scale(.4)' }, { opacity: pl.beacon.glow * 0.55, transform: 'scale(.8)', offset: pk * 0.6 },
      { opacity: pl.beacon.glow, transform: 'scale(1.05)', offset: pk }, { opacity: 0, transform: 'scale(1.3)' }], { delay: pl.beacon.at, duration: span, easing: 'ease-out' });
    const ge = document.createElement('span'); ge.className = 'gerbe'; ge.setAttribute('aria-hidden', 'true');
    ge.style.left = b.x + '%'; ge.style.top = b.y + 'px';
    pl.burst.rays.forEach((r) => {
      if (!num(r.a) || !num(r.dur)) return;
      const i = document.createElement('i'); i.className = 'gRay'; ge.appendChild(i);
      anim(i, [{ opacity: 0, transform: 'rotate(' + r.a + 'deg) translateY(-24px) scaleY(.3)' }, { opacity: 1, transform: 'rotate(' + r.a + 'deg) translateY(-36px) scaleY(1)', offset: 0.35 },
        { opacity: 0, transform: 'rotate(' + r.a + 'deg) translateY(-54px) scaleY(.6)' }], { delay: pl.burst.at, duration: r.dur, easing: 'ease-out', fill: 'forwards' });
    });
    pl.burst.sparks.forEach((s) => {
      if (![s.a, s.d, s.delay, s.dur].every(num)) return;
      const i = document.createElement('i'); i.className = 'gSpk'; ge.appendChild(i);
      const rad = s.a * Math.PI / 180, dx = Math.round(Math.cos(rad) * s.d), dy = Math.round(Math.sin(rad) * s.d);
      anim(i, [{ opacity: 1, transform: 'translate(0px, 0px) scale(1)' }, { opacity: 0, transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(.3)' }],
        { delay: pl.burst.at + s.delay, duration: s.dur, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'forwards' });
    });
    const c2 = clip(); c2.appendChild(ge); node.after(c2);
  }
  // 4. trois notes douces quand le niveau s'ouvre (sinus, sous le volume des pas)
  pl.sounds.forEach((s) => { if ([s.f, s.at, s.d, s.v].every(num)) walkT.push(setTimeout(() => tone(s.f, s.d, 'sine', s.v), s.at)); });
}
// Affiche la carte puis joue : étoiles qui tombent sur le niveau réussi, marche de l'avatar et de Bim Bim,
// cadenas qui saute sur le niveau suivant. Un appui sur la carte saute l'animation.
function showMapAfterWin(c, then) {
  if (c && c.sub !== null && c.sub !== undefined) { const t0 = then, k = c.sub; then = () => openSubDone(k, t0); }
  show('mapScreen');
  if (!c || RM()) { renderMap(); if (c && c.walk) $('mapSay').textContent = gateSay(c) + 'Niveau ' + (c.n + 1) + ' débloqué.'; then && then(); return; }
  renderMap(c);
  const t = celebTiming(c), path = $('path');
  path.style.setProperty('--t', t.unlockAt / 1000 + 's');
  if (t.gateAt >= 0) {
    path.style.setProperty('--g', t.gateAt / 1000 + 's');
    walkT.push(setTimeout(() => { [196, 247, 294].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'sawtooth', 0.025), i * 110));
      setTimeout(() => { tone(659, 0.16, 'triangle'); setTimeout(() => tone(988, 0.3, 'triangle'), 120); }, 420); buzz([20, 40, 30]);
      $('mapSay').textContent = gateSay(c); }, t.gateAt));
  }
  if (c.drop) for (let k = 0; k < c.stars; k++) walkT.push(setTimeout(() => tone(880 + k * 170, 0.1, 'triangle', 0.05), WALK.stars + k * WALK.starStep + 200));
  if (c.walk) {
    const a = LAY.pts[c.n - 1], b = avatarPt(c.n + 1), o0 = t.walkAt / t.end, o1 = t.unlockAt / t.end;
    const pin = $('avPin'), bb = $('bbMap');
    const opt = { duration: t.end, easing: 'linear' };
    const kf = (fromL, fromT, toL, toT) => [
      { left: fromL, top: fromT, offset: 0 }, { left: fromL, top: fromT, offset: o0, easing: 'ease-in-out' },
      { left: toL, top: toT, offset: o1 }, { left: toL, top: toT, offset: 1 }];
    const hop = [{ translate: '0 0', offset: 0 }, { translate: '0 0', offset: o0 }];
    for (let i = 1; i <= 3; i++) {
      const m = o0 + (o1 - o0) * (i - 0.5) / 3, e = o0 + (o1 - o0) * i / 3;
      hop.push({ translate: '0 -16px', offset: m }, { translate: '0 0', offset: e });
    }
    hop.push({ translate: '0 0', offset: 1 });
    try {
      if (pin) walkAnims.push(pin.animate(kf(a.x + '%', (a.y - 96) + 'px', b.x + '%', (b.y - 96) + 'px'), opt), pin.animate(hop, opt));
      if (bb) walkAnims.push(bb.animate(kf(bbLeft(a), (a.y - 40) + 'px', bbLeft(b), (b.y - 40) + 'px'), opt));
    } catch (e) {}
    trailFx(c, t); // itération 54 : le chemin se dessine, le niveau suivant s'illumine puis s'ouvre
    for (let i = 0; i < 3; i++) walkT.push(setTimeout(() => { tone(330 + i * 40, 0.06, 'sine', 0.04); buzz(6); }, t.walkAt + WALK.walk * (i + 0.5) / 3));
    walkT.push(setTimeout(() => { tone(784, 0.14, 'triangle'); setTimeout(() => tone(1046, 0.22, 'triangle'), 110); buzz(20);
      $('mapSay').textContent = 'Niveau ' + (c.n + 1) + ' débloqué.'; }, t.unlockAt));
    const m = $('map');
    requestAnimationFrame(() => { m.style.scrollBehavior = 'auto'; m.scrollTop = (a.y + b.y) / 2 - m.clientHeight * 0.55; m.style.scrollBehavior = ''; });
  }
  $('map').classList.add('walking');
  walkDone = then || (() => {});
  walkT.push(setTimeout(finishWalk, t.end));
}
$('map').addEventListener('click', (e) => { if (walkDone) { e.stopPropagation(); e.preventDefault(); finishWalk(); } }, true);

// ---------- itération 16 : carte basse du niveau choisi (maquette « 1 · La carte ») ----------
// Veille : Royal Match et Candy Crush gardent le joueur sur la carte : un appui sur un niveau montre ce niveau
// (titre, étoiles, état) avec un gros bouton « Jouer » ; la fiche complète ne s'ouvre qu'ensuite.
// Ici : la carte basse montre d'office le niveau en cours ; un 2e appui sur le même niveau ouvre la fiche.
// Sécurité : textes posés en textContent ; seuls des nombres et des dessins fixes en HTML.
let picked = 0;
const STAR_TXT = ['', 'Compris', 'Bien compris', 'Maîtrisé'];
function pickNode(n) {
  if (!(n >= 1 && n <= P.count)) return;
  if (n === picked && PR.canPlay(S, n, now()).ok) { openLevel(n); return; }
  picked = n;
  paintPop(true);
  tone(660, 0.05, 'triangle', 0.04);
  const g = $('popGo');
  if (!g.hidden) try { g.focus({ preventScroll: true }); } catch (e) {}
}
function paintPop(flash) {
  const n = picked, L = P.level(n), st = S.stars[n] || 0, chk = PR.canPlay(S, n, now()), cur = PR.current(S);
  document.querySelectorAll('.node.picked').forEach((b) => b.classList.remove('picked'));
  const nb = document.querySelector('.node[data-n="' + n + '"]'); if (nb) nb.classList.add('picked');
  $('popT').textContent = 'Niveau ' + n + ' · ' + (L.last ? 'Maison ' + L.sub : L.label);
  const p = $('popP'); p.textContent = '';
  if (st) {
    const s = document.createElement('span'); s.className = 'pstars'; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = [1, 2, 3].map((k) => k <= st ? STAR_ON : STAR_OFF).join('');
    p.append(s, STAR_TXT[st] + (st === 3 ? '. Rejoue pour le plaisir.' : '. Rejoue pour viser la ' + (st + 1) + 'e étoile.'));
  } else if (n === cur && chk.ok) p.textContent = L.world + ' · ' + L.sub + ' · ' + L.moves + ' coups. À toi de jouer !';
  else if (n === cur && chk.reason === 'vies') p.textContent = 'Plus de vies. Une vie revient dans ' + Math.ceil(PR.nextLifeIn(S, now()) / 60000) + ' min.';
  else if (n === cur && chk.reason === 'poches') p.textContent = 'Remplis d’abord tes deux poches pour ouvrir la Bourse.';
  else p.textContent = 'Fermé : finis d’abord le niveau ' + Math.min(cur, P.count) + '.';
  const open = !!st || n === cur;
  $('popGo').hidden = !open; $('popLock').hidden = open;
  if (!$('popLock').firstChild) $('popLock').innerHTML = LOCK_SVG;
  $('popGo').textContent = st ? 'Rejouer' : 'Jouer';
  $('popGo').classList.toggle('re', !!st);
  $('popGo').setAttribute('aria-label', (st ? 'Rejouer' : 'Jouer') + ' le niveau ' + n);
  const pop = $('pop');
  if (flash) { pop.classList.remove('flash'); void pop.offsetWidth; pop.classList.add('flash'); }
}
$('popGo').onclick = () => openLevel(picked);

// ---------- itération 16 : boosters choisis avant le niveau (cauris virtuels) ----------
const BOOST_IMG = { billetH: 'billet', bimbim: 'bimbim', cauriOr: 'cauri' };
const BOOST_LABEL = { billetH: 'Billet', bimbim: 'Bim Bim', cauriOr: 'Cauri d’or' };
let boostPick = [], boostStart = [];
function renderBoosts(n, guided) {
  const box = $('lvlBoosts'), offer = PR.boostOffer(S, guided), chk = PR.canPlay(S, n, now());
  boostPick = boostPick.filter((id) => offer.some((o) => o.id === id && !o.free));
  box.hidden = !offer.length || !chk.ok;
  if (box.hidden) { boostPick = []; return; }
  const spent = boostPick.reduce((t, id) => t + PR.BOOST_PRICE[id], 0), left = S.cauris - spent;
  $('lvlPurse').textContent = left + ' cauris';
  const list = $('lvlBList'); list.textContent = '';
  offer.forEach((o) => {
    const on = boostPick.indexOf(o.id) >= 0, b = document.createElement('button');
    b.type = 'button'; b.className = 'bst' + (o.free ? ' free' : ''); b.dataset.b = o.id;
    b.setAttribute('aria-pressed', on || o.free ? 'true' : 'false');
    b.disabled = o.free || (!on && o.price > left);
    const im = document.createElement('img'); im.src = ASSET(BOOST_IMG[o.id]); im.alt = '';
    const nm = document.createElement('span'); nm.textContent = BOOST_LABEL[o.id];
    const pr = document.createElement('span'); pr.className = 'pr';
    if (o.free) pr.textContent = 'Offert';
    else { const c = document.createElement('img'); c.src = ASSET('cauri'); c.alt = ''; pr.append(c, String(o.price)); }
    b.append(im, nm, pr);
    b.setAttribute('aria-label', BOOST_LABEL[o.id] + (o.free ? ', offert par ta série' : ', ' + o.price + ' cauris' + (on ? ', choisi' : '')));
    list.appendChild(b);
  });
  $('lvlBNote').textContent = boostPick.length ? 'Tu commences avec ' + boostNames(boostPick) + ' sur le plateau (−' + spent + ' cauris).' : 'Facultatif : un coup de main payé en cauris du jeu.';
}
$('lvlBList').addEventListener('click', (e) => {
  const b = e.target.closest('.bst'); if (!b || b.disabled) return;
  const id = b.dataset.b, i = boostPick.indexOf(id);
  if (i >= 0) boostPick.splice(i, 1); else if (Object.prototype.hasOwnProperty.call(PR.BOOST_PRICE, id)) boostPick.push(id);
  tone(i >= 0 ? 520 : 780, 0.07, 'triangle', 0.05); buzz(8);
  renderBoosts(pending, !!(P.level(pending).tutorial && !S.stars[pending]));
  const again = $('lvlBList').querySelector('[data-b="' + id + '"]'); if (again) try { again.focus(); } catch (e2) {}
});

// ---------- feuille niveau ----------
let pending = 0;
function openLevel(n) {
  const L = P.level(n), chk = PR.canPlay(S, n, now()), st = S.stars[n] || 0;
  pending = n;
  // itération 17 : en-tête aux couleurs du monde, numéro dans un rond, étoiles déjà gagnées
  $('lvlHead').style.setProperty('--lc', /^#[0-9A-Fa-f]{6}$/.test(L.color) ? L.color : '#2B6FD9');
  $('lvlNum').textContent = String(n);
  $('lvlW').textContent = 'Monde ' + L.world + ' · ' + L.sub;
  $('lvlT').textContent = '';
  const srN = document.createElement('span'); srN.className = 'sr'; srN.textContent = 'Niveau ' + n + ' · ';
  $('lvlT').append(srN, L.last ? 'Maison ' + L.sub : L.label);
  $('lvlStars').innerHTML = [1, 2, 3].map((k) => (st >= k ? STAR_ON : STAR_OFF)).join('');
  $('lvlStars').setAttribute('aria-label', st ? st + ' étoile' + (st > 1 ? 's' : '') + ' sur 3' : 'Pas encore d’étoile');
  const msg = {
    ordre: 'Il s’ouvre quand tu as fini les niveaux d’avant.',
    poches: 'Remplis d’abord tes deux poches (Sécurité et Projet) : rejoue des niveaux pour gagner des points et des combinaisons.',
    vies: 'Plus de vies pour l’instant. Une vie revient dans ' + Math.ceil(PR.nextLifeIn(S, now()) / 60000) + ' min. Bim Bim fait une sieste.'
  };
  const help = PR.assist(S, n, !!(L.tutorial && !st));
  // itération 17 : le monde et les coups sont déjà dans l'en-tête et les grandes cases : ici, seulement l'état du niveau
  $('lvlP').textContent = chk.ok ? (st ? 'Réussi avec ' + st + ' étoile' + (st > 1 ? 's' : '') + '. Rejoue pour en gagner plus.' : '') : msg[chk.reason] || '';
  $('lvlP').hidden = !$('lvlP').textContent;
  $('lvlAssist').textContent = help ? 'Coup de pouce de Bim Bim : +' + help.moves + ' coups' + (help.boosts.length ? ' et un billet sur le plateau' : '') + '. Ce niveau te résiste, c’est normal : on avance ensemble.' : '';
  $('lvlAssist').style.display = help ? '' : 'none';
  // itération 17 : objectifs en grandes cases (comme la fiche de Candy Crush / Royal Match), coups en premier
  const mv = L.moves + (help ? help.moves : 0);
  $('lvlGoals').innerHTML = '<div class="gbig mv" style="--i:0"><span class="mvi">' + MOVES_SVG + '</span><b>' + Number(mv) + '</b><small>coups</small></div>' +
    L.goals.map((x, i) => '<div class="gbig" style="--i:' + (i + 1) + '">' + goalIcon(L, x) + '<b>' + (x.kind === 'sand' ? 'Tout' : x.kind === 'lock' ? Number(lockTotal(L)) : x.kind === 'box' ? Number(boxLayers(L) + creditTotal(L)) : Number(x.n)) + '</b><small>' + esc(x.kind === 'sand' ? 'le sable' : goalName(L, x)) + '</small></div>').join('');
  $('lvlGoals').setAttribute('aria-label', mv + ' coups. Objectif : ' + L.goals.map((x) => goalText(L, x)).join(', '));
  $('lvlGoals').setAttribute('role', 'group');
  boardPreview(L); // itération 29
  $('lvlBB').src = ASSET(!chk.ok ? 'bimbim-dort' : TIER_MSG[L.tier] ? 'bimbim-question' : st ? 'bimbim-danse' : 'bimbim-joie');
  $('lvlSayT').textContent = !chk.ok ? 'Bim Bim attend' : L.tutorial && !st ? 'Bim Bim te montre' : 'Le conseil de Bim Bim';
  const tierBox = $('lvlTier');
  tierBox.textContent = TIER_MSG[L.tier] ? L.tierLabel + ' · ' + TIER_MSG[L.tier].split(' : ')[1] : '';
  tierBox.className = 'tierInfo ' + (L.tier || ''); tierBox.style.display = TIER_MSG[L.tier] ? '' : 'none';
  $('lvlTip').textContent = L.tutorial && !st ? L.tutorial.text : L.tip;
  const boosts = PR.serieBoosts(S, !!(L.tutorial && !st));
  $('lvlSerie').textContent = boosts.length ? (boosts.length === 3 ? 'Super Bim Bim ! ' : '') + 'Série de ' + Math.min(S.serie, PR.SERIE_MAX) + ' victoire' + (S.serie > 1 ? 's' : '') + ' : tu commences avec ' + boostNames(boosts) + '.' : (L.tutorial && !st ? 'Niveau guidé : ta série est en pause.' : '');
  $('lvlSerie').style.display = $('lvlSerie').textContent ? '' : 'none';
  if (picked !== n) { picked = n; paintPop(false); }
  boostPick = []; renderBoosts(n, !!(L.tutorial && !st));
  $('lvlPlay').textContent = st ? 'Rejouer' : 'Jouer';
  $('lvlPlay').disabled = !chk.ok; $('lvlPlay').style.opacity = chk.ok ? 1 : 0.45;
  $('lvl').classList.add('on'); $('lvlPlay').focus();
  sheetFx(L); // itération 57
}
$('lvlClose').onclick = () => { sheetStop(); $('lvl').classList.remove('on'); };
$('lvlPlay').onclick = () => {
  const n = pending, g = !!(P.level(n).tutorial && !S.stars[n]);
  if (!PR.canPlay(S, n, now()).ok) return;
  const bought = PR.buyBoosts(S, boostPick, g);
  if (bought === null) { renderBoosts(n, g); return; } // prix ou choix refusé : rien n'est débité
  boostStart = bought; boostPick = [];
  if (bought.length) { save(); emit('boosters', { n: n, count: bought.length }); }
  sheetStop(); $('lvl').classList.remove('on'); goLevel(n);
};

// ---------- itération 57 : la fiche du niveau se remplit (plateau case par case, obstacles, objectifs qui comptent) ----------
let shT = [], shAn = [], shFin = [];
function sheetStop() {
  shT.forEach(clearTimeout); shT = [];
  shAn.forEach((a) => { try { a.cancel(); } catch (e) {} }); shAn = [];
  shFin.forEach((f) => { f.b.textContent = f.txt; f.b.classList.remove('cnt'); }); shFin = [];
}
function sheetFx(L) {
  sheetStop();
  if (RM() || !FX || !FX.sheetPlan || !L) return false;
  const num = (v) => typeof v === 'number' && isFinite(v);
  const rects = $('lvlBoardSvg') ? $('lvlBoardSvg').querySelectorAll('rect') : [];
  const at = {}, obst = [];
  let k = 0;
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) { // même ordre que boardPreview
    if (!L.mask || L.mask[r][c] !== '1') continue;
    const q = rects[k++]; if (!q) continue;
    at[r * 64 + c] = q;
    if (!/^p[01]$/.test(q.getAttribute('class') || '')) obst.push([r, c]); // sable, cadenas, factures, crédits
  }
  const bs = Array.prototype.slice.call(document.querySelectorAll('#lvlGoals .gbig b'));
  const vals = bs.map((b) => (/^\d{1,4}$/.test(b.textContent) ? Number(b.textContent) : null));
  const pl = FX.sheetPlan(L.rows, L.cols, L.mask, obst, vals);
  if (!pl) return false;
  const anim = (el, kf, o) => { try { const a = el.animate(kf, o); shAn.push(a); return a; } catch (e) { return null; } };
  // 1. la silhouette se remplit en vague (haut-gauche → bas-droite)
  pl.cells.forEach((x) => { const q = at[x.r * 64 + x.c]; if (q && num(x.delay) && num(x.dur)) anim(q, [{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.12)', offset: 0.7 }, { opacity: 1, transform: 'none' }], { duration: x.dur, delay: x.delay, easing: 'ease-out', fill: 'backwards' }); });
  // 2. les obstacles sautent un par un, une fois le plateau posé
  pl.obst.forEach((x) => { const q = at[x.r * 64 + x.c]; if (q && num(x.delay) && num(x.dur)) anim(q, [{ transform: 'none' }, { transform: 'scale(1.45)', offset: 0.45 }, { transform: 'none' }], { duration: x.dur, delay: x.delay, easing: 'ease-in-out' }); });
  // 3. les nombres des grandes cases montent jusqu'à leur valeur (le CSS de l'itération 17 les fait entrer)
  pl.boxes.forEach((x) => {
    const b = bs[x.i]; if (!b || x.to === null || !x.ticks.length) return;
    shFin.push({ b: b, txt: b.textContent }); b.classList.add('cnt'); b.textContent = '0';
    x.ticks.forEach((tk) => { if (num(tk.v) && num(tk.at)) shT.push(setTimeout(() => { b.textContent = String(tk.v); }, tk.at)); });
  });
  // 4. sons doux, seulement si la fiche est encore ouverte
  pl.sounds.forEach((s) => { if ([s.f, s.at, s.d, s.v].every(num)) shT.push(setTimeout(() => { if ($('lvl').classList.contains('on')) tone(s.f, s.d, 'sine', s.v); }, s.at)); });
  shT.push(setTimeout(() => { shFin.forEach((f) => { f.b.textContent = f.txt; f.b.classList.remove('cnt'); }); shFin = []; shAn = []; shT = []; }, pl.total + 40));
  return true;
}

// ---------- plateau ----------
let G = null, L = null, busy = false, els = {}, cs = 48, sel = null, idleT = 0, hintM = null, hintE = [], extraUsed = false;
let guide = null, guided = false, serieBefore = 0;
const BOOST_NAMES = { billetH: 'un billet', bimbim: 'Bim Bim', cauriOr: 'un cauri d’or' };
function boostNames(list) { const n = list.map((b) => BOOST_NAMES[b]); return n.length > 1 ? n.slice(0, -1).join(', ') + ' et ' + n[n.length - 1] : n[0]; }
function show(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id)); }

function startLevel(n, introAt) { // itération 41 : introAt = délai avant l'entrée en scène des pièces (ouverture du rideau)
  hideNewRule(); // itération 26 : jamais de bandeau resté d'une partie précédente
  L = P.level(n); G = core.createGame(L); extraUsed = false; guide = null;
  // niveau guidé : seulement tant qu'il n'est pas réussi (on ne refait pas le tutoriel à chaque fois)
  guided = !!(L.tutorial && !S.stars[n]);
  if (guided) guide = core.plantTutorial(G, L.tutorial.kind, L.tutorial.t);
  const boosts = PR.serieBoosts(S, guided);
  boosts.forEach((b) => core.placeSpecial(G, b));
  // itération 16 : boosters payés dans la fiche (un seul usage, consommés au départ)
  const bought = guided ? [] : boostStart; boostStart = [];
  bought.forEach((b) => core.placeSpecial(G, b));
  // itération 4 : coup de pouce après plusieurs échecs (gratuit, annoncé, jamais sur un niveau guidé)
  const help = PR.assist(S, n, guided);
  if (help) { core.addMoves(G, help.moves); help.boosts.forEach((b) => core.placeSpecial(G, b)); }
  show('game');
  $('game').style.setProperty('--wc', L.color); $('game').dataset.w = WORLD_KEY[L.world] || '';
  kc = null; $('kbSay').textContent = '';
  $('gLabel').innerHTML = '';
  const t = document.createElement('span'); t.textContent = 'Niveau ' + n + ' · ' + (L.last ? 'Grande étape' : L.label);
  const sm = document.createElement('small'); sm.textContent = L.world + ' · ' + L.sub + ' · plateau ' + (L.shape && L.shape !== 'carré' ? L.shape + ' ' : '') + L.rows + ' × ' + L.cols;
  $('gLabel').append(t, sm);
  goalsReset(); starsReset(); buildBoard(); renderHud(); // itérations 42 et 52
  const spg = L.goals.find((x) => x.kind === 'special');
  const HOW = { billet: '4 pareilles alignées font un billet', bimbim: 'un L ou un T fait venir Bim Bim', cauri: '5 pareilles alignées font un cauri d’or', or: '4 pareilles en carré font des pièces d’or' };
  say(guide ? L.tutorial.text : spg ? 'Défi : ' + goalText(L, spg).toLowerCase() + '. Rappel : ' + HOW[spg.sp] + '.' : L.tip);
  setBB(guide ? 'bimbim-question' : 'bimbim', 'calm');
  if (boosts.length) { banner(boosts.length === 3 ? 'Super Bim Bim !' : 'Série de ' + boosts.length + ' !'); if (!guide) say('Ta série t’offre ' + boostNames(boosts) + ' sur le plateau. ' + L.tip); }
  if (bought.length) { if (!boosts.length) banner('Boosters prêts !'); say((boosts.length ? 'Ta série t’offre ' + boostNames(boosts) + ', et tu as pris ' : 'Tes boosters sont sur le plateau : ') + boostNames(bought) + '. ' + L.tip); }
  if (help) { banner('Coup de pouce !'); setBB('bimbim-joie', 'joy'); say('Coup de pouce : +' + help.moves + ' coups' + (help.boosts.length ? ' et un billet' : '') + '. Prends ton temps, regarde bien le plateau.'); }
  emit('level-start', { n: n, assist: help ? help.level : 0 });
  introPrep(introAt); // itération 41
  if (guide) showGuide(); else { armIdle(); if (!newRuleIntro()) shapeIntro(); } // itération 30
}
// ---------- itération 26 : nouvelle règle « carré de 4 » ----------
// Veille : Royal Match (hélice) et Candy Crush (poisson) font naître une pièce volante d'un carré de 4 pareilles.
// Découverte une seule fois (bimcrash.v1.regles), hors niveaux guidés, sans bloquer le plateau : un bandeau,
// un carré possible posé sur le plateau, et l'indice qui le montre. Textes fixes, images du jeu.
function rulesSeen() { try { const r = JSON.parse(localStorage.getItem(KEY + '.regles') || '[]'); return Array.isArray(r) ? r.filter((x) => x === 'carre' || x === 'cadenas' || x === 'cadenas2' || x === 'facture' || x === 'facture2' || x === 'projet' || x === 'credit') : []; } catch (e) { return []; } }
function ruleMark(k) { const s = rulesSeen(); if (s.indexOf(k) < 0) s.push(k); try { localStorage.setItem(KEY + '.regles', JSON.stringify(s)); } catch (e) {} }
let ruleT = 0;
function hideNewRule() { clearTimeout(ruleT); const d = $('newRule'); if (d) { d.id = ''; d.classList.remove('on'); setTimeout(() => d.remove(), 320); } }
// itération 28 : découverte du cadenas, une seule fois, au premier niveau qui en a (niveau 36 « Imprévus »)
function lockIntro() {
  ruleMark('cadenas');
  const d = document.createElement('div'); d.id = 'newRule'; d.setAttribute('role', 'status');
  const im = document.createElement('img'); im.className = 'lkI'; im.src = CADENAS_SVG; im.alt = '';
  const tx = document.createElement('span'); const b = document.createElement('b'); b.textContent = 'Nouveau : dépense imprévue !';
  tx.append(b, 'Un cadenas bloque la pièce. Aligne-la, ou fais partir une pièce juste à côté, pour l’ouvrir.');
  d.append(im, tx); $('game').appendChild(d);
  requestAnimationFrame(() => d.classList.add('on'));
  ruleT = setTimeout(hideNewRule, 8000);
  say('Une dépense imprévue bloque des pièces. Fais partir une pièce juste à côté d’un cadenas pour l’ouvrir.');
}
// itération 31 : découverte du cadenas double, une seule fois, au premier niveau qui en a (niveau 70 depuis 0.35.0, 86 avant)
function lock2Intro() {
  ruleMark('cadenas2');
  const d = document.createElement('div'); d.id = 'newRule'; d.className = 'lock2'; d.setAttribute('role', 'status');
  const pic = document.createElement('span'); pic.className = 'lk2I'; pic.setAttribute('aria-hidden', 'true');
  const i2 = document.createElement('img'); i2.src = CADENAS2_SVG; i2.alt = '';
  const i1 = document.createElement('img'); i1.src = CADENAS_SVG; i1.alt = '';
  pic.append(i2, i1);
  const tx = document.createElement('span'); const b = document.createElement('b'); b.textContent = 'Nouveau : gros imprévu !';
  tx.append(b, 'Le cadenas double demande deux coups : le premier retire un tour, le second l’ouvre.');
  d.append(pic, tx); $('game').appendChild(d);
  requestAnimationFrame(() => d.classList.add('on'));
  ruleT = setTimeout(hideNewRule, 8000);
  say('Gros imprévu ? L’épargne de sécurité sert à ça !');
  return true;
}
// itération 33 : découverte des factures, une seule fois, au premier niveau qui en a (niveau 26, Budget → Équilibrer)
function boxIntro() {
  ruleMark('facture');
  const d = document.createElement('div'); d.id = 'newRule'; d.className = 'box'; d.setAttribute('role', 'status');
  const im = document.createElement('img'); im.className = 'bxI'; im.src = FACTURE_SVG; im.alt = '';
  const tx = document.createElement('span'); const b = document.createElement('b'); b.textContent = 'Nouveau : factures à payer !';
  tx.append(b, 'Une facture bloque la case. Fais partir une pièce juste à côté pour la payer.');
  d.append(im, tx); $('game').appendChild(d);
  requestAnimationFrame(() => d.classList.add('on'));
  ruleT = setTimeout(hideNewRule, 8000);
  say('Les factures se paient avant les envies !');
  return true;
}
// itération 34 : découverte de la facture en retard, une seule fois, au premier niveau qui en a (niveau 35, Coffre et sécurité)
function box2Intro() {
  ruleMark('facture2');
  const d = document.createElement('div'); d.id = 'newRule'; d.className = 'box2'; d.setAttribute('role', 'status');
  const pic = document.createElement('span'); pic.className = 'bx2I'; pic.setAttribute('aria-hidden', 'true');
  const i2 = document.createElement('img'); i2.src = FACTURE2_SVG; i2.alt = '';
  const i1 = document.createElement('img'); i1.src = FACTURE_SVG; i1.alt = '';
  pic.append(i2, i1);
  const tx = document.createElement('span'); const b = document.createElement('b'); b.textContent = 'Nouveau : facture en retard !';
  tx.append(b, 'Elle se paie en deux fois : fais partir deux fois une pièce juste à côté.');
  d.append(pic, tx); $('game').appendChild(d);
  requestAnimationFrame(() => d.classList.add('on'));
  ruleT = setTimeout(hideNewRule, 8000);
  say('Un retard coûte plus cher. Le coffre l’évite !');
  return true;
}
// itération 36 : la facture devient « échéance de projet » dans Mes projets, une seule fois (niveau 45)
function projetIntro() {
  ruleMark('projet');
  const d = document.createElement('div'); d.id = 'newRule'; d.className = 'box2'; d.setAttribute('role', 'status');
  const pic = document.createElement('span'); pic.className = 'bx2I'; pic.setAttribute('aria-hidden', 'true');
  const i2 = document.createElement('img'); i2.src = FACTURE2_SVG; i2.alt = '';
  const i1 = document.createElement('img'); i1.src = FACTURE_SVG; i1.alt = '';
  pic.append(i2, i1);
  const tx = document.createElement('span'); const b = document.createElement('b'); b.textContent = 'Échéances de projet !';
  tx.append(b, 'Paie chaque échéance avant la date. En retard, elle se paie en deux fois.');
  d.append(pic, tx); $('game').appendChild(d);
  requestAnimationFrame(() => d.classList.add('on'));
  ruleT = setTimeout(hideNewRule, 8000);
  say('Un peu chaque mois : le projet reste à l’heure !');
  return true;
}
// itération 38 : découverte du crédit qui grossit, une seule fois, au premier niveau qui en a (niveau 75, Âge de liberté)
function creditIntro() {
  ruleMark('credit');
  const d = document.createElement('div'); d.id = 'newRule'; d.className = 'credit'; d.setAttribute('role', 'status');
  const im = document.createElement('img'); im.className = 'crI'; im.src = CREDIT_SVG; im.alt = '';
  const tx = document.createElement('span'); const b = document.createElement('b'); b.textContent = 'Nouveau : crédit qui grossit !';
  tx.append(b, 'Rembourse un crédit à chaque coup. Sinon, les intérêts le font grossir d’une case.');
  d.append(im, tx); $('game').appendChild(d);
  requestAnimationFrame(() => d.classList.add('on'));
  ruleT = setTimeout(hideNewRule, 8000);
  say('Un crédit coûte des intérêts : rembourse-le vite !');
  return true;
}
function newRuleIntro() {
  if (creditTotal(L) && rulesSeen().indexOf('credit') < 0) return creditIntro(); // itération 38
  if (boxTotal(L) && rulesSeen().indexOf('facture') < 0) return boxIntro(); // itération 33
  if (boxDoubles(L) && rulesSeen().indexOf('facture2') < 0) return box2Intro(); // itération 34
  if (boxTotal(L) && L.sub === 'Mes projets' && rulesSeen().indexOf('projet') < 0) return projetIntro(); // itération 36
  if (lockTotal(L) && rulesSeen().indexOf('cadenas') < 0) { lockIntro(); return true; }
  if (lockDoubles(L) && rulesSeen().indexOf('cadenas2') < 0) { lock2Intro(); return true; } // itération 31
  if (L.n < 6 || rulesSeen().indexOf('carre') >= 0) return;
  ruleMark('carre');
  const t = (L.goals.find((x) => x.kind === 'collect') || { t: 0 }).t;
  const mv = core.plantTutorial(G, 'carre', t);
  if (mv) drawPieces(core.snapshot(G), []);
  const d = document.createElement('div'); d.id = 'newRule'; d.setAttribute('role', 'status');
  const sq = document.createElement('span'); sq.className = 'sq'; sq.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 4; i++) sq.insertAdjacentHTML('beforeend', pieceHTML(L.pieces[t]).replace(/^<span/, '<span style="width:18px;height:18px;font-size:12px;display:grid;place-items:center;border-radius:5px;position:static"'));
  const eq = document.createElement('span'); eq.className = 'eq'; eq.textContent = '→'; eq.setAttribute('aria-hidden', 'true');
  const im = document.createElement('img'); im.className = 'res'; im.src = ASSET('pieces-or'); im.alt = '';
  const tx = document.createElement('span'); const b = document.createElement('b'); b.textContent = 'Nouveau !';
  tx.append(b, '4 pareilles en carré : des pièces d’or qui s’envolent vers ton objectif.');
  d.append(sq, eq, im, tx); $('game').appendChild(d);
  requestAnimationFrame(() => d.classList.add('on'));
  ruleT = setTimeout(hideNewRule, 7000);
  say('Nouveau : 4 pièces pareilles en carré font des pièces d’or. Elles s’envolent vers ce qu’il te reste à faire.');
  if (mv) { clearTimeout(idleT); idleT = setTimeout(() => { if (!busy && G && G.status === 'play' && !hintM) paintHint(mv, false); }, 1500); }
  return true;
}
// Itération 29 : silhouette du plateau (forme, cases, sable, cadenas) sur la fiche du niveau. Dessinée élément par
// élément (createElementNS) à partir des chaînes « 0/1 » du parcours : aucune donnée saisie, aucun innerHTML.
const SHAPE_SAY = { 'carré': 'carré', 'porte-monnaie': 'en porte-monnaie', enveloppe: 'en enveloppe', coffre: 'en coffre', calendrier: 'en calendrier', calebasse: 'en calebasse', arbre: 'en arbre', sablier: 'en sablier', marches: 'en marches', 'coins taillés': 'aux coins taillés' };
// Itération 30 : « Nouvelle forme ! » (veille : Candy Crush et Royal Match présentent chaque nouveauté du plateau
// une seule fois, par un bandeau court qui ne bloque pas le jeu). Formes vues : bimcrash.v1.formes (liste fermée).
const SHAPE_WHY = {
  'porte-monnaie': 'Le plateau devient un porte-monnaie : ce qui entre se range ici.',
  enveloppe: 'Le plateau devient une enveloppe : chaque argent a sa place.',
  coffre: 'Le plateau devient un coffre aux coins arrondis : il garde ton épargne de sécurité.',
  calendrier: 'Un projet a une date : le plateau devient un calendrier.',
  calebasse: 'Dans un cercle d’épargne, chacun met sa part : le plateau devient une calebasse.',
  arbre: 'L’argent placé pousse lentement, comme un arbre : le plateau devient un arbre.', // itération 32
  sablier: 'Le temps travaille pour l’argent placé : le plateau devient un sablier.',
  'coins taillés': 'Les coins sont taillés : moins de place, regarde bien avant de jouer.',
  marches: 'Le plateau monte en marches, comme un cours suivi sur des années.'
};
function shapesSeen() { try { const r = JSON.parse(localStorage.getItem(KEY + '.formes') || '[]'); return Array.isArray(r) ? r.filter((x) => Object.prototype.hasOwnProperty.call(SHAPE_WHY, x)) : []; } catch (e) { return []; } }
function shapeMark(k) { if (!Object.prototype.hasOwnProperty.call(SHAPE_WHY, k)) return; const s = shapesSeen(); if (s.indexOf(k) < 0) s.push(k); try { localStorage.setItem(KEY + '.formes', JSON.stringify(s)); } catch (e) {} }
function shapeIsNew(L) { return !!(L && Object.prototype.hasOwnProperty.call(SHAPE_WHY, L.shape) && shapesSeen().indexOf(L.shape) < 0 && !S.stars[L.n]); }
function shapeSvg(L, cls) {
  const NS = 'http://www.w3.org/2000/svg', k = 10, svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', cls); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  svg.setAttribute('viewBox', '0 0 ' + L.cols * k + ' ' + L.rows * k);
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
    if (!L.mask || L.mask[r][c] !== '1') continue;
    const q = document.createElementNS(NS, 'rect');
    q.setAttribute('x', c * k + 0.8); q.setAttribute('y', r * k + 0.8); q.setAttribute('width', k - 1.6); q.setAttribute('height', k - 1.6); q.setAttribute('rx', 2.2);
    if ((r + c) % 2) q.setAttribute('class', 'p1');
    svg.appendChild(q);
  }
  return svg;
}
function shapeIntro() {
  if (!L || !Object.prototype.hasOwnProperty.call(SHAPE_WHY, L.shape)) return false;
  const isNew = shapeIsNew(L); shapeMark(L.shape);
  if (!isNew) return false;
  const d = document.createElement('div'); d.id = 'newRule'; d.setAttribute('role', 'status'); d.className = 'shape';
  const tx = document.createElement('span'); const b = document.createElement('b'); b.textContent = 'Nouvelle forme !';
  tx.append(b, SHAPE_WHY[L.shape]);
  d.append(shapeSvg(L, 'shp'), tx); $('game').appendChild(d);
  requestAnimationFrame(() => d.classList.add('on'));
  ruleT = setTimeout(hideNewRule, 6000);
  say('Plateau ' + SHAPE_SAY[L.shape] + ' : les pièces ne tombent que dans ses cases.');
  return true;
}
function boardPreview(L) {
  const box = $('lvlBoard'), svg = $('lvlBoardSvg');
  if (!box || !svg) return;
  while (svg.firstChild) svg.removeChild(svg.firstChild);
  const NS = 'http://www.w3.org/2000/svg', k = 10;
  svg.setAttribute('viewBox', '0 0 ' + L.cols * k + ' ' + L.rows * k);
  svg.style.aspectRatio = L.cols + ' / ' + L.rows;
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
    if (!L.mask || L.mask[r][c] !== '1') continue;
    const q = document.createElementNS(NS, 'rect');
    const lk = L.locks && (L.locks[r][c] === '1' || L.locks[r][c] === '2'), lk2 = L.locks && L.locks[r][c] === '2', sd = L.sand && L.sand[r][c] === '1', bx = L.boxes && (L.boxes[r][c] === '1' || L.boxes[r][c] === '2'), bx2 = L.boxes && L.boxes[r][c] === '2', crd = L.boxes && L.boxes[r][c] === 'c'; // itérations 31, 33, 34 et 38
    q.setAttribute('x', c * k + 0.8); q.setAttribute('y', r * k + 0.8); q.setAttribute('width', k - 1.6); q.setAttribute('height', k - 1.6); q.setAttribute('rx', 2.2);
    q.setAttribute('class', crd ? 'pcr' : bx2 ? 'pb2' : bx ? 'pb' : lk2 ? 'pl2' : lk ? 'pl' : sd ? 'ps' : (r + c) % 2 ? 'p1' : 'p0');
    svg.appendChild(q);
  }
  const n = Number(L.cells) || 0;
  $('lvlBoardT').textContent = '';
  const b = document.createElement('b'); b.textContent = 'Plateau ' + (SHAPE_SAY[L.shape] || 'carré');
  const s = document.createElement('span'); s.textContent = n + ' cases · ' + L.rows + ' lignes × ' + L.cols + ' colonnes' + (n >= 72 ? ' · grand plateau' : '') + (lockDoubles(L) ? ' · ' + lockDoubles(L) + ' cadenas doubles' : '') + (boxTotal(L) ? ' · ' + boxTotal(L) + ' factures' + (boxDoubles(L) ? ' dont ' + boxDoubles(L) + ' en retard' : '') : '') + (creditTotal(L) ? ' · ' + creditTotal(L) + ' crédits qui grossissent' : ''); // itérations 31, 33 et 34
  $('lvlBoardT').append(b, s);
  if (shapeIsNew(L)) { const nw = document.createElement('span'); nw.className = 'nw'; nw.textContent = 'Nouvelle forme'; $('lvlBoardT').append(nw); } // itération 30
  box.hidden = false;
}
function buildBoard() {
  // itération 29 : on retire le vrai padding de #boardWrap (avant : 8 px au lieu de 16, la dernière colonne dépassait de 4 à 8 px)
  const bw = $('boardWrap'), bst = getComputedStyle(bw);
  const W = Math.min(bw.clientWidth - (parseFloat(bst.paddingLeft) || 0) - (parseFloat(bst.paddingRight) || 0), 470);
  const Hh = bw.clientHeight - (parseFloat(bst.paddingTop) || 0) - (parseFloat(bst.paddingBottom) || 0);
  cs = Math.floor(Math.min(W / L.cols, Hh / L.rows, 60));
  const b = $('board');
  b.style.width = cs * L.cols + 'px'; b.style.height = cs * L.rows + 'px'; b.style.setProperty('--cs', cs + 'px');
  b.querySelectorAll('.cell,.pc,.float,.kcur,.lk,.bx').forEach((e) => e.remove());
  els = {};
  const frag = document.createDocumentFragment();
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
    if (!G.mask[r][c]) continue;
    const d = document.createElement('div');
    d.className = 'cell c' + ((r + c) % 2) + (G.sand[r][c] ? ' sand' : '');
    d.id = 'cell' + r + '_' + c;
    Object.assign(d.style, { left: c * cs + 1 + 'px', top: r * cs + 1 + 'px', width: cs - 2 + 'px', height: cs - 2 + 'px' });
    frag.appendChild(d);
  }
  b.insertBefore(frag, $('fx'));
  $('fx').setAttribute('viewBox', '0 0 ' + cs * L.cols + ' ' + cs * L.rows);
  drawPieces(core.snapshot(G), []);
  syncLocks([]);
  syncBoxes(null); // itération 33
  const k = document.createElement('div'); k.className = 'kcur'; k.id = 'kcur'; b.insertBefore(k, $('fx')); placeCursor();
  b.setAttribute('aria-label', 'Plateau ' + L.rows + ' lignes sur ' + L.cols + ' colonnes');
}
// itération 28 : un calque « cadenas » par case bloquée ; ouverture animée (disparaît d'un coup si animations réduites)
function syncLocks(opened) {
  const b = $('board'); if (!b || !G || !G.lock) return;
  (opened || []).forEach((q) => { const e = $('lk' + q[0] + '_' + q[1]); if (e && !G.lock[q[0]][q[1]]) { e.id = ''; e.classList.add('open'); e.style.transform += ' scale(1.5) rotate(-12deg)'; setTimeout(() => e.remove(), 340); }
    else if (e) { e.classList.remove('crack'); void e.offsetWidth; e.classList.add('crack'); } }); // itération 31 : un tour en moins
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
    const on = G.mask[r][c] && G.lock[r][c] > 0, id = 'lk' + r + '_' + c; let e = $(id);
    const v = on ? Math.min(2, G.lock[r][c]) : 0; // itération 31
    const cell = $('cell' + r + '_' + c); if (cell) { cell.classList.toggle('lockc', !!on); cell.classList.toggle('lockc2', v === 2); }
    if (on && !e) { e = document.createElement('div'); e.className = 'lk'; e.id = id; e.setAttribute('aria-hidden', 'true'); e.style.backgroundImage = 'url("' + CADENAS_SVG + '")'; b.insertBefore(e, $('fx')); }
    if (on && e.dataset.v !== String(v)) { e.dataset.v = String(v); e.style.backgroundImage = 'url("' + (v === 2 ? CADENAS2_SVG : CADENAS_SVG) + '")'; }
    if (on) { e.style.width = e.style.height = cs + 'px'; e.style.transform = 'translate(' + c * cs + 'px,' + r * cs + 'px)'; }
    else if (e) e.remove();
  }
}
// itération 33 : un calque « facture » par case qui en porte une ; payée, elle monte et s'efface (d'un coup si animations réduites)
function syncBoxes(grid, cgrid, grown) {
  const b = $('board'); if (!b || !G || !G.box) return;
  const bx = grid || G.box, cr = cgrid || G.credit || []; // itération 38
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) {
    const on = !!(G.mask[r][c] && bx[r] && bx[r][c] > 0), id = 'bx' + r + '_' + c; let e = $(id);
    const isC = !!(on && cr[r] && cr[r][c] > 0); // itération 38
    const cell = $('cell' + r + '_' + c); if (cell) { cell.classList.toggle('boxc', on && !isC); cell.classList.toggle('creditc', isC); }
    if (on && !e) { e = document.createElement('div'); e.className = 'bx' + ((grown || []).some((q) => q[0] === r && q[1] === c) ? ' grow' : ''); e.id = id; e.setAttribute('aria-hidden', 'true'); b.insertBefore(e, $('fx')); }
    const k = on ? (isC ? 'c' : bx[r][c] >= 2 ? '2' : '1') : ''; // itération 34 : la facture en retard reçoit un premier paiement
    if (on && e.dataset.k !== k) { if (e.dataset.k) { e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); } e.dataset.k = k; e.style.backgroundImage = 'url("' + (k === 'c' ? CREDIT_SVG : k === '2' ? FACTURE2_SVG : FACTURE_SVG) + '")'; }
    if (on) { e.style.width = e.style.height = cs + 'px'; e.style.transform = 'translate(' + c * cs + 'px,' + r * cs + 'px)'; }
    else if (e) { e.id = ''; e.classList.add('paid'); e.style.transform = 'translate(' + c * cs + 'px,' + (r - 0.6) * cs + 'px) scale(.6)'; setTimeout(() => e.remove(), 320); }
  }
}
function pos(el, r, c) { el.style.transform = 'translate(' + c * cs + 'px,' + r * cs + 'px)'; }
function pieceEl(p) {
  const e = document.createElement('div');
  e.className = 'pc' + (p.sp ? ' ' + p.sp : '');
  e.style.width = e.style.height = cs + 'px';
  const key = L.pieces[p.t];
  let inner = p.sp === 'bimbim' ? '<img src="' + ASSET('bimbim') + '" alt="">' : p.sp === 'cauriOr' ? '<img src="' + ASSET('cauri') + '" alt="">' : p.sp === 'piecesOr' ? '<img src="' + ASSET('pieces-or') + '" alt="">' : pieceHTML(key);
  e.innerHTML = '<div class="in">' + inner + '</div>' + (p.sp && p.sp.indexOf('billet') === 0 ? '<div class="sp"></div>' : '');
  e.setAttribute('aria-hidden', 'true');
  return e;
}
// itération 40 : fp = plan de chute (BimCrash.effets.fall) ; sans plan, comportement de la 0.39 (chute groupée rapide)
const FALL_EASE = 'cubic-bezier(' + (FX && FX.EASE ? FX.EASE.join(',') : '.5,0,.85,.45') + ')'; // pesanteur : lente au départ, rapide à l'arrivée
function drawPieces(grid, falls, fp) {
  const b = $('board'), seen = {}, fall = {}, items = (fp && fp.items) || {};
  falls.forEach((f) => { fall[f.id] = f; });
  const fresh = [];
  grid.forEach((row, r) => row.forEach((p, c) => {
    if (!p) return;
    seen[p.id] = 1;
    let e = els[p.id];
    const it = Object.prototype.hasOwnProperty.call(items, p.id) ? items[p.id] : null;
    if (!e) {
      e = pieceEl(p); els[p.id] = e; b.insertBefore(e, $('fx'));
      const f = fall[p.id];
      if (it) { pos(e, it.from, c); if (it.fresh) e.style.opacity = '0'; } else pos(e, f ? f.from : r, c);
      fresh.push([e, r, c, it]);
    } else {
      if ((e.dataset.sp || '') !== (p.sp || '')) { const n = pieceEl(p); b.replaceChild(n, e); els[p.id] = e = n; pos(e, r, c); }
      fresh.push([e, r, c, it]);
    }
    e.dataset.sp = p.sp || '';
    e.dataset.r = r; e.dataset.c = c;
  }));
  Object.keys(els).forEach((id) => { if (!seen[id]) { els[id].remove(); delete els[id]; } });
  b.offsetWidth; // reflow : les nouvelles pièces partent de leur position de chute
  fresh.forEach(([e, r, c, it]) => {
    if (it) {
      const land = it.delay + it.dur;
      e.style.transition = 'transform ' + it.dur + 'ms ' + FALL_EASE + ' ' + it.delay + 'ms' + (it.fresh ? ', opacity ' + it.fade + 'ms linear ' + (it.delay + it.fadeAt) + 'ms' : '');
      e.style.setProperty('--ld', land + 'ms'); e.classList.add('land');
      if (it.fresh) e.style.opacity = '';
      setTimeout(() => { e.style.transition = ''; }, land + 15); // les échanges suivants retrouvent la transition normale
      setTimeout(() => { e.classList.remove('land'); e.style.removeProperty('--ld'); }, land + FX.FALL.land + 30);
    }
    pos(e, r, c);
  });
}
function renderHud() {
  const mv = $('gMoves'); mv.querySelector('b').textContent = G.moves; mv.classList.toggle('low', G.moves <= 5);
  const truth = goalsTruth(); // itération 42 : pendant un vol, le compteur d'un objectif « ramasse » attend l'arrivée des pièces
  if (!goalPend || !goalShown || goalShown.length !== truth.length) goalShown = truth.slice();
  $('gGoals').innerHTML = G.goals.map((x, i) => {
    const left = x.kind === 'collect' ? Math.max(truth[i], goalShown[i]) : truth[i];
    return '<span class="goal' + (left ? '' : ' ok') + '" aria-label="' + goalName(L, x) + ' : encore ' + left + '">' + goalIcon(L, x) + '<em>' + (left ? left : '✓') + '</em></span>';
  }).join('');
  goalsCelebrate(); // itération 42
  $('gScore').textContent = G.score.toLocaleString('fr-FR');
  starsSync(G.score); // itération 52 : jauge, étoiles et leur éclat
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) { const d = $('cell' + r + '_' + c); if (d) d.classList.toggle('sand', G.sand[r][c] > 0); }
  syncLocks([]);
}
function say(t) { $('gSay').textContent = t; }
function setBB(img, cls) { const b = $('gBB'); b.src = ASSET(img); b.className = cls || ''; }

// ---------- saisie : glisser ou toucher deux pièces ----------
let down = null;
function cellAt(ev) {
  const r = $('board').getBoundingClientRect();
  const c = Math.floor((ev.clientX - r.left) / cs), rr = Math.floor((ev.clientY - r.top) / cs);
  return rr >= 0 && c >= 0 && rr < L.rows && c < L.cols && G.mask[rr][c] ? [rr, c] : null;
}
function elAt(p) { const g = G.cells[p[0]][p[1]]; return g ? els[g.id] : null; }
function select(p) { if (sel) { const e = elAt(sel); e && e.classList.remove('sel'); } sel = p; if (p) { const e = elAt(p); e && e.classList.add('sel'); } }
$('board').addEventListener('pointerdown', (ev) => {
  if (busy || !G || G.status !== 'play') return;
  const p = cellAt(ev); if (!p) return;
  down = { p, x: ev.clientX, y: ev.clientY };
  try { $('board').setPointerCapture(ev.pointerId); } catch (e) {}
});
$('board').addEventListener('pointermove', (ev) => {
  if (!down) return;
  const dx = ev.clientX - down.x, dy = ev.clientY - down.y;
  if (Math.max(Math.abs(dx), Math.abs(dy)) < cs * 0.35) return;
  const to = Math.abs(dx) > Math.abs(dy) ? [down.p[0], down.p[1] + Math.sign(dx)] : [down.p[0] + Math.sign(dy), down.p[1]];
  const from = down.p; down = null; select(null); attempt(from, to);
});
$('board').addEventListener('pointerup', () => {
  if (!down) return;
  const p = down.p; down = null;
  if (sel && Math.abs(sel[0] - p[0]) + Math.abs(sel[1] - p[1]) === 1) { const a = sel; select(null); attempt(a, p); }
  else if (sel && sel[0] === p[0] && sel[1] === p[1]) select(null);
  else select(p);
});

// ---------- itération 10 : jouer au clavier (WCAG 2.1.1) ----------
// Flèches : déplacer le cadre ; Entrée/Espace : choisir la pièce ; puis une flèche : l'échanger avec sa voisine.
let kc = null;
const DIRS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
const SP_NAMES = { billetH: 'billet', billetV: 'billet', bimbim: 'Bim Bim', cauriOr: 'cauri d’or', piecesOr: 'pièces d’or' };
function firstCell() {
  const r0 = Math.floor(L.rows / 2), c0 = Math.floor(L.cols / 2);
  let best = null, bd = 1e9;
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) if (G.mask[r][c]) { const d = Math.abs(r - r0) + Math.abs(c - c0); if (d < bd) { bd = d; best = [r, c]; } }
  return best;
}
function placeCursor() { const k = $('kcur'); if (!k || !kc) return; k.style.width = k.style.height = cs - 2 + 'px'; k.style.transform = 'translate(' + (kc[1] * cs + 1) + 'px,' + (kc[0] * cs + 1) + 'px)'; }
function cellText(p) {
  const g = G.cells[p[0]][p[1]];
  const what = !g ? (G.box && G.box[p[0]][p[1]] ? (G.box[p[0]][p[1]] > 1 ? 'une facture en retard, deux paiements' : 'une facture à payer') : 'case vide') : g.sp ? SP_NAMES[g.sp] || 'pièce spéciale' : P.PIECES[L.pieces[g.t]].name;
  return 'Ligne ' + (p[0] + 1) + ', colonne ' + (p[1] + 1) + ' : ' + what + (G.sand[p[0]][p[1]] ? ', sur du sable' : '') + (G.lock && G.lock[p[0]][p[1]] ? (G.lock[p[0]][p[1]] > 1 ? ', sous un cadenas double' : ', sous un cadenas') : '');
}
function kbSay(t) { $('kbSay').textContent = t; }
function stepFrom(p, d) {
  let r = p[0] + d[0], c = p[1] + d[1];
  while (r >= 0 && c >= 0 && r < L.rows && c < L.cols) { if (G.mask[r][c]) return [r, c]; r += d[0]; c += d[1]; }
  return null;
}
$('board').addEventListener('focus', () => { if (!G) return; if (!kc) kc = firstCell(); placeCursor(); kbSay(cellText(kc)); });
$('board').addEventListener('keydown', (ev) => {
  if (!G || G.status !== 'play') return;
  const d = DIRS[ev.key];
  if (!d && ev.key !== 'Enter' && ev.key !== ' ' && ev.key !== 'Escape') return;
  ev.preventDefault();
  if (ev.key === 'Escape') { if (sel) { ev.stopPropagation(); select(null); kbSay('Choix annulé.'); } return; }
  if (busy) return;
  if (!kc) kc = firstCell();
  if (d) {
    if (sel) {
      const a = sel, b = [a[0] + d[0], a[1] + d[1]];
      select(null);
      if (b[0] < 0 || b[1] < 0 || b[0] >= L.rows || b[1] >= L.cols || !G.mask[b[0]][b[1]]) { kbSay('Pas de pièce de ce côté. Choix annulé.'); return; }
      kc = b; placeCursor(); attempt(a, b);
      return;
    }
    const n = stepFrom(kc, d); if (!n) return;
    kc = n; placeCursor(); kbSay(cellText(kc));
    return;
  }
  // Entrée / Espace
  if (sel && sel[0] === kc[0] && sel[1] === kc[1]) { select(null); kbSay('Choix annulé.'); return; }
  select(kc.slice()); kbSay('Pièce choisie. Une flèche pour l’échanger.');
});
$('board').addEventListener('pointerdown', () => { if (document.activeElement === $('board')) $('board').blur(); }, true);
addEventListener('resize', placeCursor);

// itération 27 : pendant la « Pluie de billets », un toucher n'importe où accélère la fin (finSkip)
let finRun = false, finSkip = false;
const wait = (ms) => new Promise((r) => setTimeout(r, finSkip ? 0 : matchMedia('(prefers-reduced-motion: reduce)').matches ? Math.min(ms, 60) : ms));
async function attempt(a, b) {
  if (busy || introOn || !G.mask[b[0]] || !G.mask[b[0]][b[1]]) return; // itération 41 : pas de coup pendant l'entrée en scène
  if (guide && !sameMove(guide, a, b)) {
    const e = elAt(a); if (e) { e.classList.add('shake'); setTimeout(() => e.classList.remove('shake'), 320); }
    sfx.bad(); say('Essaie d’abord le coup que Bim Bim te montre.'); showGuide(); return;
  }
  const wasGuide = !!guide; clearGuide(); hideNewRule();
  clearHint(); goalCardHide(); busy = true; // itération 51 : un coup retire la carte « Objectif »
  const ea = elAt(a), eb = elAt(b);
  if (!core.isValidSwap(G, a, b)) {
    if (ea && eb) { pos(ea, b[0], b[1]); pos(eb, a[0], a[1]); await wait(200); pos(ea, a[0], a[1]); pos(eb, b[0], b[1]); ea.classList.add('shake'); setTimeout(() => ea.classList.remove('shake'), 320); }
    sfx.bad(); say(G.credit && (G.credit[a[0]][a[1]] || G.credit[b[0]][b[1]]) ? 'Un crédit bloque cette case. Fais partir une pièce juste à côté pour le rembourser.' : G.box && (G.box[a[0]][a[1]] || G.box[b[0]][b[1]]) ? 'Une facture bloque cette case. Fais partir une pièce juste à côté pour la payer.' : G.lock && (G.lock[a[0]][a[1]] || G.lock[b[0]][b[1]]) ? 'Cette pièce est sous un cadenas : elle ne bouge pas. Fais partir une pièce juste à côté pour l’ouvrir.' : 'Ce coup ne fait ni alignement ni carré. Essaie à côté !');
    busy = false; armIdle(); return;
  }
  if (ea && eb) { pos(ea, b[0], b[1]); pos(eb, a[0], a[1]); await wait(200); }
  goalLeft = goalsTruth(); if (!goalShown) goalShown = goalLeft.slice(); // itération 42
  const mv0 = G.moves; // itération 43
  const pa0 = G.cells[a[0]] && G.cells[a[0]][a[1]], pb0 = G.cells[b[0]] && G.cells[b[0]][b[1]]; // itération 44
  const cp = FX && FX.comboPlan && pa0 && pb0 && pa0.sp && pb0.sp ? FX.comboPlan(pa0.sp, pb0.sp, b, G.mask) : null;
  const res = core.play(G, a, b);
  comboFx(cp); // itération 44 : « Grande croix ! », « Grand ménage ! »…
  for (const st of res.steps) await animateStep(st);
  if (cp && cp.kind && !finRun && G && G.status === 'play') say(cp.say); // la bulle de la combinaison revient à la fin du coup
  renderHud();
  busy = false;
  if (G.status === 'won') return endLevel(true);
  if (G.status === 'lost') return endLevel(false);
  if (wasGuide) say('Bravo ! À toi de jouer maintenant. ' + L.tip);
  else if (FX && FX.lowMoves) lowAlert(FX.lowMoves(mv0, G.moves)); // itération 43 : « Plus que 5 coups ! »
  armIdle();
}
function sameMove(m, a, b) {
  const eq = (x, y) => x[0] === y[0] && x[1] === y[1];
  return (eq(m[0], a) && eq(m[1], b)) || (eq(m[0], b) && eq(m[1], a));
}
// coup guidé : les deux pièces brillent et une main montre le geste (CSS seulement, aucune image animée)
function showGuide() {
  if (!guide) return;
  guide.forEach((p) => { const e = elAt(p); e && e.classList.add('hint'); });
  let h = $('board').querySelector('.hand');
  if (!h) { h = document.createElement('div'); h.className = 'hand'; h.textContent = '👆'; h.setAttribute('aria-hidden', 'true'); $('board').appendChild(h); }
  const [f, t] = guide;
  h.style.setProperty('--x0', (f[1] + .35) * cs + 'px'); h.style.setProperty('--y0', (f[0] + .45) * cs + 'px');
  h.style.setProperty('--x1', (t[1] + .35) * cs + 'px'); h.style.setProperty('--y1', (t[0] + .45) * cs + 'px');
}
function clearGuide() {
  if (guide) guide.forEach((p) => { const e = elAt(p); e && e.classList.remove('hint'); });
  guide = null; const h = $('board').querySelector('.hand'); if (h) h.remove();
}
// itération 41 : entrée en scène du plateau (les pièces tombent quand le rideau s'ouvre ; aucune si animations réduites)
let introOn = false, introT = 0, introK = 0, introGo = null;
function introPrep(at) {
  clearTimeout(introT); introOn = false; introK++; introGo = null; goalCardHide(); // itération 51
  const b = $('board'); if (b) b.classList.remove('intro');
  if (!G || !FX || !FX.intro || RM() || !(at >= 0)) return;
  const held = G.lock ? G.lock.map((row) => row.map((v) => v > 0)) : null;
  const pl = FX.intro(core.snapshot(G), held);
  if (!pl.count) return;
  Object.keys(pl.items).forEach((id) => { const it = pl.items[id], e = els[id]; if (!e) return; e.style.transition = 'none'; pos(e, it.from, it.c); e.style.opacity = '0'; });
  introOn = true; b.classList.add('intro');
  const k = introK;
  const go = () => {
    if (introGo !== go) return; introGo = null; // itération 50 : une seule fois (rideau passé d'un toucher)
    if (k !== introK || !G) { introOn = false; return; }
    drawPieces(core.snapshot(G), [], pl); sfx.land(pl); goalCardShow(); // itération 51 : carte « Objectif »
    introT = setTimeout(() => { if (k !== introK) return; introOn = false; const bb = $('board'); if (bb) bb.classList.remove('intro'); }, pl.total + 40);
  };
  introGo = go; introT = setTimeout(go, at);
}
function introNow() { if (introGo) { clearTimeout(introT); introGo(); } } // itération 50 : les pièces tombent tout de suite
// itération 41 : mélange animé (vers le centre, puis vers la nouvelle place) ; instantané si animations réduites
const MIX_IN = 'cubic-bezier(.55,0,.75,.35)', MIX_OUT = 'cubic-bezier(.2,.9,.3,1.2)';
async function shuffleAnim(st) {
  say('Plus de coup possible : Bim Bim mélange le plateau.');
  const before = [];
  Object.keys(els).forEach((id) => { const e = els[id], r = Number(e.dataset.r), c = Number(e.dataset.c); if (r >= 0 && c >= 0) (before[r] = before[r] || [])[c] = { id: Number(id) }; });
  const pl = FX && FX.shufflePlan && !finRun && !RM() ? FX.shufflePlan(before, st.grid) : null;
  if (!pl || !pl.count) { drawPieces(st.grid, []); await wait(400); return; }
  banner('Mélange !'); setBB('bimbim-joie', 'joy'); sfx.shuffle(pl);
  const b = $('board'), X = FX.SHUF, cx = pl.center[1] * cs, cy = pl.center[0] * cs;
  b.classList.add('mixing');
  const glow = document.createElement('i'); glow.className = 'mixGlow'; glow.setAttribute('aria-hidden', 'true');
  glow.style.left = (pl.center[1] + .5) * cs + 'px'; glow.style.top = (pl.center[0] + .5) * cs + 'px';
  b.insertBefore(glow, b.querySelector('.pc') || $('fx'));
  Object.keys(pl.items).forEach((id) => {
    const it = pl.items[id], e = els[id]; if (!e || !it.from) return;
    e.style.transition = 'transform ' + X.gather + 'ms ' + MIX_IN + ' ' + it.d1 + 'ms';
    e.style.transform = 'translate(' + cx + 'px,' + cy + 'px) scale(' + X.scale + ') rotate(' + it.spin + 'deg)';
  });
  await wait(pl.gather + X.hold);
  Object.keys(pl.items).forEach((id) => { const it = pl.items[id], e = els[id]; if (e) e.style.transition = 'transform ' + X.spread + 'ms ' + MIX_OUT + ' ' + it.d2 + 'ms'; });
  drawPieces(st.grid, []);
  await wait(pl.spread + 40);
  Object.keys(pl.items).forEach((id) => { const e = els[id]; if (e) e.style.transition = ''; });
  b.classList.remove('mixing'); glow.remove();
}
async function animateStep(st) {
  if (st.shuffle) { await shuffleAnim(st); return; } // itération 41 : mélange animé
  if (st.creditGrow) { // itération 38 : aucun crédit remboursé pendant ce coup, les intérêts s'ajoutent
    st.removed.forEach((p) => { const e = els[p.id]; if (e) e.classList.add('pop'); });
    sfx.bad(); if (!finRun) { banner('Intérêts !'); setBB('bimbim-question', 'calm'); say('Le crédit grossit : ce sont les intérêts !'); }
    await wait(220);
    drawPieces(st.grid, []); syncBoxes(st.box, st.credit, st.creditGrow); renderHud();
    await wait(360); return;
  }
  const fx = $('fx');
  if (st.lightning.length) {
    sfx.spec('bimbim'); setBB('bimbim-joie', 'joy'); if (!finRun) say('Bim Bim lance ses éclairs !');
    fx.innerHTML = st.lightning.map(([f, t]) => '<line x1="' + (f[1] + .5) * cs + '" y1="' + (f[0] + .5) * cs + '" x2="' + (t[1] + .5) * cs + '" y2="' + (t[0] + .5) * cs + '"/>').join('');
    await wait(380); fx.innerHTML = '';
  }
  if (st.flights && st.flights.length) await flyCoins(st.flights);
  if (FX && FX.beams && !RM() && G && (!finRun || (!finSkip && FX.finaleTrim))) { // itération 43 : traits du billet, rayons du cauri d'or
    const bm = FX.beams(st.removed, G.mask); beamFx(finRun ? FX.finaleTrim(bm) : bm); // itération 49 : aussi pendant la fête (réduits)
  }
  st.removed.forEach((p) => { const e = els[p.id]; if (e) e.classList.add('pop'); });
  const fp = FX ? FX.plan(st.removed, L.pieces, st.combo) : null; // itération 39 : son et éclats selon la matière
  sfx.nature(fp, st.combo); if (fp) sparks(finRun ? (FX.finaleSparks ? FX.finaleSparks(fp.sparks) : []) : fp.sparks);
  collectFly(st); // itération 42 : les pièces demandées s'envolent vers l'objectif
  if (st.lockOpened && st.lockOpened.length) sfx.spec('cadenas');
  if (st.creditPaid && st.creditPaid.length) sfx.spec('credit'); else if (st.boxPaid && st.boxPaid.length) sfx.spec('facture');
  if (st.spawned.length && !finRun) {
    sfx.spec(st.spawned[0].sp);
    const n = { billetH: 'Un billet !', billetV: 'Un billet !', bimbim: 'Bim Bim arrive !', cauriOr: 'Cauri d’or !', piecesOr: 'Pièces d’or !' }[st.spawned[0].sp];
    banner(n);
    say({ billetH: '4 alignés : un billet. Il fait partir toute une ligne.', billetV: '4 alignés : un billet. Il fait partir toute une colonne.', bimbim: 'Un L ou un T : Bim Bim ! Ses éclairs font partir les pièces de même nature.', cauriOr: '5 alignés : le cauri d’or. Échange-le avec une pièce pour toutes les faire partir.', piecesOr: 'Un carré : des pièces d’or ! Fais-les glisser : elles s’envolent vers ton objectif.' }[st.spawned[0].sp]);
  } else if (st.combo >= 3 && !finRun) banner(['', '', '', 'Bien !', 'Super !', 'Bravo !'][Math.min(st.combo, 5)] || 'Incroyable !');
  if (st.removed.length && !finRun) {
    const p = st.removed[Math.floor(st.removed.length / 2)];
    floatTxt('+' + st.removed.length * core.POINTS.piece * Math.min(st.combo, 5), p.r, p.c);
  }
  if (st.lockOpened && st.lockOpened.length && !finRun) { // itération 31 : un cadenas double qui perd un tour reste fermé
    const still = st.lockOpened.filter((q) => G && G.lock && G.lock[q[0]][q[1]] > 0).length, open = st.lockOpened.length - still;
    say(open > 1 ? open + ' cadenas ouverts !' : open === 1 && !still ? 'Cadenas ouvert ! La pièce est libre.' : open === 1 ? 'Un cadenas ouvert, et un cadenas double a perdu un tour !' : 'Le cadenas double a perdu un tour : encore un coup à côté !');
  }
  if (st.creditPaid && st.creditPaid.length && !finRun) { const left = G ? core.creditLeft(G) : 0; say(left ? 'Crédit remboursé ! Encore ' + left + '.' : 'Crédit remboursé ! Plus d’intérêts.'); } // itération 38
  else if (st.boxPaid && st.boxPaid.length && !finRun) { // itération 33
    const left = G && G.box ? core.boxLeft(G) : 0;
    const part = st.box ? st.boxPaid.filter((q) => st.box[q[0]] && st.box[q[0]][q[1]] > 0).length : 0, paid = st.boxPaid.length - part; // itération 34
    say(paid > 1 ? paid + ' factures payées !' : paid === 1 && part ? 'Une facture payée, une autre à moitié !' : part ? 'Facture en retard : encore un paiement !' : left ? 'Facture payée ! Encore ' + left + '.' : 'Facture payée !');
  }
  await wait(210);
  const fl = FX && FX.fall && !finRun && !RM() ? FX.fall(st.falls) : null; // itération 40 : chute progressive
  drawPieces(st.grid, st.falls, fl);
  if (fl && fl.count) sfx.land(fl);
  if (st.lockOpened && st.lockOpened.length) syncLocks(st.lockOpened);
  if (st.box) syncBoxes(st.box, st.credit); // itérations 33 et 38
  G && renderHudLight(st);
  await wait(fl && fl.count ? Math.max(260, fl.total + 40) : 260);
}
// ---------- itération 42 : collecte vers l'objectif ----------
// goalLeft : ce qui reste (selon le moteur) au début du coup, puis après chaque étape planifiée ;
// goalShown : ce que montrent les pastilles (il baisse quand une pièce arrive) ; goalPend : vols en cours.
let goalLeft = null, goalShown = null, goalPend = 0, goalK = 0, goalOk = [];
// ---------- itération 51 : carte « Objectif » posée sur le plateau à l'ouverture du niveau ----------
// Veille : Royal Match et Candy Crush rappellent au début de chaque niveau ce qu'il faut faire, au centre de l'écran,
// puis chaque objectif s'envole vers sa place en haut. La carte ne bloque pas le jeu (pointer-events: none) et un
// coup la retire tout de suite. Rien sur un niveau guidé (Bim Bim montre le coup) ni en animations réduites.
// Sécurité : éléments créés un par un (createElement, textContent), icônes recopiées depuis la barre (cloneNode).
let gcK = 0, gcT = [], bannerUntil = 0;
function goalCardHide() {
  gcK++; gcT.forEach((x) => clearTimeout(x)); gcT = [];
  const gm = $('game'); if (gm) gm.querySelectorAll('#gCard, .gcFly').forEach((e) => e.remove());
  const gg = $('gGoals'); if (gg) gg.querySelectorAll('.goal.gcWait').forEach((e) => e.classList.remove('gcWait'));
}
function goalCardShow() {
  goalCardHide();
  if (!FX || !FX.goalCardPlan || !G || !L || guide || guided || finRun || RM() || G.status !== 'play') return;
  const pl = FX.goalCardPlan(G.goals.length, { known: !!S.stars[L.n] });
  if (!pl.count) return;
  const k = gcK, wait = Math.max(0, Math.min(1200, Math.round(bannerUntil - performance.now())));
  const later = (f, ms) => { gcT.push(setTimeout(() => { if (k === gcK && G) f(); }, ms)); };
  later(() => {
    const gm = $('game'), bd = $('board'); if (!gm || !bd || G.status !== 'play') return;
    const truth = goalsTruth(), parts = [];
    const card = document.createElement('div'); card.id = 'gCard'; card.setAttribute('role', 'status');
    const h = document.createElement('b'); h.textContent = 'Objectif';
    const row = document.createElement('div'); row.className = 'gcRow';
    G.goals.forEach((x, i) => {
      const ch = goalChip(i), ico = ch && ch.querySelector('img,.ico');
      const c = document.createElement('span'); c.className = 'gcChip';
      if (ico) c.appendChild(ico.cloneNode(true));
      const em = document.createElement('em'); em.textContent = String(Number(truth[i]) || 0); c.appendChild(em);
      row.appendChild(c); parts.push((Number(truth[i]) || 0) + ' ' + goalName(L, x));
      if (ch) ch.classList.add('gcWait');
    });
    const sm = document.createElement('small'); sm.textContent = 'en ' + Number(G.moves) + ' coups';
    card.append(h, row, sm);
    card.setAttribute('aria-label', 'Objectif : ' + parts.join(', ') + ', en ' + Number(G.moves) + ' coups');
    const gr = gm.getBoundingClientRect(), br = bd.getBoundingClientRect();
    card.style.top = Math.round(br.top - gr.top + br.height / 2) + 'px'; card.style.setProperty('--gin', pl.inDur + 'ms');
    gm.appendChild(card);
    requestAnimationFrame(() => { if (k === gcK) card.classList.add('on'); });
    sfx.goalCard();
    pl.flights.forEach((f) => later(() => gcFly(f, k), f.delay));
    later(() => card.classList.add('out'), pl.outAt);
    later(goalCardHide, pl.end + 120);
  }, wait);
}
// vol d'une pastille de la carte vers sa place dans la barre ; à l'arrivée elle s'allume (bump) avec un « tic »
function gcFly(f, k) {
  const gm = $('game'), card = $('gCard'), src = card && card.querySelectorAll('.gcChip')[f.i], ch = goalChip(f.i);
  const done = () => { if (k !== gcK) return; if (ch) ch.classList.remove('gcWait'); goalAnim(f.i, 'bump'); sfx.goalCardLand(f.note); };
  const si = src && src.querySelector('img,.ico'), di = ch && ch.querySelector('img,.ico');
  if (!gm || !si || !di || typeof gm.animate !== 'function') { done(); return; }
  const gr = gm.getBoundingClientRect(), a = si.getBoundingClientRect(), b = di.getBoundingClientRect(), sz = Math.round(a.width) || 42;
  const d = document.createElement('div'); d.className = 'gfly gcFly'; d.setAttribute('aria-hidden', 'true');
  d.appendChild(si.cloneNode(true)); d.style.width = d.style.height = sz + 'px';
  const x0 = a.left - gr.left, y0 = a.top - gr.top, x1 = b.left - gr.left + (b.width - sz) / 2, y1 = b.top - gr.top + (b.height - sz) / 2;
  const sc = Math.max(0.4, Math.min(1, b.width / sz));
  const T = (x, y, s) => 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) scale(' + s + ')';
  src.classList.add('gone'); gm.appendChild(d);
  let over = false;
  const end = () => { if (over) return; over = true; d.remove(); done(); };
  try {
    const an = d.animate([{ transform: T(x0, y0, 1) }, { transform: T(x0 + (x1 - x0) * 0.35, y0 + (y1 - y0) * 0.55 - 18, 1.12), offset: 0.4 }, { transform: T(x1, y1, sc) }],
      { duration: f.dur, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' });
    an.onfinish = end; an.oncancel = end;
  } catch (e) { end(); return; }
  setTimeout(end, f.dur + 400); // filet de sécurité (onglet en arrière-plan)
}
function goalsTruth() { return G ? G.goals.map((x) => Math.max(0, x.n - x.done)) : []; }
function goalsReset() {
  goalK++; goalPend = 0; goalLeft = null; goalShown = null;
  goalOk = G ? G.goals.map((x) => x.done >= x.n) : [];
  const gm = $('game'); if (gm) gm.querySelectorAll('.gfly').forEach((e) => e.remove());
}
function goalChip(i) { const g = $('gGoals'); return g && g.children[i] ? g.children[i] : null; }
function goalWrite(i, v) {
  const ch = goalChip(i), x = G && G.goals[i]; if (!ch || !x) return;
  const em = ch.querySelector('em'); if (em) em.textContent = v ? String(v) : '✓';
  ch.classList.toggle('ok', !v); ch.setAttribute('aria-label', goalName(L, x) + ' : encore ' + v);
}
function goalAnim(i, cls) {
  const ch = goalChip(i); if (!ch) return;
  ch.classList.remove('bump', 'fini'); void ch.offsetWidth; ch.classList.add(cls);
  setTimeout(() => ch.classList.remove(cls), cls === 'fini' ? 650 : 320);
}
// un objectif qui vient d'être atteint (n'importe quel type) : halo vert et accord doux, une seule fois par partie
function goalsCelebrate() {
  if (!G) return;
  const truth = goalsTruth();
  G.goals.forEach((x, i) => {
    const shown = x.kind === 'collect' && goalPend && goalShown ? Math.max(truth[i], goalShown[i]) : truth[i];
    if (!shown && !goalOk[i]) { goalOk[i] = true; goalAnim(i, 'fini'); sfx.goalDone(); }
  });
}
function goalLanded(f, k) {
  if (k !== goalK || !G || !goalShown) return;
  goalShown[f.i] = Math.max(0, goalShown[f.i] - f.n);
  const v = Math.max(goalsTruth()[f.i], goalShown[f.i]);
  goalWrite(f.i, v);
  if (!v && !goalOk[f.i]) { goalOk[f.i] = true; goalAnim(f.i, 'fini'); sfx.goalDone(); }
  else if (!f.silent) { goalAnim(f.i, 'bump'); sfx.goalTick(f.note); }
  goalPend = Math.max(0, goalPend - 1);
  if (!goalPend && !busy) renderHud();
}
function collectFly(st) {
  if (!FX || !FX.collectPlan || !G || !goalLeft || finRun || !st.removed || !st.removed.length) return;
  const pl = FX.collectPlan(st.removed, G.goals, goalLeft);
  if (!pl.dec.some((d) => d > 0)) return;
  pl.dec.forEach((d, i) => { goalLeft[i] = Math.max(0, goalLeft[i] - d); });
  const k = goalK, gm = $('game'), fly = !RM() && gm && typeof gm.animate === 'function';
  goalPend += pl.flights.length;
  if (!fly) { pl.flights.forEach((f) => goalLanded(Object.assign({}, f, { silent: true }), k)); return; } // animations réduites : le compteur suit chaque étape
  const gr = gm.getBoundingClientRect();
  pl.flights.forEach((f) => {
    const ch = goalChip(f.i), ico = ch && ch.querySelector('img,.ico'), cell = $('cell' + f.r + '_' + f.c);
    if (f.silent || !ico || !cell) { goalLanded(f, k); return; }
    const a = cell.getBoundingClientRect(), b = ico.getBoundingClientRect(), sz = Math.round(Math.max(20, Math.min(a.width * 0.86, 44)));
    const d = document.createElement('div'); d.className = 'gfly'; d.setAttribute('aria-hidden', 'true');
    d.appendChild(ico.cloneNode(true)); d.style.width = d.style.height = sz + 'px';
    const x0 = a.left - gr.left + (a.width - sz) / 2, y0 = a.top - gr.top + (a.height - sz) / 2;
    const x1 = b.left - gr.left + (b.width - sz) / 2, y1 = b.top - gr.top + (b.height - sz) / 2;
    const side = f.c % 2 ? 1 : -1, mx = x0 + (x1 - x0) * 0.3 + side * Math.min(60, sz * 1.2), my = y0 + (y1 - y0) * 0.5;
    const T = (x, y, s) => 'translate(' + Math.round(x) + 'px,' + Math.round(y) + 'px) scale(' + s + ')';
    d.style.transform = T(x0, y0, 1); d.style.opacity = '0';
    gm.appendChild(d);
    let done = false;
    const end = () => { if (done) return; done = true; d.remove(); goalLanded(f, k); };
    try {
      const an = d.animate([{ transform: T(x0, y0, 1), opacity: 1 }, { transform: T(mx, my, 1.25), opacity: 1, offset: 0.45 }, { transform: T(x1, y1, 0.72), opacity: 0.92 }],
        { duration: f.dur, delay: f.delay, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'both' });
      an.onfinish = end; an.oncancel = end;
    } catch (e) { end(); return; }
    setTimeout(end, f.delay + f.dur + 400); // filet de sécurité (onglet en arrière-plan)
  });
}
function renderHudLight(st) { $('gScore').textContent = st.score.toLocaleString('fr-FR'); starsSync(st.score); } // itération 52 : la jauge monte à chaque cascade
// ---------- itération 52 : étoiles de la barre de score qui s'allument ----------
// Veille : Candy Crush fait monter la jauge pendant les cascades ; chaque étoile atteinte grossit, brille, lance des
// éclats et joue une note qui monte d'une étoile à l'autre. Une étoile ne s'allume qu'une fois par partie (starLit).
// Sécurité : éclats créés par createElement, angles et distances lus dans le plan (nombres vérifiés), plafond d'éléments.
let starLit = 0, starT = [];
function starsReset() {
  starLit = 0; starT.forEach((x) => clearTimeout(x)); starT = [];
  const w = $('gSBarW'); if (w) { w.classList.remove('shine'); w.querySelectorAll('.stspk').forEach((e) => e.remove()); }
  [1, 2, 3].forEach((k) => { const s = $('st' + k); if (s) s.classList.remove('pop'); });
}
function starsSync(score) {
  if (!G || !L) return;
  const th = L.stars, max = th[2] * 1.1;
  const n = FX && FX.starCount ? FX.starCount(score, th) : th.filter((v) => score >= v).length;
  $('gSBar').style.width = (FX && FX.meterPct ? FX.meterPct(score, th) : Math.min(100, score / max * 100)) + '%';
  [1, 2, 3].forEach((k) => { const s = $('st' + k); s.style.left = (th[k - 1] / max * 100) + '%'; s.classList.toggle('on', k <= n); });
  const w = $('gSBarW'); if (w) w.setAttribute('aria-label', n + (n > 1 ? ' étoiles' : ' étoile') + ' sur 3');
  if (n > starLit && FX && FX.starsNew) FX.starsNew(starLit, n).forEach((k, i) => starPop(k, i));
  starLit = Math.max(starLit, n);
}
function starPop(k, i) {
  const pl = FX && FX.starPlan ? FX.starPlan(k, i) : null; if (!pl) return;
  starT.push(setTimeout(() => {
    const s = $('st' + k), w = $('gSBarW'); if (!s || !w || !G) return;
    if (finRun && finSkip) return; // fête de fin passée d'un toucher : rien
    sfx.star(pl);
    if (RM()) return; // animations réduites : le son seulement
    s.classList.remove('pop'); w.classList.remove('shine'); void s.offsetWidth; s.classList.add('pop'); w.classList.add('shine');
    starT.push(setTimeout(() => { s.classList.remove('pop'); w.classList.remove('shine'); }, pl.total + 60));
    if (typeof w.animate !== 'function' || w.querySelectorAll('.stspk').length > FX.STARS.max) return;
    const num = (v) => typeof v === 'number' && isFinite(v);
    pl.sparks.forEach((p) => {
      if (![p.a, p.d, p.delay, p.dur].every(num)) return;
      const d = document.createElement('i'); d.className = 'stspk'; d.setAttribute('aria-hidden', 'true');
      d.style.left = s.style.left; w.appendChild(d);
      const x = Math.round(Math.cos(p.a * Math.PI / 180) * p.d * 10) / 10, y = Math.round(Math.sin(p.a * Math.PI / 180) * p.d * 10) / 10;
      try {
        d.animate([{ transform: 'translate(0,0) scale(.6)', opacity: 1 }, { transform: 'translate(' + Math.round(x * 7) / 10 + 'px,' + Math.round(y * 7) / 10 + 'px) scale(1.1)', opacity: 1, offset: 0.5 },
          { transform: 'translate(' + x + 'px,' + y + 'px) scale(.3)', opacity: 0 }], { duration: p.dur, delay: p.delay, easing: 'ease-out', fill: 'both' });
      } catch (e) {}
      setTimeout(() => d.remove(), p.delay + p.dur + 60);
    });
  }, pl.delay));
}
// ---------- itération 43 : rayons des pièces spéciales ----------
function beamFx(bm) {
  const b = $('board'); if (!b || !bm || !bm.count || RM() || (finRun && finSkip) || typeof b.animate !== 'function') return;
  if (b.querySelectorAll('.beam,.ray').length > 40) return; // plafond d'éléments vivants
  const px = (v) => Math.round(v * 10) / 10 + 'px', num = (v) => typeof v === 'number' && isFinite(v);
  const go = (d, kf, l) => {
    b.appendChild(d);
    try { d.animate(kf, { duration: l.dur, delay: l.delay, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' }); } catch (e) {}
    setTimeout(() => d.remove(), l.delay + l.dur + 80);
  };
  bm.lines.forEach((l) => {
    if (![l.r, l.c, l.a, l.b, l.delay, l.dur].every(num)) return;
    const h = l.k === 'h', th = cs * FX.BEAM.thick, len = (l.b - l.a + 1) * cs, o = ((h ? l.c : l.r) - l.a + 0.5) * cs;
    const d = document.createElement('i'); d.className = 'beam ' + (h ? 'bh' : 'bv'); d.setAttribute('aria-hidden', 'true');
    d.style.left = px(h ? l.a * cs : (l.c + 0.5) * cs - th / 2); d.style.top = px(h ? (l.r + 0.5) * cs - th / 2 : l.a * cs);
    d.style.width = px(h ? len : th); d.style.height = px(h ? th : len);
    d.style.transformOrigin = h ? px(o) + ' 50%' : '50% ' + px(o);
    const s0 = h ? 'scale(0,1)' : 'scale(1,0)', s2 = h ? 'scale(1,0.15)' : 'scale(0.15,1)';
    go(d, [{ transform: s0, opacity: 1 }, { transform: 'scale(1,1)', opacity: 1, offset: 0.55 }, { transform: s2, opacity: 0 }], l);
  });
  bm.rays.forEach((l) => {
    if (!Array.isArray(l.from) || !Array.isArray(l.to) || ![l.from[0], l.from[1], l.to[0], l.to[1], l.delay, l.dur].every(num)) return;
    const x0 = (l.from[1] + 0.5) * cs, y0 = (l.from[0] + 0.5) * cs, dx = (l.to[1] - l.from[1]) * cs, dy = (l.to[0] - l.from[0]) * cs;
    const len = Math.sqrt(dx * dx + dy * dy), ang = Math.round(Math.atan2(dy, dx) * 1800 / Math.PI) / 10;
    const d = document.createElement('i'); d.className = 'ray'; d.setAttribute('aria-hidden', 'true');
    d.style.left = px(x0); d.style.top = px(y0); d.style.width = px(len);
    const R0 = 'rotate(' + ang + 'deg) ';
    go(d, [{ transform: R0 + 'scaleX(0)', opacity: 1 }, { transform: R0 + 'scaleX(1)', opacity: 1, offset: 0.5 }, { transform: R0 + 'scaleX(1)', opacity: 0 }], l);
  });
  sfx.beam(bm);
}
// ---------- itération 44 : combinaisons de pièces spéciales ----------
// cp = FX.comboPlan(...) : bandeau + bulle toujours ; bandes, onde de choc et tremblement seulement sans
// « animations réduites ». Éléments créés par createElement, géométrie vérifiée (nombres finis), plafond de 20.
function comboFx(cp) {
  if (!cp || !cp.kind || finRun) return;
  banner(cp.name); setBB('bimbim-joie', 'joy'); say(cp.say); sfx.combo(cp);
  const b = $('board'); if (!b || RM() || typeof b.animate !== 'function') return;
  if (b.querySelectorAll('.xband,.xring').length > 20) return;
  const px = (v) => Math.round(v * 10) / 10 + 'px', num = (v) => typeof v === 'number' && isFinite(v);
  const go = (d, kf, l) => {
    b.appendChild(d);
    try { d.animate(kf, { duration: l.dur, delay: l.delay || 0, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'both' }); } catch (e) {}
    setTimeout(() => d.remove(), (l.delay || 0) + l.dur + 80);
  };
  cp.bands.forEach((l) => {
    if (![l.r, l.c, l.a, l.b, l.delay, l.dur].every(num)) return;
    const h = l.k === 'h', th = cs * FX.COMBO.band.thick, len = (l.b - l.a + 1) * cs, o = ((h ? l.c : l.r) - l.a + 0.5) * cs;
    const d = document.createElement('i'); d.className = 'xband ' + (h ? 'bh' : 'bv'); d.setAttribute('aria-hidden', 'true');
    d.style.left = px(h ? l.a * cs : (l.c + 0.5) * cs - th / 2); d.style.top = px(h ? (l.r + 0.5) * cs - th / 2 : l.a * cs);
    d.style.width = px(h ? len : th); d.style.height = px(h ? th : len);
    d.style.transformOrigin = h ? px(o) + ' 50%' : '50% ' + px(o);
    const s0 = h ? 'scale(0,.4)' : 'scale(.4,0)', s2 = h ? 'scale(1,.1)' : 'scale(.1,1)';
    go(d, [{ transform: s0, opacity: 1 }, { transform: 'scale(1,1)', opacity: 1, offset: 0.45 }, { transform: s2, opacity: 0 }], l);
  });
  const g = cp.ring;
  if (g && [g.r, g.c, g.size, g.dur].every(num)) {
    const d = document.createElement('i'); d.className = 'xring'; d.setAttribute('aria-hidden', 'true');
    const sz = g.size * cs; d.style.width = d.style.height = px(sz);
    d.style.left = px((g.c + 0.5) * cs - sz / 2); d.style.top = px((g.r + 0.5) * cs - sz / 2);
    go(d, [{ transform: 'scale(.15)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { dur: g.dur, delay: 0 });
  }
  const k = cp.shake;
  if (k && num(k.px) && num(k.dur) && k.px > 0 && k.px <= 8) {
    const p = k.px;
    try { b.animate([{ translate: '0 0' }, { translate: -p + 'px ' + p / 2 + 'px' }, { translate: p + 'px ' + -p / 2 + 'px' }, { translate: -p / 2 + 'px ' + p / 3 + 'px' }, { translate: p / 3 + 'px 0' }, { translate: '0 0' }], { duration: k.dur, easing: 'ease-out' }); } catch (e) {}
  }
}
// ---------- itération 43 : alerte des derniers coups ----------
let lowT = 0;
function lowAlert(n) {
  if (!n || !G || G.status !== 'play') return;
  banner(n === 1 ? 'Dernier coup !' : 'Plus que ' + n + ' coups !');
  say(n === 1 ? 'Dernier coup : choisis-le bien !' : 'Plus que ' + n + ' coups : vise ton objectif !');
  const mv = $('gMoves'); mv.classList.remove('alert'); void mv.offsetWidth; mv.classList.add('alert');
  clearTimeout(lowT); lowT = setTimeout(() => mv.classList.remove('alert'), FX.LOW.pulse);
  sfx.low();
}
// itération 26 : les pièces d'or s'envolent en arc vers leur cible (CSS seulement, image du jeu)
async function flyCoins(list) {
  sfx.spec('piecesOr'); if (!finRun) say('Les pièces d’or s’envolent vers ton objectif !');
  const b = $('board'), fx = $('fx'), out = [];
  fx.innerHTML = list.map(([f, t]) => { const x1 = (f[1] + .5) * cs, y1 = (f[0] + .5) * cs, x2 = (t[1] + .5) * cs, y2 = (t[0] + .5) * cs;
    return '<path class="trail" d="M' + x1 + ' ' + y1 + ' Q' + ((x1 + x2) / 2) + ' ' + (Math.min(y1, y2) - cs * 1.2) + ' ' + x2 + ' ' + y2 + '"/>'; }).join('');
  list.forEach(([f]) => {
    const d = document.createElement('div'); d.className = 'fly'; d.style.width = d.style.height = cs * .8 + 'px';
    const im = document.createElement('img'); im.src = ASSET('pieces-or'); im.alt = ''; d.appendChild(im);
    d.style.transform = 'translate(' + (f[1] + .1) * cs + 'px,' + (f[0] + .1) * cs + 'px)'; b.appendChild(d); out.push(d);
  });
  b.offsetWidth;
  list.forEach(([, t], i) => { out[i].style.transform = 'translate(' + (t[1] + .1) * cs + 'px,' + (t[0] + .1) * cs + 'px) scale(1.15)'; });
  await wait(440);
  out.forEach((d) => d.remove()); fx.innerHTML = '';
}
function floatTxt(t, r, c) {
  const d = document.createElement('div'); d.className = 'float'; d.textContent = t;
  d.style.left = c * cs + 'px'; d.style.top = r * cs + 'px';
  $('board').appendChild(d); setTimeout(() => d.remove(), 1000);
}
function banner(t) {
  if (!t) return;
  bannerUntil = performance.now() + 1100; // itération 51 : la carte « Objectif » attend la fin du bandeau
  const d = document.createElement('div'); d.className = 'banner'; d.textContent = t;
  $('game').appendChild(d); setTimeout(() => d.remove(), 1100);
}

// indice automatique après 6 s sans jouer (comme les grands jeux du genre)
function armIdle() { clearTimeout(idleT); idleT = setTimeout(() => showHint(false), 6000); }
function clearHint() {
  clearTimeout(idleT);
  if (hintM) hintM.forEach((p) => { const e = elAt(p); e && e.classList.remove('hint'); });
  hintE.forEach((e) => { e.classList.remove('hint', 'hn', 'or', 'hintm'); e.style.removeProperty('--hx'); e.style.removeProperty('--hy'); });
  hintM = null; hintE = [];
}
// itération 45 : l'indice montre le coup. Les deux pièces se balancent l'une vers l'autre (--hx, --hy en px, calculés
// ici à partir d'entiers vérifiés par FX.hintPlan), les pièces qui partiront brillent (.hintm), une combinaison de
// deux spéciales est dorée (.or). pick = true : deux spéciales voisines passent avant le coup du moteur.
function paintHint(mv, pick) {
  if (!mv || !G) return null;
  let m = mv, plan = null;
  if (FX && FX.hintPlan) { const snap = core.snapshot(G); if (pick && FX.hintPick) m = FX.hintPick(snap, mv) || mv; plan = FX.hintPlan(snap, m[0], m[1]); }
  hintM = m;
  m.forEach((p) => { const e = elAt(p); if (e) { e.classList.add('hint'); hintE.push(e); } });
  if (!plan || !plan.move || !plan.mover) return null;
  const ok = (v) => v === -1 || v === 0 || v === 1, px = (v) => Math.round(v * cs * plan.nudge * 10) / 10 + 'px';
  if (!ok(plan.dx) || !ok(plan.dy)) return plan;
  plan.move.forEach((p) => {
    const e = elAt(p); if (!e) return;
    const s = p[0] === plan.mover[0] && p[1] === plan.mover[1] ? 1 : -1;
    e.classList.add('hn'); if (plan.combo) e.classList.add('or');
    e.style.setProperty('--hx', px(plan.dx * s)); e.style.setProperty('--hy', px(plan.dy * s));
  });
  plan.partners.forEach((p) => { const e = elAt(p); if (e && !e.classList.contains('hint')) { e.classList.add('hintm'); hintE.push(e); } });
  return plan;
}
function showHint(asked) {
  if (!G || G.status !== 'play' || busy || introOn) return;
  if (guide) { showGuide(); return; }
  clearHint();
  const mv = core.hint(G);
  if (mv) {
    const hp = paintHint(mv, true);
    if (hp && hp.combo) say(hp.say); else if (asked) say('Regarde les pièces qui bougent : échange-les.');
  }
}
$('gHint').onclick = () => showHint(true);
function paintToggles() { [['gSound', settings.sound], ['gVib', settings.vib]].forEach(([id, on]) => { const b = $(id); if (!b) return; b.style.opacity = on ? 1 : 0.45; b.setAttribute('aria-pressed', on ? 'true' : 'false'); }); }
$('gSound').onclick = () => { settings.sound = !settings.sound; save(); paintToggles(); say(settings.sound ? 'Son activé.' : 'Son coupé.'); };
$('gVib').onclick = () => { settings.vib = !settings.vib; save(); paintToggles(); if (settings.vib) buzz(25); say(settings.vib ? 'Vibration activée.' : 'Vibration coupée.'); };
$('gBack').onclick = () => { if (busy) return; clearHint(); if (G && G.status === 'play' && G.moves < L.moves) { PR.lose(S, now(), L.n, { guided }); save(); } clearGuide(); G = null; show('mapScreen'); renderMap(); };


// ---------- itération 11 : écran de victoire festif ----------
// Veille : les grands match-3 font monter le score, allument chaque étoile quand le score passe son palier,
// font pleuvoir des confettis et rappellent les objectifs atteints. Ici tout est en CSS, sans image de plus
// (le cauri est déjà dans la page) ; « animations réduites » : score affiché d'un coup et pas de pluie.
// Sécurité : textes construits à partir des données du jeu uniquement (nombres et noms d'objectifs échappés).
const RM = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
const COUNT_MS = 1200;
function starDelay(g, k) {
  const th = (g.stars && g.stars[k - 1]) || 0, s = Math.max(1, g.score);
  return +(0.3 + (COUNT_MS / 1000) * Math.min(1, th / s)).toFixed(2);
}
let countT = 0;
function countUp(el, to) {
  cancelAnimationFrame(countT);
  const fmt = (v) => Math.round(v).toLocaleString('fr-FR') + ' pts';
  if (RM() || to <= 0) { el.textContent = fmt(to); return; }
  const t0 = performance.now() + 300; let last = -1;
  const step = (t) => {
    const p = Math.max(0, Math.min(1, (t - t0) / COUNT_MS)), v = to * (1 - Math.pow(1 - p, 3));
    const shown = Math.round(v / 50);
    if (shown !== last) { last = shown; el.textContent = fmt(v); }
    if (p < 1) countT = requestAnimationFrame(step); else { el.textContent = fmt(to); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  };
  el.textContent = fmt(0); countT = requestAnimationFrame(step);
}
function goalsRecap(L, g) {
  return g.goals.map((x) => '<span class="prog ok" aria-label="' + esc(goalName(L, x)) + ' : objectif atteint">' + goalIcon(L, x) +
    '<span class="ok" aria-hidden="true">✓</span></span>').join('');
}
let rainT = 0;
function stopRain() { clearTimeout(rainT); const r = $('rain'); if (r) r.remove(); }
function cauriRain() {
  stopRain();
  if (RM()) return;
  const r = document.createElement('div'); r.id = 'rain'; r.setAttribute('aria-hidden', 'true');
  const src = ASSET('cauri');
  for (let i = 0; i < 18; i++) {
    const im = document.createElement('img'); im.src = src; im.alt = '';
    im.style.left = (3 + (i * 53) % 94) + '%';
    im.style.animationDuration = (1.6 + (i % 5) * 0.25) + 's';
    im.style.animationDelay = ((i % 6) * 0.12 + (i > 8 ? 0.5 : 0)) + 's';
    im.style.width = im.style.height = (20 + (i % 3) * 6) + 'px';
    r.appendChild(im);
  }
  $('end').appendChild(r);
  rainT = setTimeout(stopRain, 3400);
}

// ---------- itération 12 : écran d'échec encourageant, sons des étoiles ----------
// Veille : dans les grands match-3, l'écran « plus de coups » ne ressemble pas à un « game over » : il montre
// le chemin parcouru, met en avant l'objectif le plus proche (« plus que 2 ! »), donne une astuce et fait de
// « Rejouer » le bouton principal. À la victoire, chaque étoile sonne au moment où elle s'allume.
// Sécurité : textes construits à partir des données du jeu uniquement (noms échappés, nombres entiers).
function goalState(x) {
  const total = Math.max(1, x.n | 0), done = (x.n | 0) <= 0 ? total : Math.max(0, Math.min(total, x.done | 0)); // itération 55 : n = 0 → déjà atteint (niveau 19)
  return { total: total, done: done, left: total - done };
}
function pctDone(g) { // chaque objectif pèse autant ; jamais 100 % sur un échec
  if (!g.goals.length) return 0;
  const p = g.goals.reduce((s, x) => { const q = goalState(x); return s + q.done / q.total; }, 0) / g.goals.length;
  return Math.min(99, Math.floor(p * 100));
}
function closestGoal(g) { // objectif non atteint le plus avancé (à égalité : le moins de pièces restantes)
  let best = -1, bs = null;
  g.goals.forEach((x, i) => {
    const q = goalState(x); if (!q.left) return;
    const r = q.done / q.total;
    if (best < 0 || r > bs.r || (r === bs.r && q.left < bs.left)) { best = i; bs = { r: r, left: q.left }; }
  });
  return best;
}
function leftName(L, x, k) { return x.kind === 'sand' ? (k > 1 ? 'cases de sable' : 'case de sable') : goalName(L, x); }
// itération 28 : nombre de cadenas d'un niveau (lu dans sa définition, avant la partie)
// itération 31 : un cadenas double compte deux tours (le compteur de l'objectif baisse à chaque tour retiré)
function lockTotal(L) { return (L.locks || []).reduce((s, row) => s + (String(row).match(/1/g) || []).length + 2 * (String(row).match(/2/g) || []).length, 0); }
function boxTotal(L) { return (L.boxes || []).reduce((s, row) => s + (String(row).match(/[12]/g) || []).length, 0); } // itérations 33 et 34 : nombre de factures
function boxDoubles(L) { return (L.boxes || []).reduce((s, row) => s + (String(row).match(/2/g) || []).length, 0); } // itération 34 : factures en retard
function creditTotal(L) { return (L.boxes || []).reduce((s, row) => s + (String(row).match(/c/g) || []).length, 0); } // itération 38 : crédits qui grossissent
function creditOnly(L) { return creditTotal(L) > 0 && !boxTotal(L); }
function boxLayers(L) { return boxTotal(L) + boxDoubles(L); } // itération 34 : paiements à faire
function lockDoubles(L) { return (L.locks || []).reduce((s, row) => s + (String(row).match(/2/g) || []).length, 0); }
function failTip(L, g) {
  const open = g.goals.filter((x) => goalState(x).left > 0);
  if (open.some((x) => x.kind === 'box') && creditTotal(L)) return 'Un crédit se rembourse quand une pièce juste à côté part. Rembourses-en un à chaque coup : sinon, les intérêts le font grossir.'; // itération 38
  if (open.some((x) => x.kind === 'box') && boxDoubles(L)) return 'Une facture en retard se paie en deux fois : fais partir deux fois une pièce juste à côté. Les billets la touchent souvent.'; // itération 34
  if (open.some((x) => x.kind === 'box')) return 'Une facture se paie quand une pièce juste à côté part. Un billet qui passe sur sa ligne, ou juste à côté, la paie aussi.'; // itération 33
  if (open.some((x) => x.kind === 'lock')) return 'Un cadenas s’ouvre quand la pièce bloquée part dans un alignement, ou quand une pièce juste à côté part. Les billets et Bim Bim les ouvrent aussi.';
  if (open.some((x) => x.kind === 'sand')) return 'Le sable part quand tu fais partir les pièces posées dessus. Commence par les cases de sable du bas : les pièces qui tombent en libèrent d’autres.';
  const sp = open.find((x) => x.kind === 'special');
  if (sp && sp.sp === 'billet') return 'Un billet naît de 4 pièces pareilles alignées. Cherche-le avant de jouer les coups de 3.';
  if (sp && sp.sp === 'bimbim') return 'Un Bim Bim naît de pièces pareilles en L ou en T. Regarde les coins du plateau.';
  if (sp && sp.sp === 'cauri') return '5 pièces pareilles alignées font un cauri d’or : il fait partir toutes les pièces de sa couleur.';
  if (sp && sp.sp === 'or') return '4 pièces pareilles en carré font des pièces d’or. Fais-les glisser : elles partent même sans alignement.';
  return (L.n % 2) ? 'Joue en bas du plateau : les pièces qui tombent font souvent des alignements en plus, gratuits.' : 'Garde tes pièces spéciales pour la fin : deux spéciales échangées ensemble font un grand ménage.';
}
let starSfxT = [], winSkip = null; // itération 53 : winSkip = terminer l'écran de victoire d'un toucher
// ---------- itération 53 : écran de victoire, les étoiles se posent pendant que le score défile ----------
// Veille : Candy Crush (emplacements vides, l'étoile tombe et se pose quand le compteur passe son seuil, note qui
// monte, un toucher termine) ; Royal Match / Toon Blast (jauge sous le score). Le plan vient de BimCrash.effets.
// Sécurité : repères de la jauge par createElement, nombres du plan vérifiés ; aucun texte saisi, aucun HTML construit.
function winCount(score, stars) {
  stopStarSfx();
  const el = $('endScore'), box = $('endStars'), mt = $('endMeter'), bar = $('endMeterBar'), end = $('end');
  const num = (v) => typeof v === 'number' && isFinite(v);
  const pl = FX && FX.winPlan ? FX.winPlan(score, L.stars, stars) : null;
  const fmt = (v) => Math.round(v).toLocaleString('fr-FR') + ' pts';
  const n = pl ? pl.stars.length : Math.max(0, Math.min(3, stars | 0));
  box.setAttribute('role', 'img'); box.setAttribute('aria-label', n + (n > 1 ? ' étoiles' : ' étoile') + ' sur 3');
  mt.querySelectorAll('b').forEach((b) => b.remove());
  mt.hidden = !pl;
  if (pl) pl.marks.forEach((m, i) => { if (!num(m)) return; const b = document.createElement('b'); b.dataset.k = String(i + 1); b.style.left = Math.max(0, Math.min(100, m)) + '%'; mt.appendChild(b); });
  const meter = (v) => (FX && FX.meterPct ? FX.meterPct(v, L.stars) : 0) + '%';
  let t0 = 0, last = -1, cur = 0;
  const show = (v, force) => { cur = Math.max(cur, Math.min(score, v)); const s = Math.round(cur / 50); if (s !== last || force) { last = s; el.textContent = fmt(cur); if (bar) bar.style.width = meter(cur); } };
  const land = (k, sound) => {
    if (sound && pl) show(Math.max(FX.winValue(pl, performance.now() - t0), L.stars[k - 1]), true); // le score affiché a passé le seuil
    const i = box.querySelector('i[data-k="' + k + '"]'); if (i && i.classList.contains('on')) i.classList.add('lit');
    const b = mt.querySelector('b[data-k="' + k + '"]'); if (b) b.classList.add('on');
    const s = pl && pl.stars[k - 1];
    if (sound && s && [s.note[0], s.note[1], s.note[2], s.oct[0], s.oct[1], s.oct[2]].every(num)) { tone(s.note[0], s.note[1], 'triangle', s.note[2]); tone(s.oct[0], s.oct[1], 'sine', s.oct[2]); buzz(15); }
  };
  const chord = () => { const W = FX && FX.WIN; if (W) W.chord.forEach((f) => tone(f, W.chordDur, 'sine', W.chordVol)); };
  const finish = () => {
    cancelAnimationFrame(countT); winSkip = null; end.classList.remove('counting'); box.classList.remove('count');
    el.textContent = fmt(score); if (bar) bar.style.width = meter(score);
    for (let k = 1; k <= n; k++) land(k, false);
    el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
  };
  if (!pl || RM()) { finish(); sfx.win(); return; } // animations réduites : tout d'un coup, comme avant
  box.classList.add('count'); end.classList.add('counting');
  el.textContent = fmt(0); if (bar) bar.style.width = '0%';
  t0 = performance.now();
  pl.stars.forEach((s) => { if (num(s.at)) starSfxT.push(setTimeout(() => land(s.k, true), s.at)); });
  starSfxT.push(setTimeout(() => { chord(); winSkip = null; end.classList.remove('counting'); box.classList.remove('count'); }, pl.chordAt));
  const step = (t) => {
    const dt = t - t0; show(FX.winValue(pl, dt));
    if (dt < pl.end) countT = requestAnimationFrame(step);
    else { el.textContent = fmt(score); if (bar) bar.style.width = meter(score); el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  };
  countT = requestAnimationFrame(step);
  winSkip = () => { // un toucher : tout de suite le score final, les étoiles posées et l'accord
    if (performance.now() - t0 < FX.WIN.skipMin) return;
    stopStarSfx(); finish(); chord(); buzz(15);
  };
}
$('end').addEventListener('pointerdown', (e) => { if (winSkip && !(e.target && e.target.closest && e.target.closest('button'))) winSkip(); });
function stopStarSfx() { starSfxT.forEach(clearTimeout); starSfxT = []; cancelAnimationFrame(countT); winSkip = null; $('end').classList.remove('counting'); $('endStars').classList.remove('count'); failStop(); } // itérations 53 et 55
// ---------- itération 55 : écran d'échec, l'objectif le plus proche mis en avant ----------
// Veille : Candy Crush (l'objectif qui manque en grand, avec son nombre, avant « Continuer ») ; Royal Match (objectifs
// restants en grand, l'offre « Play On » brille). Le plan vient de BimCrash.effets ; un toucher termine (winSkip).
// Sécurité : éléments créés par createElement, icône copiée (cloneNode) de la ligne déjà affichée, textes par
// textContent à partir des données du jeu ; nombres du plan vérifiés. Aucun HTML construit.
let failT = [];
function failStop() {
  failT.forEach(clearTimeout); failT = [];
  const f = $('endFocus'); if (f) { f.hidden = true; f.className = 'failFocus'; while (f.firstChild) f.firstChild.remove(); }
  $('end').classList.remove('failing');
  const m = $('eMore'); if (m) m.classList.remove('offer');
}
function failShow() {
  failStop();
  const f = $('endFocus'), end = $('end'), more = $('eMore'), ci = closestGoal(G);
  const num = (v) => typeof v === 'number' && isFinite(v);
  const goals = G.goals.map((x) => { const q = goalState(x); return { done: q.done, total: q.total }; });
  const pl = FX && FX.failPlan ? FX.failPlan(goals, { offer: !!more }) : null;
  if (!f || !pl || pl.focus !== ci || !num(pl.from) || !num(pl.to)) return; // comme avant (0.52)
  const x = G.goals[pl.focus], row = document.querySelectorAll('#endGains .prog')[pl.focus], ico = row && row.querySelector('img, .ico');
  const ic = document.createElement('span'); ic.className = 'fIco'; if (ico) ic.appendChild(ico.cloneNode(true));
  const nb = document.createElement('b'); nb.className = 'fN';
  const lb = document.createElement('span'); lb.className = 'fL';
  const label = 'Plus que ' + pl.to + ' !'; // l'icône dit quoi, le grand nombre dit combien
  f.append(ic, nb, lb); f.hidden = false;
  // barres des objectifs : l'une après l'autre (la page les fait grandir juste après)
  const bars = document.querySelectorAll('#endGains .pb i.grow');
  pl.bars.forEach((b) => { const e = bars[b.i]; if (e && num(b.delay) && num(b.dur)) e.style.transition = 'width ' + b.dur + 'ms cubic-bezier(.2,.8,.3,1) ' + b.delay + 'ms'; });
  const tick = (v) => { nb.textContent = String(v); nb.classList.remove('tk'); void nb.offsetWidth; nb.classList.add('tk'); };
  const offer = () => { if (more && pl.offer) { more.style.setProperty('--op', pl.offer.pulse + 'ms'); more.style.setProperty('--on', String(pl.offer.n)); more.classList.add('offer'); } };
  const finish = () => {
    failT.forEach(clearTimeout); failT = []; winSkip = null; end.classList.remove('failing');
    f.classList.remove('in'); nb.classList.remove('tk'); nb.textContent = String(pl.to); lb.textContent = label; offer();
  };
  if (RM()) { finish(); return; } // animations réduites : état final d'un coup, sans son
  nb.textContent = String(pl.from); lb.textContent = leftName(L, x, pl.from);
  f.style.setProperty('--fi', pl.inDur + 'ms'); f.style.setProperty('--fp', pl.blink.period + 'ms'); f.style.setProperty('--fn', String(pl.blink.n));
  f.classList.add('in'); end.classList.add('failing');
  pl.ticks.forEach((t) => { if (num(t.v) && num(t.at)) failT.push(setTimeout(() => tick(t.v), t.at)); });
  failT.push(setTimeout(() => { lb.textContent = label; f.classList.add('blink'); }, pl.blink.at));
  if (pl.offer) failT.push(setTimeout(offer, pl.offer.at));
  pl.sounds.forEach((s) => { if ([s.f, s.at, s.d, s.v].every(num) && (s.type === 'sine' || s.type === 'triangle')) failT.push(setTimeout(() => tone(s.f, s.d, s.type, s.v), s.at)); });
  failT.push(setTimeout(() => { winSkip = null; end.classList.remove('failing'); }, pl.total));
  const t0 = performance.now();
  winSkip = () => { if (performance.now() - t0 >= pl.skipMin) finish(); }; // un toucher : tout de suite l'état final
}
function starSounds(g, stars) { // une note qui monte par étoile, au moment où elle s'allume, puis un accord final
  stopStarSfx();
  if (RM() || stars < 1) { sfx.win(); return; }
  const notes = [659, 784, 1046];
  let last = 0;
  for (let k = 1; k <= stars; k++) {
    const t = Math.round(starDelay(g, k) * 1000) + 120; last = t;
    starSfxT.push(setTimeout(() => { tone(notes[k - 1], 0.22, 'triangle', 0.09); tone(notes[k - 1] * 2, 0.12, 'sine', 0.03); buzz(15); }, t));
  }
  starSfxT.push(setTimeout(() => [523, 659, 784].forEach((f) => tone(f, 0.5, 'sine', 0.04)), last + 320));
}

// ---------- itération 27 : « Pluie de billets » ----------
// Veille : Candy Crush (« Sugar Crush ») et Royal Match finissent chaque niveau gagné par une fête : les coups
// restants deviennent des pièces spéciales qui partent toutes seules. Ici : un billet s'envole du compteur de
// coups vers une pièce du plateau, puis tous les billets (et les spéciales gardées) partent en chaîne.
// Un toucher n'importe où accélère ; « animations réduites » : tout est calculé d'un coup, sans animation.
// Sécurité : seuls des nombres calculés par le moteur servent à placer les éléments ; images du jeu ; aucun texte saisi.
function skipFinale(ev) { if (!finRun || finSkip) return; finSkip = true; if (ev) { ev.preventDefault(); ev.stopPropagation(); } }
async function flyBillet(b) {
  const mv = $('gMoves'), bd = $('board'), e = els[b.id];
  if (!e || !mv) return;
  if (!RM() && !finSkip) {
    const r1 = mv.getBoundingClientRect(), r0 = bd.getBoundingClientRect();
    const d = document.createElement('div'); d.className = 'fly bil'; d.style.width = d.style.height = cs * .8 + 'px';
    const im = document.createElement('img'); im.src = ASSET('billet'); im.alt = ''; d.appendChild(im);
    d.style.transform = 'translate(' + (r1.left - r0.left + r1.width / 2 - cs * .4) + 'px,' + (r1.top - r0.top + r1.height / 2 - cs * .4) + 'px)';
    bd.appendChild(d); bd.offsetWidth;
    d.style.transform = 'translate(' + (b.c + .1) * cs + 'px,' + (b.r + .1) * cs + 'px) rotate(' + (b.sp === 'billetV' ? 90 : 0) + 'deg)';
    await wait(300); d.remove();
  }
  const p = G.cells[b.r][b.c]; if (!p) return;
  const n = pieceEl({ t: p.t, sp: b.sp }); n.classList.add('born');
  bd.replaceChild(n, e); els[b.id] = n; pos(n, b.r, b.c); n.dataset.sp = b.sp; n.dataset.r = b.r; n.dataset.c = b.c;
  tone(880 + 40 * (b.k % 8), 0.08, 'triangle', 0.05);
}
async function runFinale() {
  const before = G.moves;
  if (before <= 0 && !hasSpecial()) return core.finale(G);
  finRun = true; finSkip = RM(); busy = true;
  const game = $('game');
  game.addEventListener('pointerdown', skipFinale, true);
  try {
    banner(before > 0 ? 'Pluie de billets !' : 'Feu d’artifice !');
    say(before > 0 ? 'Chaque coup qui reste devient un billet. Touche l’écran pour aller plus vite.' : 'Tes pièces spéciales partent toutes seules !');
    setBB('bimbim-joie', 'joy');
    if (before > 0) billetRain(rainFor(0)); // itération 49 : la pluie de billets tombe vraiment
    const fin = $('fin'); fin.hidden = false; // posée sur le bas du plateau : ne cache ni le score, ni les coups, ni la bulle
    fin.style.top = Math.max(0, $('board').getBoundingClientRect().bottom - game.getBoundingClientRect().top - fin.offsetHeight - 8) + 'px';
    await wait(700);
    const f = core.finale(G);
    const mvB = $('gMoves').querySelector('b');
    for (let i = 0; i < f.born.length; i++) {
      f.born[i].k = i; await flyBillet(f.born[i]);
      mvB.textContent = Math.max(0, before - i - 1);
    }
    mvB.textContent = 0;
    await wait(250);
    let wave = 0;
    for (const st of f.steps) if (!st.born) { sfx.fin(wave++); await animateStep(st); } // itération 49 : une note qui monte à chaque vague
    renderHud();
    if (f.bonus) { banner('+' + f.bonus.toLocaleString('fr-FR')); sfx.jackpot(); billetRain(rainFor(1)); await wait(900); }
    return f;
  } finally {
    game.removeEventListener('pointerdown', skipFinale, true);
    $('fin').hidden = true; game.querySelectorAll('.banner').forEach((b) => b.remove()); finRun = false; finSkip = false; busy = false;
  }
}
function hasSpecial() { return G.cells.some((row, r) => row.some((p, c) => p && G.mask[r][c] && p.sp)); }
// itération 49 : pluie de billets qui tombe sur le plateau (images du jeu, nombres vérifiés, plafond de 32 vivants).
function billetRain(pl) {
  const b = $('board'); if (!b || !pl || !pl.count || !Array.isArray(pl.drops) || RM() || finSkip || typeof b.animate !== 'function') return 0;
  if (b.querySelectorAll('.rain').length > 32) return 0;
  const num = (v) => typeof v === 'number' && isFinite(v), w = cs * (num(pl.size) ? Math.max(0.3, Math.min(1, pl.size)) : 0.6), y1 = (pl.rows + 0.3) * cs;
  let n = 0;
  pl.drops.forEach((d) => {
    if (![d.x, d.delay, d.dur, d.sway, d.spin, d.rot].every(num) || d.dur <= 0 || d.dur > 3000 || d.delay < 0 || d.delay > 3000) return;
    const x0 = (d.x + 0.5) * cs - w / 2, x1 = x0 + d.sway * cs;
    const im = document.createElement('img'); im.className = 'rain'; im.src = ASSET('billet'); im.alt = ''; im.setAttribute('aria-hidden', 'true');
    im.style.width = im.style.height = Math.round(w) + 'px';
    b.appendChild(im); n++;
    try {
      im.animate([
        { transform: 'translate(' + x0.toFixed(1) + 'px,' + (-1.2 * cs).toFixed(1) + 'px) rotate(' + d.rot + 'deg)', opacity: 0 },
        { opacity: 1, offset: 0.12 },
        { opacity: 1, offset: 0.8 },
        { transform: 'translate(' + x1.toFixed(1) + 'px,' + y1.toFixed(1) + 'px) rotate(' + (d.rot + d.spin) + 'deg)', opacity: 0 }
      ], { duration: d.dur, delay: d.delay, easing: 'cubic-bezier(.45,.05,.7,.6)', fill: 'both' });
    } catch (e) {}
    setTimeout(() => im.remove(), d.delay + d.dur + 80);
  });
  return n;
}
function rainFor(k) { const R = G && G.mask ? G.mask.length : 0, C = R ? G.mask[0].length : 0; return FX && FX.rainPlan ? FX.rainPlan(C, R, undefined, ((L && L.n) || 1) * 31 + k) : null; }

// ---------- fin de niveau ----------
async function endLevel(won) {
  clearHint();
  const n = L.n;
  let html = '', btns = '';
  if (won) {
    const f = await runFinale();
    const prevBest = (S.best && S.best[n]) || 0;
    const starsBefore = S.stars[n] || 0;
    const gained = PR.win(S, n, { stars: f.stars, score: G.score, specials: G.specialsMade }, now(), { guided });
    // itération 13 : étoiles nouvelles → elles tombent sur le niveau ; premier succès dans l'ordre → l'avatar avance
    celebNext = { n: n, stars: S.stars[n] || 0, drop: (S.stars[n] || 0) > starsBefore, walk: gained.firstTime && n < P.count && PR.current(S) === n + 1,
                  sub: L.last && gained.firstTime ? Math.floor((n - 1) / 10) : null, // itération 18 : écran « Sous-monde terminé »
                  gate: L.last && gained.firstTime && n < P.count && PR.gateOpen(S, n / 10) ? n / 10 : null }; // itération 19 : porte qui s'ouvre
    if (!celebNext.drop && !celebNext.walk && celebNext.sub === null) celebNext = null;
    PR.missionTrack(S, now(), { win: true, stars: f.stars, used: G.used });
    const wkG = PR.weekTrack(S, now(), f.stars); wkBump = true; // itération 25 : défi de la semaine
    save(); // itération 53 : les notes des étoiles viennent de winCount
    emit('level-won', { n: n, stars: f.stars, score: G.score });
    $('endImg').src = ASSET('bimbim-danse'); $('endImg').className = 'hero dance';
    $('endT').textContent = L.last ? 'Grande étape réussie !' : 'Niveau ' + n + ' réussi !';
    $('endT').classList.remove('pop'); void $('endT').offsetWidth; $('endT').classList.add('pop');
    $('endStars').innerHTML = [1, 2, 3].map((k) => '<i class="' + (k <= f.stars ? 'on' : '') + '" data-k="' + k + '">★</i>').join(''); // itération 53
    winCount(G.score, f.stars); // itération 53 : score qui défile, étoiles qui se posent
    $('endRecord').innerHTML = prevBest > 0 && G.score > prevBest ? '<span class="record">Nouveau record !</span>' : '';
    $('endGoals').innerHTML = goalsRecap(L, G); $('endNear').innerHTML = '';
    cauriRain();
    $('endP').textContent = G.score.toLocaleString('fr-FR') + ' points' + (f.bonus ? ' (dont ' + f.bonus.toLocaleString('fr-FR') + ' de pluie de billets)' : '') + '. ' + (f.stars < 3 ? 'Rejoue pour viser 3 étoiles : c’est ta maîtrise.' : 'Maîtrise complète !');
    html += '<span class="chip"><img src="' + ASSET('cauri') + '" alt="">+' + (gained.cauris + gained.constance) + ' cauris</span>';
    if (gained.constance) html += '<span class="chip"><span class="dot" style="background:#2E9E6B">✓</span>' + S.streak + ' jour' + (S.streak > 1 ? 's' : '') + ' d’affilée · bonus de constance</span>';
    html += '<span class="chip"><img src="' + ASSET('pieces-or') + '" alt="">Poche Sécurité +' + G.score.toLocaleString('fr-FR') + '</span>';
    (gained.maitrise || []).forEach((g) => { html += masteryChip(g, P.SUBS[g.k][1]); emit('mastery', { sub: g.k, palier: g.palier }); });
    if (G.specialsMade) html += '<span class="chip"><img src="' + ASSET('maison') + '" alt="">Poche Projet +' + (G.specialsMade * 1000).toLocaleString('fr-FR') + '</span>';
    if (!guided) { const nb = PR.serieBoosts(S, false); html += '<span class="chip"><span class="dot" style="background:#E8902A">🔥</span>Série ' + Math.min(S.serie, PR.SERIE_MAX) + (S.serie >= PR.SERIE_MAX ? ' · Super Bim Bim' : '') + ' : ' + boostNames(nb) + ' au prochain niveau</span>'; }
    { const m = PR.mission(S, now(), inApp()); if (!m.claimed) html += '<span class="chip"><span class="dot" style="background:#4FB8F5">◎</span>Mission du jour ' + m.done + '/' + m.total + (m.ready ? ' · récompense à récupérer sur la carte' : '') + '</span>'; }
    { const w = PR.week(S, now());   // itération 25 : défi de la semaine (nombres calculés par le jeu, images du jeu)
      html += '<span class="chip"><span class="dot" style="background:#A0561F">★</span>Défi de la semaine +' + Number(f.stars) + ' ★ · ' + Math.min(w.points, w.max) + '/' + w.max + '</span>';
      wkG.forEach((g) => { html += '<span class="chip wkChip"><img src="' + ASSET(WK_IMG[g.k]) + '" alt="">Coffre de la semaine ' + (g.k + 1) + '/4 : +' + g.cauris + ' cauris' + (g.lives ? ' et ' + g.lives + ' vie' + (g.lives > 1 ? 's' : '') : '') + '</span>'; emit('week-step', { palier: g.k + 1 }); });
      if (wkG.length) setTimeout(() => sfx.win(), 700); }
    // itération 5 : la Grande étape réussie pour la première fois ouvre le coffre du sous-monde et donne sa carte
    let chest = null, newCard = -1;
    if (L.last && gained.firstTime) {
      newCard = Math.floor((n - 1) / 10);
      chest = PR.openChest(S, newCard, now()); save(); sdGift = chest; // itération 56 : montrés par le coffre
      if (chest) { emit('chest-opened', { sub: newCard }); html += '<span class="chip"><img src="' + ASSET('pieces-or') + '" alt="">Coffre « ' + esc(L.sub) + ' » : ' + esc(chestText(chest)) + '</span>'; }
    }
    const budget = L.world === 'Budget' || L.world === 'Épargne';
    $('endRappel').innerHTML = '<b>Et dans la vraie vie ?</b> ' + (budget ? 'As-tu noté tes dépenses et tes revenus d’aujourd’hui ? Dis-les à Bim Bim dans Bafi Finance, il les range pour toi.' : 'Les points du jeu restent virtuels. Dans Bafi Finance, ton vrai budget t’attend.');
    $('endRappel').style.display = '';
    if (newCard >= 0) { const d = cardEl(newCard, true); d.classList.add('newcard'); const t = document.createElement('small'); t.textContent = 'Nouvelle carte dans ton carnet'; d.prepend(t); $('endRappel').append(d); }
    btns = '<button class="btn alt" id="eMap">Carte</button>' + (n < P.count ? '<button class="btn" id="eNext">Niveau ' + (n + 1) + '</button>' : '');
  } else {
    serieBefore = S.serie; celebNext = null;
    PR.lose(S, now(), n, { guided }); PR.missionTrack(S, now(), { win: false, used: G.used }); save(); sfx.lose();
    emit('level-lost', { n: n });
    $('endImg').src = ASSET('bimbim-cache'); $('endImg').className = 'hero';
    const pct = pctDone(G), ci = closestGoal(G), almost = pct >= 75;
    $('endT').textContent = almost ? 'Presque !' : 'Plus de coups…';
    $('endT').classList.remove('pop'); $('endScore').textContent = ''; $('endRecord').innerHTML = ''; $('endGoals').innerHTML = ''; stopRain(); stopStarSfx();
    $('endStars').innerHTML = ''; $('endStars').removeAttribute('role'); $('endStars').removeAttribute('aria-label'); $('endMeter').hidden = true; // itération 53
    const left = G.goals.filter((x) => goalState(x).left > 0).map((x) => { const k = goalState(x).left; return k + ' ' + leftName(L, x, k); }).join(' et ');
    $('endNear').innerHTML = '<div class="lbl"><span>Chemin parcouru</span><b>' + pct + ' %</b></div><div class="bar"><i></i></div>';
    requestAnimationFrame(() => requestAnimationFrame(() => { const b = document.querySelector('#endNear .bar i'); if (b) b.style.width = pct + '%'; }));
    $('endP').textContent = 'Il manquait ' + left + '. ' + (almost ? 'Tu étais tout près ! ' : 'Tu as fait ' + pct + ' % du chemin. ') + 'Bim Bim dit : la patience paie, on recommence ?';
    const near = G.goals.every((x) => x.n - x.done <= Math.max(4, x.n * 0.25));
    if (!extraUsed && near && S.cauris >= PR.EXTRA_MOVES_PRICE) btns += '<button class="btn amb" id="eMore">+5 coups · ' + PR.EXTRA_MOVES_PRICE + ' cauris</button>';
    $('endRappel').innerHTML = '<div class="tip"><img src="' + ASSET('bimbim-joie') + '" alt=""><span><b>Astuce de Bim Bim :</b> ' + esc(failTip(L, G)) + '</span></div>';
    $('endRappel').style.display = '';
    if (serieBefore && !guided) $('endP').textContent += ' Ta série de victoires retombe à 0.';
    // itération 4 : ce qui a été fait, objectif par objectif, en image et en barre (comme les grands jeux du genre)
    html = G.goals.map((x, i) => {
      const q = goalState(x), c = i === ci;
      return '<span class="prog' + (c ? ' closest' : '') + '" aria-label="' + esc(goalName(L, x)) + ' : ' + q.done + ' sur ' + q.total + (c ? ', le plus proche' : '') + '">' + goalIcon(L, x) +
        '<span class="pb"><i class="grow" data-w="' + Math.round(q.done / q.total * 100) + '" style="width:0"></i></span>' + q.done + '/' + q.total +
        (c ? '<span class="left" aria-hidden="true">plus que ' + q.left + '</span>' : '') + '</span>';
    }).join('');
    const nextHelp = PR.assist(S, n, guided);
    if (nextHelp) $('endP').textContent += ' Au prochain essai, Bim Bim te donne un coup de pouce : +' + nextHelp.moves + ' coups' + (nextHelp.boosts.length ? ' et un billet' : '') + '.';
    html += '<span class="chip"><span class="dot" style="background:#E0567A">♥</span>' + S.lives + ' vie' + (S.lives > 1 ? 's' : '') + ' restante' + (S.lives > 1 ? 's' : '') + '</span>';
    btns += '<button class="btn alt" id="eMap">Carte</button>' + (S.lives > 0 ? '<button class="btn" id="eRetry">Rejouer</button>' : '');
  }
  $('endGains').innerHTML = html;
  $('endBtns').innerHTML = btns;
  if (!won) failShow(); // itération 55 : l'objectif le plus proche en grand, compteur qui descend
  $('end').classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('#endGains .pb i.grow').forEach((b) => { b.style.width = (+b.dataset.w || 0) + '%'; })));
  const on = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
  on('eMap', () => { $('end').classList.remove('on'); stopRain(); stopStarSfx(); G = null; const c = celebNext; celebNext = null; showMapAfterWin(c, null); });
  on('eNext', () => { $('end').classList.remove('on'); stopRain(); stopStarSfx(); G = null; const c = celebNext; celebNext = null; showMapAfterWin(c, () => openLevel(n + 1)); });
  on('eRetry', () => { $('end').classList.remove('on'); stopRain(); stopStarSfx(); goLevel(n, true); }); // itération 50 : rideau court
  on('eMore', () => {
    if (!PR.buyMoves(S)) return;
    S.lives = Math.min(PR.MAX_LIVES, S.lives + 1); // la vie perdue est rendue : la partie continue
    S.serie = serieBefore; if (S.stats[n] && S.stats[n].a > 0) S.stats[n].a--; // la série est sauvée
    failStop(); save(); extraUsed = true; core.addMoves(G, 5); $('end').classList.remove('on'); renderHud(); say('5 coups de plus. À toi !'); armIdle();
  });
  $('end').scrollTop = 0;
  { const fb = document.querySelector('#endBtns .btn:last-child'); if (fb) fb.focus({ preventScroll: true }); }
}

// ---------- itération 9 : avatars par profil, écran d'accueil, transitions ----------
// Veille : dans les jeux du genre, l'avatar du joueur est posé sur la carte au niveau en cours ; un appui
// dessus ouvre le profil et la progression. Le jeu s'ouvre sur un écran titre, et un rideau marque le passage
// de la carte au plateau, avec une annonce plus marquée à l'entrée d'un nouveau monde.
// Sécurité : le profil stocké est relu champ par champ ; l'avatar est pris dans une liste fermée et les
// initiales sont réduites à 2 lettres (aucun HTML possible). Rien de personnel n'est envoyé.
const AVATARS = [
  { id: 'initiales', name: 'Mes initiales' },
  { id: 'silhouette', name: 'Silhouette' },
  { id: 'croissance', name: 'Croissance' }
];
const AV_IDS = AVATARS.map((a) => a.id);
function cleanIni(v) {
  const t = String(v == null ? '' : v).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 2);
  return t || 'BB';
}
function cleanProfil(r) {
  const o = { av: 'initiales', ini: 'BB', set: false };
  if (!r || typeof r !== 'object') return o;
  if (typeof r.av === 'string' && AV_IDS.indexOf(r.av) >= 0) o.av = r.av;
  if (typeof r.ini === 'string') o.ini = cleanIni(r.ini);
  o.set = r.set === true;
  return o;
}
let profil = cleanProfil(null);
try { profil = cleanProfil(JSON.parse(localStorage.getItem(KEY + '.profil') || 'null')); } catch (e) {}
function saveProfil() { try { localStorage.setItem(KEY + '.profil', JSON.stringify({ av: profil.av, ini: profil.ini, set: !!profil.set })); } catch (e) {} }
function avatarHTML(id, ini) {
  id = id || profil.av; ini = cleanIni(ini || profil.ini);
  if (id !== 'initiales' && window.BIM_AVATARS && BIM_AVATARS[id]) return '<span class="av"><img src="' + BIM_AVATARS[id] + '" alt=""></span>';
  // monogramme dessiné (fond indigo, arc ambre) : les initiales ne sont que des lettres A-Z
  return '<span class="av"><svg viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="avg' + ini + '" cx="70%" cy="20%" r="90%"><stop offset="0" stop-color="#8A6A4A"/><stop offset=".45" stop-color="#2E3590"/><stop offset="1" stop-color="#151A4A"/></radialGradient></defs>' +
    '<rect width="100" height="100" fill="url(#avg' + ini + ')"/><path d="M50 12a38 38 0 1 1-37 30" fill="none" stroke="#F69E23" stroke-width="5" stroke-linecap="round"/>' +
    '<text x="50" y="63" text-anchor="middle" font-family="Baloo 2,Inter,system-ui,sans-serif" font-weight="800" font-size="' + (ini.length > 1 ? 36 : 44) + '" fill="#fff">' + ini + '</text></svg></span>';
}
function applyProfil(d) {
  const next = cleanProfil({ av: d.avatar, ini: d.initials, set: true });
  if (typeof d.avatar !== 'string' || AV_IDS.indexOf(d.avatar) < 0) next.av = profil.av;
  if (typeof d.initials !== 'string') next.ini = profil.ini;
  profil = next; saveProfil();
  if ($('mapScreen').classList.contains('on')) renderMap();
}
function pickHTML(where) {
  return AVATARS.map((a) => '<label><button type="button" data-av="' + a.id + '" aria-pressed="' + (profil.av === a.id) + '" aria-label="Avatar ' + a.name + '">' + avatarHTML(a.id) + '</button><small>' + a.name + '</small></label>').join('');
}
function bindPick(box, after) {
  box.onclick = (e) => {
    const b = e.target.closest('button[data-av]'); if (!b) return;
    profil.av = AV_IDS.indexOf(b.dataset.av) >= 0 ? b.dataset.av : profil.av; profil.set = true; saveProfil();
    box.querySelectorAll('button[data-av]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.av === profil.av)));
    tone(660, 0.1, 'triangle'); buzz(10); after && after();
  };
}
// ---------- profil (appui sur l'avatar de la carte) ----------
let profilBack = null;
function openProfil() {
  profilBack = document.activeElement;
  const stars = Object.keys(S.stars).reduce((t, k) => t + (S.stars[k] || 0), 0);
  const done = Object.keys(S.stars).filter((k) => S.stars[k] > 0).map(Number).sort((a, b) => b - a).slice(0, 10);
  const avg = done.length ? (done.reduce((t, k) => t + S.stars[k], 0) / done.length).toFixed(1).replace('.', ',') : '–';
  const cur = Math.min(PR.current(S), P.count), Lc = P.level(cur);
  const stat = (v, t) => '<div><b>' + esc(v) + '</b>' + esc(t) + '</div>';
  $('pfStats').innerHTML = stat(cur + ' / ' + P.count, 'Niveau en cours · ' + Lc.world) + stat(stars, 'Étoiles gagnées') + stat(avg, 'Moyenne d’étoiles (10 derniers)') + stat(S.streak + ' j', 'Jours de constance');
  $('pfPick').innerHTML = pickHTML(); bindPick($('pfPick'), refreshProfilHead);
  $('pfIni').value = profil.ini; refreshProfilHead();
  $('profil').classList.add('on'); $('pfClose').focus();
}
function refreshProfilHead() { $('pfAv').outerHTML = avatarHTML().replace('<span class="av">', '<span class="av" id="pfAv">'); $('pfPick').querySelectorAll('button[data-av="initiales"]').forEach((b) => { b.innerHTML = avatarHTML('initiales'); }); }
$('pfIni').addEventListener('input', () => { profil.ini = cleanIni($('pfIni').value); profil.set = true; saveProfil(); refreshProfilHead(); });
function closeProfil() { $('profil').classList.remove('on'); renderMap(); if (profilBack && profilBack.focus) try { profilBack.focus(); } catch (e) {} }
$('pfClose').onclick = closeProfil;
// ---------- itération 20 : mode plein écran ----------
// Bonnes pratiques des jeux web sur téléphone : le plein écran ne s'ouvre que sur un geste du joueur (bouton « Jouer »
// ou bouton dédié), se quitte par le même bouton, par Échap ou par le geste du système ; l'écran reste en portrait sur
// téléphone ; le bouton disparaît là où le navigateur ne le permet pas (iPhone, cadre sans autorisation « fullscreen »).
// Sécurité : aucune donnée extérieure ; seul un booléen est mémorisé ; l'appli parente reçoit { on } par emit().
const FS_IN = '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
const FS_OUT = '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
const FS = {
  el() { return document.fullscreenElement || document.webkitFullscreenElement || null; },
  can() { return !!(document.fullscreenEnabled || document.webkitFullscreenEnabled); },
  async enter() {
    const d = document.documentElement;
    try {
      if (d.requestFullscreen) await d.requestFullscreen({ navigationUI: 'hide' });
      else if (d.webkitRequestFullscreen) d.webkitRequestFullscreen();
      else throw new Error('non');
    } catch (e) { fsToast('Le plein écran n’est pas disponible ici.'); return false; }
    try { if (matchMedia('(pointer: coarse)').matches && screen.orientation && screen.orientation.lock) await screen.orientation.lock('portrait'); } catch (e) {}
    return true;
  },
  async exit() {
    try { if (document.exitFullscreen) await document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen(); } catch (e) {}
  }
};
let fsToastT = 0;
function fsToast(t) {
  let el = $('fsToast');
  if (!el) { el = document.createElement('div'); el.id = 'fsToast'; el.className = 'toast'; el.setAttribute('role', 'status'); $('app').append(el); }
  el.textContent = t; el.hidden = false; clearTimeout(fsToastT); fsToastT = setTimeout(() => { el.hidden = true; }, 2600);
}
function paintFs() {
  const on = !!FS.el(), can = FS.can();
  document.documentElement.classList.toggle('fsOn', on);
  ['hFs', 'gFs'].forEach((id) => {
    const b = $(id); if (!b) return;
    b.hidden = !can;
    b.querySelector('svg').innerHTML = on ? FS_OUT : FS_IN;
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    b.setAttribute('aria-label', on ? 'Quitter le plein écran' : 'Plein écran');
    b.title = on ? 'Quitter le plein écran' : 'Plein écran';
  });
}
function toggleFs() { tone(660, 0.05, 'triangle', 0.04); if (FS.el()) FS.exit(); else FS.enter(); }
$('hFs').onclick = toggleFs; $('gFs').onclick = toggleFs;
let fsWas = false;
['fullscreenchange', 'webkitfullscreenchange'].forEach((ev) => document.addEventListener(ev, () => {
  const on = !!FS.el(); paintFs();
  if (on !== fsWas) { fsWas = on; emit('fullscreen', { on }); }
  if (G && !busy) requestAnimationFrame(() => { buildBoard(); renderHud(); }); // plateau recalculé à la nouvelle taille
}));
paintFs();
// ---------- écran d'accueil ----------
function renderSplash() {
  $('splHero').src = ASSET('bimbim-joie');
  $('splPcs').innerHTML = ['billet', 'cauri', 'pieces-or', 'trophee'].map((n) => '<img src="' + ASSET(n) + '" alt="">').join('');
  const cur = Math.min(PR.current(S), P.count);
  if (!profil.set) {
    $('splBody').innerHTML = '<p>Choisis ton avatar. Il te suit sur la carte.</p><div class="avpick" id="splPick">' + pickHTML() + '</div><button class="btn amb" id="splGo">Jouer</button>';
    bindPick($('splPick'));
  } else {
    $('splBody').innerHTML = '<div class="who">' + avatarHTML() + '<span>Niveau ' + cur + ' · ' + esc(P.level(cur).world) + '</span></div><p></p><button class="btn amb" id="splGo">Jouer</button>';
  }
  $('splGo').onclick = closeSplash;
  // itération 20 : préférence plein écran (seulement si le navigateur le permet ici)
  const fp = document.createElement('button'); fp.type = 'button'; fp.className = 'fsPref'; fp.id = 'splFs';
  const sw = document.createElement('span'); sw.className = 'sw'; sw.setAttribute('aria-hidden', 'true');
  fp.append(sw, 'Jouer en plein écran'); fp.hidden = !FS.can();
  fp.setAttribute('aria-pressed', settings.fs ? 'true' : 'false');
  fp.onclick = () => { settings.fs = !settings.fs; fp.setAttribute('aria-pressed', settings.fs ? 'true' : 'false'); save(); };
  $('splBody').append(fp);
  setTimeout(() => { try { $('splGo').focus(); } catch (e) {} }, 50);
}
// ---------- itération 59 : l'écran d'accueil entre en scène ----------
// Veille : Candy Crush (le logo arrive lettre par lettre en rebondissant, le personnage saute dans le décor, les
// bonbons apparaissent un à un, « Jouer » s'allume en dernier puis respire) ; Royal Match / Toon Blast (écran titre
// de moins de 2 s, un toucher le termine, bouton utilisable tout de suite).
// Le plan vient de BimCrash.effets. Aucun son (pas de son avant le premier toucher). Le texte du titre ne change pas :
// chaque lettre passe dans un <i class="ltr"> créé par createElement (textContent).
// Sécurité : createElement / textContent seulement ; nombres du plan vérifiés ; --i = entier.
let spT = [], spAn = [], spSkip = null;
function splashStop(done) {
  spT.forEach(clearTimeout); spT = [];
  spAn.forEach((a) => { try { a.cancel(); } catch (e) {} }); spAn = [];
  spSkip = null;
  const sp = $('splash'); if (!sp) return;
  sp.classList.remove('entering');
  if (done) sp.classList.add('idle'); else sp.classList.remove('idle');
}
function splashLetters() {
  const t = $('splT'); if (!t) return [];
  if (!t.querySelector('i.ltr')) {
    const split = (node) => {
      const frag = document.createDocumentFragment();
      for (const ch of node.nodeValue) {
        if (/\s/.test(ch)) { frag.append(ch); continue; }
        const i = document.createElement('i'); i.className = 'ltr'; i.textContent = ch; frag.append(i);
      }
      node.replaceWith(frag);
    };
    const texts = [], walk = (n) => n.childNodes.forEach((c) => { if (c.nodeType === 3) texts.push(c); else if (c.nodeType === 1) walk(c); });
    walk(t); texts.forEach(split);
  }
  const L = [...t.querySelectorAll('i.ltr')];
  L.forEach((e, k) => e.style.setProperty('--i', String(k)));
  return L;
}
function splashShow() {
  splashStop(false);
  const sp = $('splash');
  if (!sp || sp.hidden || RM() || !FX || !FX.splashPlan) return false;
  const num = (v) => typeof v === 'number' && isFinite(v);
  const L = splashLetters(), t = $('splT'), gi = L.findIndex((e) => e.parentNode !== t);
  const pcs = [...$('splPcs').children], pick = [...sp.querySelectorAll('#splPick label')], who = sp.querySelector('#splBody .who');
  const pl = FX.splashPlan(L.length, gi < 0 ? L.length : gi, pcs.length, pick.length);
  if (!pl || !num(pl.total)) return false;
  sp.classList.add('entering');
  const t0 = performance.now(), at = (ms, f) => { if (num(ms)) spT.push(setTimeout(f, ms)); };
  const anim = (el, kf, o) => { if (!el) return null; try { const a = el.animate(kf, o); spAn.push(a); return a; } catch (e) { return null; } };
  const finish = () => splashStop(true);
  // 1. les rayons s'allument (opacité seulement : ils tournent déjà en CSS)
  if ([pl.sun.at, pl.sun.dur].every(num)) anim(sp.querySelector('.sun'), [{ opacity: 0 }, { opacity: 1 }], { delay: pl.sun.at, duration: pl.sun.dur, easing: 'ease-out', fill: 'backwards' });
  // 2. le titre tombe lettre par lettre en rebondissant (« Crash » en or juste après)
  pl.letters.forEach((s) => {
    const e = L[s.i]; if (!e || ![s.at, s.dur, s.drop].every(num)) return;
    anim(e, [{ opacity: 0, transform: 'translateY(' + (-s.drop) + 'px) scale(.5)' }, { opacity: 1, transform: 'translateY(5px) scale(1.08, .86)', offset: 0.6 },
      { opacity: 1, transform: 'translateY(-3px) scale(.97, 1.04)', offset: 0.8 }, { opacity: 1, transform: 'none' }],
      { delay: s.at, duration: s.dur, easing: 'cubic-bezier(.3, .7, .4, 1)', fill: 'backwards' });
  });
  // 3. Bim Bim saute dans la scène
  if ([pl.hero.at, pl.hero.dur, pl.hero.drop].every(num)) anim($('splHero'), [{ opacity: 0, transform: 'translateY(' + (-pl.hero.drop) + 'px) scale(.8)' },
    { opacity: 1, transform: 'translateY(8px) scale(1.1, .86)', offset: 0.55 }, { opacity: 1, transform: 'translateY(-10px) scale(.96, 1.05)', offset: 0.75 }, { opacity: 1, transform: 'none' }],
    { delay: pl.hero.at, duration: pl.hero.dur, easing: 'cubic-bezier(.3, .7, .4, 1)', fill: 'backwards' });
  // 4. les pièces du jeu surgissent une à une
  pl.pieces.forEach((s) => { if (pcs[s.i] && [s.at, s.dur].every(num)) anim(pcs[s.i], [{ opacity: 0, transform: 'scale(0) rotate(-40deg)' }, { opacity: 1, transform: 'scale(1.25) rotate(8deg)', offset: 0.6 }, { opacity: 1, transform: 'none' }], { delay: s.at, duration: s.dur, easing: 'ease-out', fill: 'backwards' }); });
  // 5. le badge du joueur arrive, son avatar fait un bond (ou, 1re visite, les avatars proposés un par un)
  if (pl.who && who && [pl.who.at, pl.who.dur, pl.who.hopAt, pl.who.hopDur].every(num)) {
    anim(who, [{ opacity: 0, transform: 'translateY(16px) scale(.9)' }, { opacity: 1, transform: 'none' }], { delay: pl.who.at, duration: pl.who.dur, easing: 'cubic-bezier(.3, 1.4, .5, 1)', fill: 'backwards' });
    anim(who.querySelector('.av'), [{ transform: 'none' }, { transform: 'translateY(-10px) scale(1.12)', offset: 0.4 }, { transform: 'translateY(0) scale(.95, 1.05)', offset: 0.7 }, { transform: 'none' }], { delay: pl.who.hopAt, duration: pl.who.hopDur, easing: 'ease-in-out' });
  }
  pl.pick.forEach((s) => { if (pick[s.i] && [s.at, s.dur].every(num)) anim(pick[s.i], [{ opacity: 0, transform: 'translateY(14px) scale(.7)' }, { opacity: 1, transform: 'scale(1.06)', offset: 0.65 }, { opacity: 1, transform: 'none' }], { delay: s.at, duration: s.dur, easing: 'ease-out', fill: 'backwards' }); });
  const txt = sp.querySelector('#splBody > p');
  if (txt && num(pl.btn.at)) anim(txt, [{ opacity: 0 }, { opacity: 1 }], { delay: pl.pick.length ? pl.sun.at : pl.btn.at, duration: 300, fill: 'backwards' });
  // 6. « Jouer » s'allume en dernier (lumière et opacité seulement : sa taille ne bouge pas, il reste cliquable)
  if ([pl.btn.at, pl.btn.dur].every(num)) [$('splGo'), $('splFs')].forEach((b) => anim(b, [{ opacity: 0, filter: 'brightness(1)' }, { opacity: 1, filter: 'brightness(1.5)', offset: 0.5 }, { opacity: 1, filter: 'brightness(1)' }], { delay: pl.btn.at, duration: pl.btn.dur, easing: 'ease-out', fill: 'backwards' }));
  at(pl.total, finish);
  spSkip = () => { if (performance.now() - t0 >= pl.skipMin) finish(); };
  return true;
}
function closeSplash() {
  splashStop(false); // itération 59
  if (settings.fs && FS.can() && !FS.el()) FS.enter(); // dans le geste « Jouer » : exigé par les navigateurs
  if (!profil.set) { profil.set = true; saveProfil(); }
  sfx.win();
  const sp = $('splash'); sp.classList.add('out');
  setTimeout(() => { sp.hidden = true; sp.classList.remove('out'); renderMap(); if (S.stars[1] && PR.daily(S, now()).ready) openDaily(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 430);
}
// ---------- itération 23 : entrée de monde (page interactive avant le rideau « Nouveau monde » de la 0.22.0) ----------
// Veille : Candy Crush ouvre chaque épisode par une courte scène plein écran (personnage, décor, nom de l'épisode) ;
// Royal Match présente chaque nouvelle zone avant d'y jouer, puis montre la progression d'ensemble.
// Ici : avant le 1er niveau d'un monde (niveaux 1, 31, 61, 81), une page aux couleurs du monde, lue à son rythme
// (public peu habitué à lire : le rideau de 2,4 s était trop court) : porte fermée, icône du monde, Bim Bim ; les sous-mondes
// à traverser et le parcours Budget → Épargne → Mon avenir → Bourse. « Entrer » lance le rideau 0.22.0 (la porte s'ouvre).
// Une seule fois par monde (bimcrash.v1.mondes) : ensuite, le rideau « Nouveau sous-monde » habituel (pas 2,4 s à chaque essai).
// « Plus tard » ne mémorise rien.
// Sécurité : textes en textContent ; seuls des dessins fixes du jeu et des nombres passent en HTML ;
// la mémoire est relue en liste blanche (4 clés connues, tout le reste ignoré).
const WI_KEYS = ['budget', 'epargne', 'avenir', 'bourse'];
function wiSeen() {
  try {
    const r = JSON.parse(localStorage.getItem(KEY + '.mondes') || '[]');
    return Array.isArray(r) ? WI_KEYS.filter((k) => r.indexOf(k) >= 0) : [];
  } catch (e) { return []; }
}
function wiMark(k) {
  if (WI_KEYS.indexOf(k) < 0) return;
  const s = wiSeen(); if (s.indexOf(k) < 0) s.push(k);
  try { localStorage.setItem(KEY + '.mondes', JSON.stringify(s)); } catch (e) {}
}
function wiWorlds() { const out = []; P.SUBS.forEach((s, k) => { if (!out.length || out[out.length - 1].world !== s[0]) out.push({ world: s[0], subs: [] }); out[out.length - 1].subs.push(k); }); return out; }
function worldStartOf(n) { // index du monde si n est le 1er niveau d'un monde, sinon -1
  const k = Math.floor((n - 1) / 10);
  if ((n - 1) % 10 !== 0 || !P.SUBS[k]) return -1;
  return wiWorlds().findIndex((w) => w.subs[0] === k);
}
function needWorldIntro(n) {
  const i = worldStartOf(n);
  if (i < 0 || S.stars[n]) return false;
  return wiSeen().indexOf(WORLD_KEY[wiWorlds()[i].world]) < 0;
}
let wiN = 0, wiBack = null, wiEnter = 0;
function openWorldIntro(n) {
  const W = wiWorlds(), i = worldStartOf(n), w = W[i], box = $('wIntro');
  if (!w) { goLevel(n); return; }
  wiN = n; wiBack = document.activeElement;
  const c = hex(P.WORLD_COLORS[w.world]);
  box.style.setProperty('--wc', c);
  $('wiK').textContent = 'Monde ' + (i + 1) + ' sur ' + W.length;
  $('wiT').textContent = w.world;
  $('wiM').textContent = (typeof WORLD_MSG === 'object' && WORLD_MSG[w.world]) || '';
  $('wiGate').innerHTML = gateSVG(w.subs[0], w.world).replace(/gw(\d+)/g, 'wi$1');
  $('wiIco').src = ASSET(GATE_ICON[w.world] || 'cauri');
  $('wiBB').src = ASSET('bimbim-joie');
  const pcs = P.level(n).pieces.slice(0, 4), spots = [[4, 16], [82, 8], [10, 62], [86, 56]];
  $('wiPcs').innerHTML = pcs.map((p, j) => pieceHTML(p).replace('<img ', '<img style="left:' + spots[j][0] + '%;top:' + spots[j][1] + '%;--d:' + (j * 0.35).toFixed(2) + 's" ')).join('');
  const ul = $('wiSubs'); ul.textContent = '';
  w.subs.forEach((k, j) => {
    const li = document.createElement('li'); li.style.setProperty('--i', String(j));
    const L1 = P.level(k * 10 + 1);
    const tmp = document.createElement('span'); tmp.innerHTML = pieceHTML(L1.pieces[0]);
    const ic = tmp.firstElementChild; if (ic) { ic.setAttribute('alt', ''); li.append(ic); }
    const tx = document.createElement('span'); const b = document.createElement('b'); b.textContent = P.SUBS[k][1];
    const sm = document.createElement('small'); sm.textContent = P.SUBS[k][2].slice(0, 3).join(', ') + '…';
    tx.append(b, sm); li.append(tx);
    const nb = document.createElement('span'); nb.className = 'n'; nb.textContent = '10 niveaux'; li.append(nb);
    ul.append(li);
  });
  const ol = $('wiRoad'); ol.textContent = '';
  W.forEach((x, j) => {
    const li = document.createElement('li'); li.className = j < i ? 'done' : j === i ? 'cur' : 'todo';
    const ic = document.createElement('i'); const im = document.createElement('img'); im.src = ASSET(GATE_ICON[x.world] || 'cauri'); im.alt = ''; ic.append(im);
    const t = document.createElement('span'); t.textContent = x.world;
    const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = j < i ? ' : traversé' : j === i ? ' : tu y entres' : ' : à venir';
    li.append(ic, t, sr); ol.append(li);
  });
  box.hidden = false; box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
  if (!gateShow(w.subs.length, i, W.length)) [392, 523, 659, 784].forEach((f, j) => setTimeout(() => tone(f, 0.22, 'triangle'), 550 + j * 110)); // itération 58
  buzz([20, 40, 20]);
  emit('world-intro', { world: WORLD_KEY[w.world] || '' });
  try { $('wiGo').focus({ preventScroll: true }); } catch (e) {}
}
// ---------- itération 58 : la porte du nouveau monde se déverrouille en plusieurs temps ----------
// Veille : Royal Match (la porte de la zone se pose, le cadenas tremble trois fois puis saute dans un éclat de lumière,
// la suite se dévoile élément par élément) ; Candy Crush (scène d'épisode qu'un toucher termine).
// Le plan vient de BimCrash.effets ; « Entrer » et « Plus tard » restent utilisables pendant toute la scène.
// Sécurité : éléments créés par createElement (rayons, éclats), aucun texte nouveau ; nombres du plan vérifiés.
let gtT = [], gtAn = [], gtSkip = null;
function gateStop() {
  gtT.forEach(clearTimeout); gtT = [];
  gtAn.forEach((a) => { try { a.cancel(); } catch (e) {} }); gtAn = [];
  gtSkip = null;
  const fx = $('wiFx'); if (fx) while (fx.firstChild) fx.firstChild.remove();
}
function gateShow(nSubs, cur, nW) {
  gateStop();
  const box = $('wIntro'), g = $('wiGate'), fx = $('wiFx');
  box.classList.remove('gated', 'unlocked', 'ajar');
  const num = (v) => typeof v === 'number' && isFinite(v);
  const pl = !RM() && FX && FX.gatePlan ? FX.gatePlan(nSubs, cur, nW) : null;
  const lock = g && g.querySelector('.glock'), doors = g ? g.querySelectorAll('.gdoor') : [];
  if (!pl || !num(pl.total) || !lock || doors.length !== 2 || !fx) return false;
  box.classList.add('gated');
  const t0 = performance.now(), at = (ms, f) => { if (num(ms)) gtT.push(setTimeout(f, ms)); };
  const anim = (el, kf, o) => { try { const a = el.animate(kf, o); gtAn.push(a); return a; } catch (e) { return null; } };
  const finish = () => { gateStop(); box.classList.add('unlocked', 'ajar'); };
  const h = g.offsetHeight; if (num(h) && h > 0) fx.style.bottom = Math.round(h * 38 / 104) + 'px'; // centre des battants
  // 1. la porte se pose
  anim(g, [{ opacity: 0, transform: 'translateY(-60px) scale(.85)' }, { opacity: 1, transform: 'translateY(4px) scale(1.04, .95)', offset: 0.72 }, { opacity: 1, transform: 'none' }],
    { delay: pl.drop.at, duration: pl.drop.dur, easing: 'cubic-bezier(.3, .7, .4, 1)', fill: 'backwards' });
  // 2. le cadenas tremble trois fois, de plus en plus fort
  pl.knocks.forEach((s) => {
    if (![s.at, s.dur, s.amp, s.dir].every(num)) return;
    const a = s.amp * s.dir;
    anim(lock, [{ transform: 'none' }, { transform: 'rotate(' + (-a) + 'deg) scale(1.08)' }, { transform: 'rotate(' + a + 'deg) scale(1.12)' }, { transform: 'rotate(' + (-a / 2) + 'deg)' }, { transform: 'none' }],
      { delay: s.at, duration: s.dur, easing: 'ease-in-out' });
  });
  // 3. il saute et tombe
  if ([pl.lock.at, pl.lock.dur].every(num)) {
    anim(lock, [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translateY(-8px) scale(1.25)', offset: 0.3 }, { opacity: 0, transform: 'translateY(26px) rotate(40deg) scale(.8)' }],
      { delay: pl.lock.at, duration: pl.lock.dur, easing: 'ease-in', fill: 'forwards' });
    at(pl.lock.at + pl.lock.dur, () => box.classList.add('unlocked'));
  }
  // 4. les battants s'entrouvrent sur la lumière
  if ([pl.open.at, pl.open.dur, pl.open.scale].every(num)) {
    doors.forEach((d) => anim(d, [{ transform: 'scaleX(1)' }, { transform: 'scaleX(' + (pl.open.scale - 0.06).toFixed(2) + ')', offset: 0.8 }, { transform: 'scaleX(' + pl.open.scale.toFixed(2) + ')' }],
      { delay: pl.open.at, duration: pl.open.dur, easing: 'cubic-bezier(.55, 0, .3, 1)', fill: 'forwards' }));
    at(pl.open.at, () => { box.classList.add('ajar'); buzz([20, 40, 30]); });
  }
  // 5. gerbe de rayons et d'éclats
  pl.burst.rays.forEach((r) => {
    if (![r.a, r.delay].every(num)) return;
    const i = document.createElement('i'); i.className = 'gtRay'; fx.appendChild(i);
    anim(i, [{ opacity: 0, transform: 'rotate(' + r.a + 'deg) scaleY(.2)' }, { opacity: 1, transform: 'rotate(' + r.a + 'deg) scaleY(1.15)', offset: 0.35 }, { opacity: 0, transform: 'rotate(' + r.a + 'deg) scaleY(1.4)' }],
      { delay: pl.burst.at + r.delay, duration: pl.burst.dur, easing: 'ease-out', fill: 'backwards' });
  });
  pl.burst.sparks.forEach((s) => {
    if (![s.a, s.d, s.delay, s.dur].every(num)) return;
    const i = document.createElement('i'); i.className = 'gtSpk'; fx.appendChild(i);
    const rad = s.a * Math.PI / 180, dx = Math.round(Math.sin(rad) * s.d), dy = Math.round(-Math.cos(rad) * s.d);
    anim(i, [{ opacity: 1, transform: 'translate(0px, 0px) scale(1)' }, { opacity: 0, transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(.3) rotate(160deg)' }],
      { delay: pl.burst.at + s.delay, duration: s.dur, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'backwards' });
  });
  // 6. Bim Bim saute de joie
  const bb = $('wiBB');
  if (bb && [pl.hop.at, pl.hop.dur].every(num)) anim(bb, [{ transform: 'none' }, { transform: 'translateY(-16px) rotate(-6deg)', offset: 0.4 }, { transform: 'translateY(0) rotate(4deg)', offset: 0.7 }, { transform: 'none' }],
    { delay: pl.hop.at, duration: pl.hop.dur, easing: 'ease-in-out' });
  // 7. les sous-mondes arrivent un par un, puis les étapes du parcours
  const subs = $('wiSubs').children, road = $('wiRoad').children;
  pl.subs.forEach((s) => { const li = subs[s.i]; if (li && [s.at, s.dur].every(num)) anim(li, [{ opacity: 0, transform: 'translateY(18px) scale(.94)' }, { opacity: 1, transform: 'none' }], { delay: s.at, duration: s.dur, easing: 'cubic-bezier(.3, 1.4, .5, 1)', fill: 'backwards' }); });
  pl.road.forEach((s) => { const li = road[s.i]; if (li && [s.at, s.dur].every(num)) anim(li, [{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: s.cur ? 'scale(1.12)' : 'none', offset: 0.7 }, { opacity: 1, transform: 'none' }], { delay: s.at, duration: s.dur, easing: 'ease-out', fill: 'backwards' }); });
  // 8. sons doux du plan
  pl.sounds.forEach((s) => { if ([s.f, s.at, s.d, s.v].every(num) && (s.type === 'sine' || s.type === 'triangle')) at(s.at, () => tone(s.f, s.d, s.type, s.v)); });
  if (pl.hiss && [pl.hiss.f0, pl.hiss.f1, pl.hiss.d, pl.hiss.v, pl.hiss.at].every(num)) at(pl.hiss.at, () => hiss(pl.hiss.f0, pl.hiss.f1, pl.hiss.d, pl.hiss.v));
  at(pl.total, finish);
  gtSkip = () => { if (performance.now() - t0 >= pl.skipMin) finish(); };
  return true;
}
function closeWorldIntro(enter) {
  const box = $('wIntro'); if (box.hidden) return;
  gateStop(); box.classList.remove('gated', 'unlocked', 'ajar'); // itération 58
  box.hidden = true; box.classList.remove('on'); $('wiGate').innerHTML = ''; $('wiPcs').innerHTML = '';
  const n = wiN; wiN = 0;
  if (enter) { const L1 = P.level(n); wiMark(WORLD_KEY[L1.world]); wiEnter = n; goLevel(n); wiEnter = 0; } // le rideau « Nouveau monde » ne joue qu'après « Entrer »
  else { const b = wiBack && document.contains(wiBack) ? wiBack : null; if (b) try { b.focus({ preventScroll: true }); } catch (e) {} }
}
$('wiGo').onclick = () => closeWorldIntro(true);
$('wiLater').onclick = () => closeWorldIntro(false);
$('wIntro').addEventListener('pointerdown', (e) => { if (gtSkip && !(e.target.closest && e.target.closest('button'))) gtSkip(); }); // itération 58 : un toucher passe la scène
$('wIntro').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeWorldIntro(false); return; }
  if (e.key === 'Tab') { e.preventDefault(); const a = document.activeElement === $('wiGo') ? $('wiLater') : $('wiGo'); a.focus(); }
});
// ---------- rideau de transition carte → plateau ----------
let curtainBusy = false, curtainK = 0, curtainT = 0, curtainSkip = null;
function goLevel(n, again) { // itération 50 : again = « Rejouer » depuis l'écran de fin
  if (curtainBusy) return;
  if (needWorldIntro(n)) { openWorldIntro(n); return; } // itération 23
  const Lx = P.level(n), first = (n - 1) % 10 === 0 && !S.stars[n];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { startLevel(n); return; }
  curtainBusy = true;
  const c = $('curtain');
  c.style.setProperty('--cc', Lx.color);
  const pcs = Lx.pieces.slice(0, 4).map((k) => pieceHTML(k)).join('');
  // itération 22 : 1re entrée dans un monde (niveaux 1, 31, 61, 81) : page de transition plus longue, porte en grand
  const worldFirst = first && wiEnter === n && (n === 1 || P.level(n - 1).world !== Lx.world);
  c.classList.toggle('world', worldFirst);
  c.innerHTML = worldFirst ? worldCurtainHTML(n, Lx) : first
    ? '<img class="bb" src="' + ASSET('bimbim-joie') + '" alt=""><span class="k">Nouveau sous-monde</span><span class="t">' + esc(Lx.sub) + '</span><span class="s">Monde ' + esc(Lx.world) + '</span><span class="pcs">' + pcs + '</span>'
    : '<span class="k">Monde ' + esc(Lx.world) + ' · ' + esc(Lx.sub) + '</span><span class="t">Niveau ' + n + '</span><span class="s">' + esc(Lx.last ? 'Grande étape' : Lx.label) + '</span><span class="pcs">' + pcs + '</span>';
  // itération 50 : sorte de rideau et durées (plus court pour un niveau ordinaire, encore plus pour rejouer)
  const tk = FX && FX.curtainKind ? FX.curtainKind({ worldFirst: worldFirst, first: first, stars: S.stars[n] || 0, again: again === true }) : null;
  const tp = tk ? FX.curtainPlan(tk) : null;
  c.style.setProperty('--cin', (tp ? tp.inDur : 420) + 'ms'); c.style.setProperty('--cout', (tp ? tp.outDur : 420) + 'ms');
  if (tp && tp.skipHint) { const sk = document.createElement('span'); sk.className = 'skip'; sk.textContent = 'Touche pour passer'; sk.setAttribute('aria-hidden', 'true'); c.style.setProperty('--cskip', tp.skipAt + 'ms'); c.appendChild(sk); }
  if (tk) c.dataset.kind = tk; else c.removeAttribute('data-kind');
  c.className = worldFirst ? 'world on' : 'on';
  if (worldFirst) { [392, 523, 659, 784].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle'), i * 140)); setTimeout(() => { [523, 784, 1046].forEach((f) => tone(f, 0.6, 'sine', 0.04)); buzz([20, 40, 30]); }, 700); emit('world-enter', { world: WORLD_KEY[Lx.world] || '' }); }
  else if (first) { tone(523, 0.18, 'triangle'); setTimeout(() => tone(784, 0.24, 'triangle'), 160); } else if (tk === 'replay') tone(659, 0.08, 'triangle'); else tone(587, 0.1, 'triangle');
  const tin = tp ? tp.inDur : 430, hold = tp ? tp.hold : worldFirst ? 2400 : first ? 1500 : 650, tout = tp ? tp.outDur : 420;
  const k = ++curtainK, t0 = performance.now();
  clearTimeout(curtainT); curtainSkip = null;
  const close = () => { if (k !== curtainK) return; c.className = ''; c.innerHTML = ''; c.removeAttribute('data-kind'); curtainBusy = false; curtainSkip = null; };
  const open = () => { if (k !== curtainK || c.className === 'off') return; clearTimeout(curtainT); curtainSkip = null; c.className = 'off'; curtainT = setTimeout(close, tout + 30); };
  curtainT = setTimeout(() => {
    if (k !== curtainK) return;
    startLevel(n, hold); // itération 41 : les pièces tombent quand le rideau s'ouvre
    // itération 50 : un toucher (ou Entrée, Espace, Échap) ouvre le rideau tout de suite
    curtainSkip = () => { if (k !== curtainK || !tp || performance.now() - t0 < tp.skipAt) return false; introNow(); open(); return true; };
    curtainT = setTimeout(open, hold);
  }, tin);
}
$('curtain').addEventListener('pointerdown', (e) => { if (curtainSkip && curtainSkip()) e.preventDefault(); });
document.addEventListener('keydown', (e) => {
  if (!curtainBusy || !curtainSkip || (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Escape')) return;
  if (curtainSkip()) { e.preventDefault(); e.stopPropagation(); }
}, true);
function openLevelOrMap(n) { show('mapScreen'); renderMap(); openLevel(n); }
// ---------- itération 22 : rideau « Nouveau monde » ----------
// Veille : Candy Crush ouvre chaque nouveau monde par un écran plein (nom, décor, personnage) avant le 1er niveau ;
// Royal Match présente la nouvelle zone avant de laisser jouer. Ici : la porte du monde en grand (ses battants
// s'ouvrent), Bim Bim qui passe la porte, le nom du monde avec son icône et ses sous-mondes dans l'ordre du parcours.
// Sécurité : dessins fixes du jeu, noms du parcours échappés ; l'appli parente ne reçoit que la clé du monde.
const WORLD_MSG = { 'Budget': 'Savoir où va ton argent.', 'Épargne': 'Garder un peu, chaque mois.', 'Mon avenir': 'Faire grandir ton argent avec le temps.', 'Bourse': 'Comprendre les placements de la BRVM.' };
function worldCurtainHTML(n, Lx) {
  const k = Math.floor((n - 1) / 10), subs = P.SUBS.filter((s) => s[0] === Lx.world);
  return '<span class="k">Nouveau monde</span>' +
    '<span class="cw" aria-hidden="true">' + gateSVG(k, Lx.world).replace(/gw\d+/g, 'gwc') + '<img class="cbb" src="' + esc(ASSET('bimbim-marche')) + '" alt=""></span>' +
    '<span class="t"><img class="wico" src="' + esc(ASSET(GATE_ICON[Lx.world] || 'cauri')) + '" alt="">' + esc(Lx.world) + '</span>' +
    '<span class="s">' + esc(WORLD_MSG[Lx.world] || '') + '</span>' +
    '<span class="wsubs">' + subs.map((s, i) => '<span style="--i:' + i + '"' + (s[1] === Lx.sub ? ' class="now"' : '') + '>' + esc(s[1]) + '</span>').join('') + '</span>';
}

// ---------- itération 18 : écran « Sous-monde terminé » ----------
// Veille : Candy Crush marque la fin de chaque épisode (un pont ou une voie ferrée sur la carte, puis l'épisode suivant) ;
// Royal Match et Homescapes fêtent une zone terminée sur un écran plein, avec un trophée, le bilan et la zone suivante.
// Ici : après la marche sur la carte, un écran aux couleurs du monde : trophée, Bim Bim qui danse, étoiles du sous-monde
// (bilan des 10 niveaux), carte gagnée, puis « À suivre » (sous-monde ou monde suivant, dans l'ordre du parcours).
// Sécurité : tous les textes en textContent ; seuls des dessins fixes (étoile, drapeau, pièces du jeu) et des nombres
// convertis avec Number() passent en HTML. Rien n'est sauvegardé ici (simple lecture de la progression).
const FLAG_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3v18" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/><path d="M7 4h11l-2.5 4L18 12H7z" fill="#FFC53D" stroke="#fff" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const CONF_COLORS = ['#FFC53D', '#F69E23', '#E0567A', '#4FB8F5', '#2E9E6B', '#FFFFFF', '#7A5AE0'];
let sdThen = null;
// ---------- itération 56 : le coffre du sous-monde s'ouvre en plusieurs temps ----------
// Veille : Royal Match (le coffre de zone tombe, tremble trois fois de plus en plus fort, saute en s'ouvrant dans un éclat
// de lumière, les récompenses sortent une par une) ; Candy Crush (coffres d'épisode, un toucher passe la scène).
// Le plan vient de BimCrash.effets ; les récompenses sont celles que le coffre a vraiment données (openChest, inchangé).
// Sécurité : éléments créés par createElement, textes par textContent, image du jeu (ASSET) ; nombres vérifiés.
let sdGift = null, sdT = [], sdAn = [], sdSkip = null;
function chestStop() {
  sdT.forEach(clearTimeout); sdT = [];
  sdAn.forEach((a) => { try { a.cancel(); } catch (e) {} }); sdAn = [];
  sdSkip = null; $('subDone').classList.remove('opening');
  const fx = $('sdFx'); if (fx) while (fx.firstChild) fx.firstChild.remove();
}
function chestGifts(k) {
  const g = sdGift && sdGift.k === k ? sdGift : null, out = [];
  const ok = (v) => typeof v === 'number' && isFinite(v) && Math.floor(v) === v && v > 0 && v <= 9999;
  sdGift = null;
  if (g && ok(g.cauris)) out.push({ kind: 'cauris', n: g.cauris });
  if (g && ok(g.lives)) out.push({ kind: 'vies', n: g.lives });
  out.push({ kind: 'carte', n: 1 });
  return out;
}
function giftEl(x, k) {
  const li = document.createElement('li'); li.className = 'gift g-' + x.kind;
  const ic = document.createElement('span'); ic.className = 'gIco'; ic.setAttribute('aria-hidden', 'true');
  if (x.kind === 'cauris') { const im = document.createElement('img'); im.src = ASSET('cauri'); im.alt = ''; ic.appendChild(im); }
  else if (x.kind === 'vies') ic.textContent = '♥';
  else { ic.style.setProperty('--cc', P.WORLD_COLORS[P.SUBS[k][0]]); ic.textContent = '★'; }
  const b = document.createElement('b'), sm = document.createElement('small');
  b.textContent = x.kind === 'carte' ? 'Carte' : '+' + x.n;
  sm.textContent = x.kind === 'cauris' ? 'cauris' : x.kind === 'vies' ? (x.n > 1 ? 'vies' : 'vie') : 'au carnet';
  li.setAttribute('aria-label', x.kind === 'carte' ? 'Carte « ' + P.CARDS[k].title + ' » ajoutée au carnet' : '+' + x.n + ' ' + sm.textContent);
  li.append(ic, b, sm);
  return li;
}
// Retourne true si le coffre joue ses propres sons (animation), false sinon (animations réduites ou page sans effets).
function chestShow(k) {
  chestStop();
  const box = $('subDone'), ch = $('sdChest'), ul = $('sdGifts'), fx = $('sdFx'), lid = ch && ch.querySelector('.sdLid');
  if (!ch || !ul || !fx || !lid) return false;
  ul.textContent = '';
  const items = chestGifts(k).map((x) => { const li = giftEl(x, k); ul.appendChild(li); return li; });
  ch.classList.remove('open'); box.classList.remove('rest');
  const num = (v) => typeof v === 'number' && isFinite(v);
  const pl = FX && FX.chestPlan ? FX.chestPlan(items.length) : null;
  const finish = () => { chestStop(); ch.classList.add('open'); items.forEach((li) => li.classList.add('in')); box.classList.add('rest'); };
  if (RM() || !pl || !num(pl.total) || pl.gifts.length !== items.length) { finish(); return false; }
  box.classList.add('opening');
  const t0 = performance.now(), at = (ms, f) => { if (num(ms)) sdT.push(setTimeout(f, ms)); };
  const anim = (el, kf, o) => { try { const a = el.animate(kf, o); sdAn.push(a); return a; } catch (e) { return null; } };
  // 1. le coffre tombe et s'écrase un peu
  anim(ch, [{ opacity: 0, transform: 'translateY(-130px) scale(.8)' }, { opacity: 1, transform: 'translateY(6px) scale(1.06, .92)', offset: 0.72 }, { opacity: 1, transform: 'none' }],
    { delay: pl.drop.at, duration: pl.drop.dur, easing: 'cubic-bezier(.3, .7, .4, 1)', fill: 'backwards' });
  // 2. trois secousses, de plus en plus fortes, chacune avec un « toc » doux
  pl.shakes.forEach((s) => {
    if (![s.at, s.dur, s.amp, s.dir].every(num)) return;
    const a = s.amp * s.dir;
    anim(ch, [{ transform: 'none' }, { transform: 'rotate(' + (-a) + 'deg) scale(1.03)' }, { transform: 'rotate(' + a + 'deg) scale(1.05)' }, { transform: 'rotate(' + (-a / 2) + 'deg)' }, { transform: 'none' }],
      { delay: s.at, duration: s.dur, easing: 'ease-in-out' });
  });
  // 3. le couvercle saute (transition CSS), lumière, gerbe de rayons et d'éclats
  at(pl.open.at, () => { ch.classList.add('open'); buzz([20, 40, 30]); });
  pl.burst.rays.forEach((r) => {
    if (![r.a, r.delay].every(num)) return;
    const i = document.createElement('i'); i.className = 'cRay'; fx.appendChild(i);
    anim(i, [{ opacity: 0, transform: 'rotate(' + r.a + 'deg) scaleY(.2)' }, { opacity: 1, transform: 'rotate(' + r.a + 'deg) scaleY(1.15)', offset: 0.35 }, { opacity: 0, transform: 'rotate(' + r.a + 'deg) scaleY(1.4)' }],
      { delay: pl.burst.at + r.delay, duration: pl.burst.dur, easing: 'ease-out', fill: 'backwards' });
  });
  pl.burst.sparks.forEach((s) => {
    if (![s.a, s.d, s.delay, s.dur].every(num)) return;
    const i = document.createElement('i'); i.className = 'cSpk'; fx.appendChild(i);
    const rad = s.a * Math.PI / 180, dx = Math.round(Math.sin(rad) * s.d), dy = Math.round(-Math.cos(rad) * s.d);
    anim(i, [{ opacity: 1, transform: 'translate(0px, 0px) scale(1)' }, { opacity: 0, transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(.3) rotate(160deg)' }],
      { delay: pl.burst.at + s.delay, duration: s.dur, easing: 'cubic-bezier(.2, .7, .3, 1)', fill: 'backwards' });
  });
  // 4. les récompenses sortent du coffre une par une et se posent dans la rangée
  pl.gifts.forEach((g) => {
    const li = items[g.i];
    if (!li || ![g.at, g.dur].every(num)) return;
    at(g.at, () => {
      const a = ch.getBoundingClientRect(), b = li.getBoundingClientRect();
      const dx = Math.round(a.left + a.width / 2 - (b.left + b.width / 2)), dy = Math.round(a.top + a.height * 0.45 - (b.top + b.height / 2));
      li.classList.add('in');
      if (![dx, dy].every(num)) return;
      anim(li, [{ opacity: 0, transform: 'translate(' + dx + 'px, ' + dy + 'px) scale(.3)' }, { opacity: 1, transform: 'translate(' + Math.round(dx / 2) + 'px, ' + Math.round(dy / 2 - 34) + 'px) scale(1.15)', offset: 0.55 }, { opacity: 1, transform: 'none' }],
        { duration: g.dur, easing: 'cubic-bezier(.3, .6, .4, 1)' });
    });
  });
  // 5. le reste de l'écran (étoiles, niveaux, suite) arrive après le coffre
  const rest = [box.querySelector('.sdStars'), $('sdLv'), $('sdP'), $('sdNext')];
  pl.rest.forEach((r, j) => { const el = rest[j]; if (el && [r.at, r.dur].every(num)) { el.style.setProperty('--rd', (r.at - pl.restAt) + 'ms'); el.style.setProperty('--rdur', r.dur + 'ms'); } });
  at(pl.restAt, () => { box.classList.remove('opening'); box.classList.add('rest'); });
  // 6. sons doux du plan (toc, accord d'ouverture, une note par récompense)
  pl.sounds.forEach((s) => { if ([s.f, s.at, s.d, s.v].every(num) && (s.type === 'sine' || s.type === 'triangle')) at(s.at, () => tone(s.f, s.d, s.type, s.v)); });
  if (pl.hiss && [pl.hiss.f0, pl.hiss.f1, pl.hiss.d, pl.hiss.v, pl.hiss.at].every(num)) at(pl.hiss.at, () => hiss(pl.hiss.f0, pl.hiss.f1, pl.hiss.d, pl.hiss.v));
  at(pl.total, () => { sdSkip = null; sdAn = []; while (fx.firstChild) fx.firstChild.remove(); });
  sdSkip = () => { if (performance.now() - t0 >= pl.skipMin) finish(); };
  return true;
}
function confetti(box) {
  box.textContent = '';
  if (RM()) return;
  for (let i = 0; i < 30; i++) {
    const c = document.createElement('i');
    c.style.left = (Math.random() * 100).toFixed(1) + '%';
    c.style.background = CONF_COLORS[i % CONF_COLORS.length];
    c.style.setProperty('--d', (2.4 + Math.random() * 1.8).toFixed(2) + 's');
    c.style.setProperty('--w', (Math.random() * 1.2).toFixed(2) + 's');
    c.style.transform = 'rotate(' + Math.round(Math.random() * 180) + 'deg)';
    box.append(c);
  }
}
function openSubDone(k, then) {
  const x = PR.subSummary(S, k);
  if (!x || !x.done) { if (then) then(); return; }
  const sub = P.SUBS[k], nx = x.nextSub !== null ? P.SUBS[x.nextSub] : null;
  const worldDone = !nx || nx[0] !== sub[0];
  const box = $('subDone');
  box.style.setProperty('--cc', P.WORLD_COLORS[sub[0]]);
  $('sdK').textContent = !nx ? 'Parcours terminé' : worldDone ? 'Monde ' + sub[0] + ' terminé' : 'Sous-monde terminé';
  $('sdT').textContent = sub[1];
  $('sdTro').src = ASSET('trophee'); $('sdBB').src = ASSET('bimbim-danse');
  $('sdStars').innerHTML = STAR_ON + '<b>' + Number(x.stars) + '</b><span>/ ' + Number(x.max) + '</span>';
  $('sdStars').setAttribute('aria-label', x.stars + ' étoiles sur ' + x.max + ' dans ce sous-monde');
  const lv = $('sdLv'); lv.textContent = '';
  x.levels.forEach((l, i) => {
    const li = document.createElement('li');
    li.style.setProperty('--i', i);
    if (i === 9) li.className = 'big';
    li.setAttribute('aria-label', 'Niveau ' + l.n + (i === 9 ? ', Grande étape' : '') + ' : ' + l.stars + ' étoile' + (l.stars > 1 ? 's' : ''));
    li.append(String(l.n));
    const sm = document.createElement('small'); sm.setAttribute('aria-hidden', 'true');
    for (let s = 1; s <= 3; s++) { const st = document.createElement('span'); st.textContent = '★'; if (s > l.stars) st.className = 'e'; sm.append(st); }
    li.append(sm); lv.append(li);
  });
  const card = P.CARDS[k];
  $('sdP').textContent = 'Carte « ' + card.title + ' » ajoutée à ton carnet. ' +
    (x.medal ? 'Médaille de maîtrise : 30 étoiles sur 30 !' : (x.perfect ? x.perfect + ' niveau' + (x.perfect > 1 ? 'x' : '') + ' à 3 étoiles. ' : '') + 'Rejoue les niveaux pour viser les 30 étoiles.');
  const nb = $('sdNext'); nb.textContent = '';
  if (nx) {
    const nc = P.WORLD_COLORS[nx[0]], chk = PR.canPlay(S, x.nextLevel, now());
    nb.style.setProperty('--nc', nc);
    const fl = document.createElement('span'); fl.className = 'flag'; fl.innerHTML = FLAG_SVG;
    const tx = document.createElement('div');
    const kk = document.createElement('span'); kk.className = 'sdNk'; kk.textContent = worldDone ? 'Nouveau monde · ' + nx[0] : 'À suivre · ' + nx[0];
    const b = document.createElement('b'); b.textContent = nx[1];
    const sm = document.createElement('small');
    sm.textContent = chk.reason === 'poches' ? 'Remplis tes poches Sécurité et Projet pour ouvrir la Bourse.' : 'Niveau ' + x.nextLevel + ' : ' + P.level(x.nextLevel).label;
    tx.append(kk, b, sm);
    const pc = document.createElement('span'); pc.className = 'pcs'; pc.setAttribute('aria-hidden', 'true');
    pc.innerHTML = P.level(x.nextLevel).pieces.slice(0, 3).map((p) => pieceHTML(p)).join('');
    nb.append(fl, tx, pc); nb.hidden = false;
  } else {
    const tx = document.createElement('div');
    const b = document.createElement('b'); b.textContent = 'Bravo, tout le parcours est traversé !';
    const sm = document.createElement('small'); sm.textContent = 'Budget, Épargne, Mon avenir et Bourse : tu peux rejouer chaque niveau pour gagner tes 3 étoiles.';
    tx.append(b, sm); nb.append(tx); nb.style.setProperty('--nc', P.WORLD_COLORS[sub[0]]); nb.hidden = false;
  }
  const toDiplome = !nx && !finSeen(); // itération 24
  $('sdGo').textContent = nx ? 'Continuer' : toDiplome ? 'Voir mon diplôme' : 'Retour à la carte';
  confetti($('sdConf'));
  sdThen = toDiplome ? () => openJourneyDone(then, true) : (then || null);
  box.hidden = false; box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
  if (!chestShow(k)) { // itération 56 : sinon les sons viennent du plan du coffre
    [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle'), i * 120));
    setTimeout(() => [523, 784, 1046].forEach((f) => tone(f, 0.6, 'sine', 0.04)), 700);
  }
  buzz([30, 50, 30, 50, 60]);
  emit('sub-done', { sub: k, world: worldDone });
  try { $('sdGo').focus({ preventScroll: true }); } catch (e) {}
}
function closeSubDone() {
  const box = $('subDone'); if (box.hidden) return;
  box.hidden = true; box.classList.remove('on'); $('sdConf').textContent = ''; chestStop(); // itération 56
  const f = sdThen; sdThen = null;
  renderMap();
  if (f) f(); else { const g = $('popGo'); if (g && !g.hidden) try { g.focus({ preventScroll: true }); } catch (e) {} }
}
$('sdGo').onclick = closeSubDone;
$('subDone').addEventListener('pointerdown', (e) => { if (sdSkip && !(e.target && e.target.closest && e.target.closest('#sdGo'))) sdSkip(); }); // itération 56
$('subDone').addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); $('sdGo').focus(); } });

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('subDone').hidden) { closeSubDone(); return; } if (e.key === 'Escape') { $('lvl').classList.remove('on'); $('carnet').classList.remove('on'); $('mission').classList.remove('on'); if ($('daily').classList.contains('on')) closeDaily(); if ($('profil').classList.contains('on')) closeProfil(); } });
addEventListener('resize', () => { if (G && !busy) { buildBoard(); renderHud(); } });

// ---------- itération 24 : fin de parcours, « Diplôme Bim Bim » ----------
// Veille : Candy Crush termine un épisode par une scène de fête puis pousse vers les étoiles manquantes ; Royal Match et
// Homescapes montrent le chemin parcouru. Ici, après « Parcours terminé » (niveau 110), un diplôme au nom du joueur :
// son avatar, les 4 mondes et leurs étoiles, le bilan (étoiles, cartes, médailles) et un prochain défi : le premier niveau
// qui n'a pas ses 3 étoiles. Il s'ouvre seul une fois (bimcrash.v1.fin), puis à la demande en touchant l'arrivée de la carte.
// Sécurité : textes en textContent ; seuls des dessins fixes du jeu, l'avatar (identifiant en liste blanche, initiales A-Z)
// et des nombres passent en HTML. La mémoire ne garde qu'un drapeau (« 1 »), relu strictement.
function finSeen() { try { return localStorage.getItem(KEY + '.fin') === '1'; } catch (e) { return false; } }
function finMark() { try { localStorage.setItem(KEY + '.fin', '1'); } catch (e) {} }
function journeyStats() {
  const worlds = wiWorlds().map((w) => {
    let st = 0; w.subs.forEach((k) => { st += PR.subSummary(S, k).stars; });
    return { world: w.world, stars: st, max: w.subs.length * 30 };
  });
  let stars = 0, medals = 0, aim = 0;
  for (let k = 0; k < P.SUBS.length; k++) { const x = PR.subSummary(S, k); stars += x.stars; if (x.medal) medals++; }
  for (let n = 1; n <= P.count; n++) if ((Number(S.stars[n]) || 0) < 3) { aim = n; break; }
  return { worlds, stars, max: P.count * 3, cards: PR.carnetCount(S), subs: P.SUBS.length, medals, aim, done: !!S.stars[P.count] };
}
let jdThen = null, jdBack = null;
function openJourneyDone(then, auto) {
  const x = journeyStats();
  if (!x.done) { if (then) then(); return; }
  jdThen = then || null; jdBack = document.activeElement;
  const box = $('jDone');
  $('jdT').textContent = 'Bravo, ' + (profil.ini || 'champion') + ' !';
  $('jdMed').innerHTML = avatarHTML();
  $('jdTro').src = ASSET('trophee'); $('jdBB').src = ASSET('bimbim-danse');
  $('jdTo').textContent = '';
  const b = document.createElement('b'); b.textContent = profil.ini || 'Toi';
  $('jdTo').append('Décerné à ', b, ' pour avoir traversé tout le parcours : ' + x.worlds.map((w) => w.world).join(', ') + '.');
  const ul = $('jdWorlds'); ul.textContent = '';
  x.worlds.forEach((w, i) => {
    const li = document.createElement('li'); li.style.setProperty('--i', String(i)); li.style.setProperty('--wc', hex(P.WORLD_COLORS[w.world]));
    if (w.stars >= w.max) li.className = 'full';
    li.setAttribute('aria-label', w.world + ' : ' + w.stars + ' étoiles sur ' + w.max);
    const ic = document.createElement('i'); ic.setAttribute('aria-hidden', 'true');
    const im = document.createElement('img'); im.src = ASSET(GATE_ICON[w.world] || 'cauri'); im.alt = ''; ic.append(im);
    const t = document.createElement('span'); t.textContent = w.world; t.setAttribute('aria-hidden', 'true');
    const sm = document.createElement('small'); sm.textContent = '★ ' + w.stars + '/' + w.max; sm.setAttribute('aria-hidden', 'true');
    li.append(ic, t, sm); ul.append(li);
  });
  const tot = $('jdTot'); tot.textContent = '';
  [[x.stars + '<small>/' + x.max + '</small>', 'étoiles', x.stars + ' étoiles sur ' + x.max],
   [x.cards + '<small>/' + x.subs + '</small>', 'cartes', x.cards + ' cartes du carnet sur ' + x.subs],
   [x.medals + '<small>/' + x.subs + '</small>', 'médailles', x.medals + ' médailles de maîtrise sur ' + x.subs]].forEach((r, i) => {
    const li = document.createElement('li'); li.style.setProperty('--i', String(i)); li.setAttribute('aria-label', r[2]);
    const bb = document.createElement('b'); bb.innerHTML = r[0]; bb.setAttribute('aria-hidden', 'true'); // nombres seulement
    const sp = document.createElement('span'); sp.textContent = r[1]; sp.setAttribute('aria-hidden', 'true');
    li.append(bb, sp); tot.append(li);
  });
  let d = '';
  try { d = new Date(now()).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) {}
  $('jdDate').textContent = d ? 'Dakar, le ' + d : '';
  const aim = $('jdAim');
  if (x.aim) {
    const L = P.level(x.aim);
    $('jdP').textContent = 'Prochain défi : 3 étoiles partout. Commence par le niveau ' + x.aim + ' (' + (L.last ? 'Maison ' + L.sub : L.label) + ').';
    aim.hidden = false; aim.dataset.n = String(x.aim);
  } else {
    $('jdP').textContent = 'Parcours parfait : ' + x.max + ' étoiles sur ' + x.max + ' ! Bim Bim est fier de toi.';
    aim.hidden = true; delete aim.dataset.n;
  }
  $('jdMap').textContent = x.aim ? 'Carte' : 'Retour à la carte';
  $('jdMap').classList.toggle('alt', !!x.aim); $('jdMap').classList.toggle('amb', !x.aim); // seul bouton : pleine largeur
  confetti($('jdConf'));
  box.hidden = false; box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
  [392, 523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle'), 300 + i * 130));
  setTimeout(() => [523, 659, 784, 1046].forEach((f) => tone(f, 0.8, 'sine', 0.035)), 1050);
  buzz([40, 60, 40, 60, 90]);
  if (auto) { finMark(); emit('journey-done', {}); }
  try { (aim.hidden ? $('jdMap') : aim).focus({ preventScroll: true }); } catch (e) {}
}
function closeJourneyDone(aimN) {
  const box = $('jDone'); if (box.hidden) return;
  box.hidden = true; box.classList.remove('on'); $('jdConf').textContent = ''; $('jdMed').innerHTML = '';
  const f = jdThen; jdThen = null;
  show('mapScreen'); renderMap();
  if (aimN >= 1 && aimN <= P.count) {
    const m = $('map'), p = LAY.pts[aimN - 1];
    if (m && p) { m.style.scrollBehavior = 'auto'; m.scrollTop = p.y - m.clientHeight * 0.55; m.style.scrollBehavior = ''; }
    pickNode(aimN);
    return;
  }
  if (f) { f(); return; }
  const b = jdBack && document.contains(jdBack) ? jdBack : $('arBtn');
  if (b) try { b.focus({ preventScroll: true }); } catch (e) {}
}
$('jdMap').onclick = () => closeJourneyDone(0);
$('jdAim').onclick = () => closeJourneyDone(Number($('jdAim').dataset.n) || 0);
$('jDone').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeJourneyDone(0); return; }
  if (e.key === 'Tab') {
    e.preventDefault();
    const bs = [$('jdMap'), $('jdAim')].filter((b) => !b.hidden);
    const i = bs.indexOf(document.activeElement);
    bs[(i + (e.shiftKey ? bs.length - 1 : 1)) % bs.length].focus();
  }
});
$('map').addEventListener('click', (e) => { if (!walkDone && e.target.closest('#arBtn')) { e.preventDefault(); openJourneyDone(null, false); } });

// ---------- itération 25 : défi de la semaine ----------
// Veille : Royal Match et Candy Crush épinglent un événement à paliers sur l'écran principal, renouvelé chaque semaine.
// Sécurité : tous les textes passent par textContent ; seules des images du jeu sont posées ; le parent ne reçoit que
// le rang du coffre (un nombre de 1 à 4).
const WK_IMG = ['cauri', 'billet', 'pieces-or', 'trophee'];
const WK_TIPS = [
  'Bim Bim la tortue avance un peu chaque jour. Mettre de côté un peu chaque semaine, même une petite somme, c’est ça la constance.',
  'Avant de dépenser, Bim Bim se demande : « besoin ou envie ? ». Les besoins d’abord, les envies ensuite.',
  'Une épargne de précaution, c’est la Poche Sécurité de la vraie vie : elle te protège quand une dépense imprévue arrive.',
  'En bourse, Bim Bim ne court pas : il choisit bien, puis il garde longtemps. La patience fait grandir l’épargne.'
];
let wkBump = false, wkBack = null;
function wkLeft(ms) {
  const h = Math.max(1, Math.ceil(ms / 3600000));
  if (h < 24) return h + ' h';
  const d = Math.floor(ms / 86400000); return d + ' jour' + (d > 1 ? 's' : '');
}
function wkAim() {  // niveau à proposer : le niveau en cours, sinon le premier sans 3 étoiles
  const c = PR.current(S); if (c <= P.count) return c;
  for (let n = 1; n <= P.count; n++) if ((S.stars[n] || 0) < 3) return n;
  return 0;
}
function renderWeekChip() {
  const b = $('wkBtn'); if (!b) return;
  const w = PR.week(S, now()), full = w.given >= w.paliers.length;
  $('wkN').textContent = Math.min(w.points, w.max) + '/' + w.max;
  $('wkBarI').style.width = Math.min(100, w.points / w.max * 100) + '%';
  $('wkDot').hidden = w.seen;
  b.classList.toggle('full', full);
  b.setAttribute('aria-label', 'Défi de la semaine : ' + w.points + ' étoile' + (w.points > 1 ? 's' : '') + ' sur ' + w.max + ', ' + w.given + ' coffre' + (w.given > 1 ? 's' : '') + ' sur 4 ouvert' + (w.given > 1 ? 's' : '') + (w.seen ? '' : '. Nouveau défi'));
  if (wkBump && $('mapScreen').classList.contains('on') && !$('end').classList.contains('on')) {
    wkBump = false; b.classList.remove('bump'); void b.offsetWidth; b.classList.add('bump');
  }
}
function openWeek() {
  PR.weekSeen(S, now()); save();
  const w = PR.week(S, now()), ol = $('weekSteps');
  ol.textContent = '';
  w.paliers.forEach((x, i) => {
    const li = document.createElement('li');
    li.className = x.done ? 'done' : (i === w.given ? 'next' : '');
    const ic = document.createElement('span'); ic.className = 'wkIc';
    const im = document.createElement('img'); im.src = ASSET(WK_IMG[i]); im.alt = ''; ic.append(im);
    const b = document.createElement('b'); b.textContent = x.at + ' ★';
    const r = document.createElement('small'); r.textContent = '+' + x.cauris + ' cauris';
    li.append(ic, b, r);
    let vie = '';
    if (x.lives) { vie = x.lives >= PR.MAX_LIVES ? 'toutes les vies' : '+' + x.lives + ' vie' + (x.lives > 1 ? 's' : ''); const v = document.createElement('small'); v.textContent = vie; li.append(v); }
    if (x.done) { const ok = document.createElement('span'); ok.className = 'ok'; ok.textContent = '✓'; ok.setAttribute('aria-hidden', 'true'); li.append(ok); }
    li.setAttribute('aria-label', 'Coffre ' + (i + 1) + ' : ' + x.at + ' étoiles, ' + x.cauris + ' cauris' + (vie ? ' et ' + vie : '') + (x.done ? '. Ouvert.' : '.'));
    ol.append(li);
  });
  // la barre va du centre du 1er coffre au centre du 4e : chaque palier a sa part
  let pos = 0; const ats = w.paliers.map((x) => x.at);
  if (w.points >= ats[ats.length - 1]) pos = 1;
  else if (w.points > 0) { let i = 0; while (w.points >= ats[i]) i++; const lo = i ? ats[i - 1] : 0; pos = (i - 1 + (w.points - lo) / (ats[i] - lo)) / (ats.length - 1); }
  $('weekLine').style.width = Math.max(0, Math.min(1, pos)) * 100 + '%';
  const left = wkLeft(w.leftMs);
  $('weekP').textContent = w.next === null ? 'Bravo, les 4 coffres sont ouverts ! Un nouveau défi commence lundi (dans ' + left + ').'
    : 'Tu as ' + w.points + ' étoile' + (w.points > 1 ? 's' : '') + ' cette semaine. Encore ' + w.need + ' ★ pour le coffre ' + (w.given + 1) + '. Fin dimanche soir, dans ' + left + '.';
  $('weekTip').textContent = WK_TIPS[w.tip] || WK_TIPS[0];
  $('weekTipImg').src = ASSET('bimbim-question');
  const aim = wkAim(); $('weekPlay').hidden = !aim; $('weekPlay').dataset.n = String(aim);
  wkBack = document.activeElement;
  $('week').classList.add('on'); $('week').querySelector('.box').scrollTop = 0;
  (aim ? $('weekPlay') : $('weekClose')).focus({ preventScroll: true });
  renderWeekChip(); tone(660, 0.06, 'triangle');
}
function closeWeek(n) {
  $('week').classList.remove('on');
  if (n >= 1 && n <= P.count) {
    const m = $('map'), p = LAY.pts[n - 1];
    if (m && p) { m.style.scrollBehavior = 'auto'; m.scrollTop = p.y - m.clientHeight * 0.55; m.style.scrollBehavior = ''; }
    pickNode(n); return;
  }
  const b = wkBack && document.contains(wkBack) ? wkBack : $('wkBtn');
  try { b.focus({ preventScroll: true }); } catch (e) {}
}
$('wkBtn').onclick = openWeek;
$('weekClose').onclick = () => closeWeek(0);
$('weekPlay').onclick = () => closeWeek(Number($('weekPlay').dataset.n) || 0);
$('week').addEventListener('click', (e) => { if (e.target === $('week')) closeWeek(0); });
$('week').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeWeek(0); return; }
  if (e.key === 'Tab') {
    e.preventDefault();
    const bs = [$('weekClose'), $('weekPlay')].filter((b) => !b.hidden);
    const i = bs.indexOf(document.activeElement);
    bs[(i + (e.shiftKey ? bs.length - 1 : 1) + bs.length) % bs.length].focus();
  }
});
// le bouton « rebondit » quand on revient sur la carte après avoir gagné des étoiles
new MutationObserver(() => { if (wkBump) renderWeekChip(); }).observe($('mapScreen'), { attributes: true, attributeFilter: ['class'] });
new MutationObserver(() => { if (wkBump) renderWeekChip(); }).observe($('end'), { attributes: true, attributeFilter: ['class'] });

// ---------- itération 21 : plus de place pour jouer sur téléphone ----------
// Carte : « ••• » ouvre les compteurs secondaires et les poches ; une pastille signale ce qui attend.
// Plateau : son et vibration derrière « ⚙ » ; la vibration n'est proposée que si le téléphone la permet
// (iPhone : Safari ne donne pas le vibreur aux sites web).
function compacter() {
  const hud = document.querySelector('#mapScreen .hud');
  const more = document.createElement('button');
  more.type = 'button'; more.id = 'hMore'; more.setAttribute('aria-expanded', 'false'); more.setAttribute('aria-controls', 'hudMore');
  more.setAttribute('aria-label', 'Plus : jours, série, carnet, mission, cadeau et poches');
  more.innerHTML = '<span aria-hidden="true">•••</span><i class="cdot" hidden></i>';
  const panel = document.createElement('div');
  panel.id = 'hudMore'; panel.hidden = true; panel.setAttribute('role', 'group'); panel.setAttribute('aria-label', 'Mes compteurs');
  panel.innerHTML = '<p class="hmTitre">Bim Bim <span>Crash</span></p>';
  [$('hStreak') && $('hStreak').closest('.chip'), $('hSerieChip'), $('hCarnet'), $('hMission'), $('hDaily'), document.querySelector('#mapScreen .poches')]
    .forEach((n) => { if (n) panel.append(n); });
  if (parentOrigin()) {               // dans l'application Bafi Finance : un bouton pour y revenir
    const q = document.createElement('button');
    q.type = 'button'; q.className = 'hmQuitter'; q.textContent = '← Revenir à Bafi Finance';
    q.onclick = () => { fermer(); emit('close', {}); };
    panel.append(q);
  }
  hud.append(more, panel);
  function fermer() { panel.hidden = true; more.setAttribute('aria-expanded', 'false'); }
  more.onclick = (e) => { e.stopPropagation(); const o = panel.hidden; panel.hidden = !o; more.setAttribute('aria-expanded', String(o)); if (o) tone(660, 0.06, 'triangle'); };
  panel.addEventListener('click', (e) => { if (e.target.closest('button') && !e.target.closest('.hmQuitter')) setTimeout(fermer, 0); });
  document.addEventListener('click', (e) => { if (!panel.hidden && !e.target.closest('#hudMore,#hMore')) fermer(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) { fermer(); more.focus(); } });
  const pastille = () => { more.querySelector('.cdot').hidden = !panel.querySelector('.cdot:not([hidden])'); };
  new MutationObserver(pastille).observe(panel, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  pastille();

  const tools = document.querySelector('#game .tools');
  const pop = document.createElement('div');
  pop.className = 'tpop'; pop.hidden = true; pop.setAttribute('role', 'group'); pop.setAttribute('aria-label', 'Réglages');
  const bSon = $('gSound'), bVib = $('gVib');   // références prises avant de les déplacer (hors de la page, $() ne les trouve plus)
  if (bVib && !('vibrate' in navigator)) bVib.hidden = true;
  pop.append(...[bSon, bVib].filter(Boolean));
  const gear = document.createElement('button');
  gear.id = 'gGear'; gear.type = 'button'; gear.textContent = '⚙'; gear.setAttribute('aria-label', 'Réglages : son et vibration');
  gear.setAttribute('aria-expanded', 'false');
  gear.onclick = (e) => { e.stopPropagation(); const o = pop.hidden; pop.hidden = !o; gear.setAttribute('aria-expanded', String(o)); };
  tools.append(gear, pop);
  document.addEventListener('click', (e) => { if (!pop.hidden && !e.target.closest('.tools')) { pop.hidden = true; gear.setAttribute('aria-expanded', 'false'); } });
}
paintToggles();
renderMap();
renderSplash();
splashShow(); // itération 59 : l'écran d'accueil entre en scène
$('splash').addEventListener('pointerdown', (e) => { if (spSkip && !(e.target.closest && e.target.closest('button, input, label'))) spSkip(); }); // un toucher termine la scène
// la mise en page compacte ne doit jamais empêcher le jeu de démarrer
try { compacter(); } catch (e) { setTimeout(() => { throw e; }); }
}
