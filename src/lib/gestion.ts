import type { MedicamentLocal, Pair, Profil } from "./modele";
import { estLibre } from "./modele";
import { profilsVisibles } from "./profils";
import { partageDuLien } from "./sync/personnesPartagees";

/**
 * Qui règle les fiches de la personne qui tient ce téléphone (décision 38, Serdjan, 29/11/2026).
 *
 * - Un mineur n'ajoute aucun médicament : ses médicaments viennent du téléphone de son parent, et
 *   chez lui ils sont en lecture seule. Il garde ses rappels libres et note ses prises.
 * - Un adulte suivi par un proche choisit, lien par lien, de « laisser gérer ses médicaments » :
 *   les fiches saisies par ce proche deviennent alors en lecture seule chez lui. Il peut toujours
 *   ajouter, modifier et supprimer les siennes.
 *
 * Ce n'est pas un contrôle parental : on peut toujours désinstaller l'app. Fonctions pures.
 */

export interface DroitsTelephone {
  /** Personne suivie qui tient ce téléphone (« moi »), s'il y en a une. */
  moiProfilId: string | null;
  /** Personne (au sens des prises notées) de ce téléphone : `Reglages.moi.id`. */
  moiPersonneId: string;
  /** « Moi » a moins de 18 ans. */
  mineur: boolean;
  /** Ce téléphone envoie « moi » à au moins un autre téléphone. */
  lie: boolean;
  /** Les liens qui reçoivent « moi » : pour un mineur, ceux de ses parents. */
  liensDeMoi: Pair[];
  /** Personnes des téléphones liés à qui « moi » laisse gérer ses médicaments. */
  gerants: ReadonlySet<string>;
}

export function droitsDuTelephone(profils: readonly Profil[], pairs: readonly Pair[], moiPersonneId: string): DroitsTelephone {
  const moi = profilsVisibles(profils).find((p) => p.estMoi);
  const liensDeMoi = moi ? pairs.filter((p) => partageDuLien(p, "").envoyes.includes(moi.id)) : [];
  const mineur = moi?.age === "moins-18";
  return {
    moiProfilId: moi?.id ?? null,
    moiPersonneId,
    mineur,
    lie: liensDeMoi.length > 0,
    liensDeMoi,
    // Un mineur est géré par tous les téléphones à qui il s'envoie ; un adulte, par ceux qu'il a choisis.
    gerants: new Set(liensDeMoi.filter((p) => mineur || p.gere).flatMap((p) => (p.autrePersonneId ? [p.autrePersonneId] : []))),
  };
}

/** Un médicament (pas un rappel libre) peut-il s'ajouter pour cette personne sur ce téléphone ? */
export function peutAjouterMedicament(d: DroitsTelephone, profilId: string): boolean {
  return !(d.mineur && profilId === d.moiProfilId);
}

export type Gestion = { lectureSeule: false } | { lectureSeule: true; par: string | null };

/**
 * Une fiche se modifie-t-elle sur ce téléphone ? En lecture seule, `par` est la personne qui l'a
 * réglée (son identifiant de personne), ou `null` si on ne la connaît pas.
 */
export function gestionDeLaFiche(d: DroitsTelephone, m: Pick<MedicamentLocal, "profilId" | "genre" | "ajoutePar">): Gestion {
  if (!d.moiProfilId || m.profilId !== d.moiProfilId) return { lectureSeule: false };
  const deQuelquUnDAutre = Boolean(m.ajoutePar) && m.ajoutePar !== d.moiPersonneId;
  if (d.mineur && (!estLibre(m) || deQuelquUnDAutre)) return { lectureSeule: true, par: deQuelquUnDAutre ? m.ajoutePar! : null };
  if (deQuelquUnDAutre && d.gerants.has(m.ajoutePar!)) return { lectureSeule: true, par: m.ajoutePar! };
  return { lectureSeule: false };
}

/** Ce que chaque téléphone annonce de lui-même au premier échange, à côté de son paquet. */
export interface Presentation {
  /** La personne « moi » de ce téléphone est majeure (âge renseigné, 18 ans ou plus). */
  adulte: boolean;
}

export type RefusMineur = "adulte-requis" | "autre-pas-adulte";

/**
 * Seul le téléphone d'un adulte reçoit un mineur (comme pour l'ajout d'un enfant). Les deux
 * téléphones arrivent à la même conclusion, chacun avec ce qu'il sait :
 * - celui qui reçoit un mineur qu'il ne connaît pas encore doit être celui d'un adulte ;
 * - celui qui envoie son « moi » mineur à un nouveau téléphone refuse s'il n'est pas celui d'un adulte.
 */
export function refusMineur(e: {
  recus: readonly Pick<Profil, "id" | "age" | "supprimeLe">[];
  locauxIds: ReadonlySet<string>;
  jeSuisAdulte: boolean;
  /** « Moi » est mineur et part vers l'autre téléphone. */
  jEnvoieMoiMineur: boolean;
  autreAdulte: boolean;
  nouveauLien: boolean;
}): RefusMineur | null {
  const nouveauMineur = e.recus.some((p) => !p.supprimeLe && p.age === "moins-18" && !e.locauxIds.has(p.id));
  if (nouveauMineur && !e.jeSuisAdulte) return "adulte-requis";
  if (e.nouveauLien && e.jEnvoieMoiMineur && !e.autreAdulte) return "autre-pas-adulte";
  return null;
}

/**
 * Ce qu'une liste dit d'une fiche : « Réglé par Sarah » si elle est en lecture seule ici,
 * « Ajouté par Jeanne » si un autre téléphone l'a ajoutée, sinon rien.
 */
export function mentionFiche(
  d: DroitsTelephone,
  m: Pick<MedicamentLocal, "profilId" | "genre" | "ajoutePar">,
  nomDe: (personneId: string) => string | undefined,
): { lectureSeule: boolean; texte: string | null } {
  const g = gestionDeLaFiche(d, m);
  if (g.lectureSeule) return { lectureSeule: true, texte: `Réglé par ${(g.par && nomDe(g.par)) || "un proche"}` };
  if (m.ajoutePar && m.ajoutePar !== d.moiPersonneId) return { lectureSeule: false, texte: `Ajouté par ${nomDe(m.ajoutePar) || "un proche"}` };
  return { lectureSeule: false, texte: null };
}
