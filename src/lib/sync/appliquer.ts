import { db, ecrireReglages, lireReglages } from "../db";
import type { JourNote } from "../cycles";
import { fusionnerJours } from "../joursCycle";
import type { MedicamentLocal, Personne, PriseLocale, Profil, Reglages, Substance } from "../modele";
import type { PlafondSubstance } from "../calcul/types";
import { replanifier } from "../rappels/client";
import { fusionner } from "./fusion";
import { filtrerPaquet, fusionnerProfils, normaliserPaquet } from "./personnesPartagees";

/** Ce que deux téléphones s'échangent (ou ce que contient une sauvegarde). */
export interface Paquet {
  medicaments: MedicamentLocal[];
  prises: PriseLocale[];
  substances: Substance[];
  personnes: Personne[];
  plafonds: PlafondSubstance[];
  plafondsModifiesLe: number;
  patientId: string;
  /** Personnes suivies dont le paquet porte les données (absent avant les personnes suivies). */
  profils?: Profil[];
  /** Jours du suivi des cycles, seulement si ce téléphone a coché leur partage. */
  jours?: JourNote[];
}

const partageCycles = (r: Reglages) => r.partagerCycles && r.suivis.cycles;

/** Ce que ce téléphone envoie : tout, ou seulement les personnes `profilIds` partagées avec l'autre téléphone. */
export async function paquetLocal(profilIds?: readonly string[]): Promise<Paquet> {
  const r = await lireReglages();
  const tout: Paquet = {
    medicaments: await db.medicaments.toArray(),
    prises: await db.prises.toArray(),
    substances: await db.substances.toArray(),
    personnes: [r.moi, ...(await db.personnes.toArray()).filter((p) => p.id !== r.moi.id)],
    plafonds: r.plafonds,
    plafondsModifiesLe: r.plafondsModifiesLe,
    patientId: r.patientId,
    profils: await db.profils.toArray(),
    ...(partageCycles(r) ? { jours: await db.jours.toArray() } : {}),
  };
  return profilIds ? filtrerPaquet(tout, new Set(profilIds)) : tout;
}

/** Fusionne un paquet reçu avec les données locales, sans doublon. Renvoie le nombre de nouveautés. */
export async function appliquerPaquet(brut: Paquet, options: { adopterPatient?: boolean; sauvegarde?: boolean } = {}): Promise<number> {
  const recu = normaliserPaquet(brut);
  const r = await lireReglages();
  // Le téléphone du proche adopte le patient de l'autre téléphone lors du premier appairage : la personne
  // créée ici à la mise en route pour ce proche (sans être « moi ») se fond dans celle reçue.
  if (options.adopterPatient && recu.patientId !== r.patientId) await fondrePersonne(r.patientId, recu.patientId);
  const local = await paquetLocal();
  const res = fusionner(local, recu);
  // Un paquet d'avant les personnes suivies porte la seule personne du patient.
  const recusIds = new Set(recu.profils ? recu.profils.map((p) => p.id) : [recu.patientId]);
  const retires = new Set<string>();
  await db.transaction("rw", [db.medicaments, db.prises, db.substances, db.personnes, db.profils], async () => {
    await db.medicaments.bulkPut(res.medicaments as MedicamentLocal[]);
    await db.prises.bulkPut(res.prises as PriseLocale[]);
    for (const s of recu.substances) if (!(await db.substances.get(s.id))) await db.substances.put(s);
    for (const p of recu.personnes) if (p.id !== r.moi.id) await db.personnes.put(p);
    const locaux = await db.profils.toArray();
    await db.profils.bulkPut(fusionnerProfils(locaux, recu.profils ?? [], { sauvegarde: options.sauvegarde }));
    // Sauvegarde restaurée sur un téléphone neuf : la personne vide créée à la mise en route laisse la place.
    if (options.sauvegarde && recu.profils?.length) {
      const avecFiches = new Set(res.medicaments.map((m) => m.profilId));
      for (const p of locaux)
        if (!recusIds.has(p.id) && !avecFiches.has(p.id)) {
          await db.profils.update(p.id, { supprimeLe: Date.now() });
          retires.add(p.id);
        }
    }
  });
  // Les plafonds suivent la règle « le plus récent gagne », personne par personne : seuls ceux des
  // personnes reçues sont remplacés (un paquet ne porte que les personnes partagées).
  const modif: Parameters<typeof ecrireReglages>[0] = {};
  if (recu.plafondsModifiesLe > r.plafondsModifiesLe) {
    const concernees = (id: string | undefined) => recusIds.has(id ?? r.patientId);
    modif.plafonds = [...r.plafonds.filter((p) => !concernees(p.profilId)), ...recu.plafonds];
    modif.plafondsModifiesLe = recu.plafondsModifiesLe;
  }
  if (options.adopterPatient) modif.patientId = recu.patientId;
  // La première personne du téléphone a laissé la place à celles de la sauvegarde : l'une d'elles la remplace.
  if (retires.has(r.patientId) && recu.profils?.length) {
    const vivants = recu.profils.filter((p) => !p.supprimeLe);
    const premiere = vivants.find((p) => p.id === recu.patientId) ?? vivants.find((p) => p.estMoi) ?? vivants[0];
    if (premiere) {
      modif.patientId = premiere.id;
      if (!r.profilActifId || retires.has(r.profilActifId)) modif.profilActifId = premiere.id;
    }
  }
  // Les cycles ne se fusionnent que si ce téléphone a, lui aussi, coché leur partage.
  if (recu.jours && partageCycles(r)) await fusionnerJours(recu.jours);
  if (Object.keys(modif).length) await ecrireReglages(modif);
  await replanifier();
  return res.nouveautes.pourA;
}

/** Rattache à la personne `vers` les fiches de la personne `de`, si `de` n'est pas « moi », puis retire `de`. */
async function fondrePersonne(de: string, vers: string): Promise<void> {
  await db.transaction("rw", [db.profils, db.medicaments, db.reglages], async () => {
    const p = await db.profils.get(de);
    if (!p || p.estMoi) return;
    await db.medicaments.where("profilId").equals(de).modify({ profilId: vers });
    await db.profils.update(de, { supprimeLe: Date.now() });
    const r = await lireReglages();
    await ecrireReglages({
      plafonds: r.plafonds.map((x) => (x.profilId === de ? { ...x, profilId: vers } : x)),
      ...(r.profilActifId === de ? { profilActifId: vers } : {}),
    });
  });
}
