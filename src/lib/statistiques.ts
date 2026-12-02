/**
 * Lecture des compteurs anonymes du relais pour la page des statistiques : des totaux par jour,
 * mis en tuiles, en courbes et en CSV. Aucun calcul ne touche une donnée de santé.
 */

export interface LigneCompteur {
  jour: string;
  nom: string;
  valeur: number;
}

export interface Stats {
  compteurs: LigneCompteur[];
  appareilsAvecRappels: number;
}

export interface Tuiles {
  installations: number;
  installations30j: number;
  actifsAujourdhui: number;
  actifsSemaine: number;
  actifsMois: number;
  appareilsAvecRappels: number;
  desinscriptions30j: number;
}

const deux = (n: number) => String(n).padStart(2, "0");
const jourIso = (d: Date) => `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;

/** Les `n` derniers jours, du plus ancien au plus récent, aujourd'hui compris. */
export function derniersJours(aujourdhui: Date, n: number): string[] {
  return Array.from({ length: n }, (_, i) => jourIso(new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate() - (n - 1 - i))));
}

function somme(lignes: LigneCompteur[], nom: string, depuis = "0000-00-00"): number {
  return lignes.filter((l) => l.nom === nom && l.jour >= depuis).reduce((s, l) => s + l.valeur, 0);
}

export function tuiles(stats: Stats, aujourdhui: Date): Tuiles {
  const l = stats.compteurs;
  const auj = jourIso(aujourdhui);
  const lundi = jourIso(new Date(aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate() - ((aujourdhui.getDay() + 6) % 7)));
  const debutMois = `${auj.slice(0, 7)}-01`;
  const il30 = derniersJours(aujourdhui, 30)[0];
  return {
    installations: somme(l, "installation"),
    installations30j: somme(l, "installation", il30),
    actifsAujourdhui: somme(l, "actif_jour", auj),
    actifsSemaine: somme(l, "actif_semaine", lundi),
    actifsMois: somme(l, "actif_mois", debutMois),
    appareilsAvecRappels: stats.appareilsAvecRappels,
    desinscriptions30j: somme(l, "desinscription", il30),
  };
}

/** Une valeur par jour (0 les jours sans rien), pour une courbe ou des barres. */
export function serie(stats: Stats, nom: string, jours: string[]): number[] {
  const parJour = new Map(stats.compteurs.filter((l) => l.nom === nom).map((l) => [l.jour, l.valeur]));
  return jours.map((j) => parJour.get(j) ?? 0);
}

export const COLONNES_CSV = [
  ["installation", "Installations"],
  ["actif_jour", "Ouvertures (appareils du jour)"],
  ["actif_semaine", "Premières ouvertures de la semaine"],
  ["actif_mois", "Premières ouvertures du mois"],
  ["appareils_rappels", "Appareils avec des rappels (maximum du jour)"],
  ["desinscription", "Désinstallations probables"],
] as const;

/** Une ligne par jour, une colonne par compteur, séparateur « ; » pour un tableur français. */
export function versCsv(stats: Stats): string {
  const jours = [...new Set(stats.compteurs.map((l) => l.jour))].sort();
  const entete = ["Jour", ...COLONNES_CSV.map(([, titre]) => titre)].join(";");
  const lignes = jours.map((j) => [j, ...COLONNES_CSV.map(([nom]) => String(serie(stats, nom, [j])[0]))].join(";"));
  return [entete, ...lignes].join("\n") + "\n";
}
