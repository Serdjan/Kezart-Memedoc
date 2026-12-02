import type { Instant } from "./calcul/types";
import type { MedicamentLocal, Profil, Reglages } from "./modele";

/**
 * Personnes suivies sur un téléphone (soi-même, ses enfants, un parent…).
 *
 * Garde-fou : l'âge et le poids ne changent que des phrases. Aucun calcul (intervalle,
 * maximum, plafond) ne les lit, et l'app ne propose jamais de dose à partir du poids.
 */

/** Poids accepté à la saisie, en kg (un nouveau-né à un adulte). */
export const POIDS_MIN_KG = 0.5;
export const POIDS_MAX_KG = 350;

/** Lit un poids saisi (« 12,5 », « 70 kg »). Vide = pas de poids. Arrondi au dixième. */
export function lirePoids(saisie: string): { ok: true; kg: number | null } | { ok: false } {
  const t = saisie.trim().replace(/\s*kg$/i, "").replace(",", ".");
  if (!t) return { ok: true, kg: null };
  if (!/^\d+(\.\d+)?$/.test(t)) return { ok: false };
  const kg = Math.round(Number(t) * 10) / 10;
  return kg >= POIDS_MIN_KG && kg <= POIDS_MAX_KG ? { ok: true, kg } : { ok: false };
}

/** « 12,5 kg » */
export function formatPoids(kg: number): string {
  return `${kg.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} kg`;
}

/**
 * Le repère public du paracétamol vaut pour un adulte de plus de 50 kg : on le rappelle par une
 * phrase pour une personne mineure ou plus légère. Rien n'est calculé à partir de là.
 */
export function rappelValeurAdulte(p: Pick<Profil, "age" | "poidsKg">): boolean {
  return p.age === "moins-18" || (p.poidsKg != null && p.poidsKg < 50);
}

/**
 * Pour un enfant (ou une personne de moins de 50 kg), la fiche d'un médicament rappelle son poids et
 * demande de recopier la ligne de la notice ou de l'ordonnance qui lui correspond (décision 32).
 * Mémédoc ne calcule aucune dose : la phrase ne contient ni chiffre de dose ni formule.
 */
export function consigneNotice(p: Pick<Profil, "prenom" | "age" | "poidsKg" | "estMoi">, vous = false): string | null {
  if (!rappelValeurAdulte(p)) return null;
  const qui = p.estMoi ? (vous ? "vous" : "toi") : aUnPrenom(p) ? nomPersonne(p) : "cette personne";
  const poids = p.poidsKg != null ? ` (${formatPoids(p.poidsKg)})` : "";
  const recopie = vous ? "Recopiez" : "Recopie";
  const indique = p.poidsKg != null ? "son poids" : vous ? "son poids ou son âge, que vous pouvez noter dans sa fiche" : "son poids ou son âge, que tu peux noter dans sa fiche";
  return `Pour ${qui}${poids} : ${recopie} la dose par prise, l’intervalle et le maximum par jour de la ligne de l’ordonnance ou de la notice qui correspond à ${indique}. Mémédoc ne calcule aucune dose. En cas de doute, ${vous ? "demandez" : "demande"} au pharmacien ou au médecin.`;
}

/**
 * Nom affiché d'une personne. Un téléphone dont on n'a pas saisi le prénom appelle sa personne « Moi » :
 * reçue sur un autre téléphone, elle n'est plus « moi », elle s'affiche « Proche (autre téléphone) »
 * jusqu'à ce qu'on lui donne un prénom dans Personnes suivies.
 */
export function nomPersonne(p: Pick<Profil, "estMoi" | "prenom">): string {
  if (aUnPrenom(p)) return p.prenom.trim();
  return p.estMoi ? "Moi" : "Proche (autre téléphone)";
}

/** Faux quand le prénom manque ou n'est que le « Moi » donné par défaut. */
function aUnPrenom(p: Pick<Profil, "prenom">): boolean {
  const prenom = p.prenom.trim();
  return prenom !== "" && prenom.toLocaleLowerCase("fr-FR") !== "moi";
}

/** Nom affiché dans une liste de personnes : « (moi) » marque la personne qui tient ce téléphone. */
export function libellePersonne(p: Pick<Profil, "estMoi" | "prenom">): string {
  return p.estMoi && aUnPrenom(p) ? `${nomPersonne(p)} (moi)` : nomPersonne(p);
}

/** Prénom à employer dans les phrases et les notifications : vide pour soi-même. */
export function nomDansLesTextes(p: Pick<Profil, "estMoi" | "prenom">): string {
  if (p.estMoi) return "";
  return aUnPrenom(p) ? nomPersonne(p) : "ton proche";
}

/** Initiale affichée dans la pastille du sélecteur. */
export function initiale(p: Pick<Profil, "estMoi" | "prenom">): string {
  return (nomPersonne(p)[0] ?? "?").toLocaleUpperCase("fr-FR");
}

/** Personnes non supprimées : soi-même d'abord, puis par date d'ajout. */
export function profilsVisibles(profils: readonly Profil[]): Profil[] {
  return profils
    .filter((p) => !p.supprimeLe)
    .sort((a, b) => Number(b.estMoi) - Number(a.estMoi) || a.creeLe - b.creeLe || a.id.localeCompare(b.id));
}

