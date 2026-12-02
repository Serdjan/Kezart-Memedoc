import type { EtatCompteurs } from "./compteurs";
import type { Plaquette } from "./rythme";
import type { Suivis } from "./suivis";
import type { Instant, PlafondSubstance } from "./calcul/types";
import type { MedicamentSync, PriseSync } from "./sync/fusion";
import type { TrancheAge, Vocabulaire } from "./personnalisation";

/**
 * Ce que suit l'app : un médicament, ou un rappel libre que la personne décrit elle-même
 * (piqûre, soin, produit à appliquer…). Absent = médicament (données d'avant les rappels libres).
 */
export type Genre = "medicament" | "libre";

/**
 * Médicament ou rappel libre, tel que stocké sur l'appareil. Toutes les valeurs viennent de l'utilisateur.
 * Rappel libre (décision 18) : `intervalleMinH` est son rythme (« toutes les 8 h »), sans maximum ni
 * substance, et aucune règle ne retient le geste quand il est noté plus tôt.
 */
export interface MedicamentLocal extends MedicamentSync {
  genre?: Genre;
  /** Idée de rappel du quotidien dont ce rappel libre est parti (lib/quotidien/idees), pour afficher sa source. */
  ideeId?: string;
  /**
   * La dose écrite telle quelle (« 1 ampoule sur un sucre ») quand la fiche n'a pas d'unité ; avec une
   * unité, la dose se dit à partir d'elle et du nombre par prise (lib/dose, décision 83).
   */
  formeDose: string;
  /** Ce qui se compte, au singulier : « gélule », « comprimé », « cuillère à café ». Absent = dose en texte libre. */
  unite?: string;
  /** Dose variable à heures fixes : le nombre de chaque heure (« 20:00 » → 2), entre `parPrise.de` et `parPrise.a`. */
  nombreAHeure?: Record<string, number>;
  consignes: string;
  /** Premier jour du traitement, "AAAA-MM-JJ" (heure locale), ou vide (déjà commencé). */
  dateDebut?: string | null;
  /** Dernier jour du traitement, compris, "AAAA-MM-JJ" (heure locale), ou vide (sans fin prévue). */
  dateFin: string | null;
  modeNotification: "quand_possible" | "heure_fixe" | "aucun";
  /** Heures fixes "HH:MM" pour le mode heure_fixe. */
  heuresFixes: string[];
  relance: boolean;
  /** Heures fixes seulement : jours de prise puis jours d'arrêt, en boucle depuis `dateDebut` (plaquette de pilule…). */
  plaquette?: Plaquette | null;
  /** Identifiant BDPM (CIS) si le médicament a été choisi dans la base publique. */
  cis?: string | null;
  /** Personne (`Reglages.moi.id` du téléphone) qui a ajouté la fiche : « Réglé par Sarah » (voir lib/gestion). */
  ajoutePar?: string;
}

export function estLibre(m: Pick<MedicamentLocal, "genre"> | undefined | null): boolean {
  return m?.genre === "libre";
}

export type OrigineePrise = "app" | "notification" | "proche";

export interface PriseLocale extends PriseSync {
  noteeLe: Instant;
  origine: OrigineePrise;
  /** Règles volontairement passées outre après double confirmation. */
  horsRegle: ("intervalle" | "maximum" | "substance" | "ecart")[];
}

export interface Substance {
  id: string;
  nom: string;
}

/** Personne qui note des prises (sur ce téléphone ou sur un téléphone appairé). */
export interface Personne {
  id: string;
  nom: string;
}

/**
 * Personne suivie sur ce téléphone : soi-même, un enfant, un parent… Chaque médicament,
 * rappel libre et plafond lui appartient. Âge et poids sont facultatifs et ne servent
 * à AUCUN calcul : seulement à des phrases (rappel « valeur adulte »).
 */
export interface Profil {
  id: string;
  prenom: string;
  /** Vrai pour la personne qui tient le téléphone : Mémé lui parle directement. */
  estMoi: boolean;
  age: TrancheAge | null;
  /** Poids en kg, facultatif, avec la date où il a été noté. */
  poidsKg: number | null;
  poidsNoteLe: Instant | null;
  creeLe: Instant;
  modifieLe: Instant;
  /** Appareil auteur de la modification, pour départager deux modifications simultanées. */
  modifiePar: string;
  supprimeLe?: Instant | null;
}

export interface Silence {
  actif: boolean;
  debut: string; // "HH:MM"
  fin: string;
}

