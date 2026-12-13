
{
const core = BimCrash.core, P = BimCrash.parcours, PR = BimCrash.progress, PIC = BimCrash.pictos;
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
let ac = null;
function tone(f, d, type, vol) {
  if (!settings.sound) return;
  try {
    ac = ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.value = f; g.gain.value = vol || 0.08;
    o.connect(g); g.connect(ac.destination);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d);
    o.start(); o.stop(ac.currentTime + d);
  } catch (e) {}
}
const buzz = (ms) => { if (!settings.vib) return; try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };
const sfx = {
  match: (combo) => { tone(440 * Math.pow(1.122, Math.min(combo, 8)), 0.14, 'triangle'); buzz(12); },
  special: () => { tone(660, 0.12, 'square', 0.05); setTimeout(() => tone(990, 0.18, 'triangle'), 90); buzz(30); },
  bad: () => { tone(160, 0.15, 'sawtooth', 0.04); buzz([20, 30, 20]); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle'), i * 140)),
  lose: () => [392, 349].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.05), i * 220)) // itération 12 : plus doux
};

// ---------- pièces ----------
function pieceHTML(key) {
  const p = P.PIECES[key];
  if (p.img) return '<img src="' + ASSET(p.img) + '" alt="">';
  // itération 4 : dessin SVG fixe (identique sur tous les téléphones) ; l'émoji ne sert plus que de secours
  const u = PIC && PIC.uri(key); if (u) return '<img src="' + u + '" alt="">';
  return '<span class="tile" style="background:' + p.bg + ';width:100%;height:100%;display:grid;place-items:center;border-radius:28%">' + p.ico + '</span>';
}
const SPECIAL_GOALS = { billet: { img: 'billet', one: 'billet', many: 'billets' }, bimbim: { img: 'bimbim', one: 'Bim Bim', many: 'Bim Bim' }, cauri: { img: 'cauri', one: 'cauri d’or', many: 'cauris d’or' } };
function goalIcon(L, x) {
  if (x.kind === 'sand') return '<img src="' + ASSET('sable') + '" alt="">';
  if (x.kind === 'special') return '<img src="' + ASSET(SPECIAL_GOALS[x.sp].img) + '" alt="">';
  const key = L.pieces[x.t], p = P.PIECES[key], u = !p.img && PIC && PIC.uri(key);
  if (u) return '<img src="' + u + '" alt="">';
  return p.img ? '<img src="' + ASSET(p.img) + '" alt="">' : '<span class="ico" style="background:' + p.bg + '">' + p.ico + '</span>';
}
function goalName(L, x) {
  if (x.kind === 'special') { const s = SPECIAL_GOALS[x.sp]; return x.n > 1 ? s.many : s.one; }
  return x.kind === 'sand' ? 'sable' : P.PIECES[L.pieces[x.t]].name;
}
function goalText(L, x) { return x.kind === 'sand' ? 'Tout le sable' : x.kind === 'special' ? 'Fais partir ' + x.n + ' ' + goalName(L, x) : x.n + ' ' + goalName(L, x); }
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
  renderCarnetChip(); renderMissionChip(); renderDailyChip();
  $('hSerie').textContent = Math.min(S.serie, PR.SERIE_MAX); $('hSerieChip').classList.toggle('hot', S.serie >= PR.SERIE_MAX);
  const ps = Math.min(1, S.poches.securite / PR.POCHE.securite), pp = Math.min(1, S.poches.projet / PR.POCHE.projet);
  $('pSec').textContent = Math.round(ps * 100) + ' %'; $('pPro').textContent = Math.round(pp * 100) + ' %';
  $('pSecBar').style.width = ps * 100 + '%'; $('pProBar').style.width = pp * 100 + '%';
  const cur = PR.current(S), path = $('path');
  path.style.height = LAY.H + 'px';
  let html = decoHTML();
  // chemin, puis les portes des sous-mondes (itération 19, à la place des bandeaux) et l'arrivée
  html += roadSVG(cur) + decorObjHTML();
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
  requestAnimationFrame(() => { const m = $('map'); m.style.scrollBehavior = 'auto'; m.scrollTop = cp.y - m.clientHeight * 0.6; m.style.scrollBehavior = ''; mapHud(); });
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
    '<div class="grib"><span class="gr"><b>Arrivée</b><small>' + (all ? 'Parcours terminé, bravo !' : P.count + ' niveaux, 4 mondes') + '</small></span></div></div>';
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
    L.goals.map((x, i) => '<div class="gbig" style="--i:' + (i + 1) + '">' + goalIcon(L, x) + '<b>' + (x.kind === 'sand' ? 'Tout' : Number(x.n)) + '</b><small>' + esc(x.kind === 'sand' ? 'le sable' : goalName(L, x)) + '</small></div>').join('');
  $('lvlGoals').setAttribute('aria-label', mv + ' coups. Objectif : ' + L.goals.map((x) => goalText(L, x)).join(', '));
  $('lvlGoals').setAttribute('role', 'group');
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
}
$('lvlClose').onclick = () => $('lvl').classList.remove('on');
$('lvlPlay').onclick = () => {
  const n = pending, g = !!(P.level(n).tutorial && !S.stars[n]);
  if (!PR.canPlay(S, n, now()).ok) return;
  const bought = PR.buyBoosts(S, boostPick, g);
  if (bought === null) { renderBoosts(n, g); return; } // prix ou choix refusé : rien n'est débité
  boostStart = bought; boostPick = [];
  if (bought.length) { save(); emit('boosters', { n: n, count: bought.length }); }
  $('lvl').classList.remove('on'); goLevel(n);
};

