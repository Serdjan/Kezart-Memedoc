import { HEURE, type Instant } from "./calcul/types";
import { cleJourLocal, instantDepuisJourEtHeure } from "./calcul/temps";
import { estLibre, type MedicamentLocal, type PriseLocale } from "./modele";
import { estJourDePrise } from "./rythme";

/**
 * Moment partagé : plusieurs médicaments d'une même personne réglés à la même heure fixe
 * (« le matin, tout ensemble »). L'écran Aujourd'hui le montre avec un seul bouton « J'ai tout pris »,
 * comme la notification groupée. L'heure vient toujours des réglages de la personne.
 */
export interface Moment {
  heure: string;
  a: Instant;
  medicaments: MedicamentLocal[];
}

/** Un moment se montre d'une heure avant à trois heures après son heure. */
export const AVANCE_MOMENT = HEURE;
export const RETARD_MOMENT = 3 * HEURE;

/**
 * Moments du jour à montrer maintenant : au moins deux médicaments à la même heure fixe, dans la
 * fenêtre du moment, dont l'un au moins n'a pas encore de prise notée depuis le début de la fenêtre.
 * `medicaments` : les fiches en cours de la personne affichée.
 */
export function momentsAMontrer(medicaments: readonly MedicamentLocal[], prises: readonly PriseLocale[], maintenant: Instant, fuseau: string): Moment[] {
  const jour = cleJourLocal(maintenant, fuseau);
  const parHeure = new Map<string, MedicamentLocal[]>();
  for (const m of medicaments) {
    if (estLibre(m) || m.modeNotification !== "heure_fixe" || !estJourDePrise(m, jour)) continue;
    for (const h of m.heuresFixes) parHeure.set(`${m.profilId ?? ""}|${h}`, [...(parHeure.get(`${m.profilId ?? ""}|${h}`) ?? []), m]);
  }
  const res: Moment[] = [];
  for (const [cle, meds] of parHeure) {
    if (meds.length < 2) continue;
    const heure = cle.split("|")[1]!;
    const a = instantDepuisJourEtHeure(jour, heure, fuseau);
    if (a === null || maintenant < a - AVANCE_MOMENT || maintenant > a + RETARD_MOMENT) continue;
    const prisDepuis = (id: string) => prises.some((p) => p.medicamentId === id && !p.supprimeeA && p.prisA >= a - AVANCE_MOMENT && p.prisA <= maintenant);
    if (meds.every((m) => prisDepuis(m.id))) continue;
    res.push({ heure, a, medicaments: [...meds].sort((x, y) => x.nom.localeCompare(y.nom, "fr")) });
  }
  return res.sort((x, y) => x.a - y.a);
}
