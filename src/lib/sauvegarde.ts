import { fusionnerJours } from "./joursCycle";
import type { JourNote } from "./cycles";
import { db, ecrireReglages, lireReglages } from "./db";
import { partagerOuTelecharger } from "./partage";
import type { MedicamentLocal, Personne, PriseLocale, Profil, Substance } from "./modele";

/**
 * Sauvegarde chiffrée par mot de passe (PBKDF2 + AES-GCM, WebCrypto).
 * Le fichier reste chez l'utilisateur : rien n'est envoyé nulle part.
 */
export interface ContenuSauvegarde {
  format: "mes-prises";
  version: 1;
  creeLe: number;
  medicaments: MedicamentLocal[];
  prises: PriseLocale[];
  /** Jours du suivi des cycles (absent des sauvegardes plus anciennes). */
  jours?: JourNote[];
  substances: Substance[];
  personnes: Personne[];
  /** Personnes suivies (absent des sauvegardes plus anciennes : tout revient à la première personne). */
  profils?: Profil[];
  /** Première personne du téléphone sauvegardé : celle des fiches sans personne (absent des sauvegardes plus anciennes). */
  patientId?: string;
  plafonds: Awaited<ReturnType<typeof lireReglages>>["plafonds"];
}

const enc = new TextEncoder();
const b64 = (b: Uint8Array) => btoa(String.fromCharCode(...b));
const deb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function cle(motDePasse: string, sel: Uint8Array): Promise<CryptoKey> {
  const base = await crypto.subtle.importKey("raw", enc.encode(motDePasse), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: sel as BufferSource, iterations: 310_000, hash: "SHA-256" },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function contenuActuel(): Promise<ContenuSauvegarde> {
  const r = await lireReglages();
  return {
    format: "mes-prises",
    version: 1,
    creeLe: Date.now(),
    medicaments: await db.medicaments.toArray(),
    prises: await db.prises.toArray(),
    jours: await db.jours.toArray(),
    substances: await db.substances.toArray(),
    personnes: await db.personnes.toArray(),
    profils: await db.profils.toArray(),
    patientId: r.patientId,
    plafonds: r.plafonds,
  };
}

export async function chiffrer(contenu: ContenuSauvegarde, motDePasse: string): Promise<Blob> {
  const sel = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const donnees = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await cle(motDePasse, sel), enc.encode(JSON.stringify(contenu)));
  const fichier = { format: "mes-prises-chiffre", version: 1, sel: b64(sel), iv: b64(iv), donnees: b64(new Uint8Array(donnees)) };
  return new Blob([JSON.stringify(fichier)], { type: "application/json" });
}

export async function dechiffrer(texte: string, motDePasse: string): Promise<ContenuSauvegarde> {
  const f = JSON.parse(texte) as { format: string; sel: string; iv: string; donnees: string };
  if (f.format !== "mes-prises-chiffre") throw new Error("format");
  const clair = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: deb64(f.iv) as BufferSource },
    await cle(motDePasse, deb64(f.sel)),
    deb64(f.donnees) as BufferSource,
  );
  const c = JSON.parse(new TextDecoder().decode(clair)) as ContenuSauvegarde;
  if (c.format !== "mes-prises") throw new Error("format");
  return c;
}

export async function telechargerSauvegarde(motDePasse: string): Promise<void> {
  const blob = await chiffrer(await contenuActuel(), motDePasse);
  const r = await partagerOuTelecharger(blob, `memedoc-sauvegarde-${new Date().toISOString().slice(0, 10)}.memedoc`, "Sauvegarde Mémédoc");
  if (r === "annule") return;
  await ecrireReglages({ derniereSauvegardeLe: Date.now() });
}

/** Restaure une sauvegarde en la fusionnant avec ce qui est déjà sur le téléphone (jamais de doublon). */
export async function restaurer(texte: string, motDePasse: string): Promise<number> {
  const c = await dechiffrer(texte, motDePasse);
  const { appliquerPaquet } = await import("./sync/appliquer");
  const r = await lireReglages();
  await fusionnerJours(c.jours ?? []);
  return appliquerPaquet({
    medicaments: c.medicaments,
    prises: c.prises,
    substances: c.substances,
    personnes: c.personnes,
    plafonds: c.plafonds,
    plafondsModifiesLe: c.creeLe,
    patientId: (c.profils && c.patientId) || r.patientId,
    ...(c.profils ? { profils: c.profils } : {}),
  }, { sauvegarde: true });
}
