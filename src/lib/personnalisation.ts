/**
 * Personnalisation de Mémé : comment elle t'appelle, tutoiement ou vouvoiement, et le mot
 * employé pour les médicaments.
 *
 * Garde-fou : ces choix ne changent QUE des phrases. Aucun calcul (intervalle, maximum, plafond)
 * ne lit l'âge ni aucun autre champ d'ici. Tout reste sur le téléphone.
 */
export type Vocabulaire = "medicaments" | "medocs" | "pilules" | "cachets";
export type TrancheAge = "moins-18" | "18-39" | "40-59" | "60-74" | "75-plus";

export const MOTS: Record<Vocabulaire, string> = {
  medicaments: "médicaments",
  medocs: "médocs",
  pilules: "pilules",
  cachets: "cachets",
};

export const TRANCHES_AGE: { valeur: TrancheAge; libelle: string }[] = [
  { valeur: "moins-18", libelle: "Moins de 18 ans" },
  { valeur: "18-39", libelle: "18 à 39 ans" },
  { valeur: "40-59", libelle: "40 à 59 ans" },
  { valeur: "60-74", libelle: "60 à 74 ans" },
  { valeur: "75-plus", libelle: "75 ans et plus" },
];

export interface Perso {
  vous: boolean;
  /** Prénom ou surnom, vide si non renseigné. */
  surnom: string;
  vocabulaire: Vocabulaire;
  /** Prénom du proche dont on note les prises (mode « je note pour un proche »), vide si on note pour soi. */
  proche: string;
}

export const PERSO_PAR_DEFAUT: Perso = { vous: false, surnom: "", vocabulaire: "medocs", proche: "" };

/** Sert seulement à proposer un choix par défaut ; la personne garde la main. */
export function vouvoiementPropose(age: TrancheAge | null): boolean {
  return age === "60-74" || age === "75-plus";
}

/** Le plafond de référence du paracétamol est une valeur adulte : on le rappelle, sans rien calculer. */
export function rappelPlafondAdulte(age: TrancheAge | null): boolean {
  return age === "moins-18";
}

export const v = (p: Pick<Perso, "vous">, tu: string, vous: string) => (p.vous ? vous : tu);

/** Prénom du proche, ou vide si la personne note pour elle-même. */
export const procheDe = (p: Pick<Perso, "proche">) => p.proche.trim();

/** « tes médocs », « vos médocs » ou « les médocs de Jeanne ». */
export function sesMots(p: Perso): string {
  const mots = MOTS[p.vocabulaire];
  const proche = procheDe(p);
  return proche ? `les ${mots} de ${proche}` : v(p, `tes ${mots}`, `vos ${mots}`);
}

/** Tout ce que l'app rappelle, en une phrase : « Ici, je te rappelle tes médocs, tes gestes du quotidien, tes soins, ton cycle, et ceux de tes proches. » */
export function phraseAccueil(p: Perso): string {
  const mots = MOTS[p.vocabulaire];
  const proche = procheDe(p);
  if (proche) return v(p, `Ici, je te rappelle les ${mots} de ${proche}, ses gestes du quotidien et ses soins.`, `Ici, je vous rappelle les ${mots} de ${proche}, ses gestes du quotidien et ses soins.`);
  return v(
    p,
    `Ici, je te rappelle tes ${mots}, tes gestes du quotidien, tes soins, ton cycle, et ceux de tes proches.`,
    `Ici, je vous rappelle vos ${mots}, vos gestes du quotidien, vos soins, votre cycle, et ceux de vos proches.`,
  );
}

/** « Coucou Sam ! » ou « Bonjour Sam ! », sans prénom si aucun n'est donné. */
export function salut(p: Perso): string {
  const base = v(p, "Coucou", "Bonjour");
  return p.surnom.trim() ? `${base} ${p.surnom.trim()} !` : `${base} !`;
}

/** Lit la personnalisation dans les réglages. */
export function persoDepuis(r: { tonNotifications: string; moi: { nom: string }; vocabulaire?: Vocabulaire; procheNom?: string }): Perso {
  return { vous: r.tonNotifications === "mamie-vous", surnom: r.moi.nom ?? "", vocabulaire: r.vocabulaire ?? "medocs", proche: r.procheNom ?? "" };
}
