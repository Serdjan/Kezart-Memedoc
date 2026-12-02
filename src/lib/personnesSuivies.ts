import { assurerProfils, db, ecrireReglages, idAleatoire, lireReglages } from "./db";
import type { PlafondSubstance } from "./calcul/types";
import type { Profil } from "./modele";
import { lirePoids, nouveauProfil, profilsVisibles, refusAjout, telephoneDeMineur, type RefusProfil } from "./profils";
import { replanifier } from "./rappels/client";

/** Ce que la fiche d'une personne permet de saisir. Le poids arrive tel que tapé. */
export interface ChampsPersonne {
  prenom: string;
  age: Profil["age"];
  poids: string;
  /** À l'ajout seulement : la personne qui tient le téléphone, s'il n'y en a pas encore. */
  estMoi?: boolean;
}

export type ResultatPersonne = { ok: true; profil: Profil } | { ok: false; raison: RefusProfil | "poids" };

/** Ajoute une personne suivie et l'affiche. Aucune synchronisation n'est nécessaire. */
export async function ajouterPersonne(c: ChampsPersonne): Promise<ResultatPersonne> {
  const poids = lirePoids(c.poids);
  if (!poids.ok) return { ok: false, raison: "poids" };
  const profils = await db.profils.toArray();
  const estMoi = Boolean(c.estMoi) && !profilsVisibles(profils).some((p) => p.estMoi);
  if (!estMoi && telephoneDeMineur(profils)) return { ok: false, raison: "mineur-seul" };
  const refus = refusAjout({ prenom: c.prenom, age: c.age, estMoi }, profils);
  if (refus) return { ok: false, raison: refus };
  const r = await lireReglages();
  const profil = nouveauProfil({ id: idAleatoire(), prenom: c.prenom, age: c.age, poidsKg: poids.kg, estMoi }, r.appareilId, Date.now());
  await db.profils.put(profil);
  await ecrireReglages({ profilActifId: profil.id });
  return { ok: true, profil };
}

/**
 * Premier lancement, quand on note ses propres prises : la personne « moi » prend le prénom et l'âge
 * donnés. Un mineur en a besoin avant la fin du parcours, pour que son parent le reçoive tel quel.
 */
export async function preparerMoi(prenom: string, age: Profil["age"]): Promise<void> {
  const avant = await lireReglages();
  const r = await ecrireReglages({ age, moi: { ...avant.moi, nom: prenom.trim() } });
  const moi = profilsVisibles(await assurerProfils()).find((p) => p.estMoi);
  if (moi && (moi.age !== age || (prenom.trim() && moi.prenom !== prenom.trim())))
    await db.profils.put({ ...moi, prenom: prenom.trim() || moi.prenom, age, modifieLe: Date.now(), modifiePar: r.appareilId });
}

/** Modifie le prénom, l'âge ou le poids. Les mêmes règles qu'à l'ajout s'appliquent. */
export async function modifierPersonne(id: string, c: ChampsPersonne): Promise<ResultatPersonne> {
  const poids = lirePoids(c.poids);
  if (!poids.ok) return { ok: false, raison: "poids" };
  const profils = await db.profils.toArray();
  const avant = profils.find((p) => p.id === id);
  if (!avant) return { ok: false, raison: "prenom-vide" };
  const apres = { ...avant, prenom: c.prenom.trim(), age: c.age };
  // On vérifie la personne modifiée comme une nouvelle, au milieu des autres telles qu'elles seraient.
  const refus = refusAjout(apres, profils.map((p) => (p.id === id ? apres : p)));
  if (refus) return { ok: false, raison: refus };
  const r = await lireReglages();
  const profil: Profil = {
    ...apres,
    poidsKg: poids.kg,
    poidsNoteLe: poids.kg === avant.poidsKg ? avant.poidsNoteLe : poids.kg == null ? null : Date.now(),
    modifieLe: Date.now(),
    modifiePar: r.appareilId,
  };
  await db.profils.put(profil);
  await replanifier(); // le prénom figure dans les notifications
  return { ok: true, profil };
}

/** Affiche une autre personne. */
export async function choisirPersonne(id: string): Promise<void> {
  await ecrireReglages({ profilActifId: id });
}

/** Supprime une personne et ses fiches (jamais la personne qui tient le téléphone). Renvoie l'heure de la suppression (pour « Annuler »), ou `null`. */
export async function supprimerPersonne(id: string): Promise<number | null> {
  const r = await lireReglages();
  const maintenant = Date.now();
  const ok = await db.transaction("rw", [db.profils, db.medicaments, db.reglages], async () => {
    const p = await db.profils.get(id);
    if (!p || p.estMoi) return null;
    await db.profils.put({ ...p, supprimeLe: maintenant, modifieLe: maintenant, modifiePar: r.appareilId });
    // Seules les fiches encore là : « Annuler » ne fera pas revenir celles supprimées avant.
    await db.medicaments.where("profilId").equals(id).filter((m) => !m.supprimeLe).modify({ supprimeLe: maintenant, modifieLe: maintenant, modifiePar: r.appareilId });
    if (r.profilActifId === id) {
      const reste = profilsVisibles(await db.profils.toArray());
      await ecrireReglages({ profilActifId: reste[0]?.id ?? null });
    }
    return maintenant;
  });
  if (ok) await replanifier();
  return ok;
}

/** « Annuler » juste après : la personne revient, avec les fiches supprimées en même temps qu'elle. */
export async function restaurerPersonne(id: string, supprimeeLe: number): Promise<void> {
  const r = await lireReglages();
  const maintenant = Date.now();
  await db.transaction("rw", [db.profils, db.medicaments], async () => {
    const p = await db.profils.get(id);
    if (!p) return;
    await db.profils.put({ ...p, supprimeLe: null, modifieLe: maintenant, modifiePar: r.appareilId });
    await db.medicaments
      .where("profilId")
      .equals(id)
      .filter((m) => m.supprimeLe === supprimeeLe)
      .modify({ supprimeLe: null, modifieLe: maintenant, modifiePar: r.appareilId });
  });
  await replanifier();
}

/**
 * Règle le plafond d'une substance pour une personne (`null` = retour au repère, ou pas de plafond).
 * Les plafonds des autres personnes ne bougent pas. `avertissementAccepte` garde la date de la confirmation.
 */
export async function reglerPlafond(profilId: string, plafond: PlafondSubstance | { substanceId: string; plafondMg24h: null }, avertissementAccepte = false): Promise<void> {
  const r = await lireReglages();
  const maintenant = Date.now();
  const autres = r.plafonds.filter((p) => (p.profilId ?? r.patientId) !== profilId || p.substanceId !== plafond.substanceId);
  await ecrireReglages({
    plafonds: plafond.plafondMg24h === null ? autres : [...autres, { substanceId: plafond.substanceId, plafondMg24h: plafond.plafondMg24h, profilId }],
    plafondsModifiesLe: maintenant,
    ...(avertissementAccepte ? { avertissementsPlafond: { ...r.avertissementsPlafond, [`${profilId}:${plafond.substanceId}`]: maintenant } } : {}),
  });
  await replanifier();
}
