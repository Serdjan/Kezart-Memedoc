import type { MedicamentLocal } from "../modele";
import { SOURCES, type Source } from "./sources";

/**
 * Une idée de rappel du quotidien, reprise d'une recommandation publique. Elle ne fait que remplir
 * le formulaire d'un rappel libre : la personne change tout ce qu'elle veut avant d'enregistrer, et
 * le rappel vit ensuite comme les autres (décision 37). Les textes sont neutres (ni tu ni vous).
 */
export interface IdeeRappel {
  id: string;
  /** Nom du rappel, tel qu'il s'affichera. */
  nom: string;
  /** Ce que dit la source, en une phrase citée ou fidèle. */
  pourquoi: string;
  /** Ce qui passe avant l'idée, quand il y a lieu (une consigne du médecin). */
  prudence?: string;
  source: Source;
  reglage: { mode: "heure_fixe"; heures: string[] } | { mode: "quand_possible"; toutesLesH: number };
}

const MEDECIN = "Si un médecin a donné une autre consigne, c’est elle qui compte.";

export const IDEES: readonly IdeeRappel[] = [
  {
    id: "eau",
    nom: "Boire un verre d’eau",
    pourquoi: "« Privilégier l’eau qui est la seule boisson recommandée. »",
    prudence: "Si un médecin a limité l’eau à boire, c’est sa consigne qui compte.",
    source: SOURCES.eau,
    reglage: { mode: "heure_fixe", heures: ["10:00", "12:00", "15:00", "17:00"] },
  },
  {
    id: "bouger",
    nom: "Bouger 30 minutes",
    pourquoi: "Faire « au moins 30 minutes d’activités physiques dynamiques par jour ».",
    prudence: MEDECIN,
    source: SOURCES.tempsAssis,
    reglage: { mode: "heure_fixe", heures: ["17:30"] },
  },
  {
    id: "se-lever",
    nom: "Me lever et marcher un peu",
    pourquoi: "« Ne restez pas assis trop longtemps, prenez le temps de marcher un peu toutes les 2 heures. »",
    prudence: MEDECIN,
    source: SOURCES.tempsAssis,
    reglage: { mode: "quand_possible", toutesLesH: 2 },
  },
  {
    id: "aerer",
    nom: "Aérer le logement",
    pourquoi: "Il est recommandé « d’aérer son logement au moins 10 minutes par jour, hiver comme été ».",
    source: SOURCES.airInterieur,
    reglage: { mode: "heure_fixe", heures: ["10:00"] },
  },
  {
    id: "fruits-legumes",
    nom: "Penser aux fruits et légumes",
    pourquoi: "« Au moins 5 fruits et légumes par jour, par exemple 3 portions de légumes et 2 fruits ou 4 de légumes et 1 fruit. »",
    prudence: MEDECIN,
    source: SOURCES.fruitsLegumes,
    reglage: { mode: "heure_fixe", heures: ["12:00"] },
  },
];

export function trouverIdee(id: string | null | undefined): IdeeRappel | undefined {
  return id ? IDEES.find((i) => i.id === id) : undefined;
}

/** Les champs d'un rappel libre que remplit une idée ; le reste vient du formulaire vide. */
export function champsDepuisIdee(idee: IdeeRappel): Pick<MedicamentLocal, "nom" | "ideeId" | "modeNotification" | "heuresFixes" | "intervalleMinH"> {
  return {
    nom: idee.nom,
    ideeId: idee.id,
    modeNotification: idee.reglage.mode,
    heuresFixes: idee.reglage.mode === "heure_fixe" ? [...idee.reglage.heures] : [],
    intervalleMinH: idee.reglage.mode === "quand_possible" ? idee.reglage.toutesLesH : 0,
  };
}
