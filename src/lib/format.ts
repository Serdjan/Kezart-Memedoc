import { cleJourLocal, heureLocale } from "./calcul/temps";
import { JOUR, type Instant } from "./calcul/types";

export const heure = (t: Instant, fuseau: string) => heureLocale(t, fuseau);

export function duree(ms: number): string {
  const m = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(m / 60);
  const r = m % 60;
  // Espaces insécables : « 5 min » ou « 2 h 05 » ne se coupent jamais en fin de ligne.
  if (!h) return `${r}\u00a0min`;
  return r ? `${h}\u00a0h\u00a0${String(r).padStart(2, "0")}` : `${h}\u00a0h`;
}

export function libelleJour(t: Instant, maintenant: Instant, fuseau: string): string {
  const j = cleJourLocal(t, fuseau);
  if (j === cleJourLocal(maintenant, fuseau)) return "aujourd’hui";
  if (j === cleJourLocal(maintenant - JOUR, fuseau)) return "hier";
  if (j === cleJourLocal(maintenant + JOUR, fuseau)) return "demain";
  return new Date(t).toLocaleDateString("fr-FR", { timeZone: fuseau, weekday: "long", day: "numeric", month: "long" });
}

/** « 14:00 » aujourd'hui, sinon « demain 03:00 » ou « lundi 3 décembre 08:00 ». */
export function heureEtJour(t: Instant, maintenant: Instant, fuseau: string): string {
  const j = libelleJour(t, maintenant, fuseau);
  return j === "aujourd’hui" ? heure(t, fuseau) : `${j} ${heure(t, fuseau)}`;
}

/** « 1 médicament ajouté », « 3 médicaments ajoutés » : le nom suivi de son accord, selon le nombre. */
export const nombre = (n: number, singulier: string, pluriel: string) => `${n.toLocaleString("fr-FR")}\u00a0${n > 1 ? pluriel : singulier}`;

export const mg = (n: number) => `${n.toLocaleString("fr-FR")} mg`;

/** Identifiant de substance à partir de son nom : « Paracétamol » → « paracetamol ». */
export function idSubstance(nom: string): string {
  return nom
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** « d’Acupan », « de Lamaline » : la préposition devant un nom de médicament. */
export function deNom(nom: string): string {
  return /^[aeiouyhàâäéèêëîïôöûüÿ]/i.test(nom.trim()) ? `d’${nom.trim()}` : `de ${nom.trim()}`;
}
