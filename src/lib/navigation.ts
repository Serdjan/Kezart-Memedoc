import type { Suivi } from "./suivis";

/**
 * L'écran affiché vit dans l'adresse : « /?ecran=rappels&fiche=… ». Ainsi le geste retour du téléphone
 * ramène à l'écran d'avant, un rechargement garde l'écran, et une notification ouvre le bon endroit.
 * Tout reste dans la même page : aucune donnée de santé n'est dans l'adresse, seulement des identifiants.
 */
export type Onglet = "aujourdhui" | "historique" | "rappels" | "reglages";

/** Les pages des Réglages, chacune ouverte depuis sa ligne. */
export const RUBRIQUES = [
  "rappels", "personnes", "notifications", "journee", "plafonds", "meme", "affichage", "synchro", "partager", "sauvegarde", "donnees", "confidentialite", "version",
  "faq", "conseils", "limites", "medicaments", "a-propos",
] as const;
export type Rubrique = (typeof RUBRIQUES)[number];

/**
 * Les pages publiques qui ont leur page dans les Réglages : dans l'app, un lien vers l'une d'elles ouvre
 * la page des Réglages, avec l'en-tête, le retour et la barre de l'app, au lieu de quitter l'app.
 * L'ancre « #limites » distingue les limites des mentions légales, qui partagent leur page publique.
 */
export const PAGE_DANS_L_APP: Record<string, Rubrique> = {
  "/faq": "faq",
  "/conseils": "conseils",
  "/a-propos": "a-propos",
  "/medicaments": "medicaments",
  "/confidentialite": "confidentialite",
  "/mentions-legales": "confidentialite",
  "/mentions-legales#limites": "limites",
};

export interface Adresse {
  onglet: Onglet;
  /**
   * Fiche ouverte dans Mes rappels : l'identifiant d'un médicament ou d'un rappel, ou une fiche vide.
   * Sur Aujourd'hui, la fiche d'une carte, ouverte par son crayon (décision 84) : un identifiant seulement.
   */
  fiche: string | null;
  /** Sous-onglet de Mes rappels. */
  liste: Suivi | null;
  /** Écran d'une personne : son identifiant, ou « ajouter ». */
  personne: string | null;
  /** Idée de rappel qui préremplit une fiche vide de rappel (facultatif). */
  idee?: string | null;
  /** Page ouverte dans les Réglages (facultatif). */
  rubrique?: Rubrique | null;
}

export const FICHE_NOUVEAU_MEDICAMENT = "nouveau";
export const FICHE_NOUVEAU_RAPPEL = "nouveau-rappel";
/** Le premier rappel de la mise en route : Mémé demande ce qu'on ne veut plus oublier (décision 78). */
export const FICHE_PREMIER_RAPPEL = "premier-rappel";
/** La page « J’ai une ordonnance » (lecture par l’IA de la personne). */
export const FICHE_ORDONNANCE = "ordonnance";
export const PERSONNE_AJOUTER = "ajouter";

/** Le mot de l'adresse pour chaque onglet : celui que la personne lit dans la barre. */
const MOTS: Record<Onglet, string> = { aujourdhui: "aujourdhui", historique: "calendrier", rappels: "rappels", reglages: "reglages" };
const LISTES: Suivi[] = ["medicaments", "cycles", "rappels"];
const ID = /^[\w-]{1,100}$/;
/** Les fiches qui ne sont pas un identifiant : elles ne s'ouvrent que dans Mes rappels. */
const FICHES_SPECIALES = new Set<string>([FICHE_NOUVEAU_MEDICAMENT, FICHE_NOUVEAU_RAPPEL, FICHE_PREMIER_RAPPEL, FICHE_ORDONNANCE]);
/** L'onglet peut-il montrer cette fiche ? Mes rappels toutes, Aujourd'hui celle d'une carte. */
const ficheDansOnglet = (onglet: Onglet, fiche: string | null) =>
  fiche !== null && (onglet === "rappels" || (onglet === "aujourdhui" && !FICHES_SPECIALES.has(fiche)));

export const ACCUEIL: Adresse = { onglet: "aujourdhui", fiche: null, liste: null, personne: null };

export function lireAdresse(recherche: string): Adresse {
  const q = new URLSearchParams(recherche);
  const mot = q.get("ecran");
  const onglet = (Object.keys(MOTS) as Onglet[]).find((o) => MOTS[o] === mot) ?? "aujourdhui";
  const id = (cle: string) => {
    const x = q.get(cle);
    return x && ID.test(x) ? x : null;
  };
  const liste = q.get("liste");
  return {
    onglet,
    fiche: ficheDansOnglet(onglet, id("fiche")) ? id("fiche") : null,
    liste: onglet === "rappels" && LISTES.includes(liste as Suivi) ? (liste as Suivi) : null,
    personne: id("personne"),
    ...(onglet === "rappels" && q.get("fiche") === FICHE_NOUVEAU_RAPPEL && id("idee") ? { idee: id("idee") } : {}),
    ...(onglet === "reglages" && RUBRIQUES.includes(q.get("rubrique") as Rubrique) ? { rubrique: q.get("rubrique") as Rubrique } : {}),
  };
}

/** L'adresse d'un écran, à passer à `history.pushState`. Aujourd'hui sans rien d'ouvert reste « / ». */
export function ecrireAdresse(a: Adresse): string {
  const q = new URLSearchParams();
  if (a.onglet !== "aujourdhui" || a.personne) q.set("ecran", MOTS[a.onglet]);
  if (a.onglet === "rappels" && a.liste) q.set("liste", a.liste);
  if (ficheDansOnglet(a.onglet, a.fiche)) q.set("fiche", a.fiche!);
  if (a.onglet === "rappels" && a.fiche === FICHE_NOUVEAU_RAPPEL && a.idee) q.set("idee", a.idee);
  if (a.onglet === "reglages" && a.rubrique) q.set("rubrique", a.rubrique);
  if (a.personne) q.set("personne", a.personne);
  const s = q.toString();
  return s ? `/?${s}` : "/";
}

export const memeAdresse = (a: Adresse, b: Adresse) => ecrireAdresse(a) === ecrireAdresse(b);

/**
 * Une notification ouvre l'écran du jour sur la carte dont elle parle : « /?carte=<id> » (un médicament
 * ou un rappel), ou la carte du cycle. L'app retire ensuite ce mot de l'adresse.
 */
export const CARTE_CYCLE = "cycle";
export const adresseCarte = (id: string) => `/?carte=${encodeURIComponent(id)}`;
export function lireCarte(recherche: string): string | null {
  const x = new URLSearchParams(recherche).get("carte");
  return x && ID.test(x) ? x : null;
}

/** La page qui relie deux téléphones, ouverte par la notification « … veut se synchroniser ». */
export const ADRESSE_SYNCHRO = ecrireAdresse({ ...ACCUEIL, onglet: "reglages", rubrique: "synchro" });
