import { partiesLocales } from "./calcul/temps";
import type { Instant } from "./calcul/types";
import type { MedicamentLocal } from "./modele";

/**
 * Le nombre d'unités par prise d'un médicament (décision 83) : « 1 gélule », « 1 à 2 gélules », ou un
 * nombre par heure fixe (1 le matin, 2 le soir). Tout vient de l'ordonnance ou de la notice, saisi par
 * la personne : l'app ne propose aucun nombre, et l'écart entre deux prises n'en dépend pas.
 * Sans unité (fiche saisie en texte libre), chaque prise compte pour une, comme avant.
 */

/** Nombre d'unités le plus grand qu'on peut régler par prise. */
export const NOMBRE_MAX_PAR_PRISE = 20;

type FicheDose = Pick<MedicamentLocal, "formeDose" | "unite" | "parPrise" | "nombreAHeure" | "modeNotification" | "heuresFixes">;

/** Mots après lesquels une unité ne s'accorde plus : « cuillère à café », « ampoule sur un sucre ». */
const COUPURES = new Set(["à", "a", "de", "d’", "d'", "du", "des", "en", "sur", "pour", "dans", "au", "aux", "avec", "par"]);

function motAuPluriel(mot: string): string {
  // Une abréviation (« ml », « UI ») ne s'accorde pas.
  if (mot.length <= 2 || !/[aeiouyéèêàâîôû]/i.test(mot) || mot.includes(".")) return mot;
  if (/[sxz]$/i.test(mot)) return mot;
  if (/(eau|au|eu)$/i.test(mot)) return `${mot}x`;
  return `${mot}s`;
}

function motAuSingulier(mot: string): string {
  if (mot.length <= 3) return mot;
  if (/(eau|au|eu)x$/i.test(mot)) return mot.slice(0, -1);
  if (/[^s]s$/i.test(mot)) return mot.slice(0, -1);
  return mot;
}

/** Accorde chaque mot jusqu'au premier « à », « de », « sur »… */
function accorder(unite: string, f: (mot: string) => string): string {
  const mots = unite.split(" ");
  let coupe = false;
  return mots
    .map((m) => {
      if (coupe || COUPURES.has(m.toLowerCase()) || /^d[’']/i.test(m)) {
        coupe = true;
        return m;
      }
      return f(m);
    })
    .join(" ");
}

export const auPluriel = (unite: string) => accorder(unite, motAuPluriel);

/** Les unités qu'on choisit d'un toucher (décision 83) ; toute autre s'écrit. */
export const UNITES_COURANTES = ["gélule", "comprimé", "sachet", "ampoule", "goutte"] as const;

/** Une unité qui se lit : des lettres, jamais un nombre (« 1 », « 1A » disent combien, pas quoi). */
export const uniteLisible = (u: string | undefined): string | undefined => {
  const t = u?.trim();
  return t && !/\d/.test(t) ? t : undefined;
};

/**
 * L'unité d'une fiche pour compter et afficher : la sienne si elle se lit, « prise » si un nombre
 * par prise est réglé sans unité lisible, sinon aucune (la dose écrite s'affiche telle quelle).
 */
export function uniteDe(m: Pick<MedicamentLocal, "unite" | "parPrise">): string | undefined {
  return uniteLisible(m.unite) ?? (m.parPrise ? "prise" : undefined);
}

/** « 1 gélule », « 2 gélules ». Sans unité : « 1 prise », « 2 prises ». */
export function enUnites(n: number, unite: string | undefined): string {
  const u = uniteLisible(unite) ?? "prise";
  return `${n} ${n > 1 ? auPluriel(u) : u}`;
}

const NOMBRES_EN_LETTRES: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4 };
const lireNombre = (s: string) => (/^\d+$/.test(s) ? Number(s) : (NOMBRES_EN_LETTRES[s.toLowerCase()] ?? NaN));

/**
 * Lit une dose écrite (« 1 gélule », « 1 à 2 gélules », « 2 comprimés », « une ampoule sur un sucre »),
 * venue d'une fiche d'avant ou de l'ordonnance lue par une IA. `null` si aucun nombre entier ne se lit.
 */
export function lireDose(texte: string): { de: number; a: number; unite: string } | null {
  const m = texte
    .trim()
    .replace(/\s+/g, " ")
    .match(/^(\d+|une?|deux|trois|quatre)(?: ?(?:à|a|ou|-|–) ?(\d+|deux|trois|quatre))? (.+)$/i);
  if (!m) return null;
  const de = lireNombre(m[1]!);
  const a = m[2] ? lireNombre(m[2]) : de;
  if (!Number.isInteger(de) || !Number.isInteger(a) || de < 1 || a < de || a > NOMBRE_MAX_PAR_PRISE) return null;
  const unite = a > 1 ? accorder(m[3]!, motAuSingulier) : m[3]!;
  return { de, a, unite };
}

