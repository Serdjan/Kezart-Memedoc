import type { MedicamentLocal } from "./modele";
import { dureeEnJours, type CleJour } from "./periode";

/**
 * Rythme d'un rappel, partagé par les médicaments (heures fixes) et les rappels libres (« toutes les
 * 8 h », heures fixes). Aucune valeur n'est proposée : tout vient de la personne.
 */

export type UniteRythme = "heures" | "jours";

/** Rythme le plus long accepté : 90 jours. */
export const RYTHME_MAX_H = 90 * 24;

/** « 48 » heures s'affiche « 2 » jours ; tout ce qui n'est pas un nombre entier de jours reste en heures. */
export function rythmeDepuisHeures(h: number): { nombre: string; unite: UniteRythme } {
  if (h <= 0) return { nombre: "", unite: "heures" };
  if (h >= 24 && h % 24 === 0) return { nombre: String(h / 24), unite: "jours" };
  return { nombre: String(h).replace(".", ","), unite: "heures" };
}

/** Rythme saisi, en heures, ou `null` s'il n'est pas lisible ou hors bornes (au-delà de 0 et jusqu'à 90 jours). */
export function rythmeEnHeures(nombre: string, unite: UniteRythme): number | null {
  const n = Number(nombre.trim().replace(",", "."));
  if (nombre.trim() === "" || !Number.isFinite(n) || n <= 0) return null;
  const h = unite === "jours" ? n * 24 : n;
  return h > RYTHME_MAX_H ? null : h;
}

function nombreFr(n: number): string {
  return n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
}

/** Le rythme en mots : « Toutes les 8 h », « Tous les 2 jours », « Chaque jour à 08:00 et 20:00 », « Sans rappel ». */
export function rythmeEnTexte(m: Pick<MedicamentLocal, "intervalleMinH" | "modeNotification" | "heuresFixes" | "plaquette">): string {
  if (m.modeNotification === "heure_fixe" && m.heuresFixes.length) {
    const h = m.heuresFixes;
    const heures = h.length > 1 ? `${h.slice(0, -1).join(", ")} et ${h[h.length - 1]}` : h[0];
    return m.plaquette ? `À ${heures}, ${plaquetteEnTexte(m.plaquette)}` : `Chaque jour à ${heures}`;
  }
  if (m.modeNotification === "quand_possible" && m.intervalleMinH > 0) {
    const h = m.intervalleMinH;
    if (h === 24) return "Tous les jours, 24 h après la dernière fois";
    if (h > 24 && h % 24 === 0) return `Tous les ${nombreFr(h / 24)} jours`;
    return `Toutes les ${nombreFr(h)} h`;
  }
  return "Sans rappel";
}

/**
 * Plaquette : X jours de prise puis Y jours d'arrêt, en boucle, comptés depuis le premier jour du
 * traitement (une pilule 21 + 7, par exemple). Les deux nombres viennent de la personne.
 */
export interface Plaquette {
  prise: number;
  arret: number;
}

/** Plus longue plaquette acceptée, prise ou arrêt : 365 jours. */
export const PLAQUETTE_MAX_JOURS = 365;

/** « 21 jours de prise, 7 jours d'arrêt ». */
export function plaquetteEnTexte(p: Plaquette): string {
  const j = (n: number) => `${n} jour${n > 1 ? "s" : ""}`;
  return `${j(p.prise)} de prise, ${j(p.arret)} d’arrêt`;
}

/** Plaquette saisie, ou `null` si l'un des nombres n'est pas un entier de 1 à 365. */
export function lirePlaquette(prise: string, arret: string): Plaquette | null {
  const lire = (t: string) => (/^\d{1,3}$/.test(t.trim()) ? Number(t.trim()) : NaN);
  const p = lire(prise);
  const a = lire(arret);
  const ok = (n: number) => Number.isInteger(n) && n >= 1 && n <= PLAQUETTE_MAX_JOURS;
  return ok(p) && ok(a) ? { prise: p, arret: a } : null;
}

/**
 * Ce jour est-il un jour de prise ? Toujours oui sans plaquette. Avec une plaquette, la boucle part
 * du premier jour du traitement ; sans premier jour connu, on ne peut pas compter : oui.
 */
export function estJourDePrise(m: Pick<MedicamentLocal, "plaquette" | "dateDebut">, jour: CleJour): boolean {
  if (!m.plaquette || !m.dateDebut || jour < m.dateDebut) return true;
  const rang = dureeEnJours(m.dateDebut, jour) - 1;
  return rang % (m.plaquette.prise + m.plaquette.arret) < m.plaquette.prise;
}

/** Où en est la plaquette ce jour-là : « Jour 5 de prise sur 21 », « Jour 2 d'arrêt sur 7 », ou `null`. */
export function plaquetteDuJour(m: Pick<MedicamentLocal, "plaquette" | "dateDebut">, jour: CleJour): string | null {
  if (!m.plaquette || !m.dateDebut || jour < m.dateDebut) return null;
  const { prise, arret } = m.plaquette;
  const rang = (dureeEnJours(m.dateDebut, jour) - 1) % (prise + arret);
  return rang < prise ? `Jour ${rang + 1} de prise sur ${prise}` : `Jour ${rang - prise + 1} d’arrêt sur ${arret}`;
}
