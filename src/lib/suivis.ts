/**
 * Ce que la personne veut que Mémédoc lui rappelle. Un suivi non choisi n'apparaît nulle part :
 * ni sous-onglet, ni carte sur l'écran du jour, ni question dans les formulaires.
 */
export type Suivi = "medicaments" | "cycles" | "rappels";

export type Suivis = Record<Suivi, boolean>;

/** Ordre d'affichage, partout (premier lancement, sous-onglets, réglages). */
export const ORDRE_SUIVIS: Suivi[] = ["medicaments", "cycles", "rappels"];

/** Valeur des personnes arrivées avant ce choix : ce qu'elles voyaient déjà. */
export const SUIVIS_PAR_DEFAUT: Suivis = { medicaments: true, cycles: false, rappels: true };

export const LIBELLES_SUIVIS: Record<Suivi, { court: string; long: string }> = {
  medicaments: { court: "Médicaments", long: "Des médicaments à prendre" },
  cycles: { court: "Cycles", long: "Mes règles et mon cycle" },
  rappels: { court: "Au quotidien", long: "Le quotidien et les soins : boire de l’eau, bouger, une piqûre, un shampoing…" },
};

export function suivisActifs(s: Suivis): Suivi[] {
  return ORDRE_SUIVIS.filter((x) => s[x]);
}

/** Bascule un suivi, en en gardant toujours au moins un. */
export function basculerSuivi(s: Suivis, x: Suivi): Suivis {
  const suivant = { ...s, [x]: !s[x] };
  return suivisActifs(suivant).length ? suivant : s;
}
