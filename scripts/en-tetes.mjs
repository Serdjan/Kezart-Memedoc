/**
 * En-têtes de sécurité de memedoc.fr, écrits une seule fois ici.
 * nginx les reçoit à la construction de l'image (node scripts/en-tetes.mjs > en-tetes.conf),
 * le serveur des scénarios (e2e/serveur.mjs) les envoie aussi : les tests jouent sous la même CSP.
 *
 * Ce que la page doit pouvoir faire, et rien d'autre :
 *  - parler au relais (rappels, compteurs, statistiques) et à sa mise en relation WebSocket ;
 *  - charger Umami sur les pages publiques et lui envoyer ses visites ;
 *  - lire un code-barres ou un QR avec zxing-wasm (WebAssembly, servi par l'app) ;
 *  - synchroniser par WebRTC : STUN n'est pas soumis à la CSP, rien à ouvrir pour lui.
 */

/** Origine d'une adresse (https://relais.memedoc.fr), ou null si elle est vide ou invalide. */
function origine(adresse) {
  try {
    return adresse ? new URL(adresse).origin : null;
  } catch {
    return null;
  }
}

export function politiqueContenu({ relais, umami } = {}) {
  const r = origine(relais);
  const u = origine(umami);
  const ws = r ? r.replace(/^http/, "ws") : null;
  const directives = {
    "default-src": ["'self'"],
    // Next.js exporte en statique des scripts en ligne (données de rendu) : 'unsafe-inline' reste
    // nécessaire sans serveur pour poser un nonce. Aucun HTML d'un utilisateur n'est jamais rendu.
    "script-src": ["'self'", "'unsafe-inline'", "'wasm-unsafe-eval'", u],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:"],
    "font-src": ["'self'"],
    "connect-src": ["'self'", r, ws, u],
    "worker-src": ["'self'"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  return Object.entries(directives)
    .map(([nom, valeurs]) => [nom, ...new Set(valeurs.filter(Boolean))].join(" "))
    .join("; ");
}

export function enTetes(config) {
  return {
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "Content-Security-Policy": politiqueContenu(config),
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Permissions-Policy": "camera=(self), microphone=(), geolocation=()",
  };
}

// En ligne de commande : le fichier inclus par nginx, avec les adresses de la construction.
if (import.meta.main) {
  const lignes = Object.entries(enTetes({ relais: process.env.NEXT_PUBLIC_RELAIS_URL, umami: process.env.NEXT_PUBLIC_UMAMI_SCRIPT }))
    .map(([nom, valeur]) => `add_header ${nom} "${valeur.replaceAll('"', "")}" always;`);
  process.stdout.write(`# Écrit par scripts/en-tetes.mjs à la construction : ne pas modifier à la main.\n${lignes.join("\n")}\n`);
}
