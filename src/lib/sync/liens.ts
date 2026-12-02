import type { Pair, Profil } from "../modele";
import { nomPersonne } from "../profils";

/**
 * Liens entre deux téléphones, vus depuis ce téléphone : leur nom, leurs dossiers (rangement de
 * l'aidant, qui reste ici) et ce que chacun envoie. Fonctions pures.
 */

/** Nom d'un lien : le nom de l'autre téléphone, sinon les personnes reçues de lui, sinon « Un proche ». */
export function nomDuLien(pair: Pick<Pair, "nom" | "recus">, profils: readonly Profil[]): string {
  const nom = pair.nom.trim();
  if (nom && nom !== "Proche") return nom;
  const recus = profils.filter((p) => !p.supprimeLe && pair.recus?.includes(p.id)).map(nomPersonne);
  return recus.length ? recus.join(", ") : "Un proche";
}

/** Noms des personnes d'une liste, dans l'ordre de `profils`, ou « personne ». */
export function nomsDe(ids: readonly string[] | undefined, profils: readonly Profil[]): string {
  const noms = profils.filter((p) => !p.supprimeLe && ids?.includes(p.id)).map(nomPersonne);
  return noms.length ? noms.join(", ") : "personne";
}

/** Liens rangés par dossier : d'abord ceux sans dossier, puis chaque dossier par ordre alphabétique. */
export function parDossier<P extends Pick<Pair, "dossier">>(pairs: readonly P[]): { dossier: string; liens: P[] }[] {
  const groupes = new Map<string, P[]>();
  for (const p of pairs) {
    const d = p.dossier?.trim() ?? "";
    groupes.set(d, [...(groupes.get(d) ?? []), p]);
  }
  return [...groupes.entries()]
    .sort(([a], [b]) => (a === "" ? -1 : b === "" ? 1 : a.localeCompare(b, "fr")))
    .map(([dossier, liens]) => ({ dossier, liens }));
}

/** Dossiers déjà utilisés, pour les proposer au rangement. */
export function dossiers(pairs: readonly Pick<Pair, "dossier">[]): string[] {
  return [...new Set(pairs.map((p) => p.dossier?.trim() ?? "").filter(Boolean))].sort((a, b) => a.localeCompare(b, "fr"));
}
