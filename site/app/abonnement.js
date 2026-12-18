/* Bafi Finance – « Mon abonnement » (rubrique du Profil).
 * Formule en cours et jours restants, consommation du mois (Bim Bim, pages importées), les trois formules, les packs,
 * le parrainage. En attendant l'agrégateur, « Choisir » enregistre une demande ; la console l'active à réception du paiement. */
(() => {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const nf = new Intl.NumberFormat("fr-FR");
  const F = (n) => nf.format(n).replace(/\u202f/g, " ") + " F";
  let app = null;

  // Offre choisie sur la vitrine (?offre=…) : elle accompagne l'inscription, puis s'applique une fois le compte prêt
  const NOMS_OFFRE = { decouverte: "Découverte", essentiel: "Essentiel", investisseur: "Investisseur" };
  try {
    const o = new URLSearchParams(location.search).get("offre");
    if (o && NOMS_OFFRE[o]) { localStorage.setItem("brvm-offre", o); const u = new URL(location.href); u.searchParams.delete("offre"); history.replaceState(null, "", u.pathname + u.search + u.hash); }
  } catch (e) { /* stockage indisponible */ }
  const offre = () => { try { return localStorage.getItem("brvm-offre"); } catch (e) { return null; } };
  // Sur l'écran d'inscription : rappeler la formule choisie
  document.addEventListener("DOMContentLoaded", () => {
    const o = offre(), f = document.getElementById("f-login");
    if (!o || !f || document.querySelector(".offre-choisie")) return;
    f.insertAdjacentHTML("beforebegin", `<div class="offre-choisie"><span>Formule choisie</span><b>${NOMS_OFFRE[o]}</b>
      <small>${o === "investisseur" ? "Créez votre compte : le paiement se règle juste après, en 2 minutes." : "Gratuit pour commencer · 14 jours d'Essentiel offerts"}</small></div>`);
  });
  let offreAppliquee = false;
  function appliquerOffre() {
    const o = offre();
    if (!o || offreAppliquee || !app || app.demo) return;
    const ob = document.getElementById("v-onboarding");
    if ((ob && !ob.hidden) || document.querySelector("dialog[open]")) return;     // après l'inscription et le portrait
    offreAppliquee = true;
    try { localStorage.removeItem("brvm-offre"); } catch (e) { /* rien */ }
    if (o === "investisseur") { app.voirFormules(); setTimeout(() => ouvrir("investisseur"), 700); }
    else app.toast(o === "essentiel" ? "Votre essai Essentiel de 14 jours a commencé" : "Bienvenue en formule Découverte",
      { detail: o === "essentiel" ? "Profitez de tout l'Essentiel ; vous choisirez ensuite de continuer ou non." : "En cadeau de bienvenue : 14 jours d'Essentiel offerts." });
  }

  // Retour de PayDunya (?paiement=retour ou ?paiement=annule) : vérifier, activer, prévenir, puis nettoyer l'adresse
  let retourPaiement = null;
  try {
    const q = new URLSearchParams(location.search), p = q.get("paiement");
    if (p) {
      retourPaiement = { etat: p, token: q.get("token") || localStorage.getItem("brvm-paiement") };
      const u = new URL(location.href); u.searchParams.delete("paiement"); u.searchParams.delete("token");
      history.replaceState(null, "", u.pathname + u.search + u.hash);
    }
  } catch (e) { /* rien */ }
  async function traiterRetourPaiement() {
    const rp = retourPaiement; retourPaiement = null;
    if (!rp || !app || app.demo) return;
    try { localStorage.removeItem("brvm-paiement"); } catch (e) { /* rien */ }
    if (rp.etat === "annule") return app.toast("Paiement annulé.", { detail: "Aucun montant n'a été prélevé. Vous pouvez réessayer quand vous voulez." });
    if (!rp.token) return;
    for (let essai = 0; essai < 4; essai++) {        // la confirmation peut prendre quelques secondes
      try {
        const r = await app.verifierPaiement(rp.token);
        if (r.statut === "payee") { await app.rechargerFormule(); app.voirFormules?.();
          return app.toast("Paiement confirmé : merci !", { detail: "Votre formule est active. Le reçu PayDunya vous a été envoyé." }); }
        if (r.statut === "annulee") return app.toast("Paiement annulé.", { detail: "Aucun montant n'a été prélevé." });
      } catch (e) { /* on réessaie */ }
      await new Promise((ok) => setTimeout(ok, 4000));
    }
    app.toast("Paiement en cours de confirmation", { detail: "Votre formule s'activera automatiquement dès que PayDunya l'aura confirmé." });
  }

  // Lien de parrainage : le code attend la connexion ou l'inscription
  try {
    const c = new URLSearchParams(location.search).get("parrain");
    if (c) { localStorage.setItem("brvm-parrain", c.toUpperCase().slice(0, 12)); const u = new URL(location.href); u.searchParams.delete("parrain"); history.replaceState(null, "", u.pathname + u.search + u.hash); }
  } catch (e) { /* stockage indisponible */ }

  const DEF_PRIX = { essentiel_mois: ["Essentiel · 1 mois", 1000, 1], essentiel_3mois: ["Essentiel · 3 mois", 2700, 3], essentiel_an: ["Essentiel · 1 an", 10000, 12],
    investisseur_mois: ["Investisseur · 1 mois", 3000, 1], investisseur_an: ["Investisseur · 1 an", 30000, 12],
    pack_questions: ["Pack Bim Bim · 50 questions", 500, 0, 50, 0], pack_pages: ["Pack import · 20 pages", 500, 0, 0, 20] };
  const DEF_Q = { decouverte: { questions: 10, questions_debut: 20, approfondies: 0, pages: 2, titres: 2 }, essentiel: { questions: 100, questions_debut: 0, approfondies: 0, pages: 15, titres: 5 },
    investisseur: { questions: 300, questions_debut: 0, approfondies: 20, pages: 40, titres: null } };
  // Offres actives : { objet: [libellé, prix, durée en mois, questions du pack, pages du pack] }
  function offres() {
    const t = app?.tarifs?.()?.tarifs;
    if (!t?.length) return DEF_PRIX;
    return Object.fromEntries(t.map((x) => [x.objet, [x.libelle, x.prix, x.duree_mois, x.credit_questions, x.credit_pages]]));
  }
  function quotas() {
    const q = app?.tarifs?.()?.quotas;
    return q?.length ? Object.fromEntries(q.map((x) => [x.formule, x])) : DEF_Q;
  }
  // A1 – textes v2 des formules (planche du 15/12/2026, livrés le 18/12/2026) : chaque carte commence par le nombre de titres
  // suivis (réglé dans la console, quotas_formules.titres), puis les points regroupés par thème [thème, texte].
  // Seuls les services livrés sont annoncés ; Bim Bim Crash n'apparaît que là où le jeu est ouvert (config.js : jeu).
  const titresSuivis = (t) => t == null ? "Titres suivis illimités" : `${nf.format(t)} titre${t > 1 ? "s" : ""} suivi${t > 1 ? "s" : ""} en bourse`;
  function formules() {
    const o = offres(), q = quotas(), n = (v) => nf.format(v);
    const d = q.decouverte, e = q.essentiel, i = q.investisseur;
    const jeu = window.BRVM_CONFIG?.jeu ? [["Bim Bim Crash", "apprendre à gérer son argent en jouant : on aligne des pièces pour remplir son coffre, payer ses factures et passer les imprévus, monde après monde. Vies et cauris virtuels, jamais d'argent réel"]] : [];
    return [
      { k: "decouverte", nom: "Découverte", mois: 0, an: 0, pour: "Pour découvrir et prendre l'habitude", titres: titresSuivis(d.titres ?? 2),
        points: [["Budget et épargne", "ce que je peux dépenser aujourd'hui, budget prévu, Mon coffre, objectifs, séries et trophées, 1 cercle d'épargne"],
                 ["Bourse", "suivi réel de vos placements, point du soir, score et tendance de chaque titre"],
                 ["Bim Bim Chat", d.questions_debut > d.questions ? `${n(d.questions_debut)} questions la 1re semaine, puis ${n(d.questions)} par mois` : `${n(d.questions)} questions par mois`],
                 ...jeu] },
      { k: "essentiel", nom: "Essentiel", mois: o.essentiel_mois?.[1], an: o.essentiel_an?.[1], pour: "Pour épargner et investir sereinement", reco: true,
        titres: titresSuivis(e.titres === undefined ? 5 : e.titres), plus: "Tout Découverte, plus :",
        points: [["Budget et épargne", "budget détaillé par enveloppes, cercles illimités et encouragements, Mes 12 derniers mois"],
                 ["Bourse", "ce qui fait la note de chaque titre, simulateur de répartition, performance complète et export"],
                 ["Bim Bim Chat", `${n(e.questions)} questions par mois`]] },
      { k: "investisseur", nom: "Investisseur", mois: o.investisseur_mois?.[1], an: o.investisseur_an?.[1], pour: "Pour suivre plusieurs lignes en détail",
        titres: titresSuivis(i.titres ?? null), plus: "Tout Essentiel, plus :",
        points: [["Bourse", "analyses financières complètes, ratios et notations d'agences, simulateur avancé (comparer les profils, tester un montant)"],
                 ["Dividendes", "calendrier des dividendes de vos titres : à enregistrer, à venir, reçus"],
                 ["Rapport mensuel", "votre mois face à la BRVM Composite, gain net, opérations, en PDF"],
                 ["Comparateur", "2 ou 3 titres côte à côte : score, ratios, dividende, cours sur 5 ans"],
                 ["Bim Bim Chat", `${n(i.questions)} questions par mois${i.approfondies ? `, dont ${n(i.approfondies)} approfondies` : ""}`]] },
    ].filter((f) => f.k === "decouverte" || f.mois != null);
  }
  const libObjet = (k) => offres()[k]?.[0] || k;
  const jours = (d) => Math.max(0, Math.ceil((new Date(d) - Date.now()) / 864e5));

  const SVG = (d, cl = "") => `<svg class="ab-svg ${cl}" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICO = {
    bot: '<rect x="4" y="7" width="16" height="12" rx="4"/><path d="M12 4v3"/><circle cx="9.5" cy="12.5" r="1" class="pl"/><circle cx="14.5" cy="12.5" r="1" class="pl"/><path d="M9.5 16h5"/>',
    page: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    loupe: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    decouverte: '<path d="M12 21c-4-3-7-6.2-7-10a7 7 0 0 1 14 0c0 3.8-3 7-7 10z"/><circle cx="12" cy="11" r="2.5"/>',
    essentiel: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z"/>',
    investisseur: '<path d="M6 3h12l3 6-9 12L3 9z"/><path d="M3 9h18M9 3l3 18 3-18"/>',
    cadeau: '<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M5 12v9h14v-9M12 8v13M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
  };
  function barre(ico, lib, u, q, credit, expire) {
    if (!q && !credit) return "";
    const pc = q ? Math.min(100, Math.round((u / q) * 100)) : 100, reste = Math.max(0, q - u) + (credit || 0);
    return `<div class="ab-conso"><span class="ab-conso-ic">${SVG(ICO[ico])}</span><div class="ab-conso-c">
      <div class="ab-l"><span>${lib}</span><b>${nf.format(Math.min(u, q))} / ${nf.format(q)}</b></div>
      <div class="ab-barre${pc >= 80 ? " haute" : ""}"><i style="--w:${pc}%"></i></div>
      <p class="small muted">${reste > 0 ? `${nf.format(reste)} restant${reste > 1 ? "s" : ""}` : "Quota atteint"}${credit ? ` · dont ${nf.format(credit)} en réserve (crédits${expire ? ` valables jusqu'au ${new Date(expire).toLocaleDateString("fr-FR")}` : ""})` : ""}</p></div></div>`;
  }

  function carteHtml(a) {
    const f = a.formule, nom = app.nomFormule(f);
    const etat = f === "decouverte" ? "Formule gratuite" : a.essai ? `Essai offert · encore ${jours(a.fin)} jour${jours(a.fin) > 1 ? "s" : ""}`
      : a.fin ? `Jusqu'au ${new Date(a.fin).toLocaleDateString("fr-FR")}` : "";
    const q = a.quotas || {}, u = a.usage || {}, c = a.credits || {};
    const lien = `${new URL("../", location.href).href}?parrain=${encodeURIComponent(a.code_parrain || "")}#invitation`;
    return `<div class="card abo-carte"><h2>Mon abonnement</h2>
      <div class="ab-hero f-${esc(f)}"><span class="ab-hero-ic">${SVG(ICO[f] || ICO.essentiel)}</span>
        <div><span class="ab-hero-lbl">Votre formule</span><b class="ab-hero-nom">${esc(nom)}</b><span class="ab-hero-etat">${esc(etat)}</span></div>
        ${f !== "investisseur" ? `<a class="ab-hero-cta" href="#ab-formules">Changer</a>` : ""}</div>
      ${a.essai ? `<p class="small ab-essai">Pendant l'essai, vous profitez de tout l'Essentiel. Ensuite, vous repassez en Découverte, sans rien payer ni perdre vos données.</p>` : ""}
      ${a.demande ? `<div class="notice small">Demande en cours : <b>${esc(libObjet(a.demande.objet))}</b>, envoyée le ${new Date(a.demande.cree_le).toLocaleDateString("fr-FR")}. Elle sera activée dès réception de votre paiement.</div>` : ""}
      <h3>Ce mois-ci</h3>
      <div class="ab-consos">${barre("bot", "Questions à Bim Bim", u.questions || 0, q.questions || 0, c.questions, c.expire_le)}
      ${q.approfondies ? barre("loupe", "Questions approfondies", u.approfondies || 0, q.approfondies) : ""}
      ${barre("page", "Pages importées", u.pages || 0, q.pages || 0, c.pages, c.expire_le)}</div>
      <h3 id="ab-formules">Les formules</h3>
      <div class="ab-formules">${formules().map((x) => `<div class="ab-f${x.k === f ? " actuelle" : ""}${x.reco ? " reco" : ""}">
          ${x.reco ? `<span class="ab-reco">Le plus choisi</span>` : ""}
          <span class="ab-f-ic">${SVG(ICO[x.k])}</span><b class="ab-nom">${x.nom}</b><span class="ab-prix">${x.mois ? `${F(x.mois)}<small> / mois</small>` : "Gratuit"}</span>
          ${x.an ? `<span class="small muted">ou ${F(x.an)} par an${x.mois && x.an < 12 * x.mois ? ` (${Math.round(12 - x.an / x.mois)} mois offerts)` : ""}</span>` : x.mois ? "" : `<span class="small muted">Pour toujours</span>`}
          <p class="small">${x.pour}</p><p class="ab-titres">${esc(x.titres)}</p>${x.plus ? `<p class="small ab-plus"><b>${esc(x.plus)}</b></p>` : ""}<ul class="ab-points">${x.points.map(([t, p]) => `<li><b>${esc(t)}</b> : ${esc(p)}</li>`).join("")}</ul>
          ${x.k === f && !a.essai ? `<span class="ab-actuel">✓ Votre formule</span>` : x.mois ? `<button type="button" class="btn${x.reco ? " primary" : ""}" data-abo="${x.k}">${x.k === f ? "Continuer après l'essai" : `Choisir ${x.nom}`}</button>` : ""}
        </div>`).join("")}</div>
      <h3>Les packs</h3>
      <div class="ab-packs">${[["pack_questions", 3, "questions à Bim Bim"], ["pack_pages", 4, "pages à importer"]].filter(([k]) => offres()[k]).map(([k, i, lib]) =>
        `<button type="button" class="ab-pack" data-abo-objet="${k}"><span class="ab-pack-ic">${SVG(ICO[k === "pack_pages" ? "page" : "bot"])}</span>
          <span class="ab-pack-t"><b>${nf.format(offres()[k][i] || 0)} ${lib}</b><span>${F(offres()[k][1])} · valables 3 mois</span></span><span class="ab-pack-plus">${SVG(ICO.plus)}</span></button>`).join("")}</div>
      <div class="ab-parrainage"><span class="ab-cadeau">${SVG(ICO.cadeau)}</span>
        <div class="ab-parr-txt"><b>Parrainez vos proches</b><p class="small">Un proche inscrit avec votre lien prend une formule payante :
          vous recevez <b>un mois d'Essentiel offert</b>.${a.filleuls ? ` Déjà ${a.filleuls} filleul${a.filleuls > 1 ? "s" : ""} inscrit${a.filleuls > 1 ? "s" : ""}.` : ""}</p>
          <div class="ab-parrain"><code>${esc(a.code_parrain || "")}</code><button type="button" class="btn small primary" data-abo-partager="${esc(lien)}">Partager mon lien</button></div></div></div>
      <p class="small muted">Les formules payantes donnent accès à des outils et à de l'information, jamais à un conseil en investissement personnalisé.</p>
    </div>`;
  }

  // Fenêtre de demande : durée, moyen de paiement, référence
  document.body.insertAdjacentHTML("beforeend", `<dialog id="dlg-abo" aria-labelledby="abo-t"><form method="dialog" novalidate>
      <h2 id="abo-t">Choisir une formule</h2><div class="abo-corps"></div><p class="msg err" role="status" aria-live="polite"></p>
      <div class="actions"><button type="button" class="btn" data-abo-fermer>Annuler</button><button type="submit" class="btn primary">Envoyer ma demande</button></div>
    </form></dialog>`);
  const dlg = $("#dlg-abo"), f = $("form", dlg);
  function ouvrir(formule, objet) {
    const cfg = (window.BRVM_CONFIG || {}).paiement || {};
    const OBJETS = offres();
    const durees = objet ? [objet] : Object.keys(OBJETS).filter((k) => k.startsWith(formule + "_"));
    const moyens = [["wave", "Wave", cfg.wave], ["orange_money", "Orange Money", cfg.orange_money]].filter(([, , n]) => n);
    $("#abo-t", dlg).textContent = objet?.startsWith("pack") ? "Prendre un pack" : `Choisir ${app.nomFormule(formule)}`;
    // Choix de la durée en cartes : prix par mois et économie réalisée ; la meilleure affaire est signalée
    const mensuel = OBJETS[formule + "_mois"]?.[1];
    const meilleure = durees.length > 1 ? durees.reduce((m, d) => (OBJETS[d][2] && OBJETS[d][1] / OBJETS[d][2] < OBJETS[m][1] / OBJETS[m][2] ? d : m), durees[0]) : null;
    const MARQUES = { wave: ["#1dc3ff", "W"], orange_money: ["#ff7900", "OM"], autre: ["#6b7280", "…"] };
    const enLigne = !!cfg.enLigne && !app.demo;
    $(".abo-corps", dlg).innerHTML = `
      <ol class="abo-etapes" aria-label="Étapes"><li class="on">Choisir</li><li>Payer</li><li>${enLigne ? "C'est activé" : "Envoyer la référence"}</li></ol>
      <fieldset class="abo-durees"><legend class="sr-only">${objet?.startsWith("pack") ? "Pack" : "Durée"}</legend>${durees.map((d) => {
        const [lib, prix, mois] = OBJETS[d], parMois = mois ? Math.round(prix / mois) : 0, eco = mensuel && mois > 1 ? mensuel * mois - prix : 0;
        return `<label class="abo-d${d === meilleure ? " meilleure" : ""}">
          <input type="radio" name="objet" value="${d}"${d === (meilleure || durees[0]) ? " checked" : ""}>
          <span class="abo-d-coche" aria-hidden="true"></span>
          <span class="abo-d-txt"><b>${esc(lib.replace(/^[^·]+·\s*/, "") || lib)}</b>
            <span>${mois > 1 ? `soit ${F(parMois)} par mois` : mois === 1 ? "sans engagement" : "valable 3 mois"}${eco > 0 ? ` · <em>${F(eco)} d'économie</em>` : ""}</span></span>
          <span class="abo-d-prix">${F(prix)}</span>
          ${d === meilleure ? `<span class="abo-d-badge">Le plus avantageux</span>` : ""}</label>`; }).join("")}</fieldset>
      ${enLigne ? `<div class="abo-paydunya"><b>Paiement sécurisé par PayDunya</b>
          <span>Wave, Orange Money, Free Money, Moov Money ou carte bancaire. Votre formule est activée dès la confirmation du paiement, automatiquement.</span></div>`
      : moyens.length ? `<p class="abo-consigne">Payez le montant choisi, puis indiquez la référence de la transaction.</p>
        <fieldset class="abo-moyens"><legend class="sr-only">Moyen de paiement</legend>${[...moyens, ["autre", "Autre", ""]].map(([k, n, num], i) =>
          `<label class="abo-m"><input type="radio" name="moyen" value="${k}"${i === 0 ? " checked" : ""}>
            <span class="abo-m-logo" style="--c:${MARQUES[k][0]}">${MARQUES[k][1]}</span><span class="abo-m-t"><b>${n}</b>${num ? `<span>${esc(num)}</span>` : "<span>autre moyen</span>"}</span></label>`).join("")}</fieldset>
        <p class="small muted">Bénéficiaire : ${esc(cfg.beneficiaire || "Bafi Finance")}.</p>
        <label>Référence de la transaction <input name="reference" maxlength="60" autocomplete="off" placeholder="Ex. TX2410…"></label>`
      : `<p class="abo-consigne">Le paiement en ligne arrive très bientôt. Envoyez votre demande : notre équipe vous contacte pour le règlement par Wave ou Orange Money.</p>`}
      <p class="small muted">Activée dès réception du paiement, en général sous 24 h. Montants toutes taxes comprises.</p>`;
    // étapes : « Payer » s'allume quand une durée est choisie, « Envoyer » quand la référence est saisie
    const etapes = () => { const li = dlg.querySelectorAll(".abo-etapes li"); li[1]?.classList.toggle("on", !!f.objet?.value); li[2]?.classList.toggle("on", !!f.reference?.value.trim()); };
    f.oninput = () => { etapes(); libelleOk(); }; etapes();
    // le bouton dit ce qui va se passer : « Payer 10 000 F » en ligne, « Envoyer ma demande » sinon
    const libelleOk = () => { const b = f.querySelector('button[type="submit"]'), o = OBJETS[f.objet?.value];
      b.textContent = enLigne && o ? `Payer ${F(o[1])}` : "Envoyer ma demande"; };
    libelleOk();
    dlg.dataset.enligne = enLigne ? "1" : "";
    $(".msg", dlg).textContent = "";
    dlg.showModal();
  }
  f.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const objet = f.objet?.value, b = f.querySelector('button[type="submit"]');
    if (!objet) return;
    b.disabled = true;
    try {
      if (dlg.dataset.enligne) {                       // paiement en ligne : direction la page PayDunya
        const r = await app.payer(objet);
        try { localStorage.setItem("brvm-paiement", r.token); } catch (e) { /* rien */ }
        b.textContent = "Redirection vers le paiement…";
        location.href = r.url;
        return;
      }
      await app.demanderAbonnement({ objet, moyen: f.moyen?.value || null, reference: f.reference?.value.trim() || null });
      dlg.close();
      await app.rechargerFormule();
      app.toast("Demande envoyée.", { detail: "Votre formule sera activée dès réception du paiement." });
    } catch (e) { $(".msg", dlg).textContent = "Envoi impossible : " + e.message; }
    b.disabled = false;
  });
  dlg.addEventListener("click", (ev) => { if (ev.target.closest("[data-abo-fermer]")) dlg.close(); });

  document.addEventListener("click", async (ev) => {
    const b = ev.target.closest("[data-abo], [data-abo-objet], [data-abo-partager]");
    if (!b || !app) return;
    // en démonstration, choisir une formule mène à l'inscription avec cette formule
    if (app.demo && (b.dataset.abo || b.dataset.aboObjet)) { location.href = `./?offre=${b.dataset.abo || "essentiel"}#inscription`; return; }
    if (b.dataset.abo) return ouvrir(b.dataset.abo);
    if (b.dataset.aboObjet) return ouvrir(null, b.dataset.aboObjet);
    const lien = b.dataset.aboPartager, texte = `Je tiens mon budget, je garde un peu chaque jour et je suis mes placements à la BRVM avec Bafi Finance. Découvre-le en 2 minutes (démo gratuite), puis inscris-toi avec mon invitation : ${lien}`;
    try { if (navigator.share) return await navigator.share({ text: texte }); } catch (e) { if (e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(lien); app.toast("Lien de parrainage copié."); } catch (e) { window.open("https://wa.me/?text=" + encodeURIComponent(texte), "_blank", "noopener"); }
  });

  function carte() {
    const v = $("#v-profil"), a = app?.abo?.();
    if (!v || v.hidden || !a) return;
    v.querySelector(".abo-carte")?.remove();
    const tete = v.querySelector(".profil-tete");
    if (tete) tete.insertAdjacentHTML("afterend", carteHtml(a)); else v.querySelector("h1")?.insertAdjacentHTML("afterend", carteHtml(a));
  }
  window.addEventListener("brvm:maj", () => setTimeout(() => { if (app?.tab() === "profil") carte(); appliquerOffre(); }, 40));
  window.addEventListener("brvm:formule", () => { if (app?.tab() === "profil") carte(); });
  window.addEventListener("brvm:pret", () => { app = window.BRVM_APP?.abo ? window.BRVM_APP : null; setTimeout(traiterRetourPaiement, 600); });
})();
