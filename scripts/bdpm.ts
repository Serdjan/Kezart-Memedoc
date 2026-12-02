/**
 * Met à jour public/bdpm/medicaments.json depuis la Base de données publique des médicaments.
 * Lancé à chaque construction de l'image Docker, et à la main par `pnpm bdpm`.
 *
 * Usage : node scripts/bdpm.ts [dossier-des-fichiers-txt]
 * Sans dossier, les fichiers sont téléchargés. Si le téléchargement échoue ou donne une base
 * trop petite, la base déjà présente est gardée : la construction continue avec elle.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { FICHIERS_BDPM, URL_BDPM, basePlausible, construireBase, type FichierBdpm } from "../src/lib/bdpm/construire.ts";

const SORTIE = "public/bdpm/medicaments.json";
const latin1 = new TextDecoder("latin1");

async function lire(dossier: string | undefined, nom: FichierBdpm): Promise<string> {
  if (dossier && existsSync(join(dossier, nom))) return latin1.decode(readFileSync(join(dossier, nom)));
  const reponse = await fetch(`${URL_BDPM}/download/file/${nom}`, { signal: AbortSignal.timeout(120_000) });
  if (!reponse.ok) throw new Error(`${nom} : réponse ${reponse.status}`);
  return latin1.decode(await reponse.arrayBuffer());
}

function garderLaBasePresente(raison: string): never {
  console.warn(`Base des médicaments non mise à jour (${raison}) : la version présente est gardée.`);
  if (!existsSync(SORTIE)) {
    console.error(`${SORTIE} est absent : impossible de continuer sans base.`);
    process.exit(1);
  }
  process.exit(0);
}

const dossier = process.argv[2];
let fichiers: Record<FichierBdpm, string>;
try {
  const textes = await Promise.all(FICHIERS_BDPM.map((nom) => lire(dossier, nom)));
  fichiers = Object.fromEntries(FICHIERS_BDPM.map((nom, i) => [nom, textes[i] ?? ""])) as Record<FichierBdpm, string>;
} catch (e) {
  garderLaBasePresente(e instanceof Error ? e.message : String(e));
}

const base = construireBase(fichiers, new Date().toISOString().slice(0, 10));
if (!basePlausible(base)) garderLaBasePresente(`seulement ${base.medicaments.length} spécialités`);

mkdirSync("public/bdpm", { recursive: true });
writeFileSync(SORTIE, JSON.stringify(base));
console.log(`${base.medicaments.length} spécialités, ${Object.keys(base.cip13).length} codes CIP13`);
