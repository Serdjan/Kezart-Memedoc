// Sert l'export statique (out/) pour les scénarios Playwright, comme nginx en production.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { enTetes } from "../scripts/en-tetes.mjs";

const RACINE = join(import.meta.dirname, "..", "out");
const PORT = Number(process.env.PORT ?? 4173);
// Les mêmes en-têtes que nginx en production : les scénarios jouent sous la même CSP.
const EN_TETES = enTetes({ relais: process.env.NEXT_PUBLIC_RELAIS_URL, umami: process.env.NEXT_PUBLIC_UMAMI_SCRIPT });
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".webmanifest": "application/manifest+json", ".png": "image/png", ".webp": "image/webp", ".svg": "image/svg+xml", ".wasm": "application/wasm",
  ".woff2": "font/woff2", ".txt": "text/plain; charset=utf-8", ".xml": "application/xml; charset=utf-8", ".ico": "image/x-icon",
};

async function fichier(chemin) {
  for (const c of [chemin, `${chemin}.html`, join(chemin, "index.html")]) {
    try {
      if ((await stat(c)).isFile()) return c;
    } catch {}
  }
  return null;
}

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  // Faux script Umami : il note seulement qu'il a été chargé, et avec quels réglages.
  if (url.pathname === "/umami-test/script.js") {
    res.writeHead(200, { ...EN_TETES, "content-type": "text/javascript", "cache-control": "no-cache" });
    return res.end("window.__umami = { ...document.currentScript.dataset };");
  }
  const chemin = await fichier(join(RACINE, normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "")));
  // Comme nginx : une adresse inconnue reçoit la page « introuvable », en 404.
  if (!chemin) {
    res.writeHead(404, { ...EN_TETES, "content-type": TYPES[".html"], "cache-control": "no-cache" });
    return res.end(await readFile(join(RACINE, "404.html")));
  }
  res.writeHead(200, { ...EN_TETES, "content-type": TYPES[extname(chemin)] ?? "application/octet-stream", "cache-control": "no-cache" });
  res.end(await readFile(chemin));
}).listen(PORT, () => console.log(`Scénarios : app servie sur http://localhost:${PORT}`));
