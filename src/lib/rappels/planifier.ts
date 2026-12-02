import { etatMedicament } from "../calcul/regles";
import { horsSilence, instantDepuisJourEtHeure, cleJourLocal, type Journee } from "../calcul/temps";
import { MINUTE, type Instant, type PlafondSubstance } from "../calcul/types";
import { ajouterJours, dansPeriode, type CleJour } from "../periode";
import { estJourDePrise, PLAQUETTE_MAX_JOURS } from "../rythme";
import { estLibre, type MedicamentLocal, type PriseLocale, type Rappel, type Report, type Silence } from "../modele";

export type RappelPlanifie = Omit<Rappel, "jeton">;

export interface ContextePlanification {
  medicaments: readonly MedicamentLocal[];
  prises: readonly PriseLocale[];
  plafonds: readonly PlafondSubstance[];
  silence: Silence;
  relanceMinutes: number | null;
  reports: readonly Report[];
  fuseau: string;
  /** Heure de début de la journée (décision 86) : le maximum atteint se libère à cette heure. */
  debutJournee: number;
  maintenant: Instant;
  /** Premier jour de la fourchette des prochaines règles, quand la personne veut être prévenue. */
  prochainesRegles?: CleJour | null;
}

/** Heure du rappel de cycle, la veille de la fourchette. */
export const HEURE_RAPPEL_CYCLE = "09:00";

/**
 * Un médicament est-il suivi aujourd'hui (pas terminé, traitement commencé et pas encore fini) ?
 * Une fiche aux notifications en pause l'est aussi : sa carte reste, seuls ses rappels s'arrêtent.
 */
export function estEnCours(m: MedicamentLocal, maintenant: Instant, fuseau: string): boolean {
  if (m.statut === "termine" || m.supprimeLe) return false;
  return dansPeriode(cleJourLocal(maintenant, fuseau), m.dateDebut, m.dateFin);
}

/**
 * Prochaine occurrence de l'heure murale "HH:MM" pour une fiche : aujourd'hui ou demain, ou après
 * les jours d'arrêt de sa plaquette (jusqu'à un an plus loin), et jamais après la fin du traitement.
 */
export function prochaineHeureFixe(
  hhmm: string,
  maintenant: Instant,
  fuseau: string,
  fiche: Pick<MedicamentLocal, "plaquette" | "dateDebut" | "dateFin"> = { dateFin: null },
): Instant | null {
  const aujourdhui = cleJourLocal(maintenant, fuseau);
  const jours = fiche.plaquette ? PLAQUETTE_MAX_JOURS + 2 : 2;
  for (let j = 0; j < jours; j++) {
    const jour = ajouterJours(aujourdhui, j);
    if (fiche.dateFin && jour > fiche.dateFin) return null;
    if (!estJourDePrise(fiche, jour)) continue;
    const t = instantDepuisJourEtHeure(jour, hhmm, fuseau);
    if (t === null) return null;
    if (t > maintenant) return t;
  }
  return null;
}

/**
 * Liste des rappels à confier au relais, recalculée à chaque prise, suppression
 * ou changement de réglage. Fonction pure.
 */
export function planifierRappels(c: ContextePlanification): RappelPlanifie[] {
  const res: RappelPlanifie[] = [];
  const journee: Journee = { fuseau: c.fuseau, debutHeure: c.debutJournee };
  const opts = { journee, tousMedicaments: c.medicaments, plafonds: c.plafonds };

  for (const m of c.medicaments) {
    if (!estEnCours(m, c.maintenant, c.fuseau) || m.statut === "pause") continue;
    const derniere = Math.max(-Infinity, ...c.prises.filter((p) => p.medicamentId === m.id && !p.supprimeeA).map((p) => p.prisA));

    // « Plus tard » : prioritaire, tant qu'aucune prise n'a été notée depuis.
    for (const r of c.reports) {
      if (r.medicamentId === m.id && r.a > c.maintenant && derniere < r.creeLe) {
        res.push({ medicamentId: m.id, type: "plus_tard", envoyerA: r.a });
      }
    }

    if (m.modeNotification === "heure_fixe") {
      for (const h of m.heuresFixes) {
        const t = prochaineHeureFixe(h, c.maintenant, c.fuseau, m);
        if (t !== null) res.push({ medicamentId: m.id, type: "heure_fixe", envoyerA: t });
      }
      continue;
    }
    if (m.modeNotification !== "quand_possible") continue;

    const e = etatMedicament(m, c.prises, c.maintenant, opts);
    if (e.derniere === null) continue; // rien à attendre tant qu'aucune prise
    const relance = m.relance && c.relanceMinutes ? c.relanceMinutes * MINUTE : null;

    if (!e.possibleMaintenant && e.prochaine !== null) {
      const t = horsSilence(e.prochaine, c.silence, c.fuseau);
      res.push({ medicamentId: m.id, type: "possible", envoyerA: t });
      if (relance) res.push({ medicamentId: m.id, type: "relance", envoyerA: horsSilence(t + relance, c.silence, c.fuseau) });
    } else if (e.possibleMaintenant && e.possibleDepuis !== null && relance) {
      const t = horsSilence(horsSilence(e.possibleDepuis, c.silence, c.fuseau) + relance, c.silence, c.fuseau);
      if (t > c.maintenant) res.push({ medicamentId: m.id, type: "relance", envoyerA: t });
    }
  }
  if (c.prochainesRegles) {
    const veille = ajouterJours(c.prochainesRegles, -1);
    const t = horsSilence(instantDepuisJourEtHeure(veille, HEURE_RAPPEL_CYCLE, c.fuseau)!, c.silence, c.fuseau);
    if (t > c.maintenant) res.push({ medicamentId: "", type: "cycle", envoyerA: t });
  }
  return grouperHeuresFixes(res, c.medicaments).sort((a, b) => a.envoyerA - b.envoyerA);
}

/**
 * Les médicaments d'une même personne prévus à la même heure fixe partent en une seule notification
 * (« 08:00 : Levothyrox et Kardegic »). Les rappels libres et les autres types restent seuls.
 */
export function grouperHeuresFixes(rappels: readonly RappelPlanifie[], medicaments: readonly MedicamentLocal[]): RappelPlanifie[] {
  const parId = new Map(medicaments.map((m) => [m.id, m]));
  const groupes = new Map<string, RappelPlanifie>();
  const res: RappelPlanifie[] = [];
  for (const r of rappels) {
    const m = parId.get(r.medicamentId);
    if (r.type !== "heure_fixe" || !m || estLibre(m)) {
      res.push(r);
      continue;
    }
    const cle = `${m.profilId ?? ""}|${r.envoyerA}`;
    const g = groupes.get(cle);
    if (!g) {
      const nouveau = { ...r };
      groupes.set(cle, nouveau);
      res.push(nouveau);
    } else g.groupe = [...(g.groupe ?? [g.medicamentId]), r.medicamentId];
  }
  return res;
}
