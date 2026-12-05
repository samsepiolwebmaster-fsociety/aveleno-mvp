// Compteurs (Netlify Blobs, aucune donnée personnelle : ni IP, ni cookie, ni identifiant — seulement des totaux).
// Maquettes : écoutes et téléchargements par titre. ARAPIANO : visites de la page et clics sur « by zotapp.re ».
import { getStore } from "@netlify/blobs";

const AUTORISES = {
  "too-litt-rmx": ["play", "download"],
  "la-vie-est-chere": ["play", "download"],
  "arapiano": ["visite", "zotapp"],
};

export default async (req) => {
  const store = getStore("compteurs-maquettes");
  if (req.method === "GET") {
    const out = {};
    for (const [t, types] of Object.entries(AUTORISES)) {
      out[t] = {};
      for (const k of types) out[t][k] = Number((await store.get(`${t}:${k}`)) || 0);
    }
    return Response.json(out, { headers: { "cache-control": "no-store" } });
  }
  if (req.method === "POST") {
    const { slug, type } = await req.json().catch(() => ({}));
    if (!(AUTORISES[slug] || []).includes(type)) return new Response("Bad request", { status: 400 });
    const key = `${slug}:${type}`;
    const n = Number((await store.get(key)) || 0) + 1;
    await store.set(key, String(n));
    return Response.json({ slug, type, n });
  }
  return new Response("Method not allowed", { status: 405 });
};

export const config = { path: "/api/compteur" };
