// Crochet « Send SMS » de Supabase Auth : envoie le code de connexion par WhatsApp (API Cloud de Meta).
//
// Supabase appelle cette fonction à chaque demande de code (connexion par numéro, ajout de numéro).
// La fonction vérifie la signature du crochet, puis envoie le code au numéro par WhatsApp.
//
// Secrets (Supabase → Edge Functions → Secrets), jamais dans le site ni dans GitHub :
//   WHATSAPP_JETON           jeton d'accès Meta (utilisateur système, sans expiration)
//   WHATSAPP_NUMERO_ID       « Phone number ID » du numéro expéditeur
//   SEND_SMS_HOOK_SECRET     secret généré par Supabase dans Authentication → Hooks (v1,whsec_…)
//   WHATSAPP_MODELE          (facultatif) nom du modèle « Authentification » validé par Meta, ex. code_connexion
//   WHATSAPP_LANGUE          (facultatif) langue du modèle, « fr » par défaut
//
// Sans WHATSAPP_MODELE, le code part en simple message texte. Meta ne l'accepte que si la personne
// a écrit au numéro de Bafi Finance dans les dernières 24 heures : suffisant pour les essais, pas pour le public.
import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

const API = "https://graph.facebook.com/v21.0";

function reponse(statut: number, corps: unknown) {
  return new Response(JSON.stringify(corps), { status: statut, headers: { "Content-Type": "application/json" } });
}
function erreur(message: string, statut = 500) {
  return reponse(statut, { error: { http_code: statut, message } });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return erreur("Méthode non autorisée", 405);

  const secretCrochet = (Deno.env.get("SEND_SMS_HOOK_SECRET") || "").replace(/^v1,whsec_/, "");
  const jeton = Deno.env.get("WHATSAPP_JETON") || "";
  const numeroId = Deno.env.get("WHATSAPP_NUMERO_ID") || "";
  const modele = (Deno.env.get("WHATSAPP_MODELE") || "").trim();
  const langue = (Deno.env.get("WHATSAPP_LANGUE") || "fr").trim();
  if (!secretCrochet || !jeton || !numeroId) return erreur("Configuration WhatsApp incomplète (secrets manquants)");

  // 1. La demande vient-elle bien de Supabase Auth ?
  const brut = await req.text();
  let charge: { user?: { phone?: string }; sms?: { otp?: string } };
  try {
    charge = new Webhook(secretCrochet).verify(brut, Object.fromEntries(req.headers)) as typeof charge;
  } catch {
    return erreur("Signature du crochet invalide", 401);
  }

  const numero = String(charge.user?.phone || "").replace(/\D/g, "");
  const code = String(charge.sms?.otp || "");
  if (!numero || !/^\d{4,10}$/.test(code)) return erreur("Numéro ou code manquant", 400);

  // 2. Le message WhatsApp : modèle « Authentification » (bouton « Copier le code ») ou texte simple pour les essais.
  const message = modele
    ? {
      messaging_product: "whatsapp", to: numero, type: "template",
      template: {
        name: modele, language: { code: langue },
        components: [
          { type: "body", parameters: [{ type: "text", text: code }] },
          { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] },
        ],
      },
    }
    : {
      messaging_product: "whatsapp", to: numero, type: "text",
      text: { body: `Votre code Bafi Finance : ${code}\n\nIl expire dans quelques minutes. Ne le communiquez à personne.` },
    };

  // 3. Envoi par l'API de Meta. Le code et le jeton ne sont jamais écrits dans les journaux.
  const r = await fetch(`${API}/${numeroId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${jeton}`, "Content-Type": "application/json" },
    body: JSON.stringify(message),
  });
  if (!r.ok) {
    let detail = "";
    try { const e = await r.json(); detail = `${e?.error?.code ?? ""} ${e?.error?.message ?? ""}`.trim(); } catch { /* rien */ }
    console.error(`Meta a refusé l'envoi (HTTP ${r.status}) ${detail}`);
    return erreur("Le code n'a pas pu être envoyé sur WhatsApp. Réessayez dans un instant.");
  }
  return reponse(200, {});
});