export interface Reglages {
  /** Identifiant aléatoire de cet appareil (jamais lié à une identité). */
  appareilId: string;
  /**
   * Secret aléatoire qui ne quitte jamais le téléphone : il sert à fabriquer les jetons des rappels,
   * pour qu'un même rappel garde le même jeton d'un recalcul à l'autre.
   */
  secretRappels?: string;
  /** Personne qui utilise cet appareil (patient ou proche). */
  moi: Personne;
  /** Personne suivie : le patient. Sur le téléphone du patient, c'est `moi`. */
  patientId: string;
  /** Personne suivie affichée (Aujourd'hui, Mes rappels, Calendrier). */
  profilActifId: string | null;
  consentementLe: Instant | null;
  silence: Silence;
  /**
   * Heure pile où commence la journée de cette personne, de 0 (minuit) à 12 (décision 86) : le compteur
   * « aujourd'hui » et le maximum par jour repartent à zéro à cette heure. Le Calendrier garde les vraies dates.
   */
  debutJournee: number;
  /** Délai de relance en minutes, null = pas de relance. */
  relanceMinutes: number | null;
  plafonds: PlafondSubstance[];
  plafondsModifiesLe: Instant;
  /** Plafonds relevés au-dessus de la référence : date d'acceptation de l'avertissement. */
  avertissementsPlafond: Record<string, Instant>;
  theme: "auto" | "clair" | "sombre";
  /** Forme de la barre de navigation : capsule flottante, ou droite, d'un bord à l'autre. Ne change que l'affichage. */
  barre: "capsule" | "droite";
  /** Côté du rail de navigation sur écran large (paysage, pliant, tablette). Ne change que l'affichage. */
  coteNavigation: "gauche" | "droite";
  /** Ton des notifications : Mamie (tutoiement), Mamie (vouvoiement) ou Sobre. */
  tonNotifications: "mamie" | "mamie-vous" | "sobre";
  /** Mot employé par Mémé : médicaments, médocs, pilules, cachets. */
  vocabulaire: Vocabulaire;
  /** Tranche d'âge, facultative. Ne sert à AUCUN calcul : seulement au ton proposé et à un rappel affiché. */
  age: TrancheAge | null;
  /** Prénom du proche dont on note les prises sur ce téléphone, vide si on note pour soi. Ne change que des phrases. */
  procheNom: string;
  /** La proposition d'activer les notifications a été vue (acceptée ou repoussée). */
  propositionNotificationsVueLe: Instant | null;
  notificationsActives: boolean;
  derniereSauvegardeLe: Instant | null;
  /** Ce que la personne veut se faire rappeler (médicaments, cycles, autres rappels). */
  suivis: Suivis;
  /** Prévenir la veille de la fourchette des prochaines règles (désactivé par défaut). */
  rappelCycle: boolean;
  /** Échanger aussi les jours du suivi des cycles lors d'une synchronisation (désactivé par défaut, à cocher sur chaque téléphone). */
  partagerCycles: boolean;
  /**
   * Un nouveau médicament ou rappel s'ajoute pas à pas, une question de Mémé par écran (vrai par défaut),
   * ou d'un coup dans la fiche complète. L'app retient le dernier choix (décision 78).
   */
  ajoutGuide: boolean;
  /** Jetons « c'est fait » pas encore partis faute de réseau (décision 79). */
  prevenirEnAttente?: string[];
  /** La carte « mise en route » de l'écran du jour est rangée (on la rouvre dans Réglages, Affichage). */
  miseEnRouteRangeeLe: Instant | null;
  /** Compter cet appareil, sans identifiant, dans les statistiques d'usage (voir lib/compteurs.ts). Oui par défaut, réglable. */
  mesureAnonyme: boolean;
  /** Dernière journée, semaine et mois déjà comptés, pour n'envoyer qu'un signal par période. */
  compteurs: EtatCompteurs;
}

export type TypeRappelFiche = "possible" | "heure_fixe" | "relance" | "plus_tard";

export interface Rappel {
  /** Jeton aléatoire envoyé au relais ; seul cet appareil sait à quoi il correspond. */
  jeton: string;
  medicamentId: string;
  /** « cycle » : la veille de la fourchette des prochaines règles, sans fiche (`medicamentId` vide). */
  type: TypeRappelFiche | "cycle";
  envoyerA: Instant;
  /**
   * Heures fixes : médicaments de la même personne prévus à la même heure, réunis en une seule
   * notification (`medicamentId` est le premier d'entre eux). Absent = une seule fiche.
   */
  groupe?: string[];
}

export interface Report {
  medicamentId: string;
  a: Instant;
  creeLe: Instant;
}

export interface Pair {
  id: string;
  nom: string;
  /** Code partagé lors du premier appairage, gardé pour les synchronisations suivantes. */
  code: string;
  derniereSyncLe: Instant | null;
  /** Personnes de ce téléphone envoyées à l'autre (voir `partageDuLien`). */
  envoyes?: string[];
  /** Personnes reçues de l'autre téléphone. */
  recus?: string[];
  /** Ancien format : personnes partagées, avant le choix de ce que chaque téléphone envoie. */
  profilsPartages?: string[];
  /** Jeton confié à l'autre téléphone pour qu'il puisse réveiller celui-ci (par le relais). */
  monReveil?: string;
  /** Jeton reçu de l'autre téléphone, pour le réveiller. */
  reveilAutre?: string;
  /** Dossier où l'aidant range ce lien (« Famille 1 »). Reste sur ce téléphone, jamais envoyé. */
  dossier?: string;
  /** Personne (`Reglages.moi.id`) de l'autre téléphone, pour reconnaître les fiches qu'elle a ajoutées. */
  autrePersonneId?: string;
  /** « Laisser … gérer mes médicaments » : ses fiches sont en lecture seule ici (voir lib/gestion). */
  gere?: boolean;
  /**
   * Fiches de l'autre téléphone dont ce téléphone veut savoir quand elles sont faites, chacune avec le
   * jeton confié au relais (décision 79, voir lib/sync/prevenir).
   */
  prevenirMoi?: Record<string, string>;
  /** Jetons reçus de l'autre téléphone : à envoyer quand la fiche est faite ici. */
  prevenirAutre?: Record<string, string>;
  /** Fiches pour lesquelles l'adulte suivi a accepté de prévenir l'autre téléphone (un mineur n'a pas à accepter). */
  prevenirAccepte?: string[];
}