/** Le nombre par prise d'une fiche, borné et rangé. Sans unité : toujours 1. */
export function parPriseDe(m: Pick<MedicamentLocal, "unite" | "parPrise">): { de: number; a: number } {
  if (!uniteDe(m) || !m.parPrise) return { de: 1, a: 1 };
  const de = Math.min(Math.max(1, Math.round(m.parPrise.de)), NOMBRE_MAX_PAR_PRISE);
  const a = Math.min(Math.max(de, Math.round(m.parPrise.a)), NOMBRE_MAX_PAR_PRISE);
  return { de, a };
}

/** Le nombre change-t-il d'une prise à l'autre (« 1 à 2 gélules ») ? */
export const doseVariable = (m: Pick<MedicamentLocal, "unite" | "parPrise">) => {
  const { de, a } = parPriseDe(m);
  return de < a;
};

/** Le nombre réglé pour chaque heure fixe, quand la dose varie et que la fiche a des heures fixes. */
export function nombresAuxHeures(m: FicheDose): Map<string, number> | null {
  if (!doseVariable(m) || m.modeNotification !== "heure_fixe" || !m.heuresFixes.length) return null;
  const { de, a } = parPriseDe(m);
  return new Map(m.heuresFixes.map((h) => [h, Math.min(Math.max(m.nombreAHeure?.[h] ?? de, de), a)]));
}

/** « 1 à 2 gélules », « 1 gélule à 08:00 et 13:00 · 2 gélules à 20:00 ». Sans unité : la dose écrite. */
export function doseEnTexte(m: FicheDose): string {
  const unite = uniteDe(m);
  if (!unite) return m.formeDose;
  const { de, a } = parPriseDe(m);
  const parHeure = nombresAuxHeures(m);
  if (parHeure) {
    const groupes = new Map<number, string[]>();
    for (const [h, n] of parHeure) groupes.set(n, [...(groupes.get(n) ?? []), h]);
    // Une seule valeur pour toutes les heures : la dose se dit sans les heures.
    if (groupes.size === 1) return enUnites([...groupes.keys()][0]!, unite);
    return [...groupes]
      .sort((x, y) => x[1][0]!.localeCompare(y[1][0]!))
      .map(([n, heures]) => `${enUnites(n, unite)} à ${heures.length > 1 ? `${heures.slice(0, -1).join(", ")} et ${heures.at(-1)}` : heures[0]}`)
      .join("\u00a0· ");
  }
  return de === a ? enUnites(de, unite) : `${de} à ${a} ${auPluriel(unite)}`;
}

/** L'heure fixe la plus proche de `a` (dans un sens ou dans l'autre, minuit compris). */
function heureLaPlusProche(heures: readonly string[], a: Instant, fuseau: string): string | null {
  const p = partiesLocales(a, fuseau);
  const minutes = p.heure * 60 + p.minute;
  let meilleure: { h: string; ecart: number } | null = null;
  for (const h of heures) {
    const m = Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
    const brut = Math.abs(m - minutes);
    const ecart = Math.min(brut, 1440 - brut);
    if (!meilleure || ecart < meilleure.ecart) meilleure = { h, ecart };
  }
  return meilleure?.h ?? null;
}

/**
 * Le nombre prévu pour une prise à l'instant `a` : celui de l'heure fixe la plus proche, ou le seul
 * nombre de la fiche. `null` quand la dose varie sans heure fixe : la personne choisit en notant.
 */
export function nombrePrevu(m: FicheDose, a: Instant, fuseau: string): number | null {
  const { de, a: max } = parPriseDe(m);
  if (de === max) return de;
  const parHeure = nombresAuxHeures(m);
  if (!parHeure) return null;
  const h = heureLaPlusProche([...parHeure.keys()], a, fuseau);
  return h ? parHeure.get(h)! : null;
}

/** Les nombres entre lesquels choisir en notant une prise : de 1 à 2 → [1, 2]. */
export function nombresPossibles(m: Pick<MedicamentLocal, "unite" | "parPrise">): number[] {
  const { de, a } = parPriseDe(m);
  return Array.from({ length: a - de + 1 }, (_, i) => de + i);
}

/**
 * L'unité dans laquelle se disent le compte du jour et le maximum : « gélules » dès qu'une prise peut
 * en compter plusieurs ; sinon `undefined`, et l'on parle de prises, comme avant (une prise = une unité).
 */
export const uniteDuCompte = (m: Pick<MedicamentLocal, "unite" | "parPrise">): string | undefined => (parPriseDe(m).a > 1 ? uniteDe(m) : undefined);
