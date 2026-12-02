// @ts-check
// Service worker en « mode configurateur » de Serwist : il se construit après `next build`,
// à partir de l'export statique, ce qui permet le build Turbopack.
import { generateGlobPatterns, serwist } from "@serwist/next/config";

const revision = Date.now().toString(36);

export default serwist({
  swSrc: "src/app/sw.ts",
  // Export statique : le service worker va directement dans out/, servi à la racine.
  swDest: "out/sw.js",
  // La page et le manifeste sont mis en cache dès l'installation, pour que tout fonctionne hors ligne.
  // La base des médicaments (3 Mo) et le lecteur de codes (1 Mo) se chargent à leur premier usage,
  // puis restent en cache (voir src/app/sw.ts) : l'installation reste légère sur un forfait mobile.
  additionalPrecacheEntries: [{ url: "/manifest.webmanifest", revision }],
  // Les polices aussi, pour un affichage identique hors ligne ; seules les latines servent.
  globPatterns: [...generateGlobPatterns(".next/"), ".next/static/media/*-latin-*.woff2"],
  globIgnores: ["**/*.map", "**/*.woff", "**/*{cyrillic,greek,vietnamese}*.woff2", "**/bdpm/**", "**/vendor/**", "**/partage.png", "**/llms.txt"],
  maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
  // Comme Next.js pour l'app, on inscrit les variables publiques dans le service worker au build.
  esbuildOptions: {
    define: {
      // Variable absente : vide, comme dans l'app.
      "process.env": "{}",
      ...Object.fromEntries(
      [...Object.entries(process.env).filter(([k]) => k.startsWith("NEXT_PUBLIC_")), ["NODE_ENV", process.env.NODE_ENV ?? "production"]].map(
          ([k, v]) => [`process.env.${k}`, JSON.stringify(v ?? "")],
        ),
      ),
    },
  },
});
