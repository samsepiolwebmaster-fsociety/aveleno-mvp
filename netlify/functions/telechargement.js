// Livraison des MP3 achetés sur Afronaute (liens de paiement Stripe → /merci/?session_id=…).
// GET /api/telechargement?session_id=cs_…            → liste des titres achetés (JSON)
// GET /api/telechargement?session_id=cs_…&titre=03   → le MP3 (lu dans Netlify Blobs, store « ventes-mp3 »)
//
// Variable Netlify requise : STRIPE_CLE_LIVRAISON = clé restreinte Stripe (lecture seule des
// sessions Checkout). Collée par Davis dans Netlify, jamais dans le code.
// Sécurité : le paiement est relu chez Stripe à chaque demande ; seuls les achats payés via les
// deux liens Afronaute ouvrent des fichiers ; le lien de téléchargement vaut 30 jours.
import { getStore } from "@netlify/blobs";

const ALBUM = [
  ["01", "Intro piano"], ["02", "Karibo"], ["03", "Arapiano"], ["04", "Astrofunambule"],
  ["05", "Sam Sepiol"], ["06", "Allégresse"], ["07", "Orchestral Androïde"],
  ["08", "Interlude - À mon père"], ["09", "Squid Game"], ["10", "Madagasikara"],
  ["11", "Tessiture de pirate"],
];

// Lien de paiement Stripe → ce qu'il ouvre. Les ID de liens ne sont pas secrets.
const OFFRES = {
  plink_1UjJwqA8Pa5cLNZKym2B2sqL: {
    nom: "ARAPIANO",
    titres: [
      ...ALBUM.map(([n, t]) => ({ id: n, titre: t, cle: `arapiano/${n}.mp3`, fichier: `${n} - ${t} - Davis Johnes.mp3` })),
      { id: "pochette", titre: "La pochette en 3000 px", cle: "arapiano/pochette-3000.jpg", fichier: "ARAPIANO - pochette 3000px - Davis Johnes.jpg", type: "image/jpeg" },
      { id: "poster", titre: "Le poster A4 à imprimer", cle: "arapiano/poster-a4.pdf", fichier: "ARAPIANO - poster A4 - Davis Johnes.pdf", type: "application/pdf" },
      { id: "licence", titre: "La licence d'utilisation", cle: "arapiano/licence.pdf", fichier: "ARAPIANO - licence d'utilisation - Davis Johnes.pdf", type: "application/pdf" },
    ],
  },
  plink_1UjJygA8Pa5cLNZK0xJrWWh0: {
    nom: "COCO",
    titres: [{ id: "coco", titre: "Coco", cle: "coco/coco.mp3", fichier: "Coco - Davis Johnes.mp3" }],
  },
};

const VALIDITE_S = 30 * 24 * 3600;

const json = (obj, status = 200) =>
  Response.json(obj, { status, headers: { "cache-control": "no-store" } });

export default async (req) => {
  if (req.method !== "GET") return new Response("Method not allowed", { status: 405 });

  const url = new URL(req.url);
  const sessionId = url.searchParams.get("session_id") || "";
  const titreDemande = url.searchParams.get("titre");
  if (!/^cs_(live|test)_[A-Za-z0-9]+$/.test(sessionId)) return json({ error: "Lien de téléchargement invalide." }, 400);

  const cle = Netlify.env.get("STRIPE_CLE_LIVRAISON");
  if (!cle) return json({ error: "Livraison pas encore activée. Écris-nous, on t'envoie tes fichiers." }, 503);

  const r = await fetch(`https://api.stripe.com/v1/checkout/sessions/${sessionId}`, {
    headers: { Authorization: `Bearer ${cle}` },
  });
  // Clé refusée par Stripe (expirée, fausse, droits manquants) : à distinguer d'un achat inconnu.
  if (r.status === 401 || r.status === 403)
    return json({ error: "Livraison momentanément indisponible. Écris-nous, on t'envoie tes fichiers." }, 502);
  if (!r.ok) return json({ error: "Achat introuvable." }, 404);
  const session = await r.json();

  if (session.payment_status !== "paid") return json({ error: "Paiement non confirmé." }, 402);
  const offre = OFFRES[session.payment_link];
  if (!offre) return json({ error: "Cet achat ne donne pas accès à ces fichiers." }, 403);
  if (Date.now() / 1000 - session.created > VALIDITE_S)
    return json({ error: "Ce lien a expiré (30 jours). Écris-nous avec ton reçu, on te renvoie tes fichiers." }, 410);

  if (!titreDemande) {
    return json({
      achat: offre.nom,
      titres: offre.titres.map(({ id, titre, fichier }) => ({ id, titre, fichier })),
    });
  }

  const t = offre.titres.find((x) => x.id === titreDemande);
  if (!t) return json({ error: "Titre inconnu." }, 404);

  const flux = await getStore("ventes-mp3").get(t.cle, { type: "stream" });
  if (!flux) return json({ error: "Fichier momentanément indisponible. Écris-nous, on te l'envoie." }, 404);

  return new Response(flux, {
    headers: {
      "content-type": t.type || "audio/mpeg",
      "content-disposition": `attachment; filename="${t.id}.${t.fichier.split(".").pop()}"; filename*=UTF-8''${encodeURIComponent(t.fichier)}`,
      "cache-control": "private, no-store",
    },
  });
};

export const config = { path: "/api/telechargement" };
