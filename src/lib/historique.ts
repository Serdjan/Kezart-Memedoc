/**
 * Historique du Calendrier : ce qu'on montre et ce qu'on exporte. Les médicaments d'un côté,
 * les rappels du quotidien (boire de l'eau…) de l'autre : l'export pour le médecin ne garde
 * que les médicaments, sauf si la personne choisit « Tout ».
 */
import { estLibre, type MedicamentLocal, type PriseLocale } from "./modele";
import { LIBELLES_SUIVIS } from "./suivis";

export type CategorieHistorique = "medicaments" | "rappels" | "tout";

/** Textes propres à chaque catégorie (onglet, filtre, écran vide, export). Les onglets reprennent ceux de « Mes rappels ». */
export const CATEGORIES: Record<CategorieHistorique, { onglet: string; filtre: string; tous: string; vide: string; colonne: string; fichier: string; titre: string }> = {
  medicaments: {
    onglet: LIBELLES_SUIVIS.medicaments.court,
    filtre: "Médicament",
    tous: "Tous les médicaments",
    vide: "Aucune prise enregistrée pour l’instant.",
    colonne: "Médicament",
    fichier: "medicaments",
    titre: "Prises de médicaments",
  },
  rappels: {
    onglet: LIBELLES_SUIVIS.rappels.court,
    filtre: "Rappel",
    tous: "Tous les rappels du quotidien",
    vide: "Aucun rappel du quotidien noté pour l’instant.",
    colonne: "Rappel",
    fichier: "quotidien",
    titre: "Rappels du quotidien notés",
  },
  tout: {
    onglet: "Tout",
    filtre: "Médicament ou rappel",
    tous: "Tout",
    vide: "Rien de noté pour l’instant.",
    colonne: "Médicament ou rappel",
    fichier: "tout",
    titre: "Prises et rappels notés",
  },
};

/** Une fiche supprimée et introuvable compte comme un médicament : elle n'échappe pas à l'export. */
export function dansCategorie(m: Pick<MedicamentLocal, "genre"> | undefined, c: CategorieHistorique): boolean {
  if (c === "tout") return true;
  return estLibre(m) === (c === "rappels");
}

/** Les onglets à montrer : un seul (donc pas de barre) tant que les fiches ne mélangent pas les deux genres. */
export function categoriesDisponibles(medicaments: Pick<MedicamentLocal, "genre">[]): CategorieHistorique[] {
  const libres = medicaments.some((m) => estLibre(m));
  const meds = medicaments.some((m) => !estLibre(m));
  if (libres && meds) return ["medicaments", "rappels", "tout"];
  return [libres ? "rappels" : "medicaments"];
}

/** Les prises de la catégorie, sans les supprimées. */
export function prisesDeCategorie(prises: PriseLocale[], medicaments: MedicamentLocal[], c: CategorieHistorique): PriseLocale[] {
  const parId = new Map(medicaments.map((m) => [m.id, m]));
  return prises.filter((p) => !p.supprimeeA && dansCategorie(parId.get(p.medicamentId), c));
}

/** Tableau CSV pour un tableur français : « ; », guillemets doublés, fins de ligne Windows. */
export function versCsv(lignes: string[][]): string {
  return lignes.map((l) => l.map((c) => `"${c.replace(/"/g, '""')}"`).join(";")).join("\r\n");
}
