// Basic Auth — verrou sur les espaces pas encore publics (SITE_PASSWORD / SITE_USER, défaut "davis"). Fail-closed.
// Netlify sert aussi les fichiers quand la casse change : on compare le chemin décodé, en minuscules.
const PRIVE = /^\/+(maquettes|espace-artiste)(\/|$)/;
export default async (request, context) => {
  let chemin = new URL(request.url).pathname;
  try { chemin = decodeURIComponent(chemin); } catch {}
  if (!PRIVE.test(chemin.toLowerCase().replace(/\/{2,}/g, "/"))) return context.next();
  const USER = Netlify.env.get("SITE_USER") || "davis";
  const PASS = Netlify.env.get("SITE_PASSWORD");
  if (!PASS) return new Response("Site verrouillé : SITE_PASSWORD manquant.", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
  const [scheme, encoded] = (request.headers.get("authorization") || "").split(" ");
  if (scheme === "Basic" && encoded) { const d = atob(encoded); const i = d.indexOf(":"); if (d.slice(0,i)===USER && d.slice(i+1)===PASS) return context.next(); }
  return new Response("Authentification requise.", { status: 401, headers: { "WWW-Authenticate": 'Basic realm="Afronaute", charset="UTF-8"', "content-type": "text/plain; charset=utf-8" } });
};
