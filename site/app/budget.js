/* Bafi Finance – Mon budget (livraison 1).
 * Deux parcours sur les mêmes données :
 *   – mode SIMPLE (par défaut) : trois gros boutons « J'ai gagné », « J'ai dépensé », « Je garde », une phrase
 *     « Aujourd'hui vous pouvez dépenser … », le projet en image, le coffre en deux étages (sécurité puis projet) ;
 *   – mode COMPLET : mois, reste à vivre, trois enveloppes (besoins, envies, épargne), dernières opérations.
 * Démarrage en images (3 écrans) ; saisie en deux touches ou à la voix ; « Rien aujourd'hui » garde la série ;
 * retour sans reproche après une absence ; bilan de la semaine. Données privées (24-budget.sql, RLS).
 * app.js fournit window.BRVM_APP (budget, epargneResume, rappels, toast) et appelle BafiBudget.render(vue). */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nf = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 0 });
  const F = (n) => nf.format(Math.round(+n || 0)) + " F";
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const auj = () => iso(new Date());
  const ilya = (j) => { const d = new Date(); d.setDate(d.getDate() - j); return iso(d); };
  const ecoute = (k) => `<span class="ec-place" data-ecoute="${k}"></span>`;      // « Écouter · 1 min » si l'audio existe (ecoute.js)
  const ic = (d, c = "currentColor") => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="${c}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;

  // ------------------------------------------------------------------ catégories (pictogrammes) et enveloppes
  const P = {
    cloche: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20a2 2 0 0 0 4 0"/>',
    flamme: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-3 2-4 2-7 1 1 2 2 3 4"/>',
    nourriture: '<path d="M4 11h16l-1.5 8h-13z"/><path d="M8 11l4-6 4 6"/>',
    transport: '<rect x="3" y="8" width="18" height="9" rx="2"/><circle cx="7.5" cy="17" r="1.5"/><circle cx="16.5" cy="17" r="1.5"/>',
    logement: '<path d="M4 11l8-7 8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
    famille: '<circle cx="9" cy="8" r="3"/><circle cx="17" cy="9" r="2.5"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M15 14.5c3 0 6 2 6 5.5"/>',
    sante: '<path d="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z"/><path d="M12 9v5M9.5 11.5h5"/>',
    ecole: '<path d="M3 9l9-5 9 5-9 5z"/><path d="M7 11v5c3 2 7 2 10 0v-5"/>',
    ceremonie: '<path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2 8 12.7 4 8.8 9.5 8z"/>',
    factures: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    sorties: '<path d="M8 21h8M12 15v6M6 3h12l-1 7a5 5 0 0 1-10 0z"/>',
    habillement: '<path d="M8 3l4 3 4-3 4 4-3 3v11H7V10L4 7z"/>',
    abonnements: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18"/>',
    credit: '<rect x="2" y="6" width="20" height="13" rx="2"/><path d="M2 11h20M6 15h4"/>',
    autres: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
    salaire: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
    recette: '<path d="M4 7h16l-1 12H5z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
    transfert: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
    tabaski: '<ellipse cx="12" cy="13" rx="6" ry="4.5"/><path d="M8 10c-2-1-3-3-2-5M16 10c2-1 3-3 2-5M9 17v3M15 17v3"/>',
    commerce: '<path d="M4 10h16v10H4z"/><path d="M3 10l2-6h14l2 6"/><path d="M10 20v-5h4v5"/>',
    securite: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    coffre: '<rect x="3" y="4" width="18" height="15" rx="2.5"/><circle cx="12" cy="11.5" r="3.2"/><path d="M6.5 19v1.6M17.5 19v1.6"/>',
    sablier: '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>',
    deux: '<circle cx="8" cy="9" r="3"/><circle cx="16" cy="9" r="3"/><path d="M2 20c0-3 3-5 6-5s6 2 6 5M10 20c0-3 3-5 6-5s6 2 6 5"/>',
    cercle: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="4.5" r="2"/><circle cx="5.5" cy="16" r="2"/><circle cx="18.5" cy="16" r="2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    autre_rev: '<circle cx="12" cy="12" r="8"/><path d="M12 8v8M8 12h8"/>', moins: '<path d="M5 12h14"/>', micro: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    soleil: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    calendrier: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    semaine: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 14h2M11 14h2M15 14h2"/>',
  };
  const DEP = [  // [clé, libellé, enveloppe, mode simple ?]
    ["nourriture", "Nourriture", "besoins", 1], ["transport", "Transport", "besoins", 1], ["logement", "Logement", "besoins", 1],
    ["famille", "Famille", "besoins", 1], ["sante", "Santé", "besoins", 1], ["ecole", "École", "besoins", 1],
    ["ceremonie", "Fête, cérémonie", "envies", 1], ["factures", "Eau, électricité", "besoins", 0], ["sorties", "Sorties", "envies", 0],
    ["habillement", "Habits", "envies", 0], ["abonnements", "Abonnements", "envies", 0], ["credit", "Crédit", "besoins", 0], ["autres", "Autres", "envies", 1],
  ];
  // Catégories de dépense proposées partout (saisie, Bim Bim, import) : d'abord celles du budget, puis les autres.
  // « Abonnements » n'est caché que s'il n'est pas dans le budget et que l'on est en mode Simple.
  function catsDep(enTete) {
    const prevus = S.profil ? Object.keys(prevu(S.profil).depenses || {}) : [], complet = S.profil?.mode === "complet";
    const garde = (c) => prevus.includes(c[0]) || complet || c[0] !== "abonnements";
    const liste = [...DEP.filter((c) => prevus.includes(c[0])), ...DEP.filter((c) => !prevus.includes(c[0]) && garde(c))].map(([k, l]) => [k, l]);
    if (!enTete) return liste;
    const i = liste.findIndex((c) => c[0] === enTete), tete = i >= 0 ? liste[i] : (DEP.find((c) => c[0] === enTete) || []).slice(0, 2);
    return tete.length ? [tete, ...liste.filter((c) => c[0] !== enTete)] : liste;
  }
  const REV = [["salaire", "Salaire"], ["recette", "Recette du jour"], ["transfert", "Argent reçu"], ["autres", "Autres"]];
  const OBJ = [["ecole", "École"], ["tabaski", "Tabaski"], ["logement", "Maison"], ["commerce", "Commerce"], ["sante", "Santé"], ["securite", "Imprévus"], ["ceremonie", "Fête"]];
  const PROFILS = { equilibre: ["Équilibré", 50, 30, 20], batisseur: ["Bâtisseur", 50, 20, 30], fourmi: ["Fourmi", 40, 20, 40], serre: ["Serré", 60, 25, 15] };
  // Budget prévu : { depenses: {catégorie: montant}, revenus: {catégorie: montant} } ; l'ancien format plat est converti
  function prevu(p) {
    const ch = p?.charges || {};
    if (ch.depenses || ch.revenus) return { depenses: ch.depenses || {}, revenus: ch.revenus || {} };
    const dep = {}; for (const [k, v] of Object.entries(ch)) if (+v) dep[k === "loyer" ? "logement" : k] = +v;
    return { depenses: dep, revenus: {} };
  }
  const PRINCIPALES = ["logement", "nourriture", "transport", "famille"];
  const catDep = (k) => DEP.find((c) => c[0] === k) || DEP[DEP.length - 1];
  const libCat = (m) => (m.type === "revenu" ? (REV.find((r) => r[0] === m.categorie) || REV[3])[1] : catDep(m.categorie)[1]);

  // ------------------------------------------------------------------ état
  const S = { charge: false, enCours: false, profil: null, mv: [], etape: 1, brouillon: {}, absent: false, erreur: null, vue: null };
  const app = () => window.BRVM_APP;
  const rendre = () => app()?.render?.();
  async function charger() {
    if (S.enCours) return;
    S.enCours = true;
    try {
      const b = app().budget;
      S.profil = await b.profil();
      S.mv = (await b.mouvements(ilya(essentiel() ? 372 : 100))) || [];
      try { S.projets = (await b.projets?.()) || []; S.projetsOk = true; } catch (e) { S.projets = []; S.projetsOk = false; }   // 25-livraison3.sql
      S.erreur = null;
    } catch (e) {
      S.erreur = /budget_|relation|does not exist|42P01/i.test(String(e?.message || e)) ? "installer" : String(e?.message || e);
    }
    S.charge = true; S.enCours = false;
    if (["budget", "objectifs", "avenir", "aujourdhui", ""].includes(location.hash.slice(1))) rendre();
  }

  // ------------------------------------------------------------------ calculs
  function calculs() {
    const p = S.profil || {}, parts = PROFILS[p.profil] || PROFILS.equilibre;
    const jour = p.rythme === "jour";
    const dm = new Date(); dm.setDate(1); dm.setMonth(dm.getMonth() + (S.decal || 0));
    const d0 = iso(dm).slice(0, 8) + "01", fm = new Date(dm.getFullYear(), dm.getMonth() + 1, 0), d1 = iso(fm);
    const mois = S.mv.filter((m) => m.date >= d0 && m.date <= d1);
    const somme = (l, t) => l.filter((m) => m.type === t).reduce((a, m) => a + (+m.montant || 0), 0);
    const revMois = somme(mois, "revenu"), depMois = somme(mois, "depense");
    const fin = new Date(); fin.setMonth(fin.getMonth() + 1, 0);
    const joursRest = (S.decal || 0) ? 0 : fin.getDate() - new Date().getDate() + 1;
    const revRef = jour ? Math.max(revMois, 0) : Math.max(+p.revenu || 0, revMois);
    const revMensuelPrevu = jour ? (+p.revenu || 0) * 26 : Math.max(+p.revenu || 0, revMois);
    const part = (i) => parts[i] / 100;
    const reste = revRef * (1 - part(3)) - depMois;
    // Montant du jour : fixé le matin (ce qui restait avant aujourd'hui ÷ jours restants), puis on retire ce qui est dépensé aujourd'hui.
    // Le lendemain, le compteur repart : ce qui a été dépensé en plus ou en moins se répartit sur les jours suivants.
    const depAuj = (S.decal || 0) ? 0 : mois.filter((m) => m.type === "depense" && m.date === auj()).reduce((a, m) => a + (+m.montant || 0), 0);
    const resteMatin = reste + depAuj;
    const allocJour = (S.decal || 0) ? 0 : jour ? Math.max(0, Math.min(resteMatin, (+p.revenu || 0) * (1 - part(3)))) : Math.max(0, resteMatin) / Math.max(joursRest, 1);
    const duJour = Math.max(0, allocJour - depAuj), depasseJour = Math.max(0, depAuj - allocJour);
    const env = { besoins: 0, envies: 0 };
    for (const m of mois.filter((x) => x.type === "depense")) env[m.enveloppe || catDep(m.categorie)[2]] += +m.montant || 0;
    const ep = app().epargneResume?.() || null;
    const garde = ep ? ep.mv.filter((m) => m.type === "VERSEMENT" && m.date >= d0).reduce((a, m) => a + (+m.montant || 0), 0) : 0;
    const pv = prevu(p);
    const fixes = Object.entries(pv.depenses).filter(([k]) => catDep(k)[2] === "besoins").reduce((a, [, x]) => a + (+x || 0), 0);
    const securiteObj = Math.round((fixes > 0 ? fixes : revMensuelPrevu * part(1)) * (jour ? 6 : 3));
    const solde = ep?.solde || 0;
    const securite = Math.min(solde, securiteObj), projet = Math.max(0, solde - securiteObj);
    const liste = (S.projets && S.projets.length) ? S.projets.filter((x) => !x.realise_le) : (p.objectif_nom ? [{ id: "profil", nom: p.objectif_nom, icone: p.objectif_icone, montant: p.objectif_montant, date_cible: p.objectif_date }] : []);
    let resteP = projet;
    const projets = liste.map((x) => { const g = x.montant ? Math.min(resteP, +x.montant) : resteP; resteP = Math.max(0, resteP - g); return { ...x, garde: g }; });
    // série : jours notés d'affilée (mouvement ou « rien aujourd'hui »), jusqu'à aujourd'hui ou hier
    const jours = new Set(S.mv.map((m) => m.date));
    let serie = 0;
    for (let j = jours.has(auj()) ? 0 : 1; j < 70 && jours.has(ilya(j)); j++) serie++;
    const notéAujourdhui = jours.has(auj());
    const derniere = S.mv.reduce((a, m) => (m.date > a ? m.date : a), "");
    const sem = (de, a) => S.mv.filter((m) => m.date > ilya(a) && m.date <= ilya(de));
    const s1 = sem(0, 7), s0 = sem(7, 14);
    const gardeSem = ep ? ep.mv.filter((m) => m.type === "VERSEMENT" && m.date > ilya(7)).reduce((a, m) => a + (+m.montant || 0), 0) : 0;
    const recAuj = S.mv.filter((m) => m.date === auj() && m.type === "revenu").reduce((a, m) => a + (+m.montant || 0), 0);
    // revenu de base prudent (revenu journalier) : le quart le plus faible des jours de recette des 60 derniers jours
    const parJour = {}; for (const m of S.mv) if (m.type === "revenu" && m.date >= ilya(60)) parJour[m.date] = (parJour[m.date] || 0) + (+m.montant || 0);
    const vals = Object.values(parJour).sort((a, b) => a - b), basePrudente = vals.length >= 8 ? vals[Math.floor(vals.length / 4)] * 26 : null;
    const abonnements = (() => { const vus = new Map(); for (const m of S.mv) if (m.recurrent && m.type === "depense") vus.set(m.categorie + "|" + m.montant, m); return [...vus.values()]; })();
    const pl = ep?.plan, planMensuel = pl?.montant ? Math.round(+pl.montant * ({ quotidien: 30.4, hebdo: 4.33, mensuel: 1 })[pl.rythme] || 0) : 0;
    const depParCat = {}; for (const m of mois) if (m.type === "depense") depParCat[m.categorie] = (depParCat[m.categorie] || 0) + (+m.montant || 0);
    const bourse = Math.max(0, resteP);                       // 3e poche : ce qui dépasse la sécurité et les projets attend d'aller à la SGI
    const envoyeSgi = ep?.envoye ?? (ep?.mv || []).filter((m) => m.type === "TRANSFERT").reduce((x, m) => x + (+m.montant || 0), 0);
    return { p, pv, depParCat, projets, fixes, bourse, envoyeSgi, parts, jour, revMois, depMois, recAuj, planMensuel, plan: pl || null, basePrudente, abonnements, moisLib: dm.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }), d0, d1, revRef, reste, duJour, allocJour, depAuj, depasseJour, env, garde, part, securiteObj, securite, projet, solde, serie, notéAujourdhui,
             derniere, joursRest, epargneCible: planMensuel || revRef * part(3), epargneBudget: revRef * part(3),
             semaine: { dep: somme(s1, "depense"), depAvant: somme(s0, "depense"), garde: gardeSem, jours: new Set(s1.map((m) => m.date)).size } };
  }

  // ------------------------------------------------------------------ Mon avenir : âge d'indépendance financière (en francs d'aujourd'hui)
  // Hypothèses affichées et modifiables : rendement annuel par profil, inflation UEMOA ; on vit de son patrimoine quand
  // 4 % de celui-ci par an couvrent les dépenses. Simulation, pas une promesse.
  const HYP = { prudent: ["Prudent", 0.05], equilibre: ["Équilibré", 0.07], dynamique: ["Dynamique", 0.09] }, INFLATION = 0.025, RETRAIT = 0.04;
  const hypProfil = () => { const k = app()?.profilInvestisseur?.(); return HYP[k] ? k : "equilibre"; };
  const hypAvenir = () => S.avenirHyp || hypProfil();                 // choisi ici, sinon le profil d'investisseur
  function trajectoire(age, patrimoine, parMois, depensesMois, rendement, departDans = 0) {
    const reel = (1 + rendement) / (1 + INFLATION) - 1, rm = Math.pow(1 + reel, 1 / 12) - 1, besoin = depensesMois * 12 / RETRAIT;
    let k = patrimoine, ageLib = null; const points = [];
    for (let m = 0; m <= Math.max(1, 90 - age) * 12; m++) {
      if (m % 12 === 0) points.push(k);
      if (ageLib === null && k >= besoin && k > 0) ageLib = Math.ceil(age + m / 12);
      k = k * (1 + rm) + (m >= departDans * 12 ? parMois : 0);
    }
    return { ageLib, points, besoin };
  }
  function avenir(c, x = {}) {
    const age = +(x.age ?? S.avenirAge ?? c.p.age) || 0;
    if (!age) return null;
    const pl = app().placements?.(), patrimoine = (x.patrimoine ?? S.avenirPat ?? (c.solde + (pl?.valeur || 0))) || 0;
    const parMois = x.parMois ?? S.avenirPm ?? Math.round(c.epargneCible);
    const dep = x.depenses ?? S.avenirDep ?? Math.max(1, Math.round(c.revRef - c.epargneCible) || (c.fixes || 1));
    const h = HYP[x.hyp || hypAvenir()][1];
    const place = trajectoire(age, patrimoine, parMois, dep, h), dort = trajectoire(age, patrimoine, parMois, dep, 0);
    const retard = trajectoire(age, patrimoine, parMois, dep, h, 10);
    const sansMois = trajectoire(age, Math.max(0, patrimoine - c.garde), parMois, dep, h);
    return { age, patrimoine, parMois, dep, h, agePlace: place.ageLib, ageDort: dort.ageLib, ageRetard: retard.ageLib, place, dort,
             moisGagnes: place.ageLib && sansMois.ageLib ? Math.max(0, Math.round((sansMois.ageLib - place.ageLib) * 12)) : 0 };
  }
  function courbe(a) {
    const n = Math.min(a.place.points.length, 50), max = Math.max(a.place.besoin * 1.15, ...a.place.points.slice(0, n));
    const X = (i) => 24 + (i / Math.max(1, n - 1)) * 290, Y = (v) => 150 - Math.min(1, v / max) * 135;
    const trace = (pts) => pts.slice(0, n).map((v, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(" ");
    return `<svg viewBox="0 0 320 172" class="bu-courbe" role="img" aria-label="Courbe du patrimoine : argent placé, argent qui dort, et le montant qui permet de vivre de son patrimoine">
      <line x1="24" y1="150" x2="314" y2="150" class="ax"/><line x1="24" y1="${Y(a.place.besoin).toFixed(1)}" x2="314" y2="${Y(a.place.besoin).toFixed(1)}" class="besoin"/>
      <path d="${trace(a.dort.points)}" class="dort"/><path d="${trace(a.place.points)}" class="place"/>
      ${a.agePlace && a.agePlace - a.age < n ? `<line x1="${X(a.agePlace - a.age).toFixed(1)}" y1="${Y(a.place.besoin).toFixed(1)}" x2="${X(a.agePlace - a.age).toFixed(1)}" y2="150" class="repere"/>
      <circle cx="${X(a.agePlace - a.age).toFixed(1)}" cy="${Y(a.place.besoin).toFixed(1)}" r="4.5" class="libre"/>
      <text x="${Math.max(70, X(a.agePlace - a.age) - 8).toFixed(1)}" y="${(Y(a.place.besoin) - 7).toFixed(1)}" text-anchor="end" class="libre-t">libre à ${a.agePlace} ans</text>` : ""}
      <text x="24" y="168">${a.age} ans</text><text x="314" y="168" text-anchor="end">${a.age + n - 1} ans</text></svg>`;
  }
  // Mon avenir : quatre chiffres (âge, je garde, je dépense, j'ai déjà) — montants au jour, à la semaine, au mois ou à l'année —
  // et le résultat se recalcule à chaque frappe : âge de liberté, montant qu'il faut, ce qu'on aura dans 10 à 40 ans.
  const FREQ = { jour: ["par jour", 30.4], semaine: ["par semaine", 4.33], mois: ["par mois", 1], an: ["par an", 1 / 12] };
  const parMoisDe = (m, f) => Math.round((+m || 0) * FREQ[f || "mois"][1]);
  function renderAvenir(v) {
    S.vue = v; S.decal = 0;
    if (!S.charge) { v.innerHTML = `<h1 id="h-av">Mon avenir</h1><p class="muted">Chargement…</p>`; charger(); return; }
    if (!S.profil) { v.innerHTML = `<h1 id="h-av">Mon avenir</h1><div class="notice">Commencez par votre budget : votre avenir se calcule à partir de lui.<p><a class="btn primary" href="#budget">Commencer mon budget</a></p></div>`; return; }
    const c = calculs(), pl = app().placements?.(), hyp = hypAvenir();
    const pmF = S.avenirPmF || "mois", depF = S.avenirDepF || "mois";
    const pm0 = S.avenirPmBrut ?? Math.round(c.epargneCible), dep0 = S.avenirDepBrut ?? Math.max(0, Math.round(c.revRef - c.epargneCible));
    const freq = (nom, cur) => `<div class="bu-freq" role="radiogroup" aria-label="Rythme">${Object.entries(FREQ).map(([k, [l]]) =>
      `<button type="button" role="radio" aria-checked="${cur === k}" data-bu="${nom}" data-v="${k}">${l.replace("par ", "")}</button>`).join("")}</div>`;
    const age0 = S.avenirAge || c.p.age || "", pat0 = S.avenirPat ?? (c.solde + (pl?.valeur || 0));
    const ouvert = !!S.avenirEdit || !age0, unite = (f) => FREQ[f][0].replace("par ", "");
    v.innerHTML = `<h1 id="h-av">Mon avenir</h1>
      <div id="av-hero" aria-live="polite"></div>
      <section class="card bu-av-resume"${ouvert ? " hidden" : ""}>
        <div class="bu-ligne"><span class="muted">Mon âge</span><b class="num">${esc(age0)} ans</b></div>
        <div class="bu-ligne"><span class="muted">Je garde</span><b class="num">${F(pm0)} / ${unite(pmF)}</b></div>
        <div class="bu-ligne"><span class="muted">Je dépense</span><b class="num">${F(dep0)} / ${unite(depF)}</b></div>
        <div class="bu-ligne"><span class="muted">J'ai déjà</span><b class="num">${F(pat0)}</b></div>
        <div class="bu-av-pied"><span class="small muted">Repris de mon budget, coffre et placements</span><button type="button" class="btn small" data-bu="av-modif" aria-expanded="false">Modifier</button></div>
      </section>
      <section class="card bu-av-saisie"${ouvert ? "" : " hidden"}>
        <label class="bu-champ">Mon âge<input id="av-age" inputmode="numeric" placeholder="ex. 32" value="${esc(age0)}"></label>
        <div class="bu-av-l"><label class="bu-champ">Je garde<input id="av-pm" inputmode="numeric" value="${nf.format(pm0)}"></label>${freq("av-pmf", pmF)}</div>
        <div class="bu-av-l"><label class="bu-champ">Je dépense<input id="av-dep" inputmode="numeric" value="${nf.format(dep0)}"></label>${freq("av-depf", depF)}</div>
        <label class="bu-champ">J'ai déjà<input id="av-pat" inputmode="numeric" value="${nf.format(pat0)}"></label>
        <p class="small muted">Repris de votre budget, de votre coffre et de vos placements : changez-les librement, le résultat suit.</p>
        <button type="button" class="btn small bu-av-fini" data-bu="av-fini"${age0 ? "" : " hidden"}>Terminé</button>
      </section>
      <div class="bu-av-hyp"><span class="small muted" id="av-hyp-t">Rendement supposé${S.avenirHyp ? "" : ` · selon mon profil d'investisseur${app()?.profilInvestisseurFait?.() ? "" : " (par défaut)"}`}</span>
        <div class="bu-seg" role="radiogroup" aria-labelledby="av-hyp-t">${Object.entries(HYP).map(([k, [l, r]]) => `<button type="button" role="radio" aria-checked="${hyp === k}" data-bu="hyp" data-v="${k}">${l}<small>${Math.round(r * 100)} %</small></button>`).join("")}</div></div>
      <div id="av-res"></div>
      <a class="btn primary bu-av-sim" href="#portefeuille" data-bu="investir">Je veux investir ›</a>${ecoute("sgi")}
      <p class="small muted">Simulation, pas une promesse : rendement annuel supposé ${Math.round(HYP[hyp][1] * 100)} % (${HYP[hyp][0]}), inflation de ${(INFLATION * 100).toLocaleString("fr-FR")} % par an déduite ;
        on considère qu'on peut vivre de son patrimoine quand 4 % par an couvrent les dépenses. Les performances passées ne préjugent pas des performances futures.</p>`;
    const maj = () => {
      const n = (id) => lireNombre($(id, v)?.value);
      const age = Math.min(90, n("#av-age")); S.avenirAge = age || null;
      S.avenirPmBrut = n("#av-pm"); S.avenirDepBrut = n("#av-dep"); S.avenirPat = n("#av-pat");
      S.avenirPm = parMoisDe(S.avenirPmBrut, S.avenirPmF); S.avenirDep = Math.max(1, parMoisDe(S.avenirDepBrut, S.avenirDepF));
      const res = $("#av-res", v), hero = $("#av-hero", v);
      const fini = $(".bu-av-fini", v); if (fini) fini.hidden = !age;
      if (!age) { hero.innerHTML = ""; res.innerHTML = `<p class="small muted">Indiquez votre âge : le résultat s'affiche aussitôt.</p>`; return; }
      const a = avenir(c, { age, parMois: S.avenirPm, depenses: S.avenirDep, patrimoine: S.avenirPat });
      const horizons = [10, 20, 30, 40].filter((h) => age + h <= 90);
      hero.innerHTML = `<section class="bu-phrase large"><span class="small">Mon âge de liberté estimé</span><b>${a.agePlace ? a.agePlace + " ans" : "au-delà de 90 ans"}</b>
          <span class="small">si votre épargne est placée (${HYP[hyp][0]}). Laissée à dormir : ${a.ageDort ? a.ageDort + " ans" : "jamais"}.</span></section>`;
      res.innerHTML = `<section class="card"><div class="bu-ligne"><b>Ce qu'il me faut</b><b class="bu-besoin">${F(a.place.besoin)}</b></div>
          <p class="small muted">Le patrimoine qui permet de payer ${F(S.avenirDep)} de dépenses par mois sans travailler (4 % par an). C'est la ligne en pointillés.</p></section>
        <section class="card"><h2 class="bu-h2">Deux chemins</h2>${courbe(a)}
          <div class="bu-legende small"><span><i class="place"></i>Argent placé</span><span><i class="dort"></i>Argent qui dort <button type="button" class="bu-q-aide" data-bu="av-dort" aria-label="Qu'est-ce que l'argent qui dort ?">?</button></span><span><i class="besoin"></i>Ce qu'il me faut</span></div>
          <details class="bu-def"><summary>Qu'est-ce que l'argent qui dort ?</summary><p class="small">C'est l'argent gardé sans être placé : sous le matelas, sur un compte courant, en mobile money ou dans une tontine. Il ne rapporte rien et, avec la hausse des prix (environ 2,5 % par an), il achète un peu moins chaque année. L'argent placé, lui, travaille : il peut rapporter des dividendes et des intérêts.</p></details></section>
        <section class="card"><h2 class="bu-h2">Ce que j'aurai</h2>
          <ul class="bu-hor-l">${horizons.map((h) => `<li><span>Dans ${h} ans<small class="muted">à ${age + h} ans</small></span>
            <span class="num"><b>${F(a.place.points[h] || 0)}</b><small class="muted">qui dort : ${F(a.dort.points[h] || 0)}</small></span></li>`).join("")}</ul>
          <p class="small muted">En francs d'aujourd'hui, avec ${F(S.avenirPm)} gardés par mois. Vous aurez versé ${F(S.avenirPm * 12 * (horizons[1] || horizons[0] || 10))} en ${horizons[1] || horizons[0] || 10} ans : le reste, c'est votre argent qui l'a fait grandir.</p></section>
        ${a.moisGagnes ? `<section class="card"><b>${a.moisGagnes} mois gagnés</b><p class="small">grâce à ce que vous avez gardé ce mois-ci.</p></section>` : ""}
        <section class="card"><h2 class="bu-h2">Le prix d'attendre</h2>${a.agePlace && a.ageRetard ? `<div class="bu-attente">
          <div class="maint"><span class="small muted">Je commence maintenant</span><b>libre à ${a.agePlace} ans</b></div>
          <div><span class="small muted">Je commence dans 10 ans</span><b>libre à ${a.ageRetard} ans</b></div></div>
          <p class="small">Attendre 10 ans coûte ${a.ageRetard - a.agePlace} an${a.ageRetard - a.agePlace > 1 ? "s" : ""} de liberté : chaque année d'avance fait travailler votre argent plus longtemps.</p>`
          : `<p class="small">Commencer tôt compte plus que le montant : chaque année d'avance fait travailler votre argent plus longtemps.</p>`}</section>`;
    };
    let t = null;
    v.querySelectorAll("#av-age, #av-pm, #av-dep, #av-pat").forEach((i) => i.addEventListener("input", () => {
      if (i.id !== "av-age") { const x = lireNombre(i.value); i.value = x ? nf.format(x) : ""; }
      clearTimeout(t); t = setTimeout(maj, 250);
      if (i.id === "av-age") { clearTimeout(S.tAge); S.tAge = setTimeout(() => { const age = Math.min(90, lireNombre(i.value)); if (age && age !== +S.profil.age) { S.profil.age = age; app().budget.sauverProfil({ ...S.profil, age }).catch(() => {}); } }, 1200); }
    }));
    maj();
  }


  // ------------------------------------------------------------------ démarrage en images (3 écrans)
  function demarrage() {
    const b = S.brouillon, e = S.etape;
    const barre = `<div class="bu-etapes" aria-label="Étape ${e} sur 3">${[1, 2, 3].map((i) => `<span class="${i <= e ? "on" : ""}"></span>`).join("")}</div>`;
    if (e === 1) return `${barre}<h2 class="bu-q">Comment gagnez-vous votre argent ?</h2>
      <div class="bu-choix2">
        <button type="button" class="bu-gros" data-bu="rythme" data-v="jour" aria-pressed="${b.rythme === "jour"}"><span class="bu-tuile amb">${ic(P.soleil)}</span>Chaque jour<small>le montant change</small></button>
        <button type="button" class="bu-gros" data-bu="rythme" data-v="mois" aria-pressed="${b.rythme === "mois"}"><span class="bu-tuile">${ic(P.calendrier)}</span>Chaque mois<small>un salaire</small></button>
      </div>`;
    if (e === 2) return `${barre}<h2 class="bu-q">Combien gagnez-vous ${b.rythme === "jour" ? "par jour" : "par mois"}, à peu près ?</h2>
      <label class="bu-montant"><span class="sr-only">Montant</span><input id="bu-rev" inputmode="numeric" autocomplete="off" placeholder="0" value="${b.revenu ? nf.format(b.revenu) : ""}"><span>F</span></label>
      <div class="bu-puces">${(b.rythme === "jour" ? [3000, 5000, 10000, 20000] : [100000, 200000, 400000, 800000]).map((v) => `<button type="button" class="bu-puce" data-bu="rev-puce" data-v="${v}">${nf.format(v)}</button>`).join("")}</div>
      ${b.rythme === "mois" ? `<p class="bu-q2">Quel jour êtes-vous payé ?</p><div class="bu-puces">${[1, 5, 10, 15, 25, 28, 30].map((j) => `<button type="button" class="bu-puce" data-bu="paie" data-v="${j}" aria-pressed="${b.jour_paie === j}">${j === 30 ? "Fin du mois" : "Le " + j}</button>`).join("")}</div>` : ""}
      <button type="button" class="btn primary bu-suite" data-bu="suite2">Continuer</button>`;
    return `${barre}<h2 class="bu-q">Pour quoi voulez-vous garder de l'argent ?</h2>
      <div class="bu-grille">${OBJ.map(([k, l]) => `<button type="button" class="bu-cat" data-bu="obj" data-v="${k}" aria-pressed="${b.objectif_icone === k}"><span class="bu-tuile ${b.objectif_icone === k ? "" : "clair"}">${ic(P[k])}</span>${l}</button>`).join("")}</div>
      ${b.objectif_icone ? `<label class="bu-champ">Son nom <small>(facultatif)</small><input id="bu-obj-n" maxlength="60" placeholder="${esc((OBJ.find((o) => o[0] === b.objectif_icone) || ["", "Mon projet"])[1])}" value="${esc(b.objectif_nom || "")}"></label>` : ""}
      <div class="bu-2col">
        <label class="bu-champ">Combien ? <small>(facultatif)</small><input id="bu-obj-m" inputmode="numeric" placeholder="ex. 300 000" value="${b.objectif_montant ? nf.format(b.objectif_montant) : ""}"></label>
        <label class="bu-champ">Pour quand ? <small>(facultatif)</small><input id="bu-obj-d" type="month" value="${esc(b.objectif_date || "")}"></label>
      </div>
      <p class="small bu-effort" id="bu-effort" aria-live="polite"></p>
      <p class="bu-q2">À quelle heure, le soir, voulez-vous votre petit rappel ?</p>
      <div class="bu-puces">${[["19:30", "19 h 30"], ["20:00", "20 h"], ["21:00", "21 h"], ["22:00", "22 h"]].map(([h, l]) => `<button type="button" class="bu-puce" data-bu="heure" data-v="${h}" aria-pressed="${(b.heure || "20:00") === h}">${l}</button>`).join("")}</div>
      ${blocNotif(b)}
      <button type="button" class="btn primary bu-suite" data-bu="terminer"${b.objectif_icone ? "" : " disabled"}>C'est parti</button>
      <p class="small muted bu-note">Vous pourrez tout changer plus tard. Vos chiffres restent privés.</p>`;
  }
  // rappel par notification (gratuit) : proposé à la fin du démarrage, coché par défaut quand l'appareil le permet
  function blocNotif(b) {
    const R = window.BafiRappels, e = R?.etatAppareil?.() || "impossible";
    const bilan = `<p class="small muted center bu-bilan">Chaque dimanche, votre <b>bilan de la semaine</b> vous attend dans l'application.</p>`;
    if (R?.active?.()) return `<p class="small center bu-notif-ok">✓ Notification déjà activée sur cet appareil.</p>${bilan}`;
    if (e === "ok") return `<label class="bu-notif"><span class="bu-tuile">${ic(P.cloche)}</span><span><b>Notification sur ce téléphone</b><small>Gratuit. Un seul rappel par soir.</small></span>
        <input type="checkbox" id="bu-notif"${b.notif !== false ? " checked" : ""}></label>${bilan}`;
    if (e === "ios") return `<p class="small muted center">Sur iPhone : ajoutez d'abord Bafi Finance à l'écran d'accueil (<b>Partager</b> › <b>Sur l'écran d'accueil</b>), puis activez la notification dans Profil › Mes rappels.</p>${bilan}`;
    return bilan;
  }
  document.addEventListener("change", (ev) => { if (ev.target.id === "bu-notif") S.brouillon.notif = ev.target.checked; });
  // ouvre la fenêtre « Je garde » du coffre, montant prérempli
  function garder(montant) {
    const b = document.createElement("button"); b.type = "button"; b.dataset.coffre = "verser"; b.hidden = true;
    document.body.appendChild(b); b.click(); b.remove();
    if (montant > 0) setTimeout(() => { const i = document.querySelector("#f-coffre [name=montant]"); if (i) { i.value = Math.round(montant); i.dispatchEvent(new Event("input", { bubbles: true })); } }, 60);
  }
  // « à ce rythme, atteint en juillet » : d'après ce qu'on garde chaque mois (étages dans l'ordre : sécurité puis projet)
  function quand(reste, parMois) {
    if (!(reste > 0)) return "atteint ✓";
    if (!(parMois > 0)) return "";
    const n = Math.ceil(reste / parMois), d = new Date(); d.setMonth(d.getMonth() + n);
    return `à ce rythme, atteint en ${d.toLocaleDateString("fr-FR", { month: "long", year: n > 10 ? "numeric" : undefined })}`;
  }
  const essentiel = () => app().acces?.(1) !== false;                   // Essentiel ou Investisseur (essai compris)
  const MOIS_MAX = () => (essentiel() ? 11 : 2);                       // mois en arrière consultables
  const verrouBu = (t) => `<div class="bu-verrou"><span aria-hidden="true">🔒</span><span>${t}</span>
    <button type="button" class="btn small" data-bu="formules">Voir la formule Essentiel</button></div>`;
  const lireNombre = (v) => +String(v || "").replace(/[^\d]/g, "") || 0;
  async function terminerDemarrage() {
    const b = S.brouillon;
    // la demande d'autorisation doit partir tout de suite, pendant le geste de l'utilisateur (sinon le téléphone la bloque)
    const notif = $("#bu-notif")?.checked ? window.BafiRappels?.activerPush?.({ heure: b.heure || "20:00", discret: true }).catch(() => false) : null;
    b.objectif_montant = lireNombre($("#bu-obj-m")?.value) || null;
    const lib = $("#bu-obj-n")?.value.trim() || (OBJ.find((o) => o[0] === b.objectif_icone) || ["", "Mon projet"])[1];
    const profil = { mode: "simple", rythme: b.rythme || "mois", revenu: b.revenu || 0, profil: "equilibre", jour_paie: b.rythme === "mois" ? (b.jour_paie || null) : null,
                     objectif_nom: $("#bu-obj-n")?.value.trim() || (b.objectif_icone === "securite" ? "Mes imprévus" : lib === "École" ? "L'école" : lib),
                     objectif_icone: b.objectif_icone, objectif_montant: b.objectif_montant, objectif_date: $("#bu-obj-d")?.value ? $("#bu-obj-d").value + "-01" : null };
    try { await app().budget.sauverProfil(profil); S.profil = { ...(S.profil || {}), ...profil };
          if (!notif) app().sauverRappels?.({ heure: b.heure || "20:00", epargne: true })?.catch?.(() => {});
          if (b.objectif_icone) try { const x = await app().budget.ajouterProjet?.({ nom: profil.objectif_nom, icone: b.objectif_icone, montant: profil.objectif_montant, date_cible: profil.objectif_date, ordre: 0 }); if (x) S.projets = [x]; } catch (e) { /* table non installée : le projet du profil sert */ } }
    catch (e) { app().toast("Enregistrement impossible : " + (e.message || e)); return; }
    const e = (S.profil.revenu || 0) * (S.profil.rythme === "jour" ? 0.2 : 0.2);
    const notifOk = notif ? await notif : false;
    app().toast("Votre budget est prêt.", { detail: `Vous pourriez garder environ ${F(e)} ${S.profil.rythme === "jour" ? "par jour" : "par mois"}.`
      + (notifOk ? ` Rappel par notification à ${String(b.heure || "20:00").replace(":", " h ").replace(/ 00$/, "")}.` : "") });
    rendre();
  }

  // ------------------------------------------------------------------ écrans
  const jauge = (v, max, cls = "") => `<div class="bu-jauge ${cls}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${max ? Math.round(Math.min(100, 100 * v / max)) : 0}"><i style="width:${max ? Math.min(100, 100 * v / max).toFixed(1) : 0}%"></i></div>`;
  function blocRetour(c) {
    if (!c.derniere || c.derniere >= ilya(3) || S.retourVu) return "";
    return `<section class="card bu-retour"><span class="bu-tuile amb">${ic(P.sante)}</span>
      <div><b>Content de vous revoir${app().profil?.()?.prenom ? ", " + esc(app().profil().prenom) : ""}</b>
        <p class="small">On reprend à partir d'aujourd'hui, sans rien rattraper. ${c.p.objectif_nom ? `Votre projet « ${esc(c.p.objectif_nom)} » vous attend : ${F(c.solde)} déjà gardés.` : ""}</p>
        <div class="bu-retour-b"><button type="button" class="btn primary small" data-bu="reprendre">Reprendre aujourd'hui</button>
          <button type="button" class="btn small" data-bu="saisir" data-v="depense">Noter mes derniers jours</button></div>
        <p class="small"><a href="#profil">Trop de rappels ? Régler mes rappels</a></p></div></section>`;
  }
  function blocSemaine(c) {
    const s = c.semaine, diff = s.depAvant ? Math.round(100 * (s.dep - s.depAvant) / s.depAvant) : null;
    return `<details class="card bu-sem"${new Date().getDay() === 0 ? " open" : ""}><summary><span class="bu-tuile">${ic(P.semaine, "#fff")}</span><b>Ma semaine</b></summary>
      <ul class="bu-sem-l">
        <li><span class="bu-tuile amb petit">${ic(P.coffre)}</span><span>Gardé</span><b>${F(s.garde)}</b></li>
        <li><span class="bu-tuile petit">${ic(P.moins, "#fff")}</span><span>Dépensé${diff !== null ? ` <small class="${diff <= 0 ? "good" : "bad"}">${diff <= 0 ? "" : "+"}${diff} %</small>` : ""}</span><b>${F(s.dep)}</b></li>
        <li><span class="bu-tuile clair petit">${ic(P.calendrier)}</span><span>Jours notés</span><b>${s.jours} / 7</b></li>
        <li><span class="bu-tuile amb petit">${ic(P.securite)}</span><span>Sécurité</span><b>${c.securiteObj ? (c.securite / (c.securiteObj / (c.jour ? 6 : 3))).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) : 0} mois couverts</b></li>
        <li><span class="bu-tuile clair petit">${ic(P.ceremonie)}</span><span>Plaisirs du mois</span><b class="${c.env.envies <= c.revRef * c.part(2) ? "good" : "bad"}">${c.env.envies <= c.revRef * c.part(2) ? "dans le budget ✓" : "au-dessus du budget"}</b></li>
      </ul>${c.serie >= 7 ? `<p class="small">Vous êtes un épargnant régulier : ${c.serie} jours d'affilée.</p>` : ""}
      <p class="small"><a href="#budget" data-bu="voir-budget">Voir mon budget du mois</a></p></details>`;
  }
  // Bascule « Simple / Détaillé » : visible en haut de l'accueil et du budget ; on touche ou on fait glisser le curseur
  const bascule = () => { const det = S.profil?.mode === "complet";
    return `<div class="bu-bascule" role="radiogroup" aria-label="Affichage : glissez ou touchez">
      <span class="bu-fl g" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></span>
      <button type="button" role="radio" aria-checked="${!det}" data-bu="mode" data-v="simple">Simple</button>
      <button type="button" role="radio" aria-checked="${det}" data-bu="mode" data-v="complet">Détaillé</button>
      <span class="bu-fl d" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg></span>
      <span class="bu-curseur${det ? " droite" : ""}" aria-hidden="true"></span></div>`; };
  // Accueil unique du mode simple (onglet Aujourd'hui) : l'essentiel, dans l'ordre du parcours
  // Sous la grosse somme : ce qui était prévu pour la journée et ce qui est déjà parti
  const ligneJour = (c) => !c.depAuj ? "" : c.depasseJour
    ? `<span class="small bu-jour-l depasse">Dépassé de ${F(c.depasseJour)} aujourd'hui (prévu ${F(c.allocJour)}). Demain, le montant sera recalculé.</span>`
    : `<span class="small bu-jour-l">Prévu aujourd'hui ${F(c.allocJour)} · déjà dépensé ${F(c.depAuj)}</span>`;
  function vueAccueil(c) {
    return `<div class="bu-acc"><div class="bu-col">${bascule()}${blocRetour(c)}
      ${c.jour && !c.revMois ? `<section class="bu-phrase"><span class="small">Bienvenue</span><b style="font-size:1.35rem">Notez votre recette du jour</b>
          <span class="small">Touchez « J'ai gagné » : vous verrez ce que vous pouvez dépenser.</span></section>`
      : `<section class="bu-phrase"><span class="small">Aujourd'hui, vous pouvez dépenser</span><b data-count>${F(c.duJour)}</b>${ligneJour(c)}
        <a href="#budget" class="bu-phrase-l" data-bu="voir-budget">Mon budget ›</a>
        ${c.serie ? `<span class="small bu-serie">${ic(P.flamme)} ${c.serie} jour${c.serie > 1 ? "s" : ""} d'affilée</span>` : ""}</section>`}
      ${ecoute("jour")}${troisBoutons()}${blocSoir(c)}${blocEtape3(c)}${blocCreerBudget(c)}${blocPaie(c)}${blocRecette(c)}
      ${blocRecurrents()}</div>
      <div class="bu-col"><h2 class="bu-resume-t">Mon résumé</h2>
        <section class="card bu-resume">${ligneCoffre(c)}${blocPlacements()}${blocAvenir(c)}</section>
        ${blocCercle()}${blocSemaine(c)}</div></div>`;
  }
  function vueAccueilDetaille(c) {
    const env = (nom, v, max, cls) => `<div class="bu-env mini"><div class="bu-ligne small"><span>${nom}</span><span>${F(v)} / ${F(max)}</span></div>${jauge(v, max, cls)}</div>`;
    return `<div class="bu-acc"><div class="bu-col">${bascule()}${blocRetour(c)}
      <section class="bu-phrase large"><span class="small">Aujourd'hui, vous pouvez dépenser</span><b data-count>${F(c.duJour)}</b>${ligneJour(c)}
        <span class="small">Reste à vivre du mois : ${F(Math.max(0, c.reste))} · gagné ${F(c.revMois)} · dépensé ${F(c.depMois)}</span>
        ${c.serie ? `<span class="small bu-serie">${ic(P.flamme)} ${c.serie} jour${c.serie > 1 ? "s" : ""} d'affilée</span>` : ""}</section>
      <section class="card"><div class="bu-ligne"><h2 class="bu-h2">Mes enveloppes</h2><a href="#budget" class="small">Mon budget</a></div>
        ${env("Besoins", c.env.besoins, c.revRef * c.part(1), "")}${env("Envies", c.env.envies, c.revRef * c.part(2), "env2")}${env("Épargne et avenir", c.garde, c.epargneCible, "amb")}</section>
      ${troisBoutons()}${blocSoir(c)}${blocEtape3(c)}${blocCreerBudget(c)}${blocPaie(c)}${blocRecette(c)}${blocRecurrents()}</div>
      <div class="bu-col">${blocCoffre(c)}${blocAvenir(c)}${blocCercle()}${blocSemaine(c)}
      <h2 class="bu-h2 bu-titre-bourse">Je fais grandir</h2>${blocPlacements()}<div class="bu-place-bourse"></div></div></div>`;
  }
  const troisBoutons = () => `<div class="bu-trois">
        <button type="button" class="bu-gros-b gagne" data-bu="saisir" data-v="revenu"><span class="bu-tuile">${ic(P.plus, "#fff")}</span>J'ai gagné</button>
        <button type="button" class="bu-gros-b depense" data-bu="saisir" data-v="depense"><span class="bu-tuile clair">${ic(P.moins)}</span>J'ai dépensé</button>
        <button type="button" class="bu-gros-b garde" data-coffre="verser"><span class="bu-tuile amb">${ic(P.coffre)}</span>Je garde</button>
      </div>`;
  // recette (ou salaire) reçue aujourd'hui : sa répartition, et le geste « je garde » prérempli
  function blocRecette(c) {
    if (!c.recAuj) return "";
    const g = Math.round(c.recAuj * c.part(3)), gardeAuj = (app().epargneResume?.()?.mv || []).filter((m) => m.type === "VERSEMENT" && m.date === auj()).reduce((a, m) => a + (+m.montant || 0), 0);
    const habituel = c.jour ? +c.p.revenu || 0 : 0, surplus = habituel && c.recAuj > habituel * 1.2 ? Math.round(c.recAuj - habituel) : 0;
    return `<section class="card bu-recette"><div class="bu-ligne"><b>Gagné aujourd'hui : ${F(c.recAuj)}</b></div>
      <div class="bu-repart trois" aria-hidden="true"><i style="flex:${c.parts[1]}"></i><i style="flex:${c.parts[2]}"></i><i style="flex:${c.parts[3]}"></i></div>
      <div class="bu-ligne small"><span>Pour vivre</span><b>${F(c.recAuj * c.part(1))}</b></div>
      <div class="bu-ligne small"><span>Pour se faire plaisir</span><b>${F(c.recAuj * c.part(2))}</b></div>
      <div class="bu-ligne small"><span>Je garde tout de suite</span><b>${F(g)}</b></div>
      ${gardeAuj >= g ? `<p class="small good">✓ ${F(gardeAuj)} gardés aujourd'hui. Bravo.</p>`
        : `<button type="button" class="btn primary" data-bu="garder" data-v="${g - gardeAuj}">J'ai gardé ${F(g - gardeAuj)}</button>`}
      ${surplus && gardeAuj < g + surplus ? `<p class="small bu-bonne"><b>Bonne journée !</b> ${F(surplus)} de plus que d'habitude.
        <button type="button" class="btn link small" data-bu="garder" data-v="${surplus}">Les garder aussi</button></p>` : ""}</section>`;
  }
  // jour de paie (salaire) : garder d'abord, avant de dépenser
  function blocPaie(c) {
    const j = +c.p.jour_paie, d = new Date().getDate(), fin = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    if (c.jour || !j || !(d === Math.min(j, fin) || d === Math.min(j, fin) + 1) || c.garde >= c.epargneCible) return "";
    return `<section class="card bu-jourpaie"><span class="bu-tuile amb">${ic(P.salaire)}</span><div><b>C'est jour de paie</b>
      <p class="small">Gardez d'abord <b>${F(Math.max(0, c.epargneCible - c.garde))}</b>, avant les dépenses.</p>
      <button type="button" class="btn primary small" data-coffre="verser">Je garde maintenant</button></div></section>`;
  }
  // dépenses qui reviennent chaque mois : proposées le jour habituel, notées en une touche
  function aNoterCeMois() {
    const d0 = auj().slice(0, 8) + "01", jour = new Date().getDate(), vus = new Set(), out = [];
    for (const m of S.mv) {
      if (!m.recurrent || m.type !== "depense" || m.date >= d0) continue;
      const cle = m.categorie + "|" + m.montant;
      if (vus.has(cle)) continue; vus.add(cle);
      const deja = S.mv.some((x) => x.date >= d0 && x.type === "depense" && x.categorie === m.categorie && +x.montant === +m.montant);
      if (!deja && +m.date.slice(8, 10) <= jour) out.push(m);
    }
    return out.slice(0, 3);
  }
  function blocRecurrents() {
    const l = aNoterCeMois();
    if (!l.length) return "";
    return `<section class="card"><h2 class="bu-h2">À noter ce mois-ci</h2><ul class="bu-ops">${l.map((m) => `<li>
      <span class="bu-tuile clair petit">${ic(P[m.categorie] || P.autres)}</span><span class="bu-op-l">${esc(libCat(m))}<small>comme le mois dernier</small></span>
      <button type="button" class="btn small primary" data-bu="rec" data-v="${esc(m.categorie)}|${+m.montant}">Noter ${F(m.montant)}</button></li>`).join("")}</ul></section>`;
  }
  function blocCoffre(c) {
    const pr = c.projets.slice(0, 2), autres = c.projets.length - pr.length;
    let avant = Math.max(0, c.securiteObj - c.securite);
    return `<section class="card bu-projet"><span class="bu-tuile amb">${ic(P.coffre)}</span>
      <div class="bu-projet-c"><div class="bu-ligne"><span><b>Mon coffre</b><small class="bu-sous">${F(c.solde)} gardés</small></span><a href="#portefeuille" data-bu="coffre" class="small">Voir</a></div>
        <div class="bu-ligne small"><span>${ic(P.securite)} Sécurité</span><span>${F(c.securite)} / ${F(c.securiteObj)}</span></div>${jauge(c.securite, c.securiteObj)}
        ${pr.map((x) => { const r = (+x.montant || 0) - x.garde, q = x.montant ? quand(avant + r, c.epargneCible) : ""; avant += Math.max(0, r);
          return `<div class="bu-ligne small"><span>${ic(P[x.icone] || P.coffre)} ${esc(x.nom)}</span><span>${F(x.garde)}${x.montant ? " / " + F(x.montant) : ""}</span></div>
          ${x.montant ? jauge(x.garde, x.montant, "amb") : ""}${q ? `<p class="small muted">${q}</p>` : ""}`; }).join("")}
        ${autres > 0 ? `<p class="small muted">+ ${autres} autre${autres > 1 ? "s" : ""} projet${autres > 1 ? "s" : ""}</p>` : ""}
        ${!c.projets.length ? `<p class="small"><a href="#portefeuille" data-bu="coffre">Ajouter un projet</a></p>` : ""}</div></section>`;
  }
  // Mon coffre en une ligne (résumé d'Aujourd'hui et de Mon budget) : le détail reste dans Mon coffre
  function ligneCoffre(c) {
    const pct = c.securiteObj ? Math.min(100, Math.round(100 * c.securite / c.securiteObj)) : 0, n = c.projets.length;
    return `<a class="card bu-pl" href="#portefeuille" data-bu="coffre"><span class="bu-tuile amb petit">${ic(P.coffre)}</span>
      <span class="bu-op-l"><b>Mon coffre</b><small>Sécurité ${pct} %${n ? ` · ${n} projet${n > 1 ? "s" : ""}` : ""}</small></span>
      <b class="num bu-pl-v">${F(c.solde)}</b><span aria-hidden="true">›</span></a>`;
  }
  // Mon avenir (accueil) : l'âge de liberté estimé, ou l'invitation à le calculer
  function blocAvenir(c) {
    const a = avenir(c);
    return `<a class="card bu-pl bu-av" href="#avenir"><span class="bu-tuile amb petit">${ic(P.sablier)}</span>
      <span class="bu-op-l"><b>Mon avenir</b><small>${a && a.agePlace ? `Âge de liberté estimé : ${a.agePlace} ans` : "Calculer mon âge de liberté"}</small></span><span aria-hidden="true">›</span></a>`;
  }
  // Tous les cercles de la personne, chacun avec son bouton « J'encourage mon cercle »
  // (avant : seul le premier était affiché ; cahier CT-BAF-01 : CT-BAF-060 / ANO-022)
  function blocCercle() {
    const l = S.cercles || [];
    return l.length ? l.map(carteCercle).join("") : carteCercle(null);
  }
  function carteCercle(c) {
    const creer = `<div class="bu-cer-b"><button type="button" class="btn small" data-bu="cercle-projet">${ic(P.ecole)} Un cercle pour mon projet</button>
      <button type="button" class="btn small" data-bu="cercle-deux">${ic(P.deux)} Épargner à deux</button></div>`;
    if (!c) return `<section class="card bu-cercle"><span class="bu-tuile clair">${ic(P.cercle)}</span>
      <div style="flex:1;min-width:0"><b>Garder à plusieurs</b><p class="small muted">Avec la famille ou des amis, on tient plus facilement.</p>${creer}</div></section>`;
    const m = c.membres || [], jour = (x) => x.maj_le && String(x.maj_le).slice(0, 10) === auj();
    const aujN = m.filter(jour).length, ten = m.reduce((a, x) => a + (+x.tenues || 0), 0), att = m.reduce((a, x) => a + (+x.attendues || 0), 0);
    const bravos = (c.bravos || []).filter(Boolean);
    return `<section class="card bu-cercle"><span class="bu-tuile">${ic(P.cercle, "#fff")}</span>
      <div style="flex:1;min-width:0"><div class="bu-ligne"><b>${esc(c.nom)}</b><a href="#portefeuille" data-bu="cercles" class="small">Ouvrir</a></div>
        <p class="small">${aujN} sur ${m.length} ont gardé aujourd'hui</p>
        <div class="bu-pastilles">${m.slice(0, 8).map((x) => `<span class="${jour(x) ? "ok" : ""}" title="${esc(x.pseudo || "")}${jour(x) ? " : a gardé aujourd'hui" : ""}">${esc(String(x.pseudo || "?").slice(0, 1).toUpperCase())}</span>`).join("")}</div>
        ${att ? `<p class="small muted">Ce mois-ci, le cercle a tenu ${ten} jour${ten > 1 ? "s" : ""} sur ${att}${ten / att >= 0.7 ? " : bravo à tous !" : "."}</p>` : ""}
        ${bravos.length ? `<p class="small bu-bravo">${esc(bravos.slice(0, 3).join(", "))}${bravos.length > 3 ? " et d'autres" : ""} ${bravos.length > 1 ? "vous encouragent" : "vous encourage"} aujourd'hui</p>` : ""}
        ${c.jai_encourage ? `<p class="small muted">✓ Vous avez encouragé le cercle aujourd'hui.</p>`
          : `<button type="button" class="btn small bu-encourager" data-bu="encourager" data-v="${esc(c.id)}">J'encourage mon cercle</button>`}</div></section>`;
  }
  function blocPlacements() {
    const pl = app().placements?.();
    if (!pl) return "";
    return `<a class="card bu-pl" href="#portefeuille" data-bu="placements"><span class="bu-tuile clair petit">${ic('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>')}</span>
      <span class="bu-op-l"><b>Mes placements</b><small>${F(pl.valeur)}${pl.varJour != null && Math.abs(pl.varJour) < 0.0005 ? " · stable aujourd'hui" : ""}${pl.varJour != null && Math.abs(pl.varJour) >= 0.0005 ? ` · <span class="${pl.varJour >= 0 ? "good" : "bad"}">${pl.varJour >= 0 ? "+" : ""}${(pl.varJour * 100).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} % aujourd'hui</span>` : ""}</small></span><span aria-hidden="true">›</span></a>`;
  }
  // Une journée sans dépense notable compte pour la série : une ligne discrète sous les trois boutons, pas une carte de plus
  function blocSoir(c) {
    return c.notéAujourdhui ? `<p class="small muted bu-ok">✓ Votre journée est notée.</p>`
      : `<button type="button" class="bu-rien-l" data-bu="rien">Rien à noter aujourd'hui ? <b>Touchez ici</b> pour garder votre série</button>`;
  }

  // Mon budget prévu : chaque ligne avec son pictogramme (les mêmes qu'à la saisie) ; prévu et dépensé côte à côte.
  // 4 lignes principales d'abord ; « Ajouter une ligne » propose les autres catégories (on n'ajoute que ce qui sert).
  function blocPrevu(c) {
    const dep = c.pv.depenses, rev = c.pv.revenus, edit = S.prevuEdit;
    if (!edit && !Object.keys(dep).length) return S.decal ? "" : `<section class="card bu-prevu"><h2 class="bu-h2">Mon budget prévu</h2>
      <p class="small">Ce qui rentre, ce que je garde d'abord, ce que je prévois de dépenser : trois écrans à grandes images.</p>
      <button type="button" class="btn primary" data-bu="creer-budget">Créer mon budget</button>
      <p class="small muted">Vous pouvez aussi noter d'abord : au début du mois prochain, Bafi Finance vous proposera un budget d'après vos dépenses.</p></section>`;
    const lignes = [...new Set([...PRINCIPALES, ...Object.keys(dep), ...(S.prevuAjout || [])])];
    const totP = Object.values(dep).reduce((a, x) => a + (+x || 0), 0), totR = Object.values(rev).reduce((a, x) => a + (+x || 0), 0);
    if (!edit) return `<section class="card bu-prevu"><div class="bu-ligne"><h2 class="bu-h2">Mon budget prévu</h2>
        <button type="button" class="btn small bu-modif" data-bu="prevu-edit"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg> Modifier mon budget</button></div>
      <p class="small">Je gagne <b>${F(totR || c.revRef)}</b> par mois${c.jour ? " (recettes de chaque jour)" : c.p.jour_paie ? `, payé le ${c.p.jour_paie}` : ""} et je prévois de dépenser <b>${F(totP)}</b>.</p>
      ${c.jour && c.basePrudente ? `<p class="small muted">Revenu de base prudent : <b>${F(c.basePrudente)}</b> par mois (vos mois les plus faibles). Votre budget s'appuie sur lui.</p>` : ""}
      <ul class="bu-pv-l">${Object.entries(dep).filter(([, x]) => +x > 0).map(([k, x]) => { const d = c.depParCat[k] || 0, trop = d > x;
        return `<li><span class="bu-tuile clair petit">${ic(P[k] || P.autres)}</span><span class="bu-op-l"><span class="bu-ligne"><b>${esc(catDep(k)[1])}</b><span class="small${trop ? " bad" : ""}">${F(d)} / ${F(x)}</span></span>${jauge(d, x, trop ? "trop" : "")}</span></li>`; }).join("")}</ul>
      <p class="small muted">Ce mois-ci : dépensé / prévu, ligne par ligne, avec les mêmes images qu'à la saisie.</p></section>`;
    const champ = (k, lib, val, type) => `<label class="bu-pv-c"><span class="bu-tuile clair">${ic(P[k] || P.autres)}</span><span class="bu-pv-n">${esc(lib)}</span>
      <input inputmode="numeric" data-prevu="${type}:${k}" value="${val ? nf.format(val) : ""}" placeholder="0" aria-label="${esc(lib)} par mois"></label>`;
    const autres = DEP.filter(([k]) => !lignes.includes(k));
    const ry = S.prevuRythme || (c.jour ? "jour" : "mois");
    const sources = [ry === "jour" ? ["recette", "Recettes"] : ["salaire", "Salaire"], ["transfert", "Argent reçu"], ["autre_rev", "Autres revenus"]];
    const base = (k) => rev[k] || (k === "salaire" || k === "recette" ? (c.jour ? (+c.p.revenu || 0) * 26 : +c.p.revenu || 0) : 0);
    return `<section class="card bu-prevu"><h2 class="bu-h2">Mon budget prévu <small class="muted">par mois, à peu près</small></h2>
      <p class="small muted">Ce que je gagne</p>
      <div class="bu-freq bu-freq2" role="radiogroup" aria-label="Je gagne">
        <button type="button" role="radio" aria-checked="${ry === "mois"}" data-bu="prevu-ry" data-v="mois">Chaque mois (salaire)</button>
        <button type="button" role="radio" aria-checked="${ry === "jour"}" data-bu="prevu-ry" data-v="jour">Chaque jour (recettes)</button></div>
      ${ry === "mois" ? `<label class="bu-champ bu-paie">Jour de paie <small class="muted">(facultatif)</small><input id="bu-r-paie" inputmode="numeric" placeholder="ex. 28" value="${c.p.jour_paie || ""}"></label>` : ""}
      <div class="bu-pv-g">${sources.map(([k, l]) => champ(k, l, base(k), "rev")).join("")}</div>
      <p class="small muted">Ce que je dépense</p>
      <div class="bu-pv-g">${lignes.map((k) => champ(k, catDep(k)[1], dep[k], "dep")).join("")}</div>
      ${autres.length ? `<details class="bu-pv-plus"><summary class="btn small">＋ Ajouter une ligne</summary><div class="bu-grille">${autres.map(([k, l]) =>
        `<button type="button" class="bu-cat" data-bu="prevu-ajout" data-v="${k}"><span class="bu-tuile clair">${ic(P[k] || P.autres)}</span>${l}</button>`).join("")}</div></details>` : ""}
      <div class="bu-pv-b">${Object.keys(dep).length ? `<button type="button" class="btn" data-bu="prevu-annuler">Annuler</button>` : ""}
        <button type="button" class="btn primary" data-bu="prevu-ok">Enregistrer mon budget</button></div>
      <p class="small"><a href="#profil">Régler l'heure de mon rappel</a></p>
      <p class="small muted">Les dépenses « besoins » (logement, nourriture, transport, famille, santé, école…) servent aussi à calculer votre sécurité.</p></section>`;
  }
  // dépenses qui reviennent chaque mois : à passer en revue tous les 6 mois
  function blocAbonnements(c) {
    if (!c.abonnements.length) return "";
    const total = c.abonnements.reduce((a, m) => a + (+m.montant || 0), 0);
    return `<details class="card"><summary class="bu-ligne"><b>Mes dépenses de chaque mois</b><span class="small">${F(total)} / mois</span></summary>
      <ul class="bu-ops">${c.abonnements.map((m) => `<li><span class="bu-tuile clair petit">${ic(P[m.categorie] || P.autres)}</span><span class="bu-op-l">${esc(libCat(m))}</span><b>${F(m.montant)}</b></li>`).join("")}</ul>
      <p class="small muted">Tous les 6 mois, vérifiez-les : un abonnement oublié, c'est de l'argent qui part sans vous.</p></details>`;
  }
  // Mes 12 derniers mois : gagné, dépensé et gardé, mois par mois ; export Excel et PDF (Essentiel)
  function douzeMois() {
    const ep = app().epargneResume?.(), out = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i);
      const k = iso(d).slice(0, 7), du = (m) => m.date && m.date.slice(0, 7) === k;
      out.push({ k, lib: d.toLocaleDateString("fr-FR", { month: "short" }).replace(".", ""),
        gagne: S.mv.filter((m) => du(m) && m.type === "revenu").reduce((a, m) => a + (+m.montant || 0), 0),
        depense: S.mv.filter((m) => du(m) && m.type === "depense").reduce((a, m) => a + (+m.montant || 0), 0),
        garde: (ep?.mv || []).filter((m) => du(m) && m.type === "VERSEMENT").reduce((a, m) => a + (+m.montant || 0), 0) });
    }
    return out;
  }
  function blocDouze() {
    if (S.decal) return "";
    if (!essentiel()) return `<section class="card"><h2 class="bu-h2">Mes 12 derniers mois</h2>${verrouBu("Comparez vos mois sur un an et exportez votre budget (Excel, PDF) avec la formule Essentiel.")}</section>`;
    const l = douzeMois(), max = Math.max(1, ...l.map((x) => Math.max(x.gagne, x.depense)));
    const bw = 22, gap = 6, h = 120, W = l.length * (bw + gap);
    const bar = (x, v, cls, dx) => v > 0 ? `<rect x="${x + dx}" y="${h - (v / max) * h}" width="${bw / 2 - 1}" height="${(v / max) * h}" rx="2" class="${cls}"/>`
      : `<rect x="${x + dx}" y="${h - 3}" width="${bw / 2 - 1}" height="3" rx="1.5" class="vide"/>`;
    return `<section class="card bu-douze"><div class="bu-ligne"><h2 class="bu-h2">Mes 12 derniers mois</h2></div>
      <div class="scroll-x"><svg viewBox="0 0 ${W} ${h + 18}" class="bu-douze-g" role="img" aria-label="Gagné et dépensé sur les 12 derniers mois">
        ${l.map((m, i) => { const x = i * (bw + gap); return `${bar(x, m.gagne, "g", 0)}${bar(x, m.depense, "d", bw / 2)}<text x="${x + bw / 2}" y="${h + 14}" text-anchor="middle">${esc(m.lib)}</text>`; }).join("")}</svg></div>
      <div class="bu-legende small"><span><i class="g"></i>Gagné</span><span><i class="d"></i>Dépensé</span></div>
      <details class="bu-douze-t"><summary class="small">Voir le tableau</summary><div class="scroll-x"><table class="dtable"><thead><tr><th>Mois</th><th class="num">Gagné</th><th class="num">Dépensé</th><th class="num">Gardé</th></tr></thead>
        <tbody>${l.slice().reverse().map((m) => `<tr><td>${esc(m.lib)} ${m.k.slice(0, 4)}</td><td class="num">${F(m.gagne)}</td><td class="num">${F(m.depense)}</td><td class="num">${F(m.garde)}</td></tr>`).join("")}</tbody></table></div></details>
      <div class="bu-export"><span class="small muted">Exporter :</span><button type="button" class="btn link small" data-bu="export-csv">Excel</button><span class="muted" aria-hidden="true">·</span><button type="button" class="btn link small" data-bu="export-pdf">PDF (imprimer)</button></div></section>`;
  }
  // Export Excel : CSV au format français (« ; », virgule décimale, accents conservés) ; une cellule ne commence
  // jamais par = + - @ (sinon Excel l'exécuterait comme une formule : injection de formules)
  const cellule = (v) => { let t = String(v ?? ""); if (/^[=+\-@\t\r]/.test(t)) t = "'" + t; return /[";\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  function exporterCsv() {
    if (!essentiel()) return app().voirFormules?.();
    const lignes = [["Date", "Type", "Catégorie", "Montant (F CFA)", "Revient chaque mois"]];
    for (const m of S.mv.filter((x) => x.type !== "rien").sort((a, b) => (a.date < b.date ? -1 : 1)))
      lignes.push([m.date, m.type === "revenu" ? "Gagné" : "Dépensé", libCat(m), String(Math.round(+m.montant || 0)), m.recurrent ? "oui" : ""]);
    lignes.push([], ["Mois", "Gagné", "Dépensé", "Gardé"], ...douzeMois().map((x) => [x.k, x.gagne, x.depense, x.garde].map(String)));
    const csv = "\ufeff" + lignes.map((l) => l.map(cellule).join(";")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    a.download = `bafi-finance-budget-${auj()}.csv`; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    app().toast("Fichier prêt : il s'ouvre avec Excel.");
  }
  // Export PDF : une page propre, imprimée par le téléphone ou l'ordinateur (« Enregistrer en PDF ») ; tout est échappé
  function exporterPdf() {
    if (!essentiel()) return app().voirFormules?.();
    const c = calculs(), l = douzeMois(), w = window.open("", "_blank");
    if (!w) { app().toast("Autorisez l'ouverture d'une fenêtre pour imprimer."); return; }
    w.opener = null;
    w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Mon budget – Bafi Finance</title>
      <style>body{font:14px system-ui,sans-serif;color:#1b1d2a;margin:28px}h1{color:#25347E;margin:0 0 4px}h2{color:#25347E;font-size:16px;margin:22px 0 8px}
      table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #ddd;padding:6px;text-align:left}td.n,th.n{text-align:right}.m{color:#666;font-size:12px}</style></head>
      <body><h1>Mon budget</h1><p class="m">Bafi Finance · ${esc(new Date().toLocaleDateString("fr-FR"))} · données privées</p>
      <h2>${esc(c.moisLib)}</h2><table><tr><td>Gagné</td><td class="n">${esc(F(c.revMois))}</td></tr><tr><td>Dépensé</td><td class="n">${esc(F(c.depMois))}</td></tr>
        <tr><td>Gardé</td><td class="n">${esc(F(c.garde))}</td></tr><tr><td>Reste à vivre</td><td class="n">${esc(F(Math.max(0, c.reste)))}</td></tr><tr><td>Dans mon coffre</td><td class="n">${esc(F(c.solde))}</td></tr></table>
      <h2>Prévu et dépensé ce mois-ci</h2><table><tr><th>Ligne</th><th class="n">Dépensé</th><th class="n">Prévu</th></tr>
        ${Object.entries(c.pv.depenses).map(([k, x]) => `<tr><td>${esc(catDep(k)[1])}</td><td class="n">${esc(F(c.depParCat[k] || 0))}</td><td class="n">${esc(F(x))}</td></tr>`).join("")}</table>
      <h2>Mes 12 derniers mois</h2><table><tr><th>Mois</th><th class="n">Gagné</th><th class="n">Dépensé</th><th class="n">Gardé</th></tr>
        ${l.slice().reverse().map((m) => `<tr><td>${esc(m.lib)} ${esc(m.k.slice(0, 4))}</td><td class="n">${esc(F(m.gagne))}</td><td class="n">${esc(F(m.depense))}</td><td class="n">${esc(F(m.garde))}</td></tr>`).join("")}</table>
      <h2>Mes projets</h2><table>${c.projets.map((x) => `<tr><td>${esc(x.nom)}</td><td class="n">${esc(F(x.garde))}${x.montant ? " / " + esc(F(x.montant)) : ""}</td></tr>`).join("") || "<tr><td>Aucun projet</td></tr>"}</table>
      <script>setTimeout(function(){window.print()},300)<\/script></body></html>`);
    w.document.close();
  }
  // recherche des opérations (CT-BAF-033) : sur toutes les opérations chargées, par catégorie, note, montant, date ou type ;
  // filtrage local des seules données de l'utilisateur (déjà limitées par la RLS), rien n'est envoyé au serveur
  const sansAccent = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  function chercherOps(q) {
    const mots = sansAccent(q).replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
    if (!mots.length) return null;
    return S.mv.filter((m) => {
      if (m.type === "rien") return false;
      const d = new Date(m.date + "T00:00:00"), mt = Math.round(+m.montant || 0);
      const texte = sansAccent([libCat(m), m.note, m.type === "revenu" ? "rentree revenu gagne" : "depense", mt, nf.format(mt), F(mt),
        d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }), d.toLocaleDateString("fr-FR")].join(" ")).replace(/\s/g, " ");
      return mots.every((w) => texte.includes(w) || texte.replace(/ /g, "").includes(w));
    }).slice(0, 50);
  }
  function lignesOps(l) {
    return l.map((m) => `<li class="bu-op">
      <button type="button" class="bu-op-b" data-bu="op-ouvrir" aria-expanded="false">
        <span class="bu-tuile ${m.type === "revenu" ? "" : "clair"} petit">${ic(P[m.categorie] || P.autres, m.type === "revenu" ? "#fff" : "currentColor")}</span>
        <span class="bu-op-l">${esc(libCat(m))}<small>${new Date(m.date + "T00:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</small></span>
        <b class="num${m.type === "revenu" ? " good" : ""}">${m.type === "revenu" ? "+" : "−"}${F(m.montant)}</b></button>
      <div class="bu-op-act" hidden><span class="small">Supprimer cette opération ?</span>
        <button type="button" class="btn small" data-bu="op-fermer">Annuler</button>
        <button type="button" class="btn small danger" data-bu="suppr" data-v="${esc(m.id)}" aria-label="Supprimer ${esc(libCat(m))} ${F(m.montant)}">Supprimer</button></div></li>`).join("");
  }
  function resultatsOps(l, q) {
    const r = chercherOps(q);
    if (!r) return l.length ? `<ul class="bu-ops">${lignesOps(l)}</ul>` : `<p class="small muted">Aucune opération ce mois-ci.</p>`;
    if (!r.length) return `<p class="small" role="status">Aucune opération trouvée</p>`;
    return `<p class="small muted" role="status">${r.length} opération${r.length > 1 ? "s" : ""} trouvée${r.length > 1 ? "s" : ""}${r.length === 50 ? " (les 50 plus récentes)" : ""}</p><ul class="bu-ops">${lignesOps(r)}</ul>`;
  }
  function dernieres(n, c) {
    const l = S.mv.filter((m) => m.type !== "rien" && (!c || (m.date >= c.d0 && m.date <= c.d1))).slice(0, n);
    const q = S.rechOps || "";
    if (!l.length && !q && !S.mv.some((m) => m.type !== "rien")) return "";
    return `<section class="card"><h2 class="bu-h2">Dernières opérations</h2>
      <input id="bu-rech" type="search" placeholder="Rechercher une opération" value="${esc(q)}" aria-label="Rechercher une opération" aria-controls="bu-rech-res" autocomplete="off" maxlength="60">
      <div id="bu-rech-res" aria-live="polite">${resultatsOps(l, q)}</div>
      <p class="small muted">Touchez une ligne pour la supprimer.</p></section>`;
  }
  function vueBudget(c, simple) {
    const mois = new Date().toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
    const env = (nom, cle, i, cls) => {
      const max = cle === "epargne" ? c.epargneCible : c.revRef * c.part(i), v = cle === "epargne" ? c.garde : c.env[cle];
      return `<div class="bu-env"><div class="bu-ligne"><b>${nom}</b><span>${F(v)} / ${F(max)}</span></div>${jauge(v, max, cls)}</div>`;
    };
    return `${blocRetour(c)}
      <div class="bu-mois"><button type="button" class="btn small" data-bu="mois" data-v="-1" aria-label="Mois précédent"${(S.decal || 0) <= -MOIS_MAX() ? " disabled" : ""}>‹</button>
        <b>${esc(c.moisLib)}</b><button type="button" class="btn small" data-bu="mois" data-v="1" aria-label="Mois suivant"${(S.decal || 0) >= 0 ? " disabled" : ""}>›</button></div>
      <section class="bu-phrase large"><span class="small">${S.decal ? (simple ? "Il me restait" : "Reste à vivre") : simple ? "Il me reste" : "Reste à vivre"} · ${esc(c.moisLib)}</span><b data-count>${F(Math.max(0, c.reste))}</b>
        <div class="bu-trio"><span><small>Gagné</small><b class="num">${F(c.revMois)}</b></span><span><small>Dépensé</small><b class="num">${F(c.depMois)}</b></span><span><small>Gardé</small><b class="num">${F(c.garde)}</b></span></div>
        ${S.decal ? `<span class="small">Mois terminé</span>` : `<span class="small">Aujourd'hui : ${F(c.duJour)} ${c.jour ? "(selon vos recettes du mois)" : `· ${c.joursRest} jour${c.joursRest > 1 ? "s" : ""} restant${c.joursRest > 1 ? "s" : ""}`}</span>`}</section>
      ${S.decal ? "" : troisBoutons() + blocRecette(c) + blocRecurrents() + blocSoir(c) + blocImport()}
      <section class="card"><div class="bu-ligne"><h2 class="bu-h2">${simple ? "Mon argent du mois" : "Mes enveloppes"}</h2>
          ${simple ? "" : `<label class="small">Profil <select data-bu="profil">${Object.entries(PROFILS).map(([k, v]) => `<option value="${k}"${(c.p.profil || "equilibre") === k ? " selected" : ""}>${v[0]} ${v[1]}/${v[2]}/${v[3]}</option>`).join("")}</select></label>`}</div>
        ${env(simple ? "Pour vivre" : "Besoins", "besoins", 1, "")}${env(simple ? "Pour se faire plaisir" : "Envies", "envies", 2, "env2")}${env(simple ? "Je garde" : "Épargne et avenir", "epargne", 3, "amb")}
        <details class="bu-def"><summary>Que mettre dans chaque enveloppe ?</summary><p class="small">Besoins : logement, nourriture, transport, santé, école, famille. Envies : sorties, habits, fêtes, abonnements.</p></details></section>
      <section class="card bu-resume">${ligneCoffre(c)}</section>${dernieres(8, c)}${blocDouze()}${blocAbonnements(c)}${S.decal ? "" : blocSemaine(c)}
      ${blocPrevu(c)}
`;
  }

  // « Mon budget » (détail du mois), dans les deux modes
  function render(v) {
    S.vue = v;
    const t = (h) => `<h1 id="h-bud">${h}</h1>`;
    if (!app()?.budget) { v.innerHTML = t("Mon budget"); return; }
    if (!S.charge) { v.innerHTML = t("Mon budget") + `<p class="muted">Chargement…</p>`; charger(); return; }
    if (S.erreur === "installer") { v.innerHTML = t("Mon budget") + `<div class="notice">Le budget arrive bientôt sur votre compte.</div>`; return; }
    if (!S.profil) { v.innerHTML = t("Mon budget") + `<div class="bu-demarrage">${demarrage()}</div>`; brancherDemarrage(v); return; }
    v.innerHTML = t("Mon budget") + bascule() + vueBudget(calculs(), S.profil.mode !== "complet");
  }
  // Accueil du mode simple (onglet Aujourd'hui)
  // l'investisseur (porte « J'investis déjà ») garde l'accueil de ses placements ; le budget reste dans l'onglet Budget
  const accueilSimple = () => S.charge && !S.erreur && !app()?.porteInvestisseur?.() && (S.profil ? S.profil.mode !== "complet" : !app()?.nbOps?.());
  // Liste des cercles pour Aujourd'hui : rechargée si elle date de plus de 2 minutes (cercle rejoint ou demande
  // acceptée entre-temps) ; Mes cercles prévient aussi à chaque rechargement (événement brvm:cercles)
  function chargerCercles() {
    if (S.cerclesCharges && Date.now() - (S.cerclesT || 0) < 120000) return;
    S.cerclesCharges = true; S.cerclesT = Date.now();
    app().cercles?.().then((l) => { S.cercles = l || []; if (location.hash.slice(1) === "aujourdhui" || !location.hash) rendre(); }).catch(() => {});
  }
  window.addEventListener("brvm:cercles", (ev) => {
    S.cercles = Array.isArray(ev.detail) ? ev.detail : []; S.cerclesCharges = true; S.cerclesT = Date.now();
    if ((location.hash.slice(1) === "aujourdhui" || !location.hash) && !document.querySelector("dialog[open]")) rendre();
  });
  function renderAccueil(v) {
    S.vue = v;
    S.decal = 0;
    chargerCercles();
    v.innerHTML = `<h1 id="h-auj">Aujourd'hui</h1>` + (S.profil ? vueAccueil(calculs()) : `<div class="bu-demarrage">${demarrage()}</div>`);
    if (!S.profil) brancherDemarrage(v);
  }
  // Mes objectifs : les trois étages (sécurité, projet, faire grandir), reliés au budget et au coffre
  // Page Mon coffre : une seule ligne qui dit où va l'argent gardé ; le détail est dans Mes objectifs
  function coffreHtml() {
    if (!S.charge) { charger(); return ""; }
    if (!S.profil) return "";
    const c = calculs(), pr = c.projets.reduce((x, y) => x + y.garde, 0);
    if (!S.cerclesCharges) { S.cerclesCharges = true; app().cercles?.().then((l) => { S.cercles = l || []; if (location.hash.slice(1) === "portefeuille") rendre(); }).catch(() => {}); }
    return `<a class="card bu-ouva" href="#objectifs"><span class="bu-tuile petit">${ic(P.securite, "#fff")}</span>
      <span class="bu-op-l"><b>Où va cet argent</b><small>Sécurité ${F(c.securite)} · projets ${F(pr)} · bourse ${F(c.bourse)}</small></span><span class="small">Mes objectifs ›</span></a>
      ${blocProjetsGarde(c)}<h2 class="bu-h2 bu-garde-t">Mes cercles d'épargne</h2>${blocCercle()}
      <a class="card bu-pl bu-av-carte" href="#avenir"><span class="bu-tuile amb petit">${ic(P.sablier)}</span>
        <span class="bu-op-l"><b>Si je plaçais cette épargne…</b><small>${(() => { const a = avenir(c); return a?.agePlace ? `Âge de liberté estimé : ${a.agePlace} ans, au lieu de ${a.ageDort ? a.ageDort + " ans" : "jamais"} si elle dort` : "Voir ce qu'elle deviendrait : Mon avenir"; })()}</small></span><span aria-hidden="true">›</span></a>`;
  }
  // Mes projets (page Je garde) : chaque projet avec sa jauge et ce qu'il faut garder par jour pour être prêt à temps ;
  // sans projet, les fêtes et la rentrée sont proposées en une touche
  const FETES = [["tabaski", "Tabaski"], ["ceremonie", "Korité"], ["ceremonie", "Magal"], ["ecole", "Rentrée scolaire"]];
  function blocProjetsGarde(c) {
    const parJour = (x) => { if (!x.montant || !x.date_cible) return ""; const reste = Math.max(0, +x.montant - x.garde);
      const j = Math.max(1, Math.round((new Date(x.date_cible) - new Date()) / 864e5)); return reste ? `${F(reste / j)} par jour pour être prêt à temps` : "Prêt ✓"; };
    const ajout = S.projetsOk === false ? "" : !essentiel() && c.projets.length >= 2 ? "" : `<button type="button" class="btn link small" data-bu="ajout-projet">+ Ajouter</button>`;
    return `<section class="card bu-garde-pr"><div class="bu-ligne"><h2 class="bu-h2">Mes projets</h2>${ajout}</div>${ecoute("projet")}
      ${c.projets.length ? `<ul class="bu-ops">${c.projets.map((x) => `<li class="bu-proj"><span class="bu-tuile amb petit">${ic(P[x.icone] || P.coffre)}</span><div class="bu-op-l">
        <div class="bu-ligne"><b>${esc(x.nom)}</b><span class="small muted num bu-nw">${x.montant ? nf.format(x.garde) + " / " + F(x.montant) : F(x.garde)}</span></div>
        ${x.montant ? jauge(x.garde, x.montant, "amb") : ""}<small>${esc(parJour(x))}</small></div></li>`).join("")}</ul>`
        : `<p class="small muted">Une fête, la rentrée, un achat : donnez une raison à votre épargne.</p>`}
      ${S.projetsOk === false || c.projets.length >= 2 ? "" : `<div class="bu-puces bu-fetes">${FETES.map(([i, n]) => `<button type="button" class="bu-puce" data-bu="projet-fete" data-v="${i}|${esc(n)}">${ic(P[i])} ${esc(n)}</button>`).join("")}</div>`}</section>`;
  }
  function renderObjectifs(v) {
    S.vue = v;
    S.decal = 0;
    if (!S.charge) { v.innerHTML = `<h1 id="h-obj">Mes objectifs</h1><p class="muted">Chargement…</p>`; charger(); return; }
    if (!S.profil) { v.innerHTML = `<h1 id="h-obj">Mes objectifs</h1><div class="notice">Commencez par votre budget : vos objectifs se calculent à partir de lui.
      <p><a class="btn primary" href="#budget">Commencer mon budget</a></p></div>`; return; }
    const c = calculs(), plein = c.securite >= c.securiteObj && c.securiteObj > 0, cible = c.epargneCible, pl0 = app().placements?.();
    const moisRestants = cible > 0 ? Math.ceil(Math.max(0, c.securiteObj - c.securite) / cible) : null;
    let avant = Math.max(0, c.securiteObj - c.securite);
    const etage = (n, titre, tuile, etat, corps) => { const actif = etat === "en cours";
      return `<li class="bu-pas${actif ? " actif" : ""}"><span class="bu-n" aria-hidden="true">${n}</span><section class="card bu-etage${actif ? " actif" : ""}" aria-label="Étape ${n} : ${titre}">
        <div class="bu-ligne"><h2 class="bu-etage-t">${titre}</h2><span class="bu-etat${actif ? " on" : ""}">${etat.charAt(0).toUpperCase() + etat.slice(1)}</span></div>${corps}</section></li>`; };
    v.innerHTML = `<h1 id="h-obj">Mes objectifs</h1>
      <section class="bu-phrase"><span class="small">Mon plan, un seul pour tout</span>
        <b style="font-size:1.6rem">${cible > 0 ? `${F(cible)} par mois` : "À fixer"}</b>
        <span class="small">${c.plan ? `soit ${F(c.plan.montant)} ${({ quotidien: "par jour", hebdo: "par semaine", mensuel: "par mois" })[c.plan.rythme] || ""}` : "d'après votre budget"} · réparti tout seul, dans l'ordre : 1. sécurité, 2. projets, 3. poche bourse</span>
        <button type="button" class="btn small bu-plan-b" data-coffre="plan">${c.plan ? "Modifier mon plan" : "Fixer mon plan"}</button></section>
      <ol class="bu-echelle">${etage(1, "Sécurité", `<span class="bu-tuile">${ic(P.securite, "#fff")}</span>`, plein ? "pleine ✓" : "en cours",
        `<div class="bu-ligne num"><b>${F(c.securite)}</b><span class="muted">sur ${F(c.securiteObj)}</span></div>${jauge(c.securite, c.securiteObj)}
         <p class="small muted">${c.fixes ? "D'après vos dépenses fixes" : `${c.jour ? 6 : 3} mois de besoins`}${!plein && moisRestants ? ` · pleine dans environ ${moisRestants} mois` : ""}</p>`)}
      ${etage(2, "Mes projets", `<span class="bu-tuile amb">${ic(P.coffre)}</span>`, plein ? "en cours" : "ensuite",
        `${c.projets.length ? `<ul class="bu-ops">${c.projets.map((x) => { const r = (+x.montant || 0) - x.garde, q = x.montant ? quand(avant + r, cible) : ""; avant += Math.max(0, r);
          return `<li class="bu-proj"><span class="bu-tuile clair petit">${ic(P[x.icone] || P.coffre)}</span><div class="bu-op-l">
            <div class="bu-ligne"><b>${esc(x.nom)}</b><span class="small muted num bu-nw">${x.montant ? nf.format(x.garde) + " / " + F(x.montant) : F(x.garde)}</span></div>
            ${x.montant ? jauge(x.garde, x.montant, "amb") : ""}<small>${q}</small></div>
            <button type="button" class="bu-suppr" data-bu="suppr-projet" data-v="${x.id}" aria-label="Retirer le projet ${esc(x.nom)}">×</button></li>`; }).join("")}</ul>`
          : `<p class="small muted">Aucun projet pour l'instant.</p>`}
        ${(S.projets || []).some((x) => x.realise_le) ? `<p class="small good">✓ Réalisé : ${esc((S.projets || []).filter((x) => x.realise_le).map((x) => x.nom).join(", "))}</p>` : ""}
        ${S.projetsOk === false ? "" : !essentiel() && c.projets.length >= 2 ? verrouBu("Avec Découverte, 2 projets à la fois. Projets illimités avec Essentiel.")
          : `<button type="button" class="btn link bu-ajout-l" data-bu="ajout-projet">+ Ajouter un projet</button>`}`)}
      ${etage(3, "Ma poche bourse", `<span class="bu-tuile">${ic('<path d="M3 17l6-6 4 4 8-8"/><path d="M15 7h6v6"/>', "#fff")}</span>`, c.bourse > 0 ? "à placer" : plein ? "prête" : "bientôt",
        `<div class="bu-ligne small"><span>Gardé, pas encore envoyé</span><b>${F(c.bourse)}</b></div>
         <div class="bu-ligne small"><span>Déjà envoyé à ma SGI</span><b>${F(c.envoyeSgi)}</b></div>
         ${pl0?.valeur ? `<div class="bu-ligne small"><span>Placé aujourd'hui (valeur)</span><b>${F(pl0.valeur)}</b></div>` : ""}
         <p class="small muted">${c.bourse > 0 ? "Cet argent attend dans votre coffre : envoyez-le à votre SGI depuis Mon coffre, quand vous le décidez."
           : plein ? "Ce que vous gardez en plus de vos projets viendra ici, prêt à être placé." : "Elle se remplit quand la sécurité et vos projets sont couverts."}</p>
         <p class="small"><a href="#avenir">Voir mon avenir ›</a></p>`)}</ol>
      <a class="card bu-ouva" href="#portefeuille" data-bu="coffre"><span class="bu-tuile amb petit">${ic(P.coffre)}</span>
        <span class="bu-op-l"><b>Mon coffre</b><small>${F(c.solde)} gardés · pour garder, reprendre ou envoyer à ma SGI</small></span><span aria-hidden="true">›</span></a>`;
  }
  // ajouter un projet (pictogramme, nom, montant, date)
  let dlgP = null, projIcone = "ecole";
  function ajouterProjet(icone, nom) {
    if (!dlgP) {
      document.body.insertAdjacentHTML("beforeend", `<dialog id="dlg-projet" class="bu-dlg" aria-labelledby="dp-t"><form method="dialog" class="bu-form" novalidate>
        <h2 id="dp-t" class="bu-q">Nouveau projet</h2><div class="bu-grille" id="dp-ic"></div>
        <label class="bu-champ">Son nom<input id="dp-n" maxlength="60" placeholder="ex. Tabaski 2027"></label>
        <div class="bu-2col"><label class="bu-champ">Combien ?<input id="dp-m" inputmode="numeric" placeholder="ex. 150 000"></label>
          <label class="bu-champ">Pour quand ?<input id="dp-d" type="month"></label></div>
        <button type="submit" class="btn primary bu-ok-b">Ajouter</button><button type="button" class="btn link small bu-annuler">Annuler</button></form></dialog>`);
      dlgP = $("#dlg-projet");
      dlgP.querySelector(".bu-annuler").addEventListener("click", () => dlgP.close());
      dlgP.addEventListener("click", (ev) => { const b = ev.target.closest("[data-pi]"); if (b) { projIcone = b.dataset.pi; peindreP(); } });
      dlgP.querySelector("form").addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const nom = $("#dp-n", dlgP).value.trim() || (OBJ.find((o) => o[0] === projIcone) || ["", "Mon projet"])[1];
        const d = $("#dp-d", dlgP).value;
        try {
          const x = await app().budget.ajouterProjet({ nom, icone: projIcone, montant: lireNombre($("#dp-m", dlgP).value) || null, date_cible: d ? d + "-01" : null, ordre: (S.projets || []).length });
          S.projets = [...(S.projets || []), x]; dlgP.close(); app().toast(`Projet « ${nom} » ajouté.`); rendre();
        } catch (e) { app().toast("Impossible : " + (e.message || e)); }
      });
    }
    if (icone && OBJ.some((o) => o[0] === icone)) projIcone = icone;
    $("#dp-n", dlgP).value = nom || ""; $("#dp-m", dlgP).value = ""; $("#dp-d", dlgP).value = "";
    peindreP(); dlgP.showModal();
  }
  function peindreP() {
    $("#dp-ic", dlgP).innerHTML = OBJ.map(([k, l]) => `<button type="button" class="bu-cat" data-pi="${k}" aria-pressed="${projIcone === k}"><span class="bu-tuile ${projIcone === k ? "" : "clair"}">${ic(P[k], projIcone === k ? "#fff" : "currentColor")}</span>${l}</button>`).join("");
  }

  function brancherDemarrage(v) {
    const r = $("#bu-rev", v);
    r?.addEventListener("input", () => { S.brouillon.revenu = lireNombre(r.value); });
    // effort mensuel du projet, calculé en direct (montant et date facultatifs)
    const eff = () => {
      const m = lireNombre($("#bu-obj-m", v)?.value), d = $("#bu-obj-d", v)?.value, out = $("#bu-effort", v);
      if (!out) return;
      S.brouillon.objectif_montant = m || null; S.brouillon.objectif_date = d || null; S.brouillon.objectif_nom = $("#bu-obj-n", v)?.value.trim() || null;
      if (!m || !d) { out.textContent = ""; return; }
      const [a, mo] = d.split("-").map(Number), n = Math.max(1, (a - new Date().getFullYear()) * 12 + mo - 1 - new Date().getMonth());
      const rev = (S.brouillon.revenu || 0) * (S.brouillon.rythme === "jour" ? 26 : 1), effort = m / n;
      out.innerHTML = `≈ <b>${F(effort)}</b> par mois pendant ${n} mois${rev ? (effort <= rev * 0.2 ? " : c'est dans vos moyens." : " : c'est beaucoup, une date plus lointaine aiderait.") : "."}`;
    };
    ["#bu-obj-m", "#bu-obj-d", "#bu-obj-n"].forEach((q) => $(q, v)?.addEventListener("input", eff));
    eff();
  }

  // ------------------------------------------------------------------ saisie (deux touches ou à la voix)
  let dlg = null, saisie = { type: "depense", cat: null };
  function dialogue() {
    if (dlg) return dlg;
    document.body.insertAdjacentHTML("beforeend", `<dialog id="dlg-budget" class="bu-dlg" aria-labelledby="bu-dlg-t"><form method="dialog" class="bu-form" novalidate>
      <h2 id="bu-dlg-t" class="bu-dlg-t"><span class="bu-tuile petit" aria-hidden="true"></span><span class="bu-dlg-tt">J'ai dépensé</span></h2>
      <div id="bu-ec"></div>
      <label class="bu-montant"><span class="sr-only">Montant</span><input id="bu-m" inputmode="numeric" autocomplete="off" placeholder="0"><span>F</span></label>
      <div class="bu-habitude" id="bu-hab"></div>
      <div class="bu-puces" id="bu-mp"></div>
      <div class="bu-grille" id="bu-cats"></div>
      <div class="bu-plus-opt" id="bu-opt"></div>
      <button type="button" class="btn link small bu-imp-l">${ic('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>')} Importer une capture (Wave, Orange Money, cahier…)</button>
      <p class="bu-voix-r small muted" aria-live="polite"></p>
      <div class="bu-actions"><button type="button" class="bu-micro" aria-label="Dicter (ex. : j'ai payé 2 500 de taxi)">${ic(P.micro)}</button>
        <button type="button" class="btn bu-annuler" value="annuler">Annuler</button>
        <button type="submit" class="btn primary bu-ok-b" value="ok">Enregistrer</button></div></form></dialog>`);
    dlg = $("#dlg-budget");
    dlg.querySelector(".bu-annuler").addEventListener("click", () => dlg.close());
    dlg.addEventListener("click", (ev) => {
      if (ev.target === dlg) return dlg.close();
      const t = ev.target.closest("[data-t]");
      if (t) { if (t.dataset.t === "garde") { const m = lireNombre($("#bu-m", dlg).value); dlg.close(); garder(m); return; } saisie.type = t.dataset.t; saisie.cat = null; peindre(); return; }
      const c = ev.target.closest("[data-cat]"); if (c) { saisie.cat = c.dataset.cat; peindre(); return; }
      const m = ev.target.closest("[data-m]"); if (m) { $("#bu-m", dlg).value = nf.format(+m.dataset.m); return; }
      const h = ev.target.closest("[data-rep]");
      if (h) { const [c, mt] = h.dataset.rep.split("|"); saisie.cat = c; $("#bu-m", dlg).value = nf.format(+mt); dlg.querySelector("form").requestSubmit(); return; }
      if (ev.target.closest(".bu-micro")) dicter();
      if (ev.target.closest(".bu-imp-l")) { dlg.close(); importerReleve(); }
    });
    $("#bu-m", dlg).addEventListener("input", (ev) => { const n = lireNombre(ev.target.value); ev.target.value = n ? nf.format(n) : ""; });
    dlg.querySelector("form").addEventListener("submit", async (ev) => {
      ev.preventDefault();
      const montant = lireNombre($("#bu-m", dlg).value);
      if (!montant) { $("#bu-m", dlg).focus(); app().toast("Indiquez le montant."); return; }
      const cat = saisie.cat || (saisie.type === "revenu" ? (S.profil?.rythme === "jour" ? "recette" : "salaire") : "autres");
      const m = { date: auj(), type: saisie.type, montant, categorie: cat, enveloppe: saisie.type === "depense" ? catDep(cat)[2] : null,
                  recurrent: !!dlg.querySelector("#bu-rec")?.checked, credit: !!dlg.querySelector("#bu-cre")?.checked };
      const b = dlg.querySelector(".bu-ok-b"); b.disabled = true;
      try {
        const x = await app().budget.ajouter(m);
        S.mv.unshift(x || { ...m, id: Date.now() }); dlg.close();
        const c = calculs();
        app().toast(saisie.type === "revenu" ? `${F(montant)} gagnés, bravo.` : `${F(montant)} notés.`,
          { detail: saisie.type === "revenu" ? `Pensez à garder ${F(montant * c.part(3))} tout de suite.` : `Il vous reste ${F(c.duJour)} pour aujourd'hui.`,
            actions: saisie.type === "revenu" ? [{ label: "Je garde", fn: () => document.querySelector("[data-coffre='verser']")?.click() }] : [] });
        rendre();
      } catch (e) { app().toast("Enregistrement impossible : " + (e.message || e)); }
      finally { b.disabled = false; }
    });
    return dlg;
  }
  function peindre() {
    const complet = S.profil?.mode === "complet";
    const rev = saisie.type === "revenu", t = $(".bu-dlg-t", dlg);
    $(".bu-dlg-tt", t).textContent = rev ? "J'ai gagné" : "J'ai dépensé";
    const ec = $("#bu-ec", dlg), k = rev ? "gagne" : "depense"; if (ec.dataset.k !== k) { ec.dataset.k = k; ec.innerHTML = ecoute(k); }
    const tu = $(".bu-tuile", t); tu.className = `bu-tuile petit${rev ? "" : " clair"}`; tu.innerHTML = ic(rev ? P.plus : P.moins, rev ? "#fff" : "currentColor");
    const cats = saisie.type === "revenu" ? REV.map(([k, l]) => [k, l]) : catsDep();
    $("#bu-cats", dlg).innerHTML = cats.map(([k, l]) => `<button type="button" class="bu-cat" data-cat="${k}" aria-pressed="${saisie.cat === k}">
      <span class="bu-tuile ${saisie.cat === k ? "" : "clair"}">${ic(P[k] || P.autres, saisie.cat === k ? "#fff" : "currentColor")}</span>${l}</button>`).join("");
    const puces = saisie.type === "revenu" ? (S.profil?.rythme === "jour" ? [2000, 5000, 10000, 20000] : [50000, 100000, 200000, 400000]) : [500, 1000, 2500, 5000];
    // « Comme d'habitude » : les 3 dépenses les plus fréquentes du mois, enregistrées en une touche
    const freq = new Map();
    for (const m of S.mv) if (m.type === saisie.type && m.type !== "rien" && m.date >= ilya(30) && +m.montant > 0) {
      const k = m.categorie + "|" + (+m.montant); freq.set(k, (freq.get(k) || 0) + 1);
    }
    const hab = [...freq.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 3);
    $("#bu-hab", dlg).innerHTML = hab.length ? `<span class="small muted">Comme d'habitude :</span>` + hab.map(([k]) => { const [c, mt] = k.split("|");
      return `<button type="button" class="bu-hab" data-rep="${esc(k)}"><span class="bu-tuile clair petit">${ic(P[c] || P.autres)}</span>${esc(libCat({ type: saisie.type, categorie: c }))} ${F(mt)}</button>`; }).join("") : "";
    $("#bu-mp", dlg).innerHTML = puces.map((v) => `<button type="button" class="bu-puce" data-m="${v}">${nf.format(v)}</button>`).join("");
    $("#bu-opt", dlg).innerHTML = complet && saisie.type === "depense"
      ? `<label><input type="checkbox" id="bu-rec"> Revient chaque mois</label><label><input type="checkbox" id="bu-cre"> Payé à crédit</label>` : "";
  }
  function ouvrir(type) {
    dialogue(); saisie = { type, cat: null };
    $("#bu-m", dlg).value = ""; $(".bu-voix-r", dlg).textContent = "";
    peindre(); dlg.showModal(); setTimeout(() => $("#bu-m", dlg).focus(), 60);
  }
  // dictée : « j'ai payé 2 500 de taxi », « j'ai gagné 12 000 aujourd'hui »
  const MOTS = { transport: /taxi|\bbus\b|\bcar\b|moto|essence|carburant|transport|clando|wôrô|woro/i, nourriture: /march|\briz\b|\bpain|nourrit|manger|repas|cuisine|poisson|viande/i,
    logement: /loyer|maison|chambre|logement/i, famille: /famille|maman|papa|enfant|frère|soeur|sœur|parent/i, sante: /santé|sante|médic|medic|pharma|hôpital|hopital|docteur/i,
    ecole: /école|ecole|scolar|fourniture|cahier/i, ceremonie: /baptême|bapteme|mariage|funéraille|funeraille|cérémon|ceremon|fête|fete/i,
    factures: /facture|électric|electric|\beau\b|courant|crédit téléphone|senelec|sde\b/i,
    abonnements: /abonnement|canal|netflix|internet|wifi|wi-fi|forfait|spotify/i, sorties: /sortie|restau|maquis|cinéma|cinema|\bbar\b/i,
    habillement: /habit|vêtement|vetement|chaussure|tailleur|tissu|pagne/i, credit: /\bcrédit\b(?! téléphone)|remboursement|échéance|echeance|\bprêt\b|\bpret\b/i };
  function dicter() {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition, out = $(".bu-voix-r", dlg);
    if (!R) { out.textContent = "La dictée n'est pas disponible ici : utilisez le micro de votre clavier."; return; }
    const r = new R(); r.lang = "fr-FR"; r.interimResults = false;
    out.textContent = "Je vous écoute…";
    r.onresult = (ev) => {
      const t = ev.results[0][0].transcript;
      out.textContent = `« ${t} »`;
      const n = lireNombre((t.match(/\d[\d\s.]*/) || [""])[0]);
      if (n) $("#bu-m", dlg).value = nf.format(n);
      if (/gagn|reçu|recu|vendu|recette|salaire/i.test(t)) saisie.type = "revenu";
      else if (/pay|dépens|depens|achet/i.test(t)) saisie.type = "depense";
      if (saisie.type === "depense") saisie.cat = Object.keys(MOTS).find((k) => MOTS[k].test(t)) || saisie.cat;
      peindre();
    };
    r.onerror = () => { out.textContent = "Je n'ai pas compris. Réessayez, ou tapez le montant."; };
    try { r.start(); } catch (e) { out.textContent = ""; }
  }

  // lit les champs du simulateur (s'ils sont à l'écran)
  function lireAvenir() {
    const n = (id) => { const e = document.getElementById(id); return e ? lireNombre(e.value) : undefined; };
    const age = n("av-age"); if (age !== undefined) S.avenirAge = Math.min(90, age) || S.avenirAge;
    const pm = n("av-pm"), pat = n("av-pat"), dep = n("av-dep");
    if (pm !== undefined) { S.avenirPmBrut = pm; S.avenirPm = parMoisDe(pm, S.avenirPmF); }
    if (dep !== undefined) { S.avenirDepBrut = dep; S.avenirDep = Math.max(1, parMoisDe(dep, S.avenirDepF)); }
    if (pat !== undefined) S.avenirPat = pat;
  }
  // ------------------------------------------------------------------ actions
  // ------------------------------------------------------------------ Créer mon budget en 3 écrans à grandes images (2026.11)
  // 1. ce qui rentre → 2. je garde d'abord → 3. mes dépenses. Au début du mois, le budget du mois est proposé
  // d'après ce qui a été noté le mois écoulé : on valide ou on ajuste, sans rien rechercher.
  const GARDE = ["serre", "equilibre", "batisseur", "fourmi"];          // 15, 20, 30 ou 40 % gardés d'abord
  const moisCle = (dec = 0) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + dec); return iso(d).slice(0, 7); };
  const moisNom = (k) => new Date(k + "-01T00:00:00").toLocaleDateString("fr-FR", { month: "long" });
  const arrondir = (n) => Math.ceil((+n || 0) / 500) * 500;
  const somme = (o) => Object.values(o || {}).reduce((a, x) => a + (+x || 0), 0);
  function reelDuMois(k) {                                            // dépenses et revenus notés un mois donné, par catégorie
    const dep = {}, rev = {}, jours = new Set(); let n = 0;
    for (const m of S.mv) {
      if (!m.date || m.date.slice(0, 7) !== k) continue;
      jours.add(m.date);
      if (m.type !== "depense" && m.type !== "revenu") continue;
      const t = m.type === "depense" ? dep : rev, c = m.categorie || "autres";
      t[c] = (t[c] || 0) + (+m.montant || 0); if (m.type === "depense") n++;
    }
    return { dep, rev, n, jours: jours.size };
  }
  // le budget du mois est proposé les 10 premiers jours, si le mois écoulé a été noté (8 jours au moins)
  // et si le budget de ce mois n'a pas déjà été validé ni la proposition écartée
  function propositionDue() {
    if (!S.profil || new Date().getDate() > 10) return false;
    const ch = S.profil.charges || {}, k = moisCle(0);
    if (ch.mois === k) return false;
    try { if (localStorage.getItem("bafi-prop-" + k)) return false; } catch (e) { /* stockage indisponible */ }
    const r = reelDuMois(moisCle(-1));
    return r.jours >= 8 && r.n >= 5;
  }
  let dlgF = null, FX = null;
  function revenusDepart() {
    const pv = prevu(S.profil), jour = S.profil?.rythme === "jour";
    if (somme(pv.revenus)) return { ...pv.revenus };
    const r = reelDuMois(moisCle(-1)).rev;
    if (somme(r)) return Object.fromEntries(Object.entries(r).map(([k, x]) => [k, arrondir(x)]));
    const base = +S.profil?.revenu || 0;
    return base ? { [jour ? "recette" : "salaire"]: jour ? base * 26 : base } : {};
  }
  function ouvrirFlux(mode) {                                         // mode : "creer" (3 écrans) ou "proposition"
    const p = S.profil || {}, pv = prevu(p);
    FX = { etape: mode === "proposition" ? "prop" : 1, jour: p.rythme === "jour", rev: revenusDepart(), garde: GARDE.includes(p.profil) ? p.profil : "equilibre",
           dep: { ...pv.depenses }, sel: null, mode, modif: mode === "creer" && somme(pv.depenses) > 0 };   // modif : un budget prévu existe déjà
    const r = reelDuMois(moisCle(-1));
    FX.avant = r.dep; FX.prevuAvant = pv.depenses;                   // ce qui a été dépensé le mois écoulé, en repère
    if ((mode === "proposition" || !somme(FX.dep)) && somme(r.dep)) FX.dep = Object.fromEntries(Object.entries(r.dep).map(([k, x]) => [k, arrondir(x)]));
    if (!dlgF) {
      document.body.insertAdjacentHTML("beforeend", `<dialog id="dlg-flux" class="bu-dlg bu-flux" aria-labelledby="fx-t"><div class="bu-form fx-c"></div></dialog>`);
      dlgF = $("#dlg-flux");
      dlgF.addEventListener("click", clicFlux);
      dlgF.addEventListener("input", (ev) => {
        const i = ev.target.closest("[data-fx-m]"); if (!i) return;
        const n = Math.min(1e10, lireNombre(i.value)); i.value = n ? nf.format(n) : "";
        const [t, k] = i.dataset.fxM.split(":");
        const val = t === "rev" && k === "recette" && FX.jour ? n * 26 : n;
        if (t === "rev") FX.rev[k] = val; else FX.dep[k] = val;
        majTotaux();
      });
    }
    peindreF(); dlgF.showModal();
  }
  const totalRev = () => somme(FX.rev);
  const gardeMois = () => Math.round(totalRev() * (PROFILS[FX.garde] || PROFILS.equilibre)[3] / 100);
  const resteRep = () => totalRev() - gardeMois() - somme(FX.dep);
  function majTotaux() {
    const t = $(".fx-tot b", dlgF); if (t) t.textContent = F(totalRev());
    const r = $(".fx-reste", dlgF);
    if (r) { const x = resteRep(), base = Math.max(1, totalRev() - gardeMois());
      r.innerHTML = x >= 0 ? `<span>Reste à répartir</span><b>${F(x)}</b>` : `<span class="bad">Vous dépassez de</span><b class="bad">${F(-x)}</b>`;
      const j = $(".fx-jauge i", dlgF); if (j) j.style.width = Math.min(100, Math.round(100 * somme(FX.dep) / base)) + "%"; }
    const sel = FX.sel && $(`[data-fx="dep"][data-v="${FX.sel}"] small`, dlgF); if (sel) sel.textContent = FX.dep[FX.sel] ? F(FX.dep[FX.sel]) : "+ montant";
    $$("[data-fx='rev']", dlgF).forEach((b) => { const s = $("small", b); if (s) s.textContent = FX.rev[b.dataset.v] ? F(FX.rev[b.dataset.v]) : ""; });
  }
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const enteteF = (n) => `<div class="fx-haut"><button type="button" class="fx-rond" data-fx="${n > 1 ? "retour" : "fermer"}" aria-label="${n > 1 ? "Retour" : "Fermer"}">${ic(n > 1 ? '<path d="M19 12H5M11 6l-6 6 6 6"/>' : '<path d="M6 6l12 12M18 6L6 18"/>')}</button>
      <p class="fx-titre">${FX?.modif ? "Modifier mon budget" : "Créer mon budget"}</p><span class="fx-rond vide"></span></div>
    <div class="fx-prog" role="progressbar" aria-label="Progression" aria-valuemin="1" aria-valuemax="3" aria-valuenow="${n}">${[1, 2, 3].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}<span class="small muted">${n} sur 3</span></div>`;
  function peindreF() {
    const c = $(".fx-c", dlgF), e = FX.etape;
    if (e === 1) c.innerHTML = `${enteteF(1)}<h2 id="fx-t" class="bu-q">Ce qui rentre chaque mois</h2>
      <p class="small muted">Touchez vos sources d'argent, puis indiquez le montant.</p>
      <div class="bu-grille fx-deux">${REV.map(([k, l]) => `<button type="button" class="bu-cat fx-t" data-fx="rev" data-v="${k}" aria-pressed="${k in FX.rev}">
        <span class="bu-tuile ${k in FX.rev ? "" : "clair"}">${ic(P[k] || P.autre_rev, k in FX.rev ? "#fff" : "currentColor")}</span>${l}<small>${FX.rev[k] ? F(FX.rev[k]) : ""}</small></button>`).join("")}</div>
      ${Object.keys(FX.rev).map((k) => { const parJour = k === "recette" && FX.jour, v = parJour ? Math.round((FX.rev[k] || 0) / 26) : FX.rev[k];
        return `<label class="bu-champ">${esc((REV.find((r) => r[0] === k) || REV[3])[1])} : combien ${parJour ? "par jour" : "par mois"} ?
          <span class="bu-montant fx-m"><input data-fx-m="rev:${k}" inputmode="numeric" autocomplete="off" placeholder="0" value="${v ? nf.format(v) : ""}"><span>F</span></span></label>`; }).join("")}
      ${somme(reelDuMois(moisCle(-1)).rev) ? `<p class="small muted">Repris de ce que vous avez noté en ${esc(moisNom(moisCle(-1)))} : il suffit de vérifier.</p>` : ""}
      <p class="fx-tot"><span>Ce mois-ci, j'attends</span><b>${F(totalRev())}</b></p>
      <div class="bu-actions"><button type="button" class="btn" data-fx="fermer">Annuler</button><button type="button" class="btn primary" data-fx="suite">Suivant</button></div>`;
    else if (e === 2) c.innerHTML = `${enteteF(2)}<div class="fx-centre"><span class="bu-tuile amb fx-grand">${ic(P.coffre)}</span>
        <h2 id="fx-t" class="bu-q">Je garde d'abord</h2><p class="small muted">Dès que l'argent rentre, une part va de côté. On dépense ensuite le reste.</p>${ecoute("garde")}</div>
      <fieldset class="fs fx-choix"><legend>Combien garder chaque mois ?</legend>${GARDE.map((k) => { const [nom, , , pct] = PROFILS[k];
        return `<button type="button" class="fx-opt" data-fx="garde" data-v="${k}" aria-pressed="${FX.garde === k}"><span><b>${pct} % de ce qui rentre</b>
          <small>${F(Math.round(totalRev() * pct / 100))} par mois · profil ${esc(nom)}</small></span>${k === "equilibre" ? `<span class="fx-conseil">Conseillé</span>` : ""}</button>`; }).join("")}</fieldset>
      <div class="fx-etages"><span><span class="bu-tuile petit">${ic(P.securite, "#fff")}</span><b>1 · Ma sécurité</b><small>pour les imprévus</small></span>
        <span><span class="bu-tuile amb petit">${ic(P.tabaski)}</span><b>2 · Mes projets</b><small>Tabaski, rentrée…</small></span></div>
      <div class="bu-actions"><button type="button" class="btn" data-fx="retour">Retour</button><button type="button" class="btn primary" data-fx="suite">Suivant</button></div>`;
    else if (e === 3) {
      const sel = FX.sel ? catDep(FX.sel) : null;
      c.innerHTML = `${enteteF(3)}<h2 id="fx-t" class="bu-q">Mes dépenses du mois</h2>
      <p class="small muted">Touchez une image, puis indiquez un montant. Bleu : l'essentiel. Ambre : les plaisirs.</p>
      <div class="fx-repart"><p class="fx-reste"></p><div class="bu-jauge fx-jauge"><i style="width:0"></i></div></div>
      <div class="bu-grille fx-dep">${DEP.map(([k, l, env]) => `<button type="button" class="bu-cat fx-t${env === "envies" ? " plaisir" : ""}" data-fx="dep" data-v="${k}" aria-pressed="${FX.sel === k}">
        <span class="bu-tuile ${env === "envies" ? "amb" : "clair"}">${ic(P[k] || P.autres)}</span>${l}<small>${FX.dep[k] ? F(FX.dep[k]) : "+ montant"}</small></button>`).join("")}</div>
      ${sel ? `<label class="bu-champ fx-edit">${esc(sel[1])} : combien par mois ?<span class="bu-montant fx-m"><input data-fx-m="dep:${sel[0]}" inputmode="numeric" autocomplete="off" placeholder="0" value="${FX.dep[sel[0]] ? nf.format(FX.dep[sel[0]]) : ""}"><span>F</span></span></label>
        ${FX.avant?.[sel[0]] ? `<p class="small muted">En ${esc(moisNom(moisCle(-1)))}, vous avez dépensé ${F(FX.avant[sel[0]])}.</p>` : ""}` : ""}
      <div class="bu-actions"><button type="button" class="btn" data-fx="retour">Retour</button><button type="button" class="btn primary" data-fx="valider">Valider mon budget</button></div>`;
      majTotaux();
      if (sel) setTimeout(() => $(".fx-edit input", dlgF)?.focus(), 30);
    }
    else if (e === "prop") {
      const k0 = moisCle(0), k1 = moisCle(-1), lignes = Object.entries(FX.dep).filter(([, x]) => +x > 0).sort((a, b) => b[1] - a[1]);
      c.innerHTML = `<div class="fx-haut"><button type="button" class="fx-rond" data-fx="plus-tard" aria-label="Fermer">${ic('<path d="M6 6l12 12M18 6L6 18"/>')}</button>
          <img src="../logo-bimbim.svg?v=bimbim1" alt="" width="40" height="40"><span class="fx-rond vide"></span></div>
        <div class="fx-centre"><h2 id="fx-t" class="bu-q">Votre budget de ${esc(moisNom(k0))} est prêt</h2>
          <p class="small muted">Préparé à partir de ce que vous avez noté en ${esc(moisNom(k1))}. Vous n'avez rien à rechercher.</p></div>
        <div class="fx-trois"><span class="rev"><small>Rentrées</small><b>${F(totalRev())}</b></span><span class="amb"><small>Je garde</small><b>${F(gardeMois())}</b></span>
          <span class="dep"><small>Dépenses</small><b>${F(somme(FX.dep))}</b></span></div>
        <ul class="bu-pv-l fx-prop">${lignes.map(([k, x]) => { const avant = FX.avant?.[k] || 0, pv = +FX.prevuAvant?.[k] || 0, trop = pv && avant > pv * 1.1;
          return `<li><span class="bu-tuile ${catDep(k)[2] === "envies" ? "amb" : "clair"} petit">${ic(P[k] || P.autres)}</span><span class="bu-op-l"><b>${esc(catDep(k)[1])}</b>
            <small>${esc(moisNom(k1))} : ${F(avant)}${trop ? ` · <span class="bad">dépassé</span>` : ""}</small></span><b class="num">${F(x)}</b></li>`; }).join("")}</ul>
        ${resteRep() < 0 ? `<p class="small bad">Ces dépenses dépassent ce qui rentre, après ce que vous gardez, de ${F(-resteRep())}. Ajustez une ligne ou deux.</p>` : ""}
        <div class="bu-actions"><button type="button" class="btn" data-fx="ajuster">Ajuster</button><button type="button" class="btn primary" data-fx="valider">Valider ce budget</button></div>`;
    }
  }
  async function clicFlux(ev) {
    if (ev.target === dlgF) return;                              // pas de fermeture par le fond : on ne perd pas sa saisie
    const b = ev.target.closest("[data-fx]"); if (!b) return;
    const a = b.dataset.fx, v = b.dataset.v;
    if (a === "fermer") dlgF.close();
    else if (a === "plus-tard") { try { localStorage.setItem("bafi-prop-" + moisCle(0), "1"); } catch (e) { /* rien */ } dlgF.close(); rendre(); }
    else if (a === "retour") { FX.etape = Math.max(1, FX.etape - 1); peindreF(); }
    else if (a === "ajuster") { FX.etape = 1; peindreF(); }
    else if (a === "rev") { if (v in FX.rev) delete FX.rev[v]; else FX.rev[v] = 0; peindreF(); $(`[data-fx-m="rev:${v}"]`, dlgF)?.focus(); }
    else if (a === "garde") { FX.garde = v; peindreF(); }
    else if (a === "dep") { FX.sel = FX.sel === v ? null : v; peindreF(); }
    else if (a === "suite") {
      if (FX.etape === 1 && !totalRev()) { app().toast("Indiquez au moins une rentrée d'argent."); $("[data-fx-m]", dlgF)?.focus(); return; }
      FX.etape += 1; FX.sel = FX.etape === 3 ? null : FX.sel; peindreF();
    }
    else if (a === "valider") {
      const dep = Object.fromEntries(Object.entries(FX.dep).filter(([, x]) => +x > 0)), rev = Object.fromEntries(Object.entries(FX.rev).filter(([, x]) => +x > 0));
      const tot = somme(rev), ry = FX.jour ? "jour" : "mois";
      // C13 (commentaire CT-BAF-027) : en plus de l'alerte, un budget dont les dépenses dépassent les rentrées n'est pas enregistré
      if (somme(dep) > tot) {
        app().toast("Vos dépenses dépassent vos rentrées : budget non enregistré.", { detail: `Dépenses ${F(somme(dep))} pour ${F(tot)} de rentrées : réduisez-les d'au moins ${F(somme(dep) - tot)}.` });
        return;
      }
      b.disabled = true;
      await sauver({ charges: { depenses: dep, revenus: rev, mois: moisCle(0) }, profil: FX.garde, rythme: ry, ...(tot ? { revenu: ry === "jour" ? Math.round(tot / 26) : tot } : {}) });
      // C14 (commentaire CT-BAF-029) : à la création, le plan pour garder suit la fréquence des rentrées
      // (rentrées par jour → chaque jour ouvré ; par mois → chaque mois), si aucun plan n'existe ; modifiable dans Mon coffre
      let plan = null;
      if (!FX.modif && gardeMois() > 0) {
        const quotidien = ry === "jour", montant = quotidien ? Math.ceil(gardeMois() / 21.7 / 100) * 100 : Math.round(gardeMois() / 500) * 500;
        try { plan = await app().planAuto?.({ montant, rythme: quotidien ? "quotidien" : "mensuel" }); } catch (e) { plan = null; }
      }
      dlgF.close();
      app().toast(FX.modif ? "Budget prévu enregistré." : "Votre budget est enregistré.", { detail: plan
        ? `Votre plan pour garder est prêt : ${F(plan.montant)} ${plan.rythme === "quotidien" ? "chaque jour ouvré" : "chaque mois"}. Modifiable dans Mon coffre.`
        : `Vous gardez ${F(gardeMois())} par mois, et vous verrez le dépensé face au prévu.` });
    }
  }
  // passage à l'étape 3 : la sécurité est pleine et le coffre a atteint 100 000 F (le seuil pour aller vers une SGI) ;
  // proposé une fois, puis de nouveau 30 jours après « Plus tard »
  function blocEtape3(c) {
    if (app().placements?.() || !(c.securiteObj > 0 && c.securite >= c.securiteObj && c.solde >= 100000)) return "";
    try { const t = +localStorage.getItem("bafi-etape3"); if (t && Date.now() - t < 30 * 864e5) return ""; } catch (e) { /* rien */ }
    const prenom = app().profil?.()?.prenom;
    return `<section class="card bu-etape3"><img src="../logo-bimbim.svg?v=bimbim1" alt="" width="48" height="48">
      <div class="bu-op-l"><b>Bravo${prenom ? " " + esc(prenom) : ""}, vous êtes prêt pour l'étape 3</b>
        <ol class="bu-e3"><li class="ok">Je note ✓</li><li class="ok">Je garde ✓</li><li class="on">Je fais grandir</li></ol>
        <p class="small">Votre sécurité est remplie et ${F(c.solde)} sont gardés. Votre épargne peut maintenant travailler pour vous.</p>
        ${ecoute("sgi")}<div class="bu-e3-b"><button type="button" class="btn primary small" data-bu="investir">Commencer l'étape 3</button>
          <button type="button" class="btn link small" data-bu="etape3-plus-tard">Plus tard</button></div>
        <p class="small muted">Bafi Finance ne garde pas votre argent : c'est vous qui l'envoyez à votre SGI. Investir comporte un risque de perte.</p></div></section>`;
  }
  // la carte du jour : budget proposé (début de mois) ou invitation à le créer
  function blocCreerBudget(c) {
    if (propositionDue()) return `<button type="button" class="card bu-pl fx-carte prop" data-bu="proposition"><img src="../logo-bimbim.svg?v=bimbim1" alt="" width="40" height="40">
      <span class="bu-op-l"><b>Votre budget de ${esc(moisNom(moisCle(0)))} est prêt</b><small>Préparé d'après ${esc(moisNom(moisCle(-1)))} : à valider en une touche</small></span><span aria-hidden="true">›</span></button>`;
    if (somme(c.pv.depenses)) return "";
    return `<button type="button" class="card bu-pl fx-carte" data-bu="creer-budget"><span class="bu-tuile petit">${ic('<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11"/><path d="M20 11h-4a2 2 0 0 0 0 4h4"/>', "#fff")}</span>
      <span class="bu-op-l"><b>Créer mon budget du mois</b><small>3 écrans · ou notez d'abord, on vous le proposera</small></span><span aria-hidden="true">›</span></button>`;
  }

  // ------------------------------------------------------------ Importer une capture (2026.11) : Wave, Orange Money, relevé, cahier
  // La capture (ou la photo d'un cahier de dépenses) est lue par la fonction « lire-depenses » ; chaque opération arrive avec
  // une catégorie proposée d'après son libellé. On valide ligne par ligne ; sans réponse, la ligne en cours est enregistrée
  // au bout de 10 secondes, puis la suivante démarre. Les lignes douteuses, les doublons et les retraits attendent un choix.
  // Le libellé n'est jamais enregistré (seuls date, montant, type et catégorie le sont) ; l'import s'annule d'une touche.
  const DELAI = 10;
  let dlgR = null, RL = null;
  const versB64 = (blob) => new Promise((ok, ko) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = ko; r.readAsDataURL(blob); });
  async function reduireImage(f) {
    try {
      const img = await createImageBitmap(f), k = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const b = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85));
      return { type: "image/jpeg", donnees: await versB64(b) };
    } catch (e) { return { type: f.type || "image/jpeg", donnees: await versB64(f) }; }
  }
  function blocImport() {
    return `<button type="button" class="card bu-pl bu-imp-c" data-bu="importer-releve"><span class="bu-tuile petit">${ic('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>', "#fff")}</span>
      <span class="bu-op-l"><b>Importer une capture</b><small>Wave, Orange Money, relevé ou photo de mon cahier : les opérations se remplissent toutes seules</small></span><span aria-hidden="true">›</span></button>`;
  }
  function importerReleve() {
    if (!essentiel()) { app().voirFormules?.(); return; }
    if (!app().budget?.lireDepenses) return;
    const i = document.createElement("input");
    i.type = "file"; i.accept = "image/*,application/pdf"; i.multiple = true;
    i.addEventListener("change", () => lireReleves([...i.files].slice(0, 5)));
    i.click();
  }
  function dialogueR() {
    if (dlgR) return dlgR;
    document.body.insertAdjacentHTML("beforeend", `<dialog id="dlg-releve" class="bu-dlg bu-flux" aria-labelledby="rl-t"><div class="bu-form rl-c"></div></dialog>`);
    dlgR = $("#dlg-releve");
    dlgR.addEventListener("click", clicR);
    dlgR.addEventListener("change", (ev) => {
      const s = ev.target.closest("[data-rl-cat]"); if (!s) return;
      const i = +s.dataset.rlCat, l = RL.lignes[i]; l.categorie = s.value; l.doute = false; l.touchee = false;
      const tu = s.closest(".rl-l")?.querySelector(".bu-tuile"); if (tu) tu.innerHTML = ic(P[l.categorie] || P.autres, l.type === "revenu" ? "#fff" : "currentColor");
      s.closest(".rl-l")?.querySelector(".rl-note")?.remove();
      if (l.etat === "attente") demarrer(i);                         // la catégorie changée : ses 10 secondes repartent
    });
    dlgR.addEventListener("close", () => { arreterMinuteur(); if (RL?.ids.length) finImport(); });
    return dlgR;
  }
  async function lireReleves(fichiers) {
    if (!fichiers.length) return;
    dialogueR();
    RL = { lignes: [], ids: [], erreurs: [], source: null, timer: null, enCours: -1, reste: DELAI };
    $(".rl-c", dlgR).innerHTML = `<div class="fx-centre rl-lecture"><div class="imp-roue" aria-hidden="true"></div><p class="rl-etat" aria-live="polite">Lecture… quelques secondes.</p></div>`;
    dlgR.showModal();
    for (let n = 0; n < fichiers.length; n++) {
      const f = fichiers[n];
      $(".rl-etat", dlgR).textContent = `Lecture de « ${f.name || "photo"} »${fichiers.length > 1 ? ` (${n + 1} sur ${fichiers.length})` : ""}… quelques secondes.`;
      try {
        const pdf = f.type === "application/pdf" || /\.pdf$/i.test(f.name || "");
        if (pdf && f.size > 6.5e6) throw new Error("PDF trop lourd (6 Mo au plus)");
        const { type, donnees } = pdf ? { type: "application/pdf", donnees: await versB64(f) } : await reduireImage(f);
        const r = await app().budget.lireDepenses(type, donnees);
        RL.source = RL.source || r?.source || null;
        for (const x of (r?.lignes || []).slice(0, 80)) RL.lignes.push(normaliser(x));
      } catch (e) { RL.erreurs.push(`${f.name || "Photo"} : ${e.message || e}`); if (e.quota) break; }
    }
    peindreR(); demarrer();
  }
  const CATS_DEP = new Set(DEP.map((c) => c[0])), CATS_REV = new Set(REV.map((c) => c[0]));
  function normaliser(x) {
    const type = ["depense", "revenu", "transfert"].includes(x?.type) ? x.type : "depense";
    let date = /^\d{4}-\d{2}-\d{2}$/.test(x?.date || "") ? x.date : auj();
    if (date > auj()) date = auj();
    const montant = Math.min(1e10, Math.round(Math.abs(+x?.montant || 0)));
    const cats = type === "revenu" ? CATS_REV : CATS_DEP;
    const categorie = cats.has(x?.categorie) ? x.categorie : type === "revenu" ? "autres" : "autres";
    const doublon = S.mv.some((m) => m.date === date && m.type === type && +m.montant === montant);
    const doute = (+x?.confiance || 0) < 0.6 || !montant;
    // un retrait ou un transfert entre ses comptes n'est ni gagné ni dépensé : proposé, jamais enregistré seul
    return { date, montant, type, categorie, libelle: String(x?.libelle || "").slice(0, 80), doublon, doute, etat: type === "transfert" ? "ignoree" : "attente", touchee: false };
  }
  const attendChoix = (l) => l.doublon || l.doute;
  function demarrer(prio) {
    arreterMinuteur();
    const libre = (l) => l && l.etat === "attente" && !attendChoix(l) && !l.touchee;
    const i = libre(RL.lignes[prio]) ? prio : RL.lignes.findIndex(libre);
    RL.enCours = i; RL.reste = DELAI;
    if (i < 0) { majR(); return; }
    RL.timer = setInterval(() => {
      if (!dlgR.open) return arreterMinuteur();
      RL.reste -= 1;
      if (RL.reste <= 0) { arreterMinuteur(); valider(i, true); return; }
      majR();
    }, 1000);
    majR();
  }
  function arreterMinuteur() { if (RL?.timer) clearInterval(RL.timer); if (RL) RL.timer = null; }
  async function valider(i, auto) {
    const l = RL.lignes[i]; if (!l || l.etat !== "attente") return;
    if (!l.montant) { l.etat = "ignoree"; peindreR(); demarrer(); return; }
    l.etat = "envoi"; majR();
    const m = { date: l.date, type: l.type === "revenu" ? "revenu" : "depense", montant: l.montant, categorie: l.categorie,
                enveloppe: l.type === "revenu" ? null : catDep(l.categorie)[2], recurrent: false, credit: false };
    try {
      const x = await app().budget.ajouter(m);
      S.mv.unshift(x || { ...m, id: Date.now() + i }); if (x?.id) RL.ids.push(x.id); else RL.ids.push(null);
      l.etat = "ok"; l.auto = !!auto;
    } catch (e) { l.etat = "attente"; l.touchee = true; app().toast("Enregistrement impossible : " + (e.message || e)); }
    peindreR(); demarrer();
  }
  function peindreR() {
    const c = $(".rl-c", dlgR), L = RL.lignes, src = { wave: "Wave", orange_money: "Orange Money", free_money: "Free Money", banque: "un relevé bancaire", cahier: "votre cahier" }[RL.source];
    const restant = L.filter((l) => l.etat === "attente" && !l.doublon).length;
    if (!L.length) {
      c.innerHTML = `<h2 id="rl-t" class="bu-q">Aucune opération trouvée</h2>
        <p class="small">${RL.erreurs.length ? esc(RL.erreurs.join(" · ")) : "La capture n'a pas pu être lue. Essayez une photo nette, bien éclairée, avec les montants visibles."}</p>
        <div class="bu-actions"><button type="button" class="btn" data-rl="fermer">Fermer</button><button type="button" class="btn primary" data-rl="autre">Choisir une autre capture</button></div>`;
      return;
    }
    c.innerHTML = `<div class="fx-haut"><span class="fx-rond vide"></span><p class="fx-titre">Importer une capture</p><button type="button" class="fx-rond" data-rl="fermer" aria-label="Fermer">${ic('<path d="M6 6l12 12M18 6L6 18"/>')}</button></div>
      <h2 id="rl-t" class="bu-q">${L.length} opération${L.length > 1 ? "s" : ""} trouvée${L.length > 1 ? "s" : ""}${src ? ` dans ${esc(src)}` : ""}</h2>
      <p class="small muted">Vérifiez la catégorie proposée. Sans réponse, chaque ligne est enregistrée au bout de ${DELAI} secondes. Les lignes marquées « à vérifier » attendent votre choix.</p>
      ${RL.erreurs.length ? `<p class="small bad">${esc(RL.erreurs.join(" · "))}</p>` : ""}
      <ul class="rl-liste">${L.map((l, i) => ligneR(l, i)).join("")}</ul>
      <div class="bu-actions"><button type="button" class="btn" data-rl="fermer">${restant ? "Arrêter" : "Fermer"}</button>
        <button type="button" class="btn primary" data-rl="tout"${restant ? "" : " disabled"}>${restant ? `Tout valider (${restant})` : "Terminé ✓"}</button></div>`;
    majR();
  }
  function ligneR(l, i) {
    const rev = l.type === "revenu", cats = rev ? REV : catsDep();
    const etat = l.etat === "ok" ? `<span class="rl-ok">✓ ${l.auto ? "Enregistrée" : "Validée"}</span>` : l.etat === "ignoree" ? `<span class="muted small">Ignorée</span>`
      : l.etat === "envoi" ? `<span class="muted small">…</span>`
      : `<button type="button" class="btn small" data-rl="ignorer" data-i="${i}" aria-label="Ignorer cette ligne">Ignorer</button>
         <button type="button" class="btn small primary" data-rl="valider" data-i="${i}">Valider</button>`;
    const note = l.type === "transfert" ? "Retrait ou transfert entre vos comptes : ni gagné ni dépensé" : l.doublon ? "Déjà noté ? Une opération identique existe ce jour-là" : l.doute ? "À vérifier : lecture incertaine" : "";
    return `<li class="rl-l ${l.etat}${note ? " a-verifier" : ""}" data-rl-i="${i}">
      <span class="bu-tuile ${rev ? "" : "clair"} petit">${ic(P[l.categorie] || P.autres, rev ? "#fff" : "currentColor")}</span>
      <div class="rl-m"><div class="bu-ligne"><b class="rl-lib">${esc(l.libelle || (rev ? "Rentrée" : "Dépense"))}</b><b class="num${rev ? " good" : ""}">${rev ? "+" : l.type === "transfert" ? "" : "−"}${F(l.montant)}</b></div>
        <div class="rl-d"><span class="small muted">${new Date(l.date + "T00:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}</span>
          ${l.etat === "attente" || l.etat === "ignoree" && l.type !== "transfert" ? `<label class="rl-sel"><span class="sr-only">Catégorie</span><select data-rl-cat="${i}">${cats.map(([k, lib]) => `<option value="${k}"${k === l.categorie ? " selected" : ""}>${esc(lib)}</option>`).join("")}</select></label>` : `<span class="small">${esc(libCat({ type: rev ? "revenu" : "depense", categorie: l.categorie }))}</span>`}</div>
        ${note && l.etat !== "ok" ? `<p class="small rl-note">${note}</p>` : ""}
        ${l.type === "transfert" && l.etat === "ignoree" ? `<div class="rl-tr"><button type="button" class="btn link small" data-rl="en-depense" data-i="${i}">C'est une dépense</button></div>` : ""}
        <div class="rl-minuteur" aria-hidden="true"><i></i></div></div>
      <div class="rl-act">${etat}</div></li>`;
  }
  function majR() {
    if (!dlgR) return;
    dlgR.querySelectorAll(".rl-l").forEach((li) => {
      const i = +li.dataset.rlI, on = i === RL.enCours && RL.timer;
      li.classList.toggle("en-cours", !!on);
      const bar = $(".rl-minuteur i", li); if (bar) bar.style.width = on ? `${(100 * (DELAI - RL.reste)) / DELAI}%` : "0";
      const v = $("[data-rl='valider']", li); if (v) v.textContent = on ? `Valider (${RL.reste} s)` : "Valider";
    });
  }
  async function clicR(ev) {
    if (ev.target === dlgR) return;
    const b = ev.target.closest("[data-rl]"); if (!b) return;
    const a = b.dataset.rl, i = +b.dataset.i;
    if (a === "fermer") dlgR.close();
    else if (a === "autre") { dlgR.close(); importerReleve(); }
    else if (a === "valider") { RL.lignes[i].touchee = false; arreterMinuteur(); await valider(i, false); }
    else if (a === "ignorer") { RL.lignes[i].etat = "ignoree"; arreterMinuteur(); peindreR(); demarrer(); }
    else if (a === "en-depense") { const l = RL.lignes[i]; l.type = "depense"; l.etat = "attente"; l.touchee = true; peindreR(); demarrer(); }
    else if (a === "tout") {
      arreterMinuteur(); b.disabled = true;
      // les doublons possibles restent à confirmer un par un
      for (let k = 0; k < RL.lignes.length; k++) if (RL.lignes[k].etat === "attente" && !RL.lignes[k].doublon) await valider(k, false);
    }
  }
  function finImport() {
    const ids = RL.ids.filter(Boolean), n = RL.ids.length;
    RL.ids = [];
    rendre();
    app().toast(`${n} opération${n > 1 ? "s" : ""} importée${n > 1 ? "s" : ""}.`, { detail: "Votre budget est à jour.",
      actions: ids.length ? [{ label: "Annuler l'import", fn: async () => {
        for (const id of ids) { try { await app().budget.supprimer(id); } catch (e) { /* déjà supprimée */ } }
        S.mv = S.mv.filter((m) => !ids.includes(m.id)); rendre(); app().toast("Import annulé."); } }] : [] });
  }

  // saisie dans « Rechercher une opération » : seule la liste est redessinée, le champ garde le focus
  document.addEventListener("input", (ev) => {
    if (ev.target?.id !== "bu-rech") return;
    S.rechOps = String(ev.target.value || "").slice(0, 60);
    const res = document.getElementById("bu-rech-res"); if (!res) return;
    const c = calculs();
    res.innerHTML = resultatsOps(S.mv.filter((m) => m.type !== "rien" && m.date >= c.d0 && m.date <= c.d1).slice(0, 8), S.rechOps);
  });
  document.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-bu]");
    if (!b || !b.closest("#v-budget, #v-aujourdhui, #v-objectifs, #v-avenir, #v-portefeuille")) return;
    const a = b.dataset.bu, v = b.dataset.v;
    if (a === "rythme") { S.brouillon.rythme = v; S.etape = 2; rendre(); setTimeout(() => $("#bu-rev")?.focus(), 50); }
    else if (a === "rev-puce") { S.brouillon.revenu = +v; rendre(); }
    else if (a === "paie") { S.brouillon.revenu = lireNombre($("#bu-rev")?.value) || S.brouillon.revenu; S.brouillon.jour_paie = +v; rendre(); }
    else if (a === "suite2") { S.brouillon.revenu = lireNombre($("#bu-rev")?.value) || S.brouillon.revenu; if (!S.brouillon.revenu) { $("#bu-rev")?.focus(); return; } S.etape = 3; rendre(); }
    else if (a === "obj") { S.brouillon.objectif_icone = v; rendre(); }
    else if (a === "terminer") terminerDemarrage();
    else if (a === "heure") { S.brouillon.heure = v; rendre(); }
    else if (a === "saisir") ouvrir(v);
    else if (a === "garder") garder(+v);
    else if (a === "projet-fete") { const [i, n] = v.split("|"); if (!essentiel() && calculs().projets.length >= 2) app().voirFormules?.(); else ajouterProjet(i, n); }
    else if (a === "investir") {
      ev.preventDefault();
      const suite = () => app().allerPf?.("simulateur");
      if (app().profilInvestisseurFait && !app().profilInvestisseurFait()) app().faireProfilInvestisseur(suite); else suite();
    }
    else if (a === "etape3-plus-tard") { try { localStorage.setItem("bafi-etape3", String(Date.now())); } catch (e) { /* rien */ } rendre(); }
    else if (a === "ajout-projet") { if (!essentiel() && calculs().projets.length >= 2) app().voirFormules?.(); else ajouterProjet(); }
    else if (a === "suppr-projet") { try { await retirerProjet(v); app().toast("Projet retiré."); rendre(); } catch (e) { app().toast("Impossible : " + (e.message || e)); } }
    else if (a === "encourager") { b.disabled = true; try { await app().encouragerCercle(v); const c = (S.cercles || []).find((x) => String(x.id) === String(v)); if (c) c.jai_encourage = true; app().toast("👏 Votre cercle est encouragé."); rendre(); } catch (e) { b.disabled = false; app().toast("Impossible : " + (e.message || e)); } }
    else if (a === "cercle-projet" || a === "cercle-deux") {
      const pr = calculs().projets[0], nom = a === "cercle-deux" ? `${app().profil?.()?.prenom || "Nous"} à deux` : `${pr?.nom || "Notre projet"} ensemble`;
      try { await app().creerCercle(nom.slice(0, 40), 15); S.cerclesCharges = false; app().toast(`Cercle « ${nom} » créé.`, { detail: "Partagez son code depuis Mes cercles pour inviter vos proches." }); app().allerPf?.("cercles"); }
      catch (e) { app().toast("Impossible : " + (e.message || e)); }
    }
    else if (a === "av-pmf" || a === "av-depf") { if (a === "av-pmf") S.avenirPmF = v; else S.avenirDepF = v; S.avenirPmBrut = lireNombre($("#av-pm")?.value); S.avenirDepBrut = lireNombre($("#av-dep")?.value); rendre(); }
    else if (a === "hab-r" || a === "hab-n") { if (a === "hab-r") S.habR = v; else S.habN = +v; S.habM = lireNombre($("#av-hab")?.value) || S.habM; lireAvenir(); rendre(); }
    else if (a === "hyp") { S.avenirHyp = v; lireAvenir(); rendre(); }
    else if (a === "av-modif") { lireAvenir(); S.avenirEdit = true; rendre(); setTimeout(() => $("#av-pm")?.focus(), 50); }
    else if (a === "av-fini") { lireAvenir(); S.avenirEdit = false; rendre(); setTimeout(() => $("#v-avenir [data-bu=av-modif]")?.focus(), 50); }
    else if (a === "av-dort") { const d = $("#v-avenir .bu-def"); if (d) { d.open = true; d.querySelector("summary")?.focus(); } }
    else if (a === "avenir-calc") {
      lireAvenir();
      if (!S.avenirAge) { $("#av-age")?.focus(); app().toast("Indiquez votre âge."); return; }
      await sauver({ age: S.avenirAge });
    }
    else if (a === "simuler") { ev.preventDefault(); app().allerPf?.("simulateur"); }
    else if (a === "creer-budget" || a === "prevu-edit") ouvrirFlux("creer");
    else if (a === "proposition") ouvrirFlux("proposition");
    else if (a === "importer-releve") importerReleve();
    else if (a === "prevu-edit-ancien") { S.prevuEdit = true; rendre(); document.querySelector(".bu-prevu")?.scrollIntoView({ block: "start", behavior: "smooth" }); }
    else if (a === "prevu-ry") {
      const garde = {}; document.querySelectorAll("[data-prevu]").forEach((i) => (garde[i.dataset.prevu] = i.value));
      S.prevuRythme = v; rendre();
      document.querySelectorAll("[data-prevu]").forEach((i) => { if (garde[i.dataset.prevu] !== undefined) i.value = garde[i.dataset.prevu]; });
      const r1 = garde["rev:salaire"] ?? garde["rev:recette"]; const c1 = document.querySelector(v === "jour" ? '[data-prevu="rev:recette"]' : '[data-prevu="rev:salaire"]'); if (c1 && r1) c1.value = r1;
    }
    else if (a === "voir-budget") { ev.preventDefault(); if (location.hash === "#budget") window.scrollTo({ top: 0, behavior: "smooth" }); else location.hash = "budget"; }
    else if (a === "prevu-annuler") { S.prevuEdit = false; S.prevuAjout = []; rendre(); }
    else if (a === "prevu-ajout") {
      const garde = {}; document.querySelectorAll("[data-prevu]").forEach((i) => (garde[i.dataset.prevu] = i.value));
      S.prevuAjout = [...(S.prevuAjout || []), v]; S.prevuEdit = true; rendre();
      document.querySelectorAll("[data-prevu]").forEach((i) => { if (garde[i.dataset.prevu] !== undefined) i.value = garde[i.dataset.prevu]; });
      document.querySelector(`[data-prevu="dep:${v}"]`)?.focus();
    }
    else if (a === "prevu-ok") {
      const dep = {}, rev = {};
      document.querySelectorAll("[data-prevu]").forEach((i) => { const [t, k] = i.dataset.prevu.split(":"), n = lireNombre(i.value); if (n) (t === "dep" ? dep : rev)[k] = n; });
      const ry = S.prevuRythme || (S.profil.rythme === "jour" ? "jour" : "mois"), totRev = Object.values(rev).reduce((x, y) => x + y, 0);
      const maj = { charges: Object.keys(dep).length || Object.keys(rev).length ? { depenses: dep, revenus: rev } : null, rythme: ry };
      if (totRev) maj.revenu = ry === "jour" ? Math.round(totRev / 26) : totRev;           // revenu du profil = total prévu (par jour si recettes)
      if (ry === "mois") maj.jour_paie = Math.min(31, lireNombre($("#bu-r-paie")?.value)) || null;
      S.prevuEdit = false; S.prevuAjout = []; S.prevuRythme = null;
      await sauver(maj);
      app().toast("Budget prévu enregistré.", { detail: "Vous verrez chaque mois le dépensé face au prévu." });
      setTimeout(() => window.BafiContact?.question?.("budget-prevu", "Ce budget prévu vous est-il utile ?"), 2500);
    }

    else if (a === "mois") { S.decal = Math.max(-MOIS_MAX(), Math.min(0, (S.decal || 0) + +v)); rendre(); }
    else if (a === "formules") app().voirFormules?.();
    else if (a === "export-csv") exporterCsv();
    else if (a === "export-pdf") exporterPdf();
    else if (a === "fermer-invit") { S.invitationFermee = true; b.closest(".bu-invit")?.remove(); }
    else if (a === "cercles" || a === "coffre" || a === "placements") { ev.preventDefault(); app().allerPf?.(a === "cercles" ? "cercles" : a === "coffre" ? "epargne" : "placements"); }
    else if (a === "rec") {
      const [cat, mt] = v.split("|");
      try { const x = await app().budget.ajouter({ date: auj(), type: "depense", montant: +mt, categorie: cat, enveloppe: catDep(cat)[2], recurrent: true });
            S.mv.unshift(x || { date: auj(), type: "depense", montant: +mt, categorie: cat, recurrent: true, id: Date.now() }); app().toast(`${F(+mt)} notés.`); rendre(); }
      catch (e) { app().toast("Impossible : " + (e.message || e)); }
    }
    else if (a === "rien") {
      try { const x = await app().budget.ajouter({ date: auj(), type: "rien", montant: 0, categorie: null }); S.mv.unshift(x || { date: auj(), type: "rien", montant: 0, id: Date.now() }); }
      catch (e) { app().toast("Impossible : " + (e.message || e)); return; }
      app().toast("C'est noté : votre série continue."); rendre();
    }
    else if (a === "reprendre") { S.retourVu = true; rendre(); }
    else if (a === "op-ouvrir" || a === "op-fermer") {
      const li = b.closest(".bu-op"), ouvrir = a === "op-ouvrir" && $(".bu-op-act", li).hidden;
      $(".bu-op-act", li).hidden = !ouvrir; $(".bu-op-b", li).setAttribute("aria-expanded", String(ouvrir));
    }
    else if (a === "suppr") {
      try { await app().budget.supprimer(+v); S.mv = S.mv.filter((m) => String(m.id) !== String(v)); app().toast("Opération supprimée."); rendre(); }
      catch (e) { app().toast("Impossible : " + (e.message || e)); }
    }
    else if (a === "mode") { if ((S.profil?.mode || "simple") !== v) { await sauver({ mode: v }); app().toast(v === "complet" ? "Affichage détaillé : enveloppes et bourse." : "Affichage simple : l'essentiel."); } }
    else if (a === "reglages") {
      await sauver({ revenu: lireNombre($("#bu-r-rev").value), rythme: $("#bu-r-ry").value, objectif_nom: $("#bu-r-obj").value.trim() || null,
                     jour_paie: Math.min(31, lireNombre($("#bu-r-paie")?.value)) || null,
                     objectif_montant: lireNombre($("#bu-r-objm").value) || null });
      app().toast("Réglages enregistrés.");
    }
  });
  let gl = null;
  document.addEventListener("pointerdown", (ev) => { const b = ev.target.closest(".bu-bascule"); if (b) gl = { x: ev.clientX, b }; });
  document.addEventListener("pointerup", (ev) => {
    if (!gl) return; const dx = ev.clientX - gl.x, det = S.profil?.mode === "complet"; gl = null;
    if (Math.abs(dx) > 24 && (dx > 0) !== det) { ev.preventDefault(); sauver({ mode: dx > 0 ? "complet" : "simple" }); }
  });
  document.addEventListener("change", async (ev) => { if (ev.target.matches?.("[data-bu='profil']")) { await sauver({ profil: ev.target.value }); } });
  async function sauver(x) {
    try { await app().budget.sauverProfil({ ...S.profil, ...x }); S.profil = { ...S.profil, ...x }; rendre(); window.dispatchEvent(new Event("brvm:budget")); }
    catch (e) { app().toast("Enregistrement impossible : " + (e.message || e)); }
  }

  const accueilDetaille = () => S.charge && !S.erreur && !app()?.porteInvestisseur?.() && S.profil?.mode === "complet";
  function enrichirDetaille(v) {
    const h1 = v.querySelector("h1");
    const bourse = document.createElement("details");
    bourse.className = "card bu-bourse";
    bourse.innerHTML = `<summary><span class="bu-tuile clair petit">${ic('<path d="M3 3v18h18"/><path d="M7 15v3M12 10v8M17 6v12"/>')}</span><b>Ma bourse aujourd'hui</b><small>proposition du soir, alertes, récap, marché</small></summary>`;
    [...v.children].filter((n) => n !== h1).forEach((n) => bourse.appendChild(n));
    const haut = document.createElement("div");
    haut.className = "bu-acc-det";
    haut.innerHTML = vueAccueilDetaille(calculs());
    v.appendChild(haut);
    const place = haut.querySelector(".bu-place-bourse");
    if (bourse.children.length > 1) { if (place) place.replaceWith(bourse); else haut.appendChild(bourse); } else place?.remove();
    chargerCercles();
  }
  // invitation sur l'ancien accueil (personnes déjà installées, sans budget) : un seul geste pour commencer
  const invitation = () => (S.charge && !S.erreur && !S.profil && !S.invitationFermee ? `<section class="card bu-invit"><span class="bu-tuile amb">${ic('<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h11"/><path d="M20 11h-4a2 2 0 0 0 0 4h4"/>')}</span>
      <div><b>Nouveau : mon budget</b><p class="small">Notez ce que vous gagnez et dépensez : Bafi Finance vous dit ce que vous pouvez garder.</p>
        <a class="btn primary small" href="#budget">Commencer (1 minute)</a> <button type="button" class="btn link small" data-bu="fermer-invit">Plus tard</button></div></section>` : "");
  // Données du budget transmises à Bim Bim (montants en F CFA ; aucune donnée d'un autre utilisateur)
  function contexte() {
    if (!S.charge || !S.profil) return { budget_configure: false, aide: "Le budget n'est pas encore configuré : menu ☰ > Mon budget, 1 minute." };
    const c = calculs(), r = (x) => Math.round(+x || 0), a = avenir(c);
    return {
      budget_configure: true, affichage: c.p.mode === "complet" ? "détaillé" : "simple",
      revenu: { rythme: c.jour ? "chaque jour (variable)" : "chaque mois (salaire)", montant_declare: r(c.p.revenu), jour_de_paie: c.p.jour_paie || null },
      mois_en_cours: { mois: c.moisLib, gagne: r(c.revMois), depense: r(c.depMois), reste_a_vivre: r(c.reste), peut_depenser_aujourd_hui: r(c.duJour),
        garde_ce_mois: r(c.garde), a_garder_ce_mois: r(c.epargneCible), jours_restants: c.joursRest },
      enveloppes: { profil: (PROFILS[c.p.profil] || PROFILS.equilibre)[0] + " " + c.parts.slice(1).join("/"),
        besoins: { depense: r(c.env.besoins), budget: r(c.revRef * c.part(1)) }, envies: { depense: r(c.env.envies), budget: r(c.revRef * c.part(2)) },
        epargne: { garde: r(c.garde), budget: r(c.epargneCible) } },
      depenses_du_mois_par_categorie: Object.fromEntries(Object.entries(S.mv.filter((m) => m.type === "depense" && m.date >= c.d0 && m.date <= c.d1)
        .reduce((o, m) => { const k = libCat(m); o[k] = (o[k] || 0) + (+m.montant || 0); return o; }, {})).sort((x, y) => y[1] - x[1])),
      dernieres_operations: S.mv.filter((m) => m.type !== "rien").slice(0, 8).map((m) => ({ date: m.date, type: m.type === "revenu" ? "gagné" : "dépensé", categorie: libCat(m), montant: r(m.montant) })),
      budget_prevu_par_mois: { depenses: c.pv.depenses, revenus: c.pv.revenus },
      // itération 10 · pour le conseiller budget : 3 derniers mois par catégorie, et prévu face au dépensé ce mois-ci
      depenses_3_derniers_mois_par_categorie: (() => {
        const o = {};
        for (let i = 0; i < 3; i++) {
          const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); const k = iso(d).slice(0, 7);
          o[k] = {}; for (const m of S.mv) if (m.type === "depense" && m.date?.slice(0, 7) === k) { const l = libCat(m); o[k][l] = (o[k][l] || 0) + Math.round(+m.montant || 0); }
        }
        return o;
      })(),
      prevu_face_au_depense_ce_mois: Object.fromEntries(Object.entries(c.pv.depenses).map(([k, x]) => [catDep(k)[1], { prevu: r(x), depense: r(c.depParCat[k] || 0) }])),
      depenses_de_chaque_mois: c.abonnements.map((m) => ({ categorie: libCat(m), montant: r(m.montant) })),
      coffre: { total_garde: r(c.solde), securite: { garde: r(c.securite), objectif: r(c.securiteObj), pleine: c.securite >= c.securiteObj && c.securiteObj > 0 },
        projets: c.projets.map((x) => ({ nom: x.nom, objectif: r(x.montant), garde: r(x.garde), pour: x.date_cible || null })) },
      serie_jours_notes: c.serie,
      mon_avenir: a ? { age: a.age, age_de_liberte_estime_si_place: a.agePlace, age_si_l_argent_dort: a.ageDort, hypothese: HYP[hypAvenir()][0] } : null,
    };
  }
  // Retirer un projet. Le projet choisi à la création du budget est aussi gardé dans le profil (objectif_*) :
  // sans ce nettoyage, il réapparaissait (sans bouton ×) dès que la liste des projets était vide.
  async function retirerProjet(id) {
    if (id !== "profil") await app().budget.supprimerProjet(+id);
    S.projets = (S.projets || []).filter((x) => String(x.id) !== String(id));
    if (S.profil?.objectif_nom && (id === "profil" || !S.projets.some((x) => !x.realise_le))) {
      const sans = { objectif_nom: null, objectif_icone: null, objectif_montant: null, objectif_date: null };
      await app().budget.sauverProfil({ ...S.profil, ...sans });
      S.profil = { ...S.profil, ...sans };
    }
  }
  // projets en cours (pour la reprise d'épargne) ; un projet réalisé quitte les objectifs, il reste dans l'historique
  const projetsEnCours = () => (S.charge && S.profil ? calculs().projets.filter((x) => x.id !== "profil") : []);
  async function realiserProjet(id) {
    try { await app().budget.majProjet(id, { realise_le: auj() }); S.projets = (S.projets || []).map((x) => (String(x.id) === String(id) ? { ...x, realise_le: auj() } : x)); }
    catch (e) { await app().budget.supprimerProjet(id); S.projets = (S.projets || []).filter((x) => String(x.id) !== String(id)); }   // colonne absente : retiré
    rendre();
  }
  // ---------------------------------------------------------------- Bim Bim : noter une dépense ou un revenu en le disant
  // « J'ai payé 2 500 F de taxi », « j'ai reçu mon salaire, 400 000 » : lu sur le téléphone (aucun appel extérieur, aucune question décomptée).
  const UNITES = { zero: 0, "zéro": 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12, treize: 13,
    quatorze: 14, quinze: 15, seize: 16, vingt: 20, trente: 30, quarante: 40, cinquante: 50, soixante: 60, cent: 100, cents: 100 };
  function nombreEnLettres(t) {
    const mots = t.toLowerCase().replace(/-/g, " ").split(/\s+/);
    let total = 0, courant = 0, vu = false;
    for (const w of mots) {
      if (w in UNITES) { const v = UNITES[w]; vu = true; if (v === 100) courant = (courant || 1) * 100; else courant += v; }
      else if (w === "mille") { vu = true; total += (courant || 1) * 1000; courant = 0; }
      else if (/^millions?$/.test(w)) { vu = true; total += (courant || 1) * 1e6; courant = 0; }
      else if (w === "et") continue;
      else if (vu) break;
    }
    return vu ? total + courant : 0;
  }
  function montantDe(t) {
    const x = t.toLowerCase().replace(/(\d)[\s.\u202f\u00a0](?=\d{3}(?!\d))/g, "$1");   // 2 500 / 2.500 → 2500
    const m = x.match(/(\d+(?:,\d+)?)\s*(k\b|mille\b|millions?\b|m\b)?/);
    if (m) { const n = parseFloat(m[1].replace(",", ".")); const mult = !m[2] ? 1 : /^k|mille/.test(m[2]) ? 1000 : 1e6; return Math.round(n * mult); }
    return nombreEnLettres(x);
  }
  function comprendre(t) {
    const s = String(t || "").trim();
    if (!s || s.length > 160 || /\?\s*$/.test(s) || /^(combien|est[- ]ce|comment|pourquoi|quel|quelle|quand|où|ou en|peux|puis|explique|c'est quoi)/i.test(s)) return null;
    const rev = /(gagn|reçu|recu|touch[ée]|encaiss|vendu|\bsalaire|recette|ma paie|ma paye)/i.test(s);
    const dep = /(pay[ée]|dépens|depens|achet|donn[ée]|envoy[ée]|prêt[ée]|pret[ée]|réglé|regle|cotis)/i.test(s);
    if (!rev && !dep) return null;
    const montant = montantDe(s);
    if (!montant || montant > 1e8) return null;
    const type = dep && (!rev || /(pay[ée]|achet|dépens|depens|donn[ée]|envoy[ée])/i.test(s)) ? "depense" : "revenu";
    if (type === "depense") {
      const cat = Object.keys(MOTS).find((k) => MOTS[k].test(s)) || null;
      const doute = /(donn[ée]|envoy[ée]|prêt[ée]|pret[ée])/i.test(s);       // donner, envoyer, prêter : on demande toujours
      const choix = catsDep(cat);                                            // toutes les catégories, celles du budget d'abord
      return { type, montant, cat: cat || "autres", sur: !!cat && !doute, choix };
    }
    const cat = /salaire|paie|paye/i.test(s) ? "salaire" : /recette|vendu|vente|client/i.test(s) ? "recette"
      : /reçu de|recu de|envoy|transfert|wave|orange money|mobile money/i.test(s) ? "transfert" : null;
    const defaut = S.profil?.rythme === "jour" ? "recette" : "salaire";
    return { type, montant, cat: cat || defaut, sur: !!cat || !!S.profil?.rythme, choix: REV.map(([k, l]) => [k, l]) };
  }
  async function noterOperation(op) {
    const type = op.type === "revenu" ? "revenu" : "depense", montant = Math.round(+op.montant);
    if (!(montant > 0 && montant <= 1e8)) throw new Error("Montant invalide");
    const cat = type === "revenu" ? (REV.some((r) => r[0] === op.cat) ? op.cat : "autres") : catDep(op.cat)[0];
    const m = { date: auj(), type, montant, categorie: cat, enveloppe: type === "depense" ? catDep(cat)[2] : null, recurrent: false, credit: false };
    const x = await app().budget.ajouter(m);
    const ligne = x || { ...m, id: Date.now() };
    S.mv.unshift(ligne); rendre();
    const c = calculs();
    return { id: ligne.id, libelle: libCat(m), duJour: c.duJour, garder: type === "revenu" ? Math.round(montant * c.part(3)) : 0 };
  }
  async function annulerOperation(id) {
    await app().budget.supprimer(+id);
    S.mv = S.mv.filter((m) => String(m.id) !== String(id)); rendre();
  }
  function ouvrirSaisie(op) { ouvrir(op.type === "revenu" ? "revenu" : "depense"); saisie.cat = op.cat || null; $("#bu-m", dlg).value = nf.format(Math.round(+op.montant || 0)); peindre(); }

  window.BafiBudget = { render, comprendre, noterOperation, annulerOperation, ouvrirSaisie, garder, pret: () => !!(S.charge && S.profil), contexte, projetsEnCours, realiserProjet, coffreHtml, cercles: () => S.cercles || [], renderAccueil, renderObjectifs, renderAvenir, accueilSimple, accueilDetaille, enrichirDetaille, invitation,
    mode: () => (S.profil ? S.profil.mode : (S.charge && !app()?.nbOps?.() ? "simple" : null)), recharger: () => { S.charge = false; } };
  // À l'ouverture : en mode simple (ou pour un nouvel utilisateur), le budget est l'écran d'accueil
  window.addEventListener("brvm:pret", async () => {
    await charger();
    const h = location.hash.slice(1);
    if (["", "aujourdhui", "budget", "objectifs"].includes(h)) app().render();
    window.dispatchEvent(new Event("brvm:budget"));
  });
})();
