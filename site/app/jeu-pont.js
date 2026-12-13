/* Bafi Finance – pont avec le jeu Bim Bim Crash (écran #jeu, ouvert seulement si config.js le permet).
 *   Le jeu (../jeu/) s'affiche dans un cadre de la même adresse ; il reste ouvert quand on change d'écran.
 *   Messages échangés, toujours avec la même origine que l'application (jamais « * ») :
 *     → jeu  : « profile » (initiales du prénom et du nom, rien d'autre) et « entry-noted » (une dépense ou un revenu
 *              vient d'être noté : ni montant ni libellé) ;
 *     ← jeu  : « open-budget » (le joueur veut noter une dépense) ; les autres messages sont ignorés pour l'instant. */
(() => {
  "use strict";
  if (!window.BRVM_CONFIG?.jeu) return;
  const ORIGINE = location.origin;
  let cadre = null, pret = false;

  const envoyer = (msg) => {
    if (pret && cadre?.contentWindow) cadre.contentWindow.postMessage({ source: "bafi-finance", ...msg }, ORIGINE);
  };
  function initiales() {
    const app = window.BRVM_APP, p = app?.profil?.() || {};
    const t = [p.prenom, p.nom].filter(Boolean).map((x) => String(x).trim().charAt(0)).join("");
    return t || String(app?.email?.() || "").charAt(0);
  }
  function envoyerProfil() { const ini = initiales(); if (ini) envoyer({ type: "profile", initials: ini }); }

  // Le cadre remplit l'espace entre le haut du jeu et la barre du bas (ou le bas de l'écran)
  function ajuster() {
    if (!cadre || cadre.closest("[hidden]")) return;
    const barre = document.querySelector(".barre-bas:not([hidden])") || document.querySelector(".tabs-bottom:not([hidden])");
    const bas = barre ? barre.getBoundingClientRect().height : 0;
    const haut = cadre.getBoundingClientRect().top + window.scrollY;
    cadre.style.height = Math.max(420, Math.round(window.innerHeight - haut - bas - 10)) + "px";
  }
  addEventListener("resize", ajuster);

  window.BafiJeu = {
    afficher(section) {
      if (!section) return;
      if (cadre) { envoyerProfil(); requestAnimationFrame(ajuster); return; }
      const f = document.createElement("iframe");
      f.className = "jeu-cadre";
      f.src = "../jeu/?v=0.18.0";
      f.title = "Jeu Bim Bim Crash";
      f.setAttribute("allow", "autoplay; fullscreen");
      f.addEventListener("load", () => { pret = true; envoyerProfil(); });
      section.replaceChildren(f);
      cadre = f;
      requestAnimationFrame(ajuster);
    },
  };

  addEventListener("message", (e) => {
    if (!cadre || e.source !== cadre.contentWindow || e.origin !== ORIGINE) return;
    const d = e.data;
    if (!d || typeof d !== "object" || d.source !== "bim-crash") return;
    if (d.type === "open-budget") window.BRVM_APP?.aller?.("budget");
  });
  addEventListener("bafi:ecriture", () => envoyer({ type: "entry-noted" }));
})();