// ---------- plateau ----------
let G = null, L = null, busy = false, els = {}, cs = 48, sel = null, idleT = 0, hintM = null, extraUsed = false;
let guide = null, guided = false, serieBefore = 0;
const BOOST_NAMES = { billetH: 'un billet', bimbim: 'Bim Bim', cauriOr: 'un cauri d’or' };
function boostNames(list) { const n = list.map((b) => BOOST_NAMES[b]); return n.length > 1 ? n.slice(0, -1).join(', ') + ' et ' + n[n.length - 1] : n[0]; }
function show(id) { document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === id)); }

function startLevel(n) {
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
  const sm = document.createElement('small'); sm.textContent = L.world + ' · ' + L.sub + ' · plateau ' + L.rows + ' × ' + L.cols;
  $('gLabel').append(t, sm);
  buildBoard(); renderHud();
  const spg = L.goals.find((x) => x.kind === 'special');
  const HOW = { billet: '4 pareilles alignées font un billet', bimbim: 'un L ou un T fait venir Bim Bim', cauri: '5 pareilles alignées font un cauri d’or' };
  say(guide ? L.tutorial.text : spg ? 'Défi : ' + goalText(L, spg).toLowerCase() + '. Rappel : ' + HOW[spg.sp] + '.' : L.tip);
  setBB(guide ? 'bimbim-question' : 'bimbim', 'calm');
  if (boosts.length) { banner(boosts.length === 3 ? 'Super Bim Bim !' : 'Série de ' + boosts.length + ' !'); if (!guide) say('Ta série t’offre ' + boostNames(boosts) + ' sur le plateau. ' + L.tip); }
  if (bought.length) { if (!boosts.length) banner('Boosters prêts !'); say((boosts.length ? 'Ta série t’offre ' + boostNames(boosts) + ', et tu as pris ' : 'Tes boosters sont sur le plateau : ') + boostNames(bought) + '. ' + L.tip); }
  if (help) { banner('Coup de pouce !'); setBB('bimbim-joie', 'joy'); say('Coup de pouce : +' + help.moves + ' coups' + (help.boosts.length ? ' et un billet' : '') + '. Prends ton temps, regarde bien le plateau.'); }
  emit('level-start', { n: n, assist: help ? help.level : 0 });
  if (guide) showGuide(); else armIdle();
}
function buildBoard() {
  const W = Math.min($('boardWrap').clientWidth - 8, 470), Hh = $('boardWrap').clientHeight - 8;
  cs = Math.floor(Math.min(W / L.cols, Hh / L.rows, 60));
  const b = $('board');
  b.style.width = cs * L.cols + 'px'; b.style.height = cs * L.rows + 'px'; b.style.setProperty('--cs', cs + 'px');
  b.querySelectorAll('.cell,.pc,.float,.kcur').forEach((e) => e.remove());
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
  const k = document.createElement('div'); k.className = 'kcur'; k.id = 'kcur'; b.insertBefore(k, $('fx')); placeCursor();
  b.setAttribute('aria-label', 'Plateau ' + L.rows + ' lignes sur ' + L.cols + ' colonnes');
}
function pos(el, r, c) { el.style.transform = 'translate(' + c * cs + 'px,' + r * cs + 'px)'; }
function pieceEl(p) {
  const e = document.createElement('div');
  e.className = 'pc' + (p.sp ? ' ' + p.sp : '');
  e.style.width = e.style.height = cs + 'px';
  const key = L.pieces[p.t];
  let inner = p.sp === 'bimbim' ? '<img src="' + ASSET('bimbim') + '" alt="">' : p.sp === 'cauriOr' ? '<img src="' + ASSET('cauri') + '" alt="">' : pieceHTML(key);
  e.innerHTML = '<div class="in">' + inner + '</div>' + (p.sp && p.sp.indexOf('billet') === 0 ? '<div class="sp"></div>' : '');
  e.setAttribute('aria-hidden', 'true');
  return e;
}
function drawPieces(grid, falls) {
  const b = $('board'), seen = {}, fall = {};
  falls.forEach((f) => { fall[f.id] = f; });
  const fresh = [];
  grid.forEach((row, r) => row.forEach((p, c) => {
    if (!p) return;
    seen[p.id] = 1;
    let e = els[p.id];
    if (!e) {
      e = pieceEl(p); els[p.id] = e; b.insertBefore(e, $('fx'));
      const f = fall[p.id];
      pos(e, f ? f.from : r, c); fresh.push([e, r, c]);
    } else {
      if ((e.dataset.sp || '') !== (p.sp || '')) { const n = pieceEl(p); b.replaceChild(n, e); els[p.id] = e = n; pos(e, r, c); }
      fresh.push([e, r, c]);
    }
    e.dataset.sp = p.sp || '';
    e.dataset.r = r; e.dataset.c = c;
  }));
  Object.keys(els).forEach((id) => { if (!seen[id]) { els[id].remove(); delete els[id]; } });
  b.offsetWidth; // reflow : les nouvelles pièces partent de leur position de chute
  fresh.forEach(([e, r, c]) => pos(e, r, c));
}
function renderHud() {
  const mv = $('gMoves'); mv.querySelector('b').textContent = G.moves; mv.classList.toggle('low', G.moves <= 5);
  $('gGoals').innerHTML = G.goals.map((x) => {
    const left = Math.max(0, x.n - x.done);
    return '<span class="goal' + (left ? '' : ' ok') + '" aria-label="' + goalName(L, x) + ' : encore ' + left + '">' + goalIcon(L, x) + '<em>' + (left ? left : '✓') + '</em></span>';
  }).join('');
  $('gScore').textContent = G.score.toLocaleString('fr-FR');
  const max = L.stars[2] * 1.1;
  $('gSBar').style.width = Math.min(100, G.score / max * 100) + '%';
  [1, 2, 3].forEach((k) => { const s = $('st' + k); s.style.left = (L.stars[k - 1] / max * 100) + '%'; s.classList.toggle('on', G.score >= L.stars[k - 1]); });
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) { const d = $('cell' + r + '_' + c); if (d) d.classList.toggle('sand', G.sand[r][c] > 0); }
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
const SP_NAMES = { billetH: 'billet', billetV: 'billet', bimbim: 'Bim Bim', cauriOr: 'cauri d’or' };
function firstCell() {
  const r0 = Math.floor(L.rows / 2), c0 = Math.floor(L.cols / 2);
  let best = null, bd = 1e9;
  for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) if (G.mask[r][c]) { const d = Math.abs(r - r0) + Math.abs(c - c0); if (d < bd) { bd = d; best = [r, c]; } }
  return best;
}
function placeCursor() { const k = $('kcur'); if (!k || !kc) return; k.style.width = k.style.height = cs - 2 + 'px'; k.style.transform = 'translate(' + (kc[1] * cs + 1) + 'px,' + (kc[0] * cs + 1) + 'px)'; }
function cellText(p) {
  const g = G.cells[p[0]][p[1]];
  const what = !g ? 'case vide' : g.sp ? SP_NAMES[g.sp] || 'pièce spéciale' : P.PIECES[L.pieces[g.t]].name;
  return 'Ligne ' + (p[0] + 1) + ', colonne ' + (p[1] + 1) + ' : ' + what + (G.sand[p[0]][p[1]] ? ', sur du sable' : '');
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

const wait = (ms) => new Promise((r) => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? Math.min(ms, 60) : ms));
async function attempt(a, b) {
  if (busy || !G.mask[b[0]] || !G.mask[b[0]][b[1]]) return;
  if (guide && !sameMove(guide, a, b)) {
    const e = elAt(a); if (e) { e.classList.add('shake'); setTimeout(() => e.classList.remove('shake'), 320); }
    sfx.bad(); say('Essaie d’abord le coup que Bim Bim te montre.'); showGuide(); return;
  }
  const wasGuide = !!guide; clearGuide();
  clearHint(); busy = true;
  const ea = elAt(a), eb = elAt(b);
  if (!core.isValidSwap(G, a, b)) {
    if (ea && eb) { pos(ea, b[0], b[1]); pos(eb, a[0], a[1]); await wait(200); pos(ea, a[0], a[1]); pos(eb, b[0], b[1]); ea.classList.add('shake'); setTimeout(() => ea.classList.remove('shake'), 320); }
    sfx.bad(); say('Ce coup ne fait pas d’alignement. Essaie à côté !');
    busy = false; armIdle(); return;
  }
  if (ea && eb) { pos(ea, b[0], b[1]); pos(eb, a[0], a[1]); await wait(200); }
  const res = core.play(G, a, b);
  for (const st of res.steps) await animateStep(st);
  renderHud();
  busy = false;
  if (G.status === 'won') return endLevel(true);
  if (G.status === 'lost') return endLevel(false);
  if (wasGuide) say('Bravo ! À toi de jouer maintenant. ' + L.tip);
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
async function animateStep(st) {
  if (st.shuffle) { say('Plus de coup possible : Bim Bim mélange le plateau.'); drawPieces(st.grid, []); await wait(400); return; }
  const fx = $('fx');
  if (st.lightning.length) {
    sfx.special(); setBB('bimbim-joie', 'joy'); say('Bim Bim lance ses éclairs !');
    fx.innerHTML = st.lightning.map(([f, t]) => '<line x1="' + (f[1] + .5) * cs + '" y1="' + (f[0] + .5) * cs + '" x2="' + (t[1] + .5) * cs + '" y2="' + (t[0] + .5) * cs + '"/>').join('');
    await wait(380); fx.innerHTML = '';
  }
  st.removed.forEach((p) => { const e = els[p.id]; if (e) e.classList.add('pop'); });
  sfx.match(st.combo);
  if (st.spawned.length) {
    sfx.special();
    const n = { billetH: 'Un billet !', billetV: 'Un billet !', bimbim: 'Bim Bim arrive !', cauriOr: 'Cauri d’or !' }[st.spawned[0].sp];
    banner(n);
    say({ billetH: '4 alignés : un billet. Il fait partir toute une ligne.', billetV: '4 alignés : un billet. Il fait partir toute une colonne.', bimbim: 'Un L ou un T : Bim Bim ! Ses éclairs font partir les pièces de même nature.', cauriOr: '5 alignés : le cauri d’or. Échange-le avec une pièce pour toutes les faire partir.' }[st.spawned[0].sp]);
  } else if (st.combo >= 3) banner(['', '', '', 'Bien !', 'Super !', 'Bravo !'][Math.min(st.combo, 5)] || 'Incroyable !');
  if (st.removed.length) {
    const p = st.removed[Math.floor(st.removed.length / 2)];
    floatTxt('+' + st.removed.length * core.POINTS.piece * Math.min(st.combo, 5), p.r, p.c);
  }
  await wait(210);
  drawPieces(st.grid, st.falls);
  G && renderHudLight(st);
  await wait(260);
}
function renderHudLight(st) { $('gScore').textContent = st.score.toLocaleString('fr-FR'); }
function floatTxt(t, r, c) {
  const d = document.createElement('div'); d.className = 'float'; d.textContent = t;
  d.style.left = c * cs + 'px'; d.style.top = r * cs + 'px';
  $('board').appendChild(d); setTimeout(() => d.remove(), 1000);
}
function banner(t) {
  if (!t) return;
  const d = document.createElement('div'); d.className = 'banner'; d.textContent = t;
  $('game').appendChild(d); setTimeout(() => d.remove(), 1100);
}

// indice automatique après 6 s sans jouer (comme les grands jeux du genre)
function armIdle() { clearTimeout(idleT); idleT = setTimeout(() => showHint(false), 6000); }
function clearHint() { clearTimeout(idleT); if (hintM) hintM.forEach((p) => { const e = elAt(p); e && e.classList.remove('hint'); }); hintM = null; }
function showHint(asked) {
  if (!G || G.status !== 'play' || busy) return;
  if (guide) { showGuide(); return; }
  clearHint();
  hintM = core.hint(G);
  if (hintM) { hintM.forEach((p) => { const e = elAt(p); e && e.classList.add('hint'); }); if (asked) say('Regarde les pièces qui bougent : échange-les.'); }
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
  const total = Math.max(1, x.n | 0), done = Math.max(0, Math.min(total, x.done | 0));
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
function failTip(L, g) {
  const open = g.goals.filter((x) => goalState(x).left > 0);
  if (open.some((x) => x.kind === 'sand')) return 'Le sable part quand tu fais partir les pièces posées dessus. Commence par les cases de sable du bas : les pièces qui tombent en libèrent d’autres.';
  const sp = open.find((x) => x.kind === 'special');
  if (sp && sp.sp === 'billet') return 'Un billet naît de 4 pièces pareilles alignées. Cherche-le avant de jouer les coups de 3.';
  if (sp && sp.sp === 'bimbim') return 'Un Bim Bim naît de pièces pareilles en L ou en T. Regarde les coins du plateau.';
  if (sp && sp.sp === 'cauri') return '5 pièces pareilles alignées font un cauri d’or : il fait partir toutes les pièces de sa couleur.';
  return (L.n % 2) ? 'Joue en bas du plateau : les pièces qui tombent font souvent des alignements en plus, gratuits.' : 'Garde tes pièces spéciales pour la fin : deux spéciales échangées ensemble font un grand ménage.';
}
let starSfxT = [];
function stopStarSfx() { starSfxT.forEach(clearTimeout); starSfxT = []; }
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

// ---------- fin de niveau ----------
async function endLevel(won) {
  clearHint();
  const n = L.n;
  let html = '', btns = '';
  if (won) {
    const before = G.moves;
    if (before > 0) { banner('Pluie de cauris !'); say('Chaque coup qui reste rapporte des points.'); await wait(900); }
    const f = core.finish(G); renderHud();
    const prevBest = (S.best && S.best[n]) || 0;
    const starsBefore = S.stars[n] || 0;
    const gained = PR.win(S, n, { stars: f.stars, score: G.score, specials: G.specialsMade }, now(), { guided });
    // itération 13 : étoiles nouvelles → elles tombent sur le niveau ; premier succès dans l'ordre → l'avatar avance
    celebNext = { n: n, stars: S.stars[n] || 0, drop: (S.stars[n] || 0) > starsBefore, walk: gained.firstTime && n < P.count && PR.current(S) === n + 1,
                  sub: L.last && gained.firstTime ? Math.floor((n - 1) / 10) : null, // itération 18 : écran « Sous-monde terminé »
                  gate: L.last && gained.firstTime && n < P.count && PR.gateOpen(S, n / 10) ? n / 10 : null }; // itération 19 : porte qui s'ouvre
    if (!celebNext.drop && !celebNext.walk && celebNext.sub === null) celebNext = null;
    PR.missionTrack(S, now(), { win: true, stars: f.stars, used: G.used });
    save(); starSounds(G, f.stars);
    emit('level-won', { n: n, stars: f.stars, score: G.score });
    $('endImg').src = ASSET('bimbim-danse'); $('endImg').className = 'hero dance';
    $('endT').textContent = L.last ? 'Grande étape réussie !' : 'Niveau ' + n + ' réussi !';
    $('endT').classList.remove('pop'); void $('endT').offsetWidth; $('endT').classList.add('pop');
    $('endStars').innerHTML = [1, 2, 3].map((k) => '<i class="' + (k <= f.stars ? 'on' : '') + '" style="animation-delay:' + starDelay(G, k) + 's">★</i>').join('');
    countUp($('endScore'), G.score);
    $('endRecord').innerHTML = prevBest > 0 && G.score > prevBest ? '<span class="record">Nouveau record !</span>' : '';
    $('endGoals').innerHTML = goalsRecap(L, G); $('endNear').innerHTML = '';
    cauriRain();
    $('endP').textContent = G.score.toLocaleString('fr-FR') + ' points' + (f.bonus ? ' (dont ' + f.bonus.toLocaleString('fr-FR') + ' de pluie de cauris)' : '') + '. ' + (f.stars < 3 ? 'Rejoue pour viser 3 étoiles : c’est ta maîtrise.' : 'Maîtrise complète !');
    html += '<span class="chip"><img src="' + ASSET('cauri') + '" alt="">+' + (gained.cauris + gained.constance) + ' cauris</span>';
    if (gained.constance) html += '<span class="chip"><span class="dot" style="background:#2E9E6B">✓</span>' + S.streak + ' jour' + (S.streak > 1 ? 's' : '') + ' d’affilée · bonus de constance</span>';
    html += '<span class="chip"><img src="' + ASSET('pieces-or') + '" alt="">Poche Sécurité +' + G.score.toLocaleString('fr-FR') + '</span>';
    (gained.maitrise || []).forEach((g) => { html += masteryChip(g, P.SUBS[g.k][1]); emit('mastery', { sub: g.k, palier: g.palier }); });
    if (G.specialsMade) html += '<span class="chip"><img src="' + ASSET('maison') + '" alt="">Poche Projet +' + (G.specialsMade * 1000).toLocaleString('fr-FR') + '</span>';
    if (!guided) { const nb = PR.serieBoosts(S, false); html += '<span class="chip"><span class="dot" style="background:#E8902A">🔥</span>Série ' + Math.min(S.serie, PR.SERIE_MAX) + (S.serie >= PR.SERIE_MAX ? ' · Super Bim Bim' : '') + ' : ' + boostNames(nb) + ' au prochain niveau</span>'; }
    { const m = PR.mission(S, now(), inApp()); if (!m.claimed) html += '<span class="chip"><span class="dot" style="background:#4FB8F5">◎</span>Mission du jour ' + m.done + '/' + m.total + (m.ready ? ' · récompense à récupérer sur la carte' : '') + '</span>'; }
    // itération 5 : la Grande étape réussie pour la première fois ouvre le coffre du sous-monde et donne sa carte
    let chest = null, newCard = -1;
    if (L.last && gained.firstTime) {
      newCard = Math.floor((n - 1) / 10);
      chest = PR.openChest(S, newCard, now()); save();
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
    $('endStars').innerHTML = '';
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
  $('end').classList.add('on');
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('#endGains .pb i.grow').forEach((b) => { b.style.width = (+b.dataset.w || 0) + '%'; })));
  const on = (id, fn) => { const b = $(id); if (b) b.onclick = fn; };
  on('eMap', () => { $('end').classList.remove('on'); stopRain(); stopStarSfx(); G = null; const c = celebNext; celebNext = null; showMapAfterWin(c, null); });
  on('eNext', () => { $('end').classList.remove('on'); stopRain(); stopStarSfx(); G = null; const c = celebNext; celebNext = null; showMapAfterWin(c, () => openLevel(n + 1)); });
  on('eRetry', () => { $('end').classList.remove('on'); stopRain(); stopStarSfx(); goLevel(n); });
  on('eMore', () => {
    if (!PR.buyMoves(S)) return;
    S.lives = Math.min(PR.MAX_LIVES, S.lives + 1); // la vie perdue est rendue : la partie continue
    S.serie = serieBefore; if (S.stats[n] && S.stats[n].a > 0) S.stats[n].a--; // la série est sauvée
    save(); extraUsed = true; core.addMoves(G, 5); $('end').classList.remove('on'); renderHud(); say('5 coups de plus. À toi !'); armIdle();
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
function closeSplash() {
  if (settings.fs && FS.can() && !FS.el()) FS.enter(); // dans le geste « Jouer » : exigé par les navigateurs
  if (!profil.set) { profil.set = true; saveProfil(); }
  sfx.win();
  const sp = $('splash'); sp.classList.add('out');
  setTimeout(() => { sp.hidden = true; sp.classList.remove('out'); renderMap(); if (S.stars[1] && PR.daily(S, now()).ready) openDaily(); }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 430);
}
// ---------- rideau de transition carte → plateau ----------
let curtainBusy = false;
function goLevel(n) {
  if (curtainBusy) return;
  const Lx = P.level(n), first = (n - 1) % 10 === 0 && !S.stars[n];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { startLevel(n); return; }
  curtainBusy = true;
  const c = $('curtain');
  c.style.setProperty('--cc', Lx.color);
  const pcs = Lx.pieces.slice(0, 4).map((k) => pieceHTML(k)).join('');
  c.innerHTML = first
    ? '<img class="bb" src="' + ASSET('bimbim-joie') + '" alt=""><span class="k">Nouveau sous-monde</span><span class="t">' + esc(Lx.sub) + '</span><span class="s">Monde ' + esc(Lx.world) + '</span><span class="pcs">' + pcs + '</span>'
    : '<span class="k">Monde ' + esc(Lx.world) + ' · ' + esc(Lx.sub) + '</span><span class="t">Niveau ' + n + '</span><span class="s">' + esc(Lx.last ? 'Grande étape' : Lx.label) + '</span><span class="pcs">' + pcs + '</span>';
  c.className = 'on';
  if (first) { tone(523, 0.18, 'triangle'); setTimeout(() => tone(784, 0.24, 'triangle'), 160); } else tone(587, 0.12, 'triangle');
  const hold = first ? 1500 : 650;
  setTimeout(() => { startLevel(n); }, 430);
  setTimeout(() => { c.className = 'off'; }, 430 + hold);
  setTimeout(() => { c.className = ''; c.innerHTML = ''; curtainBusy = false; }, 430 + hold + 450);
}
function openLevelOrMap(n) { show('mapScreen'); renderMap(); openLevel(n); }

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
  $('sdGo').textContent = nx ? 'Continuer' : 'Retour à la carte';
  confetti($('sdConf'));
  sdThen = then || null;
  box.hidden = false; box.classList.remove('on'); void box.offsetWidth; box.classList.add('on');
  [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle'), i * 120));
  setTimeout(() => [523, 784, 1046].forEach((f) => tone(f, 0.6, 'sine', 0.04)), 700);
  buzz([30, 50, 30, 50, 60]);
  emit('sub-done', { sub: k, world: worldDone });
  try { $('sdGo').focus({ preventScroll: true }); } catch (e) {}
}
function closeSubDone() {
  const box = $('subDone'); if (box.hidden) return;
  box.hidden = true; box.classList.remove('on'); $('sdConf').textContent = '';
  const f = sdThen; sdThen = null;
  renderMap();
  if (f) f(); else { const g = $('popGo'); if (g && !g.hidden) try { g.focus({ preventScroll: true }); } catch (e) {} }
}
$('sdGo').onclick = closeSubDone;
$('subDone').addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault(); $('sdGo').focus(); } });

document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('subDone').hidden) { closeSubDone(); return; } if (e.key === 'Escape') { $('lvl').classList.remove('on'); $('carnet').classList.remove('on'); $('mission').classList.remove('on'); if ($('daily').classList.contains('on')) closeDaily(); if ($('profil').classList.contains('on')) closeProfil(); } });
addEventListener('resize', () => { if (G && !busy) { buildBoard(); renderHud(); } });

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
// la mise en page compacte ne doit jamais empêcher le jeu de démarrer
try { compacter(); } catch (e) { setTimeout(() => { throw e; }); }
}
