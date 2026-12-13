/* Bafi Finance – pont avec le jeu Bim Bim Crash (écran #jeu, ouvert seulement si config.js le permet).
 *   Le jeu (../jeu/) s'affiche dans un cadre de la même adresse ; il reste ouvert quand on change d'écran.
 *   Messages échangés, toujours avec la même origine que l'application (jamais « * ») :
 *     → jeu  : « profile » (initiales du prénom et du nom, rien d'autre) et « entry-noted » (une dépense ou un revenu
 *              vient d'être noté : ni montant ni libellé) ;
 *     ← jeu  : « open-budget » (le joueur veut noter une dépense) et « close » (retour à l'écran précédent) ;
 *              les autres messages sont ignorés pour l'instant. */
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

  // Plein écran : sur l'écran Jeu, l'en-tête, la barre du bas et les boutons flottants de l'application sont masqués
  // (classe « en-jeu ») ; le jeu occupe tout l'écran et la page ne défile plus. Le jeu propose « Revenir à Bafi Finance ».
  let precedent = "aujourdhui";
  function ajuster() {
    const surJeu = location.hash.slice(1) === "jeu";
    document.documentElement.classList.toggle("en-jeu", surJeu);
    if (!cadre || !surJeu) return;
    window.scrollTo(0, 0);
    cadre.style.height = Math.round(window.visualViewport?.height || window.innerHeight) + "px";
  }
  addEventListener("resize", ajuster);
  window.visualViewport?.addEventListener("resize", ajuster);
  addEventListener("hashchange", (e) => {
    const avant = new URL(e.oldURL).hash.slice(1);
    if (avant && avant !== "jeu") precedent = avant;
    requestAnimationFrame(ajuster);
  });

  window.BafiJeu = {
    afficher(section) {
      if (!section) return;
      if (cadre) { envoyerProfil(); requestAnimationFrame(ajuster); return; }
      const f = document.createElement("iframe");
      f.className = "jeu-cadre";
      f.src = "../jeu/?v=0.19.1";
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
    else if (d.type === "close") window.BRVM_APP?.aller?.(precedent);
  });
  addEventListener("bafi:ecriture", () => envoyer({ type: "entry-noted" }));
})();
