import { memePersonne } from "./regles";
import type { PlafondSubstance } from "./types";

/**
 * Repères courants par substance, sur 24 h glissantes, avec leur source.
 * Ce ne sont PAS des conseils de dose ni des obligations : ce sont des repères publics,
 * qui s'appliquent seulement tant que la personne n'a pas saisi le plafond de son ordonnance.
 * Le choix d'afficher ces repères est une décision de Serdjan (décision 18).
 * Toute autre substance n'a pas de plafond tant que l'utilisateur n'en saisit pas un.
 */
export const PLAFONDS_REFERENCE: Readonly<Record<string, { nom: string; plafondMg24h: number; source: string }>> = {
  // https://ansm.sante.fr/dossiers-thematiques/le-paracetamol (mis à jour le 25/06/2024) :
  // « maximum de 3 g/j sans ordonnance », 1 g par prise, 4 h entre deux prises, adulte de plus de 50 kg.
  paracetamol: {
    nom: "Paracétamol",
    plafondMg24h: 3000,
    source: "ANSM, dossier « Le paracétamol » (2024) : 3 g par jour au maximum sans ordonnance, pour un adulte de plus de 50 kg",
  },
};

/** Le plafond appliqué à cette substance est-il un repère public (aucun plafond saisi par la personne) ? */
export function estUnRepere(substanceId: string, utilisateur: readonly PlafondSubstance[], profilId?: string): boolean {
  return substanceId in PLAFONDS_REFERENCE && !utilisateur.some((p) => p.substanceId === substanceId && memePersonne(p, { profilId }));
}

/**
 * Ce que l'ordonnance saisie pour un médicament permet sur 24 h (maximum de prises × quantité par prise),
 * quand c'est au-delà du repère et que la personne ne l'a pas encore confirmé en plafond. Sert à une seule
 * alerte « a-t-on bien lu l'ordonnance ? » ; une fois confirmé, ce total devient son plafond et prime.
 */
export function ordonnanceAuDelaDuRepere(
  med: { maxPar24h: number; substances: readonly { substanceId: string; quantiteMgParPrise?: number | null }[] },
  utilisateur: readonly PlafondSubstance[],
): { substanceId: string; maxOrdonnanceMg: number; repereMg: number }[] {
  if (!(med.maxPar24h > 0)) return [];
  return med.substances.flatMap((s) => {
    const ref = PLAFONDS_REFERENCE[s.substanceId];
    const total = (s.quantiteMgParPrise ?? 0) * med.maxPar24h;
    const saisi = utilisateur.find((p) => p.substanceId === s.substanceId)?.plafondMg24h ?? 0;
    return ref && total > ref.plafondMg24h && total > saisi ? [{ substanceId: s.substanceId, maxOrdonnanceMg: total, repereMg: ref.plafondMg24h }] : [];
  });
}

export type ResultatPlafond =
  | { ok: true; plafond: PlafondSubstance }
  | { ok: false; raison: "invalide" }
  | { ok: false; raison: "au-dessus-reference"; reference: number };

/**
 * Valide un plafond saisi par l'utilisateur.
 * Abaisser est toujours permis. Dépasser la référence n'est permis
 * qu'avec `avertissementAccepte` (l'interface affiche alors un avertissement
 * explicite et garde la date d'acceptation).
 */
export function validerPlafond(
  substanceId: string,
  plafondMg24h: number,
  avertissementAccepte = false,
): ResultatPlafond {
  if (!Number.isFinite(plafondMg24h) || plafondMg24h <= 0) return { ok: false, raison: "invalide" };
  const ref = PLAFONDS_REFERENCE[substanceId];
  if (ref && plafondMg24h > ref.plafondMg24h && !avertissementAccepte) {
    return { ok: false, raison: "au-dessus-reference", reference: ref.plafondMg24h };
  }
  return { ok: true, plafond: { substanceId, plafondMg24h } };
}

/**
 * Plafonds effectifs de chaque personne suivie : ceux qu'elle a réglés, complétés par la référence
 * pour les substances qu'elle n'a pas réglées. `profilIds` absent = la première personne seulement.
 * L'âge et le poids n'entrent jamais ici : seule la saisie de la personne change un plafond.
 */
export function plafondsEffectifs(utilisateur: readonly PlafondSubstance[], profilIds: readonly (string | undefined)[] = [undefined]): PlafondSubstance[] {
  const ids = [...new Set([...profilIds, ...utilisateur.map((p) => p.profilId)].map((id) => id || undefined))];
  return ids.flatMap((profilId) => {
    const parId = new Map(utilisateur.filter((p) => memePersonne(p, { profilId })).map((p) => [p.substanceId, p]));
    for (const [id, ref] of Object.entries(PLAFONDS_REFERENCE)) {
      if (!parId.has(id)) parId.set(id, { substanceId: id, plafondMg24h: ref.plafondMg24h, ...(profilId ? { profilId } : {}) });
    }
    return [...parId.values()];
  });
}