/** Personne affichée : celle choisie si elle existe encore, sinon la première. */
export function profilActif(profils: readonly Profil[], actifId: string | null | undefined): Profil | undefined {
  const visibles = profilsVisibles(profils);
  return visibles.find((p) => p.id === actifId) ?? visibles[0];
}

/** Plafonds saisis pour une personne (sans son nom), ceux d'avant les personnes suivies revenant au patient. */
export function plafondsDe(r: Pick<Reglages, "plafonds" | "patientId">, profilId: string): { substanceId: string; plafondMg24h: number }[] {
  return r.plafonds
    .filter((p) => (p.profilId ?? r.patientId) === profilId)
    .map((p) => ({ substanceId: p.substanceId, plafondMg24h: p.plafondMg24h }));
}

/** Personne d'une fiche : la sienne, sinon celle affichée, sinon la première du téléphone. */
export function profilDeLaFiche(m: { profilId?: string }, r: Pick<Reglages, "profilActifId" | "patientId">): string {
  return m.profilId ?? r.profilActifId ?? r.patientId;
}

/** Médicaments et rappels d'une personne. */
export function medicamentsDe<M extends Pick<MedicamentLocal, "profilId">>(medicaments: readonly M[], profilId: string): M[] {
  return medicaments.filter((m) => m.profilId === profilId);
}

/** L'adulte qui tient le téléphone : la personne « moi », déclarée majeure. */
export function adulteDuTelephone(profils: readonly Profil[]): Profil | undefined {
  return profilsVisibles(profils).find((p) => p.estMoi && p.age != null && p.age !== "moins-18");
}

export type RefusProfil = "prenom-vide" | "adulte-requis" | "gere-des-enfants" | "mineur-seul";

/**
 * Le téléphone d'un mineur est son propre compte (décision 77, Serdjan, 30/11/2026) : il n'y ajoute
 * personne d'autre, il se relie seulement au téléphone de son parent.
 */
export function telephoneDeMineur(profils: readonly Profil[]): boolean {
  return profilsVisibles(profils).some((p) => p.estMoi && p.age === "moins-18");
}

/**
 * Règles d'une personne suivie (décision de Serdjan, 29/11/2026) : un enfant ne se suit que depuis
 * le téléphone d'un adulte, qui le gère. Un adolescent peut suivre ses propres prises sur son
 * téléphone, mais n'y ajoute pas d'enfant ; un adulte qui gère des enfants ne se déclare pas mineur.
 * `profils` : les personnes du téléphone telles qu'elles seraient après le changement.
 */
export function refusAjout(
  champs: Pick<Profil, "prenom"> & Partial<Pick<Profil, "estMoi" | "age">>,
  profils: readonly Profil[],
): RefusProfil | null {
  if (!champs.prenom.trim()) return "prenom-vide";
  const enfantsGeres = profilsVisibles(profils).some((p) => !p.estMoi && p.age === "moins-18");
  if (champs.estMoi && champs.age === "moins-18" && enfantsGeres) return "gere-des-enfants";
  if (!champs.estMoi && champs.age === "moins-18" && !adulteDuTelephone(profils)) return "adulte-requis";
  return null;
}

export function nouveauProfil(
  champs: Pick<Profil, "id" | "prenom"> & Partial<Pick<Profil, "estMoi" | "age" | "poidsKg">>,
  appareilId: string,
  maintenant: Instant,
): Profil {
  return {
    estMoi: false,
    age: null,
    poidsKg: null,
    ...champs,
    prenom: champs.prenom.trim(),
    poidsNoteLe: champs.poidsKg != null ? maintenant : null,
    creeLe: maintenant,
    modifieLe: maintenant,
    modifiePar: appareilId,
    supprimeLe: null,
  };
}

/**
 * Passage d'un téléphone à une seule personne suivie vers plusieurs personnes.
 * La première personne garde l'identifiant du patient (`patientId`), le même sur les deux
 * téléphones déjà appairés : la synchronisation la reconnaît des deux côtés.
 * Tout médicament sans personne lui revient, ainsi que les plafonds déjà réglés.
 */
export function migrerVersProfils(
  r: Pick<Reglages, "patientId" | "moi" | "procheNom" | "age" | "appareilId" | "plafonds">,
  medicaments: readonly MedicamentLocal[],
  maintenant: Instant,
): { profil: Profil; medicaments: MedicamentLocal[]; plafonds: Reglages["plafonds"] } {
  const proche = r.procheNom.trim();
  const profil = nouveauProfil(
    { id: r.patientId, prenom: proche || r.moi.nom.trim() || "Moi", estMoi: !proche, age: r.age },
    r.appareilId,
    maintenant,
  );
  return {
    profil,
    medicaments: medicaments.filter((m) => !m.profilId).map((m) => ({ ...m, profilId: profil.id })),
    plafonds: r.plafonds.map((p) => (p.profilId ? p : { ...p, profilId: profil.id })),
  };
}
