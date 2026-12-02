import type { Pair } from "../modele";

/**
 * Les règles pures de « prévenir le parent quand c'est fait » (décision 79), sans base ni réseau :
 * le service worker et le calcul des rappels les lisent sans charger le reste. Voir `prevenir.ts`.
 */

/** Au plus 100 jetons par téléphone sur le relais (MAX_REVEILS_PAR_APPAREIL). */
export const MAX_JETONS_RELAIS = 100;

/** Les jetons que ce téléphone confie au relais : un par lien (réveil), puis un par fiche suivie. */
export function jetonsDuRelais(pairs: readonly Pick<Pair, "monReveil" | "prevenirMoi">[]): string[] {
  const reveils = pairs.flatMap((p) => (p.monReveil ? [p.monReveil] : []));
  const fiches = pairs.flatMap((p) => Object.values(p.prevenirMoi ?? {}));
  return [...reveils, ...fiches].slice(0, MAX_JETONS_RELAIS);
}

/** Les jetons à envoyer quand cette fiche est faite sur ce téléphone : un par lien qui l'a demandé, et accepté. */
export function jetonsQuandFait(pairs: readonly Pick<Pair, "prevenirAutre" | "prevenirAccepte">[], ficheId: string, mineur: boolean): string[] {
  return pairs.flatMap((p) => {
    const j = p.prevenirAutre?.[ficheId];
    if (!j) return [];
    return mineur || p.prevenirAccepte?.includes(ficheId) ? [j] : [];
  });
}

/** Ce que le téléphone du parent cherche quand un jeton arrive : la fiche faite, et le lien qui l'a demandé. */
export function ficheDuJeton(pairs: readonly Pair[], recu: string): { pair: Pair; ficheId: string } | null {
  for (const pair of pairs)
    for (const [ficheId, j] of Object.entries(pair.prevenirMoi ?? {})) if (j === recu) return { pair, ficheId };
  return null;
}

/** Les liens d'où vient cette personne : ceux dont ce téléphone peut demander à être prévenu. */
export function liensDeLaPersonne(pairs: readonly Pair[], profilId: string | undefined): Pair[] {
  return profilId ? pairs.filter((p) => p.recus?.includes(profilId)) : [];
}

