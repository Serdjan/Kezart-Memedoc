/**
 * Période d'un traitement ou d'un rappel, en jours du calendrier local ("AAAA-MM-JJ").
 * Partagée par les médicaments, les rappels libres et l'import d'ordonnance.
 * Le premier et le dernier jour sont compris : 7 jours à partir du 1er finissent le 7.
 */

import { addDays, differenceInCalendarDays, format, isMatch, parse } from "date-fns";
import { fr } from "date-fns/locale";

export type CleJour = string;

const FORMAT = "yyyy-MM-dd";

/** Jour valide au format "AAAA-MM-JJ" ? */
export function estCleJour(x: unknown): x is CleJour {
  return typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && isMatch(x, FORMAT);
}

/** Le jour comme date locale à minuit, pour date-fns et le calendrier. */
export const versDate = (c: CleJour): Date => parse(c, FORMAT, new Date(2000, 0, 1));
export const depuisDate = (d: Date): CleJour => format(d, FORMAT);

export function ajouterJours(c: CleJour, n: number): CleJour {
  return depuisDate(addDays(versDate(c), n));
}

/** Dernier jour d'un traitement de `jours` jours commencé le jour `debut`. */
export function finDepuisDuree(debut: CleJour, jours: number): CleJour {
  return ajouterJours(debut, Math.max(1, Math.round(jours)) - 1);
}

/** Nombre de jours de `debut` à `fin`, les deux compris (0 si la fin précède le début). */
export function dureeEnJours(debut: CleJour, fin: CleJour): number {
  return Math.max(0, differenceInCalendarDays(versDate(fin), versDate(debut)) + 1);
}

/** Le jour `jour` est-il dans la période ? Une borne absente ne limite pas. */
export function dansPeriode(jour: CleJour, debut: CleJour | null | undefined, fin: CleJour | null | undefined): boolean {
  return (!debut || jour >= debut) && (!fin || jour <= fin);
}

/** « du 1 décembre au 7 décembre (7 jours) », « à partir du 1 décembre », « jusqu’au 7 décembre », ou "" sans borne. */
export function periodeEnTexte(debut: CleJour | null | undefined, fin: CleJour | null | undefined): string {
  const f = (c: CleJour) => format(versDate(c), "d MMMM", { locale: fr });
  if (debut && fin) {
    const n = dureeEnJours(debut, fin);
    return `du ${f(debut)} au ${f(fin)} (${n} jour${n > 1 ? "s" : ""})`;
  }
  if (debut) return `à partir du ${f(debut)}`;
  if (fin) return `jusqu’au ${f(fin)}`;
  return "";
}

export interface Periode {
  debut: CleJour | null;
  fin: CleJour | null;
}

/**
 * Choix d'un jour sur le calendrier : le premier appui fixe le début, le second la fin.
 * Avec une durée connue (« pendant 7 jours »), le premier appui place aussi la fin.
 * Un appui avant le début le remplace ; un appui sur une période complète recommence.
 */
export function choisirJour(p: Periode, jour: CleJour, dureeJours: number | null, sansFin = false): Periode {
  if (sansFin) return { debut: jour, fin: null };
  if (!p.debut || p.fin) return { debut: jour, fin: dureeJours ? finDepuisDuree(jour, dureeJours) : null };
  if (jour < p.debut) return { debut: jour, fin: dureeJours ? finDepuisDuree(jour, dureeJours) : null };
  return { debut: p.debut, fin: jour };
}
