"use client";

import type { IntervalleSuggere } from "@/lib/import/ordonnance";
import { useTon } from "./Ton";

/** Le maximum tel que saisi, s'il est un entier positif : le calcul suit la valeur corrigée. */
export const lireMax = (saisi: string) => (/^\d+$/.test(saisi.trim()) ? Number(saisi) : null);
const heures = (h: number) => `${h.toLocaleString("fr-FR")}\u00a0h`;

/**
 * L'intervalle proposé quand l'ordonnance n'en écrit pas (décision 43), avec son origine en clair.
 * Rien n'est rempli à la place de la personne : « Reprendre ce repère » remplit le champ, qu'elle vérifie ensuite.
 */
export function RepereIntervalle({ suggestion, reprendre, avant }: { suggestion: IntervalleSuggere; reprendre: () => void; avant?: string }) {
  const { v } = useTon();
  return (
    <div className="app-note grid gap-2">
      <p className="m-0">
        {avant && `${avant} `}
        {suggestion.origine === "notice" ? (
          <>
            Repère de la{" "}
            <a href={suggestion.source} target="_blank" rel="noopener noreferrer">notice officielle</a>
            {"\u00a0"}: {heures(suggestion.heures)} entre deux prises.
          </>
        ) : (
          <>Calcul{"\u00a0"}: 24 h ÷ {suggestion.max24h} = {heures(suggestion.heures)} entre deux prises.</>
        )}{" "}
        {v("C’est une recommandation\u00a0: confirme-la avec ton pharmacien.", "C’est une recommandation\u00a0: confirmez-la avec votre pharmacien.")}
      </p>
      <button type="button" className="justify-self-start" onClick={reprendre}>Reprendre ce repère</button>
    </div>
  );
}
