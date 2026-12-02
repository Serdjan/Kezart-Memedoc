/**
 * Construit la base des médicaments embarquée à partir des fichiers de la Base de données
 * publique des médicaments (BDPM, Licence Ouverte : citer la source et la date de mise à jour).
 * Seuls le nom, la forme et la composition sont gardés : aucune posologie.
 * Fonctions pures, sans réseau ni fichier : le script `scripts/bdpm.ts` s'occupe du téléchargement.
 */

/** Format de `public/bdpm/medicaments.json`, lu par l'app sur le téléphone. */
export interface BaseMedicaments {
  source: string;
  url: string;
  miseAJour: string;
  /** c : code CIS, n : nom, f : forme, s : substances actives [nom, mg par unité ou null]. */
  medicaments: { c: string; n: string; f: string; s?: [string, number | null][] }[];
  /** Code CIP13 du code-barres → code CIS. */
  cip13: Record<string, string>;
}

export const FICHIERS_BDPM = ["CIS_bdpm.txt", "CIS_COMPO_bdpm.txt", "CIS_CIP_bdpm.txt"] as const;
export type FichierBdpm = (typeof FICHIERS_BDPM)[number];

export const URL_BDPM = "https://base-donnees-publique.medicaments.gouv.fr";

/** En dessous, un téléchargement est jugé incomplet et la base précédente est gardée. */
export const MINIMUM_SPECIALITES = 5000;

/** Les fichiers de la BDPM : une ligne par enregistrement, champs séparés par des tabulations. */
export function lignes(texte: string): string[][] {
  return texte
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => l.replace(/\r$/, "").split("\t"));
}

export function nomPropre(s: string): string {
  const t = s.trim().toLowerCase();
  return t.slice(0, 1).toUpperCase() + t.slice(1);
}

const PAR_UNITE = /^(un|une|1)\s/i;
const DOSAGE = /^\s*([\d\s]+(?:,\d+)?)\s*(mg|g|microgrammes?|µg)\s*$/i;

/** Quantité en mg par unité de prise, seulement si la référence est une unité (gélule, comprimé, ampoule…). */
export function enMg(dosage: string, reference: string): number | null {
  if (!PAR_UNITE.test(reference.trim())) return null;
  const m = DOSAGE.exec(dosage.trim());
  if (!m?.[1] || !m[2]) return null;
  let v = Number(m[1].replace(/\s/g, "").replace(",", "."));
  const unite = m[2].toLowerCase();
  if (unite === "g") v *= 1000;
  else if (unite.startsWith("micro") || unite === "µg") v /= 1000;
  return Math.round(v * 1000) / 1000;
}

export function construireBase(fichiers: Record<FichierBdpm, string>, miseAJour: string): BaseMedicaments {
  const parCis = new Map<string, BaseMedicaments["medicaments"][number]>();
  for (const c of lignes(fichiers["CIS_bdpm.txt"])) {
    if (c.length > 6 && c[6]?.trim() === "Commercialisée" && c[0] && c[1] && c[2] !== undefined) {
      parCis.set(c[0], { c: c[0], n: c[1].trim(), f: c[2].trim() });
    }
  }
  for (const c of lignes(fichiers["CIS_COMPO_bdpm.txt"])) {
    const m = c[0] ? parCis.get(c[0]) : undefined;
    if (m && c.length > 6 && c[6]?.trim() === "SA") {
      (m.s ??= []).push([nomPropre(c[3] ?? ""), enMg(c[4] ?? "", c[5] ?? "")]);
    }
  }
  const cip13: Record<string, string> = {};
  for (const c of lignes(fichiers["CIS_CIP_bdpm.txt"])) {
    if (c.length > 6 && c[0] && parCis.has(c[0]) && c[6]) cip13[c[6].trim()] = c[0];
  }
  return {
    source: "Base de données publique des médicaments (ANSM, HAS, CNAM), Licence Ouverte Etalab",
    url: URL_BDPM,
    miseAJour,
    medicaments: [...parCis.values()],
    cip13,
  };
}

/** Une base trop petite vient d'un téléchargement coupé ou d'un format changé : on ne la publie pas. */
export function basePlausible(base: BaseMedicaments): boolean {
  return base.medicaments.length >= MINIMUM_SPECIALITES && Object.keys(base.cip13).length >= MINIMUM_SPECIALITES;
}
