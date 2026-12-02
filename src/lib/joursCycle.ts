import { replanifier } from "./rappels/client";
import type { JourNote } from "./cycles";
import { db, lireReglages, lireReglagesSansEcrire } from "./db";
import type { Reglages } from "./modele";

/** Personne dont on note les jours : celle affichée, à défaut la première personne. */
export const profilDesJours = (r: Pick<Reglages, "patientId" | "profilActifId">) => r.profilActifId ?? r.patientId;

/** Les jours notés de la personne suivie. Lecture seule, utilisable dans une requête « live ». */
export async function joursDuProfil(): Promise<JourNote[]> {
  const r = await lireReglagesSansEcrire();
  return r ? db.jours.where("profilId").equals(profilDesJours(r)).toArray() : [];
}

/**
 * Enregistre un jour du suivi des cycles, pour la personne suivie. Un jour vidé reste, daté : c'est
 * ainsi qu'un effacement l'emporte sur l'ancienne version d'un autre téléphone ou d'une sauvegarde.
 */
export async function noterJour(j: JourNote): Promise<void> {
  const profilId = j.profilId || profilDesJours(await lireReglages());
  await db.jours.put({ ...j, profilId, note: j.note.trim(), modifieLe: Date.now() });
  // La fourchette a pu bouger : le rappel de la veille aussi.
  void replanifier();
}

/** Fusionne des jours venus d'une sauvegarde ou d'un proche : pour un même jour d'une même personne, la version la plus récente gagne. */
export async function fusionnerJours(jours: JourNote[]): Promise<void> {
  const parDefaut = profilDesJours(await lireReglages());
  await db.transaction("rw", db.jours, async () => {
    for (const recu of jours) {
      const j = { ...recu, profilId: recu.profilId || parDefaut };
      const actuel = await db.jours.get([j.profilId, j.jour]);
      if (!actuel || actuel.modifieLe < j.modifieLe) await db.jours.put(j);
    }
  });
}
