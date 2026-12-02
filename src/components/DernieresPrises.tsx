"use client";

import { History } from "lucide-react";
import { debutDuJour, type Journee } from "@/lib/calcul/temps";
import type { Instant } from "@/lib/calcul/types";
import { heure } from "@/lib/format";
import type { PriseLocale } from "@/lib/modele";
import { TitreRepli } from "./Repli";

/** Ce qu'une carte du jour passe à son récap (absent de l'aperçu de la page d'accueil). */
export interface RecapCarte {
  prises: readonly PriseLocale[];
  /** Où commence la journée (décision 86) : « Aujourd'hui » et « Hier » la suivent, comme le compteur. */
  journee: Journee;
  voirCalendrier: () => void;
}

interface Props {
  ficheId: string;
  /** Toutes les prises : on garde celles de la fiche, d'hier et d'aujourd'hui. */
  prises: readonly PriseLocale[];
  maintenant: Instant;
  fuseau: string;
  journee: Journee;
  /** « Dernières prises » pour un médicament, « Dernières fois » pour un rappel du quotidien. */
  titre: string;
  /** Ouvre le Calendrier filtré sur cette fiche. */
  voirCalendrier: () => void;
}

/**
 * Récap replié d'une carte du jour : les heures notées aujourd'hui et hier, pour voir d'un coup d'œil
 * ce qui compte dans le maximum du jour et ne pas oublier une prise. Le détail reste dans le Calendrier.
 */
export function DernieresPrises({ ficheId, prises, maintenant, fuseau, journee, titre, voirCalendrier }: Props) {
  const debutAujourdhui = debutDuJour(maintenant, journee);
  const debutHier = debutDuJour(debutAujourdhui - 1, journee);
  const siennes = prises
    .filter((p) => p.medicamentId === ficheId && !p.supprimeeA && p.prisA >= debutHier && p.prisA <= maintenant)
    .sort((a, b) => a.prisA - b.prisA);
  const jours = [
    { libelle: "Aujourd’hui", liste: siennes.filter((p) => p.prisA >= debutAujourdhui) },
    { libelle: "Hier", liste: siennes.filter((p) => p.prisA < debutAujourdhui) },
  ];
  return (
    <details className="app-repli">
      <TitreRepli icone={History}>{titre}</TitreRepli>
      <dl className="app-recap-prises">
        {jours.map((j) => (
          <div key={j.libelle}>
            <dt>{j.libelle}</dt>
            <dd>
              {j.liste.length
                ? j.liste.map((p, i) => (
                    <span key={p.id}>
                      {i > 0 && "· "}
                      <time dateTime={new Date(p.prisA).toISOString()}>{heure(p.prisA, fuseau)}</time>
                      {/* Une prise de plusieurs unités : « 20:05 ×2 » (décision 83). */}
                      {(p.nombre ?? 1) > 1 && <span aria-label={`, ${p.nombre} d’un coup`}>{` ×${p.nombre}`}</span>}
                    </span>
                  ))
                : <span className="app-recap-rien">Rien de noté</span>}
            </dd>
          </div>
        ))}
      </dl>
      <button type="button" className="app-lien-bouton" onClick={voirCalendrier}>
        Tout voir dans le Calendrier
      </button>
    </details>
  );
}
