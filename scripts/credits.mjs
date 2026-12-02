// Écrit src/lib/credits.json : chaque librairie dont dépend Memedoc (app, outils, relais), avec
// sa version installée, sa licence, son auteur et son site, lus dans node_modules.
// À relancer (pnpm credits) après chaque ajout ou mise à jour de librairie : un test le rappelle.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const racine = new URL("..", import.meta.url).pathname;
const lire = (chemin) => JSON.parse(readFileSync(join(racine, chemin), "utf8"));

/** À quoi sert chaque librairie, en une phrase. Une librairie absente d'ici s'affiche sans phrase. */
const ROLES = {
  "@fontsource/atkinson-hyperlegible": "La police du texte, dessinée pour se lire facilement, même avec une vue basse.",
  "@fontsource/jetbrains-mono": "La police des heures et des chiffres.",
  "@serwist/next": "Le fonctionnement hors ligne et l’installation de l’app.",
  serwist: "Le service worker : hors ligne, mises à jour et notifications.",
  dexie: "Le stockage des données sur le téléphone (IndexedDB).",
  "dexie-react-hooks": "L’affichage des données du téléphone dès qu’elles changent.",
  "lucide-react": "Les icônes.",
  minisearch: "La recherche dans les questions fréquentes, tolérante aux fautes.",
  motion: "Les animations.",
  next: "Le cadre de l’application et des pages.",
  react: "L’interface.",
  "react-dom": "L’affichage de l’interface dans le navigateur.",
  uqr: "Le QR code de l’écran d’installation.",
  zod: "La vérification des données importées et des codes d'ordonnance.",
  "zxing-wasm": "La lecture du code-barres des boîtes, sur le téléphone.",
  "@playwright/test": "Les scénarios joués automatiquement sur ordinateur et téléphone.",
  "@serwist/cli": "La construction du service worker.",
  "@tailwindcss/postcss": "Le branchement des styles au build.",
  tailwindcss: "Les styles.",
  "@types/node": "Les types de Node.js.",
  "@types/react": "Les types de React.",
  "@types/react-dom": "Les types de React DOM.",
  "@typescript/native": "La vérification des types (TypeScript 7).",
  typescript: "TypeScript pour la vérification du style du code.",
  esbuild: "La compilation du service worker.",
  eslint: "La vérification du style du code.",
  "eslint-config-next": "Les règles de style de Next.js.",
  vitest: "Les tests des règles de calcul.",
  "web-push": "L’envoi des notifications par le relais.",
  ws: "La mise en relation de deux téléphones par le relais.",
};

/** Auteurs à corriger : les paquets de polices nomment l'empaqueteur, pas qui a dessiné la police. */
const AUTEURS = {
  "@fontsource/atkinson-hyperlegible": "Braille Institute",
  "@fontsource/jetbrains-mono": "JetBrains",
};

/** « Nom <adresse> (site) » → « Nom ». */
function auteur(a) {
  const brut = typeof a === "string" ? a : a?.name;
  return brut ? brut.replace(/<[^>]*>|\([^)]*\)/g, "").trim() : "";
}

/** Le site d'une librairie, sans « git+ » ni « .git ». */
function lien(p) {
  const brut = p.homepage ?? (typeof p.repository === "string" ? p.repository : p.repository?.url) ?? "";
  return brut.replace(/^git\+/, "").replace(/\.git$/, "").replace(/^git:\/\//, "https://");
}

function librairies(dossier, groupes) {
  const pkg = lire(join(dossier, "package.json"));
  return groupes.flatMap(([champ, groupe]) =>
    Object.keys(pkg[champ] ?? {}).map((paquet) => {
      const p = lire(join(dossier, "node_modules", paquet, "package.json"));
      return {
        paquet,
        nom: p.name,
        version: p.version,
        licence: typeof p.license === "string" ? p.license : (p.license?.type ?? ""),
        auteur: AUTEURS[paquet] ?? auteur(p.author),
        lien: lien(p),
        role: ROLES[paquet] ?? "",
        groupe,
      };
    }),
  );
}

const credits = [
  ...librairies(".", [["dependencies", "app"], ["devDependencies", "fabrication"]]),
  ...librairies("relais", [["dependencies", "relais"]]),
].sort((a, b) => a.groupe.localeCompare(b.groupe) || a.nom.localeCompare(b.nom));

writeFileSync(join(racine, "src/lib/credits.json"), JSON.stringify(credits, null, 2) + "\n");
console.log(`${credits.length} librairies écrites dans src/lib/credits.json`);
