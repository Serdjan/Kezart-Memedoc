/**
 * Types du module de calcul « Mémédoc ».
 *
 * Règle d'or : ce module n'invente aucune valeur médicale. Intervalles,
 * maximums et plafonds viennent toujours des réglages saisis par
 * l'utilisateur (ou d'une table de référence qu'il a acceptée).
 *
 * Tous les instants sont des millisecondes depuis l'époque Unix (UTC).
 * L'heure locale n'intervient qu'à l'affichage et à la saisie (voir temps.ts).
 */

/** Millisecondes depuis l'époque Unix, toujours en UTC. */
export type Instant = number;

export const MINUTE = 60_000;
export const HEURE = 60 * MINUTE;
export const JOUR = 24 * HEURE;

/**
 * « pause » : notifications en pause (décision 84). La fiche reste sur l'écran du jour, ses prises se notent
 * et ses règles comptent, mais aucun rappel ne part pour elle tant que la personne ne la relance pas.
 */
export type StatutMedicament = "actif" | "pause" | "termine";

export interface SubstanceDansMedicament {
  /** Identifiant stable de la substance, ex. "paracetamol". */
  substanceId: string;
  /**
   * Quantité pour une unité (une gélule, un comprimé…), en milligrammes : une prise de 2 en apporte
   * le double. Sans unité sur la fiche, chaque prise compte pour une. `null` si l'utilisateur ne la
   * connaît pas : la substance est alors affichée mais pas additionnée. Le nom du champ, déjà
   * enregistré sur les téléphones, est resté.
   */
  quantiteMgParPrise: number | null;
}

/**
 * Écart à garder avec un autre médicament de la même personne (« ne pas prendre en même temps »,
 * « à 2 h du fer »). Le nombre d'heures vient toujours de la personne (ordonnance, notice, médecin ou
 * pharmacien) : l'app n'en propose aucun. Le réglage vaut dans les deux sens.
 */
export interface EcartAvec {
  medicamentId: string;
  heures: number;
}

export interface Medicament {
  id: string;
  nom: string;
  /** Intervalle minimum entre deux prises, en heures. 0 = pas d'intervalle. */
  intervalleMinH: number;
  /**
   * Maximum par journée, de minuit ou de l'heure de début choisie (décisions 81 et 86), compté en unités (gélules…) : une prise de 2 en
   * compte 2 (décision 83). Sans unité sur la fiche, chaque prise compte pour une. Le nom du champ, déjà
   * enregistré sur les téléphones, est resté. 0 = pas de maximum.
   */
  maxPar24h: number;
  /**
   * Nombre d'unités par prise, tel que l'ordonnance ou la notice le dit : fixe (`de` = `a`) ou variable
   * (« 1 à 2 gélules »). Absent = 1. L'écart minimum entre deux prises ne dépend pas de ce nombre.
   */
  parPrise?: { de: number; a: number };
  substances: SubstanceDansMedicament[];
  /** Médicaments à espacer de celui-ci (facultatif, réglé par la personne). */
  espacerDe?: EcartAvec[];
  statut: StatutMedicament;
  /**
   * Personne suivie à qui appartient ce médicament (un téléphone peut suivre
   * soi-même et des proches). Absent = la première personne du téléphone.
   * Les calculs ne mélangent jamais les prises de deux personnes.
   */
  profilId?: string;
}

export interface Prise {
  /** UUID généré sur l'appareil : sert aussi à dédoublonner la synchro. */
  id: string;
  medicamentId: string;
  prisA: Instant;
  /** Nombre d'unités prises (« 2 » gélules). Absent = 1. */
  nombre?: number;
  /** Suppression « douce » pour la synchronisation hors ligne. */
  supprimeeA?: Instant | null;
}

export interface PlafondSubstance {
  substanceId: string;
  /** Plafond sur 24 h glissantes, en milligrammes. */
  plafondMg24h: number;
  /** Personne suivie à qui s'applique ce plafond (absent = la première personne du téléphone). */
  profilId?: string;
}

export type RaisonAttente = "intervalle" | "maximum" | "substance" | "ecart";

export interface DepassementSubstance {
  substanceId: string;
  /** Cumul sur la fenêtre la plus chargée, prise candidate comprise. */
  totalMg: number;
  plafondMg: number;
  /** Personne concernée, absente pour la première personne du téléphone. */
  profilId?: string;
}

export interface EtatMedicament {
  derniere: Instant | null;
  /** Unités prises depuis le début de la journée (une prise de 2 gélules en compte 2 ; sans unité, une par prise). */
  nbAujourdhui: number;
  /**
   * Prochaine prise possible. `null` si jamais possible avec les réglages
   * actuels (dose par prise supérieure au plafond d'une substance).
   * Si `possibleMaintenant`, vaut l'instant `maintenant` ou un instant passé.
   */
  prochaine: Instant | null;
  possibleMaintenant: boolean;
  /**
   * Instant à partir duquel la prise est redevenue possible (utile pour la relance).
   * `null` s'il n'y a jamais eu d'attente (aucune prise).
   */
  possibleDepuis: Instant | null;
  maxAtteint: boolean;
  /** Ce qui retarde le plus la prochaine prise, ou `null` si possible maintenant. */
  raison: RaisonAttente | null;
  /** Substance qui bloque, quand `raison === "substance"`. */
  substanceBloquante: string | null;
  /** Médicament dont il faut s'écarter, quand `raison === "ecart"`. */
  ecartAvec: { medicamentId: string; nom: string; heures: number } | null;
}

export type Probleme =
  | { type: "intervalle"; avecPriseId: string; ecartMs: number }
  | { type: "ecart"; avecMedicamentId: string; nom: string; heures: number; avecPriseId: string; ecartMs: number }
  | { type: "maximum"; nbDansLaJournee: number; max: number }
  | ({ type: "substance" } & DepassementSubstance)
  | { type: "futur" };
