import { db, idAleatoire, journeeLocale, lireReglages, plafondsDuTelephone } from "./db";
import { estLibre, type MedicamentLocal, type OrigineePrise, type PriseLocale } from "./modele";
import { verifierPrise } from "./calcul/regles";
import type { Instant, Probleme } from "./calcul/types";
import { replanifier } from "./rappels/client";
import { profilDeLaFiche } from "./profils";
import { droitsDuTelephone, gestionDeLaFiche, peutAjouterMedicament } from "./gestion";
import { prevenirQuandFait } from "./sync/prevenir";

export async function contexteCalcul() {
  const [medicaments, prises, reglages] = await Promise.all([db.medicaments.toArray(), db.prises.toArray(), lireReglages()]);
  return { medicaments, prises, reglages, plafonds: await plafondsDuTelephone(reglages), journee: journeeLocale(reglages) };
}

/**
 * Vérifie une prise de `nombre` unités (1 par défaut) à l'heure `a`.
 * `sauf` : une prise à ignorer (celle dont on change l'heure).
 */
export async function verifier(medicamentId: string, a: Instant, sauf?: string, nombre?: number): Promise<Probleme[]> {
  const c = await contexteCalcul();
  const prises = sauf ? c.prises.filter((p) => p.id !== sauf) : c.prises;
  const liste = verifierPrise({ medicamentId, a, nombre }, c.medicaments.filter((m) => !m.supprimeLe), prises, c.plafonds, Date.now(), c.journee);
  return problemesSelonGenre(c.medicaments.find((m) => m.id === medicamentId), liste);
}

/**
 * Un rappel libre n'a ni maximum ni substance, et son rythme ne retient jamais le geste :
 * fait plus tôt, il se note sans confirmation. Seule une heure dans le futur reste refusée.
 */
export function problemesSelonGenre(med: MedicamentLocal | undefined, liste: Probleme[]): Probleme[] {
  return estLibre(med) ? liste.filter((p) => p.type === "futur") : liste;
}

/**
 * Enregistre une prise. `horsRegle` liste les règles passées outre après double confirmation ;
 * `nombre` : les unités prises (« 2 » gélules), absent = 1.
 */
export async function ajouterPrise(
  medicamentId: string,
  a: Instant,
  options: { origine?: OrigineePrise; horsRegle?: PriseLocale["horsRegle"]; nombre?: number } = {},
): Promise<PriseLocale> {
  const r = await lireReglages();
  const p: PriseLocale = {
    id: idAleatoire(),
    medicamentId,
    prisA: a,
    ...(options.nombre && options.nombre > 1 ? { nombre: options.nombre } : {}),
    noteePar: r.moi.id,
    noteeLe: Date.now(),
    origine: options.origine ?? (r.moi.id === r.patientId ? "app" : "proche"),
    horsRegle: options.horsRegle ?? [],
    supprimeeA: null,
  };
  await db.prises.put(p);
  await replanifier();
  // Un proche a demandé à être prévenu de cette fiche : il reçoit sa notification (décision 79).
  await prevenirQuandFait(medicamentId);
  return p;
}

/** Suppression douce, pour qu'elle se propage lors d'une synchronisation. */
export async function supprimerPrise(id: string): Promise<void> {
  await db.prises.update(id, { supprimeeA: Date.now() });
  await replanifier();
}

/** « Annuler » juste après la suppression d'une prise. */
export async function restaurerPrise(id: string): Promise<void> {
  await db.prises.update(id, { supprimeeA: null });
  await replanifier();
}

/** Supprime une fiche (médicament ou rappel) : elle reste dans la base, marquée, pour la synchro et « Annuler ». */
export async function supprimerMedicament(m: MedicamentLocal): Promise<void> {
  await enregistrerMedicament({ ...m, supprimeLe: Date.now(), statut: "termine" });
}

/** « Annuler » juste après : la fiche revient telle qu'elle était. */
export async function restaurerMedicament(m: MedicamentLocal): Promise<void> {
  await enregistrerMedicament({ ...m, supprimeLe: null });
}

/**
 * Changer l'heure d'une prise déjà notée. Une prise ne se modifie pas (la synchronisation ne
 * propage que les ajouts et les suppressions) : on supprime l'ancienne et on en note une nouvelle,
 * avec la même personne et la même origine. Les deux téléphones convergent ainsi sans conflit.
 */
export async function changerHeurePrise(id: string, a: Instant, horsRegle: PriseLocale["horsRegle"] = []): Promise<PriseLocale | null> {
  const ancienne = await db.prises.get(id);
  if (!ancienne || ancienne.supprimeeA) return null;
  const nouvelle: PriseLocale = { ...ancienne, id: idAleatoire(), prisA: a, noteeLe: Date.now(), horsRegle, supprimeeA: null };
  await db.transaction("rw", db.prises, async () => {
    await db.prises.update(id, { supprimeeA: Date.now() });
    await db.prises.put(nouvelle);
  });
  await replanifier();
  return nouvelle;
}

/** « Annuler » juste après un changement d'heure : la nouvelle prise n'a jamais existé, l'ancienne revient. */
export async function annulerChangementHeure(ancienneId: string, nouvelleId: string): Promise<void> {
  await db.transaction("rw", db.prises, async () => {
    await db.prises.delete(nouvelleId);
    await db.prises.update(ancienneId, { supprimeeA: null });
  });
  await replanifier();
}

/** Annulation dans les 10 secondes : la prise n'a jamais existé, on l'efface vraiment. */
export async function annulerPrise(id: string): Promise<void> {
  await db.prises.delete(id);
  await replanifier();
}

/** Met en pause les notifications d'une fiche, ou les relance (décision 84). Faux si ce téléphone ne peut pas la régler. */
export function basculerPause(m: MedicamentLocal): Promise<boolean> {
  return enregistrerMedicament({ ...m, statut: m.statut === "pause" ? "actif" : "pause" });
}

/** Enregistre une fiche. Refusée (faux) si ce téléphone ne peut pas la régler (voir lib/gestion). */
export async function enregistrerMedicament(m: MedicamentLocal): Promise<boolean> {
  const r = await lireReglages();
  // Une nouvelle fiche appartient à la personne affichée, et garde la personne qui l'a ajoutée.
  const fiche = { ...m, profilId: profilDeLaFiche(m, r), ajoutePar: m.ajoutePar ?? r.moi.id };
  const droits = droitsDuTelephone(await db.profils.toArray(), await db.pairs.toArray(), r.moi.id);
  const existante = await db.medicaments.get(m.id);
  if (existante ? gestionDeLaFiche(droits, existante).lectureSeule : !estLibre(fiche) && !peutAjouterMedicament(droits, fiche.profilId)) return false;
  await db.medicaments.put({ ...fiche, modifieLe: Date.now(), modifiePar: r.appareilId });
  for (const s of m.substances) {
    if (!(await db.substances.get(s.substanceId))) await db.substances.put({ id: s.substanceId, nom: s.substanceId });
  }
  await replanifier();
  return true;
}
