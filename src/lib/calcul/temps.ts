import { TZDate } from "@date-fns/tz";
import { addDays, format } from "date-fns";
import { JOUR, type Instant } from "./types";

/**
 * Conversions entre instants UTC et heure locale d'un fuseau IANA (ex. "Europe/Paris"),
 * confiées à @date-fns/tz, qui gère les changements d'heure.
 */

interface PartiesMurales {
  annee: number;
  mois: number; // 1-12
  jour: number;
  heure: number;
  minute: number;
}

export function partiesLocales(t: Instant, fuseau: string): PartiesMurales & { seconde: number } {
  const d = new TZDate(t, fuseau);
  return { annee: d.getFullYear(), mois: d.getMonth() + 1, jour: d.getDate(), heure: d.getHours(), minute: d.getMinutes(), seconde: d.getSeconds() };
}

/**
 * Instant correspondant à une heure murale locale.
 * - Heure inexistante (passage à l'heure d'été, ex. 02:30) : décalée vers l'avant (03:30).
 * - Heure ambiguë (passage à l'heure d'hiver, ex. 02:30 vue deux fois) : la plus tardive
 *   des deux, ce qui est le choix prudent pour une prise (l'attente calculée est plus longue).
 * C'est le comportement de TZDate ; les tests de calcul le vérifient.
 */
export function instantDepuisMurale(m: PartiesMurales, fuseau: string): Instant {
  return new TZDate(m.annee, m.mois - 1, m.jour, m.heure, m.minute, fuseau).getTime();
}

/** Ajoute n jours calendaires locaux à une date (y, m, d). */
function ajouterJours(m: PartiesMurales, n: number): PartiesMurales {
  const d = addDays(new TZDate(m.annee, m.mois - 1, m.jour, "UTC"), n);
  return { ...m, annee: d.getFullYear(), mois: d.getMonth() + 1, jour: d.getDate() };
}

/**
 * La journée de la personne : son fuseau, et l'heure pile où elle commence (0 = minuit, jusqu'à 12).
 * Le maximum de prises et le compteur « aujourd'hui » se comptent d'un début de journée au suivant
 * (décisions 81 et 86) : avec 5, une prise de 1 h du matin compte pour la journée de la veille.
 */
export interface Journee {
  fuseau: string;
  debutHeure: number;
}

/** Début de journée le plus récent, au plus tard à `t`. */
export function debutDuJour(t: Instant, journee: Journee): Instant {
  const p = partiesLocales(t, journee.fuseau);
  const ce = instantDepuisMurale({ ...p, heure: journee.debutHeure, minute: 0 }, journee.fuseau);
  if (ce <= t) return ce;
  return instantDepuisMurale({ ...ajouterJours(p, -1), heure: journee.debutHeure, minute: 0 }, journee.fuseau);
}

/** Début de la journée qui suit celle de `t`. */
export function debutDuLendemain(t: Instant, journee: Journee): Instant {
  const p = partiesLocales(debutDuJour(t, journee), journee.fuseau);
  return instantDepuisMurale({ ...ajouterJours(p, 1), heure: journee.debutHeure, minute: 0 }, journee.fuseau);
}

/** Jour "AAAA-MM-JJ" et heure "HH:MM" locaux (Autre heure, Changer l'heure). `null` si invalide. */
export function instantDepuisJourEtHeure(jour: string, hhmm: string, fuseau: string): Instant | null {
  const j = /^(\d{4})-(\d{2})-(\d{2})$/.exec(jour.trim());
  const h = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!j || !h) return null;
  const m = { annee: Number(j[1]), mois: Number(j[2]), jour: Number(j[3]), heure: Number(h[1]), minute: Number(h[2]) };
  if (m.mois < 1 || m.mois > 12 || m.jour < 1 || m.jour > 31 || m.heure > 23 || m.minute > 59) return null;
  return instantDepuisMurale(m, fuseau);
}

/** Clé de jour local "AAAA-MM-JJ", pour regrouper l'historique par jour. */
export function cleJourLocal(t: Instant, fuseau: string): string {
  return format(new TZDate(t, fuseau), "yyyy-MM-dd");
}

/** "HH:MM" en heure locale. */
export function heureLocale(t: Instant, fuseau: string): string {
  return format(new TZDate(t, fuseau), "HH:mm");
}

/** Minutes depuis minuit local, à partir de "HH:MM". */
function minutesDe(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/**
 * Heures de silence (ex. 22:00 → 07:00). Si `t` tombe dedans, renvoie
 * l'instant de fin du silence (heure locale), sinon `t` tel quel.
 */
export function horsSilence(
  t: Instant,
  silence: { actif: boolean; debut: string; fin: string },
  fuseau: string,
): Instant {
  if (!silence.actif || silence.debut === silence.fin) return t;
  const p = partiesLocales(t, fuseau);
  const min = p.heure * 60 + p.minute;
  const debut = minutesDe(silence.debut);
  const fin = minutesDe(silence.fin);
  const traverseMinuit = debut > fin;
  const dedans = traverseMinuit ? min >= debut || min < fin : min >= debut && min < fin;
  if (!dedans) return t;
  const jourFin = traverseMinuit && min >= debut ? ajouterJours(p, 1) : p;
  return instantDepuisMurale({ ...jourFin, heure: Math.floor(fin / 60), minute: fin % 60 }, fuseau);
}

export { JOUR };
