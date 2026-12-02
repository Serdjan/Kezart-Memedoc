import { SUIVIS_PAR_DEFAUT } from "./suivis";
import type { JourNote } from "./cycles";
import type { CleJour } from "./periode";
import Dexie, { type EntityTable, type Table } from "dexie";
import type { Journee } from "./calcul/temps";
import type { MedicamentLocal, Pair, Personne, PriseLocale, Profil, Rappel, Reglages, Report, Substance } from "./modele";
import { migrerVersProfils } from "./profils";
import { plafondsEffectifs } from "./calcul/substances";
import type { PlafondSubstance } from "./calcul/types";

/**
 * Base locale (IndexedDB). C'est le SEUL endroit où vivent les données de santé.
 * Utilisée par la page et par le service worker (actions des notifications).
 */
export class BaseLocale extends Dexie {
  medicaments!: EntityTable<MedicamentLocal, "id">;
  prises!: EntityTable<PriseLocale, "id">;
  substances!: EntityTable<Substance, "id">;
  personnes!: EntityTable<Personne, "id">;
  profils!: EntityTable<Profil, "id">;
  rappels!: EntityTable<Rappel, "jeton">;
  reports!: EntityTable<Report & { id?: number }, "id">;
  pairs!: EntityTable<Pair, "id">;
  reglages!: EntityTable<{ cle: "reglages"; valeur: Reglages }, "cle">;
  /** Jours notés du suivi des cycles (règles, flux, symptômes, note), un par jour. */
  jours!: Table<JourNote, [string, CleJour]>;

  constructor() {
    super("mes-prises");
    this.version(1).stores({
      medicaments: "id, statut",
      prises: "id, medicamentId, prisA",
      substances: "id",
      personnes: "id",
      rappels: "jeton, medicamentId",
      reports: "++id, medicamentId",
      pairs: "id",
      reglages: "cle",
    });
    this.version(2).stores({ jours: "[profilId+jour], profilId" });
    // Plusieurs personnes suivies : la personne déjà suivie devient la première, et garde tout.
    this.version(3)
      .stores({ medicaments: "id, statut, profilId", profils: "id" })
      .upgrade(async (tx) => {
        const ligne = (await tx.table("reglages").get("reglages")) as { valeur: Reglages } | undefined;
        if (!ligne) return; // téléphone neuf : la première personne naît à la mise en route
        const r = { ...reglagesParDefaut(), ...ligne.valeur };
        const medicaments = await tx.table<MedicamentLocal, string>("medicaments").toArray();
        const m = migrerVersProfils(r, medicaments, Date.now());
        await tx.table<Profil, string>("profils").put(m.profil);
        await tx.table<MedicamentLocal, string>("medicaments").bulkPut(m.medicaments);
        await tx.table("reglages").put({ cle: "reglages", valeur: { ...r, plafonds: m.plafonds, profilActifId: m.profil.id } });
      });
  }
}

export const db = new BaseLocale();

export function idAleatoire(): string {
  return crypto.randomUUID();
}

export function reglagesParDefaut(): Reglages {
  const id = idAleatoire();
  return {
    appareilId: idAleatoire(),
    moi: { id, nom: "" },
    patientId: id,
    profilActifId: null,
    consentementLe: null,
    silence: { actif: true, debut: "22:00", fin: "07:00" },
    debutJournee: 0,
    relanceMinutes: 30,
    plafonds: [],
    plafondsModifiesLe: 0,
    avertissementsPlafond: {},
    theme: "auto",
    barre: "capsule",
    coteNavigation: "gauche",
    tonNotifications: "mamie",
    vocabulaire: "medocs",
    age: null,
    procheNom: "",
    propositionNotificationsVueLe: null,
    notificationsActives: false,
    derniereSauvegardeLe: null,
    miseEnRouteRangeeLe: null,
    ajoutGuide: true,
    mesureAnonyme: true,
    compteurs: { installation: false, jour: null, semaine: null, mois: null },
    suivis: SUIVIS_PAR_DEFAUT,
    rappelCycle: false,
    partagerCycles: false,
  };
}

/** Lecture seule (utilisable dans une requête « live »). */
export async function lireReglagesSansEcrire(): Promise<Reglages | undefined> {
  const r = await db.reglages.get("reglages");
  return r ? { ...reglagesParDefaut(), ...r.valeur } : undefined;
}

export async function lireReglages(): Promise<Reglages> {
  const r = await db.reglages.get("reglages");
  if (r) return { ...reglagesParDefaut(), ...r.valeur };
  const d = reglagesParDefaut();
  await db.reglages.put({ cle: "reglages", valeur: d });
  return d;
}

export async function ecrireReglages(modif: Partial<Reglages>): Promise<Reglages> {
  return db.transaction("rw", db.reglages, async () => {
    const r = { ...(await lireReglages()), ...modif };
    await db.reglages.put({ cle: "reglages", valeur: r });
    return r;
  });
}

/**
 * Garantit au moins une personne suivie (téléphone neuf, ou remis à zéro) : elle naît des réglages,
 * comme lors du passage à plusieurs personnes. Renvoie les personnes du téléphone.
 */
export async function assurerProfils(): Promise<Profil[]> {
  return db.transaction("rw", [db.profils, db.medicaments, db.reglages], async () => {
    const existants = await db.profils.toArray();
    if (existants.some((p) => !p.supprimeLe)) return existants;
    const r = await lireReglages();
    const m = migrerVersProfils(r, await db.medicaments.toArray(), Date.now());
    await db.profils.put(m.profil);
    await db.medicaments.bulkPut(m.medicaments);
    await ecrireReglages({ plafonds: m.plafonds, profilActifId: m.profil.id });
    return [...existants, m.profil];
  });
}

/** Plafonds effectifs de toutes les personnes suivies du téléphone (repère compris pour chacune). */
export async function plafondsDuTelephone(r: Pick<Reglages, "plafonds">): Promise<PlafondSubstance[]> {
  const ids = (await db.profils.toArray()).filter((p) => !p.supprimeLe).map((p) => p.id);
  return plafondsEffectifs(r.plafonds, [undefined, ...ids]);
}

/** Demande au navigateur de ne pas effacer les données (important sur iPhone). */
export async function demanderStockagePersistant(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

/** Efface toutes les données de cet appareil. */
/** Remise à zéro : base locale, préférences du navigateur. (Les rappels du relais sont supprimés avant, par l'appelant.) */
export async function toutEffacer(): Promise<void> {
  await db.delete();
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    // stockage indisponible : rien à effacer
  }
  await db.open();
}

export function fuseauLocal(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris";
}

/** La journée de ce téléphone : son fuseau et l'heure de début réglée (décision 86). */
export function journeeLocale(r: Pick<Reglages, "debutJournee">): Journee {
  return { fuseau: fuseauLocal(), debutHeure: r.debutJournee };
}
