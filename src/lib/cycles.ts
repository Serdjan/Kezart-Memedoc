import { ajouterJours, dureeEnJours, type CleJour } from "./periode";

/**
 * Suivi des cycles : fonctions pures sur les jours notés. Aucune règle médicale ni fertilité :
 * on compte des jours et on montre une fourchette tirée des cycles de la personne.
 */

export type Flux = "taches" | "leger" | "moyen" | "abondant";
export const FLUX: { valeur: Flux; libelle: string }[] = [
  { valeur: "taches", libelle: "Quelques taches" },
  { valeur: "leger", libelle: "Léger" },
  { valeur: "moyen", libelle: "Moyen" },
  { valeur: "abondant", libelle: "Abondant" },
];

export const SYMPTOMES = [
  { valeur: "ventre", libelle: "Douleurs au ventre" },
  { valeur: "tete", libelle: "Maux de tête" },
  { valeur: "fatigue", libelle: "Fatigue" },
  { valeur: "humeur", libelle: "Humeur changeante" },
  { valeur: "ballonnements", libelle: "Ballonnements" },
  { valeur: "seins", libelle: "Seins sensibles" },
  { valeur: "pertes", libelle: "Pertes" },
] as const;
export type Symptome = (typeof SYMPTOMES)[number]["valeur"];

/** Un jour noté. Tous les champs sont facultatifs, sauf le jour lui-même. */
export interface JourNote {
  /** La personne suivie (identifiant de personne) ; vide = celle du téléphone, rempli à l'enregistrement. */
  profilId: string;
  jour: CleJour;
  regles: boolean;
  flux: Flux | null;
  symptomes: Symptome[];
  note: string;
  /** Posé sur le premier jour des règles : ce cycle (maladie, voyage, arrêt de pilule…) n'entre pas dans la fourchette. */
  cycleInhabituel: boolean;
  /** La personne a dit « mes règles sont finies » ce jour-là : on ne lui redemande pas. */
  finDesRegles: boolean;
  modifieLe: number;
}

export function jourVide(jour: CleJour): JourNote {
  return { profilId: "", jour, regles: false, flux: null, symptomes: [], note: "", cycleInhabituel: false, finDesRegles: false, modifieLe: 0 };
}

/** Un jour sans règles où un symptôme ou une note est noté. */
export const aUneNote = (j: JourNote) => !j.regles && (j.symptomes.length > 0 || j.note.trim() !== "");

/** Deux jours de règles séparés d'au plus ce nombre de jours sans règles font partie des mêmes règles. */
const TROU_TOLERE = 1;

export interface Regles {
  debut: CleJour;
  fin: CleJour;
  /** Nombre de jours, du premier au dernier compris. */
  duree: number;
  inhabituel: boolean;
}

/** Les règles, de la plus ancienne à la plus récente, à partir des jours notés. */
export function reglesDepuisJours(jours: JourNote[]): Regles[] {
  const avecRegles = jours.filter((j) => j.regles).sort((a, b) => a.jour.localeCompare(b.jour));
  const liste: Regles[] = [];
  for (const j of avecRegles) {
    const derniere = liste.at(-1);
    if (derniere && dureeEnJours(derniere.fin, j.jour) - 1 <= TROU_TOLERE + 1) {
      derniere.fin = j.jour;
      derniere.duree = dureeEnJours(derniere.debut, j.jour);
    } else liste.push({ debut: j.jour, fin: j.jour, duree: 1, inhabituel: j.cycleInhabituel });
  }
  return liste;
}

export interface Cycle {
  debut: CleJour;
  /** Nombre de jours jusqu'aux règles suivantes (le jour de leur début non compris). */
  longueur: number;
  dureeRegles: number;
  inhabituel: boolean;
}

/** Les cycles terminés (entre deux débuts de règles), du plus ancien au plus récent. */
export function cyclesTermines(regles: Regles[]): Cycle[] {
  return regles.slice(0, -1).map((r, i) => ({
    debut: r.debut,
    longueur: dureeEnJours(r.debut, regles[i + 1]!.debut) - 1,
    dureeRegles: r.duree,
    inhabituel: r.inhabituel,
  }));
}

/** Nombre de cycles récents pris en compte, et minimum pour oser une fourchette. */
export const CYCLES_PRIS_EN_COMPTE = 6;
export const CYCLES_MINIMUM = 2;

export type Estimation =
  | { ok: true; debut: CleJour; fin: CleJour; cycles: number; plusCourt: number; plusLong: number }
  | { ok: false; cyclesNotes: number };

/**
 * Fourchette des prochaines règles : du plus court au plus long des derniers cycles habituels,
 * comptés depuis le début des dernières règles. Elle s'élargit d'elle-même quand les cycles varient.
 * Une fourchette d'un seul jour s'élargit d'un jour de chaque côté, pour ne pas promettre une date.
 */
export function estimerProchaines(regles: Regles[]): Estimation {
  const habituels = cyclesTermines(regles).filter((c) => !c.inhabituel).slice(-CYCLES_PRIS_EN_COMPTE);
  const dernieres = regles.at(-1);
  if (!dernieres || habituels.length < CYCLES_MINIMUM) return { ok: false, cyclesNotes: habituels.length };
  const longueurs = habituels.map((c) => c.longueur);
  const plusCourt = Math.min(...longueurs);
  const plusLong = Math.max(...longueurs);
  const marge = plusCourt === plusLong ? 1 : 0;
  return {
    ok: true,
    debut: ajouterJours(dernieres.debut, plusCourt - marge),
    fin: ajouterJours(dernieres.debut, plusLong + marge),
    cycles: habituels.length,
    plusCourt,
    plusLong,
  };
}

/** Les jours d'une fourchette, pour les marquer sur le calendrier. */
export function joursEntre(debut: CleJour, fin: CleJour): CleJour[] {
  return Array.from({ length: dureeEnJours(debut, fin) }, (_, i) => ajouterJours(debut, i));
}

/** Règles en cours aujourd'hui : notées hier ou aujourd'hui, dans les mêmes règles. */
export function reglesEnCours(regles: Regles[], aujourdhui: CleJour): Regles | null {
  const d = regles.at(-1);
  return d && d.fin >= ajouterJours(aujourdhui, -1) ? d : null;
}
