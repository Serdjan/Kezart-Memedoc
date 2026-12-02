import type { MedicamentPropose } from "./ordonnance";

/*
 * Lecture d'une ordonnance sur le téléphone, sans IA (décision 75) : le texte vient d'un PDF ou d'une photo
 * lue sur l'appareil ; ici, des règles simples et testées y retrouvent les médicaments de la base embarquée
 * et quelques formes d'écriture courantes. Tout ce qui en sort est une proposition : chaque ligne s'affiche
 * avec le texte lu, et la personne la vérifie avant de l'ajouter. Rien n'est deviné quand le texte ne le dit pas.
 */

/** Ce que la recherche dans la base renvoie pour un nom lu : son nom court et ses substances. */
export interface MedicamentConnu {
  nom: string;
  substances: { nom: string; mg: number | null }[];
}

/** Cherche un médicament de la base dont le nom commence par ce mot (une faute près). */
export type Chercher = (mot: string) => MedicamentConnu | null;

/** Un médicament trouvé, avec le passage de l'ordonnance qui le décrit. */
export type MedicamentLu = MedicamentPropose & { lu: string };

const sansAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const NOMBRES: Record<string, number> = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8 };
const nombre = (s: string): number | null => {
  const n = NOMBRES[s] ?? Number(s.replace(",", "."));
  return Number.isFinite(n) ? n : null;
};
const N = "(\\d+(?:[.,]\\d+)?|une?|deux|trois|quatre|cinq|six|sept|huit)";

/** Mots qui ne sont jamais un nom de médicament, même s'ils ressemblent à un nom de la base. */
const PAS_UN_NOM = new Set(["docteur", "ordonnance", "prendre", "pendant", "matin", "midi", "soir", "fois", "jours", "renouveler", "medecin", "patient", "madame", "monsieur"]);

const UNITES = "comprimes?|cp|gelules?|sachets?|ampoules?|gouttes?|suppositoires?|bouffees?|pulverisations?|doses?|patchs?|ml|cuillere?s?(?: a (?:cafe|soupe))?";

/** « 1 comprimé », « 2 gélules », « 1/2 comprimé » : écrit comme sur l'ordonnance, sans accent ajouté. */
export function lireDose(passage: string): string {
  const m = new RegExp(`(?:^|\\s)(${N.slice(1, -1)}|1/2|½)\\s*(${UNITES})\\b`, "i").exec(sansAccents(passage));
  if (!m) return "";
  const debut = sansAccents(passage).indexOf(m[0].trim());
  return passage.slice(debut, debut + m[0].trim().length);
}

/** Le nombre de prises par jour quand l'ordonnance l'écrit : « 3 fois par jour », « matin et soir », « 3/j ». */
export function lirePrisesParJour(passage: string): number | null {
  const t = sansAccents(passage);
  const fois = new RegExp(`${N}\\s*(?:fois|x|prises?)\\s*(?:par|/)\\s*(?:jour|j\\b|24\\s*h)`).exec(t) ?? new RegExp(`\\b${N}\\s*/\\s*(?:jour|j)\\b`).exec(t);
  if (fois) return nombre(fois[1]!);
  const moments = ["matin", "midi", "soir", "coucher"].filter((m) => new RegExp(`\\b${m}\\b`).test(t));
  return moments.length >= 2 ? moments.length : null;
}

/** L'écart écrit sur l'ordonnance : « toutes les 6 heures », « espacer de 4 h ». */
export function lireIntervalle(passage: string): number | null {
  const t = sansAccents(passage);
  const m = /toutes?\s+les\s+(\d+(?:[.,]\d+)?)\s*(?:h\b|heures?)/.exec(t) ?? /(?:espac\w*|intervalle)\s+(?:de\s+|d'au moins\s+|minimum\s+)?(\d+(?:[.,]\d+)?)\s*(?:h\b|heures?)/.exec(t);
  const n = m ? nombre(m[1]!) : null;
  return n !== null && n > 0 && n <= 72 ? n : null;
}

/** La durée écrite : « pendant 5 jours », « 7 j », « pendant 2 semaines », « 1 mois ». */
export function lireJours(passage: string): number | null {
  const t = sansAccents(passage);
  const m = new RegExp(`(?:pendant|durant|duree\\s*:?)?\\s*${N}\\s*(jours?|j\\b|semaines?|mois)`).exec(t);
  if (!m) return null;
  const n = nombre(m[1]!);
  if (n === null || !Number.isInteger(n) || n < 1) return null;
  const jours = m[2]!.startsWith("sem") ? n * 7 : m[2] === "mois" ? n * 30 : n;
  return jours <= 3650 ? jours : null;
}

const CONSIGNES = ["si douleur", "si besoin", "si fievre", "en cas de douleur", "en cas de fievre", "au cours du repas", "pendant le repas", "a jeun", "au coucher"];

/** Les consignes reconnues, telles qu'écrites : « si douleur », « au cours du repas ». */
export function lireConsignes(passage: string): string {
  const t = sansAccents(passage);
  return CONSIGNES.filter((c) => t.includes(c)).join(", ");
}

/** Le dosage écrit juste après le nom : « 1000 mg », « 500mg », « 2,5 mg/ml ». */
function lireDosage(ligne: string): string {
  const m = /\b(\d+(?:[.,]\d+)?)\s*(mg|g|µg|mcg|ui)\b(?:\s*\/\s*(?:ml|g))?/i.exec(ligne);
  return m ? m[0].replace(/(\d)(mg|g|µg|mcg|ui)/i, "$1 $2") : "";
}

/** Le premier mot de la ligne qui est un nom de la base, et sa position. */
function nomDansLigne(ligne: string, chercher: Chercher): { connu: MedicamentConnu; mot: string } | null {
  const mots = ligne.match(/[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ-]{3,}/g) ?? [];
  // Le nom ouvre la ligne sur une ordonnance : seuls les trois premiers mots sont essayés.
  for (const mot of mots.slice(0, 3)) {
    if (PAS_UN_NOM.has(sansAccents(mot))) continue;
    const connu = chercher(mot);
    if (connu) return { connu, mot };
  }
  return null;
}

const capitale = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

/**
 * Découpe le texte lu en médicaments : une ligne qui commence par un nom de la base ouvre un médicament,
 * les lignes suivantes (trois au plus) le décrivent jusqu'au nom suivant.
 */
export function analyserOrdonnance(texte: string, chercher: Chercher): MedicamentLu[] {
  const lignes = texte.split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
  const blocs: { nom: string; connu: MedicamentConnu; lignes: string[] }[] = [];
  for (const ligne of lignes) {
    const trouve = nomDansLigne(ligne, chercher);
    if (trouve && !blocs.some((b) => b.lignes[0] === ligne)) {
      const dosage = lireDosage(ligne);
      blocs.push({ nom: `${capitale(trouve.mot)}${dosage ? ` ${dosage}` : ""}`, connu: trouve.connu, lignes: [ligne] });
    } else if (blocs.length && blocs.at(-1)!.lignes.length < 4) {
      blocs.at(-1)!.lignes.push(ligne);
    }
  }
  return blocs.slice(0, 20).map(({ nom, connu, lignes: l }) => {
    const passage = l.join(" ");
    return {
      nom,
      dose: lireDose(passage),
      intervalleH: lireIntervalle(passage),
      max24h: lirePrisesParJour(passage),
      substances: connu.substances,
      consignes: lireConsignes(passage),
      jours: lireJours(passage),
      fin: null,
      repere: null,
      lu: l.join("\n"),
    };
  });
}
