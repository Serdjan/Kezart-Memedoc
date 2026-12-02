import type { EcartAvec } from "./calcul/types";

/**
 * Écarts entre médicaments (décision 52) : la personne choisit un autre médicament et tape le nombre
 * d'heures que lui ont donné son médecin, son pharmacien ou la notice. Aucun nombre n'est proposé.
 */

/** Plus long écart accepté, comme l'intervalle minimum : 72 heures. */
export const ECART_MAX_H = 72;

/** Une ligne telle que tapée dans la fiche. */
export interface SaisieEcart {
  medicamentId: string;
  heures: string;
}

export const saisieEcarts = (e: readonly EcartAvec[] | undefined): SaisieEcart[] =>
  (e ?? []).map((x) => ({ medicamentId: x.medicamentId, heures: String(x.heures).replace(".", ",") }));

/** Les écarts saisis, ou un message d'erreur. Une ligne sans médicament choisi est ignorée. */
export function lireSaisieEcarts(
  lignes: readonly SaisieEcart[],
  v: (tu: string, vous: string) => string = (tu) => tu,
): { espacerDe: EcartAvec[] } | { erreur: string } {
  const parId = new Map<string, EcartAvec>();
  for (const l of lignes) {
    if (!l.medicamentId) continue;
    const h = Number(l.heures.trim().replace(",", "."));
    if (l.heures.trim() === "" || !Number.isFinite(h) || h <= 0 || h > ECART_MAX_H) {
      return {
        erreur: v(
          `Indique l’écart en heures (jusqu’à ${ECART_MAX_H}), tel que ton médecin ou ton pharmacien l’a donné.`,
          `Indiquez l’écart en heures (jusqu’à ${ECART_MAX_H}), tel que votre médecin ou votre pharmacien l’a donné.`,
        ),
      };
    }
    parId.set(l.medicamentId, { medicamentId: l.medicamentId, heures: h });
  }
  return { espacerDe: [...parId.values()] };
}
