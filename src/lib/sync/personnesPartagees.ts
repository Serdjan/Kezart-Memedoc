import type { Profil } from "../modele";
import type { Paquet } from "./appliquer";

/**
 * Synchronisation personne par personne : un téléphone n'envoie que les personnes suivies
 * qu'il partage avec ce téléphone appairé (sa sœur reçoit le suivi de Maman, pas celui des enfants).
 * Fonctions pures.
 */

type AvecProfil = { profilId?: string };

/** Donne une personne à ce qui n'en a pas (téléphone pas encore passé aux personnes suivies). */
export function normaliserPaquet(p: Paquet): Paquet {
  const avec = <T extends AvecProfil>(x: T): T => (x.profilId ? x : { ...x, profilId: p.patientId });
  return {
    ...p,
    medicaments: p.medicaments.map(avec),
    plafonds: p.plafonds.map(avec),
    ...(p.jours ? { jours: p.jours.map((j) => avec(j as typeof j & AvecProfil)) } : {}),
  };
}

/** Ne garde que les personnes `ids` : leurs fiches, leurs prises, leurs plafonds et leurs jours. */
export function filtrerPaquet(p: Paquet, ids: ReadonlySet<string>): Paquet {
  const n = normaliserPaquet(p);
  const garde = (x: AvecProfil) => ids.has(x.profilId ?? n.patientId);
  const medicaments = n.medicaments.filter(garde);
  const medIds = new Set(medicaments.map((m) => m.id));
  return {
    ...n,
    medicaments,
    prises: n.prises.filter((x) => medIds.has(x.medicamentId)),
    plafonds: n.plafonds.filter(garde),
    profils: (n.profils ?? []).filter((x) => ids.has(x.id)),
    ...(n.jours ? { jours: n.jours.filter((j) => garde(j as AvecProfil)) } : {}),
  };
}

/**
 * Fusion des personnes : la version modifiée le plus récemment gagne. « Moi » reste propre à
 * chaque téléphone : une personne reçue d'un autre téléphone n'est jamais la personne qui tient celui-ci.
 */
export function fusionnerProfils(locaux: readonly Profil[], recus: readonly Profil[], options: { sauvegarde?: boolean } = {}): Profil[] {
  const parId = new Map(locaux.map((p) => [p.id, p]));
  for (const r of recus) {
    const l = parId.get(r.id);
    const gagne = !l || r.modifieLe > l.modifieLe || (r.modifieLe === l.modifieLe && r.modifiePar > l.modifiePar) ? r : l;
    // Une sauvegarde vient de ce téléphone (ou de son prédécesseur) : elle garde sa personne « moi ».
    const estMoi = l?.estMoi ?? (options.sauvegarde ? r.estMoi : false);
    parId.set(r.id, { ...gagne, estMoi, supprimeLe: l?.supprimeLe ?? r.supprimeLe ?? null });
  }
  return [...parId.values()];
}

/**
 * Ce qu'un lien entre deux téléphones fait passer. Chaque téléphone choisit les personnes qu'il
 * envoie (aucune par défaut pour celui qui rejoint) ; il renvoie aussi les prises notées ici pour
 * les personnes reçues de l'autre, pour que l'aidant et la personne suivie voient la même chose.
 */
export interface PartageLien {
  /** Personnes de ce téléphone choisies pour l'autre téléphone. */
  envoyes: string[];
  /** Personnes reçues de l'autre téléphone. */
  recus: string[];
}

/** Le partage d'un lien enregistré. Un lien d'avant ce choix envoyait la première personne. */
export function partageDuLien(
  pair: { envoyes?: string[]; recus?: string[]; profilsPartages?: string[] } | undefined,
  patientId: string,
): PartageLien {
  return { envoyes: pair?.envoyes ?? pair?.profilsPartages ?? (pair ? [patientId] : []), recus: pair?.recus ?? [] };
}

/** Les personnes à envoyer : celles choisies, plus celles reçues de l'autre téléphone. */
export function personnesAEnvoyer(p: PartageLien): string[] {
  return [...new Set([...p.envoyes, ...p.recus])];
}

/** Après un échange : les personnes reçues s'ajoutent, sauf celles que ce téléphone envoie lui-même. */
export function apresEchange(p: PartageLien, idsRecus: readonly string[]): PartageLien {
  const envoyes = new Set(p.envoyes);
  return { envoyes: p.envoyes, recus: [...new Set([...p.recus, ...idsRecus])].filter((id) => !envoyes.has(id)) };
}
