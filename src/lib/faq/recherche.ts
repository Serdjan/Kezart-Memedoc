import MiniSearch from "minisearch";

/** Une question de la FAQ, telle que la recherche la voit. */
export interface QuestionCherchable {
  id: string;
  rubrique: string;
  q: string;
  r: string[];
  /** Mots que les gens tapent sans qu'ils figurent dans le texte (« notif », « doliprane »…). */
  mots?: string[];
}

/** Un résultat : l'identifiant de la question et les termes trouvés, pour les surligner. */
export interface Resultat {
  id: string;
  termes: string[];
}

/**
 * Mots que les gens emploient, ramenés à ceux de la FAQ. La clé et les valeurs sont déjà
 * normalisées (minuscules, sans accent, au singulier). Le mot tapé reste cherché tel quel.
 */
const SYNONYMES: Record<string, string[]> = {
  medoc: ["medicament"],
  cachet: ["medicament", "comprime"],
  pilule: ["medicament"],
  comprime: ["medicament"],
  gelule: ["medicament", "comprime"],
  traitement: ["medicament"],
  notif: ["notification"],
  alerte: ["notification", "rappel"],
  alarme: ["notification", "rappel"],
  sonnerie: ["notification"],
  doliprane: ["paracetamol"],
  dafalgan: ["paracetamol"],
  efferalgan: ["paracetamol"],
  tel: ["telephone"],
  portable: ["telephone"],
  smartphone: ["telephone"],
  mobile: ["telephone"],
  iphone: ["ios"],
  appli: ["application", "app"],
  application: ["app"],
  backup: ["sauvegarde"],
  sauvegarder: ["sauvegarde"],
  supprimer: ["effacer"],
  aidant: ["proche"],
  famille: ["proche"],
  enfant: ["proche"],
  parent: ["proche"],
  maman: ["proche"],
  papa: ["proche"],
  synchro: ["synchroniser", "synchronisation"],
  oublie: ["oubli"],
  oublier: ["oubli"],
  gratuit: ["gratuite"],
  prix: ["gratuite"],
  payant: ["gratuite"],
  cookie: ["traceur"],
  urgence: ["15"],
  samu: ["15"],
  pharmacienne: ["pharmacien"],
  docteur: ["medecin"],
  toubib: ["medecin"],
};

/** Minuscules, sans accent, apostrophes et tirets ramenés à des espaces. */
export function normaliser(texte: string): string {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae");
}

/** Un mot ramené à sa forme de recherche : normalisé, sans le « s » ou le « x » du pluriel. */
export function racine(mot: string): string {
  const n = normaliser(mot);
  return n.length > 3 && /[sx]$/.test(n) ? n.slice(0, -1) : n;
}

/** Les petits mots qui ne cherchent rien. */
export const MOTS_VIDES = new Set(
  "a au aux avec ce ces cet cette d de des du elle en est et il je l la le les leur lui ma me mes mon ne ni nos notre on ou par pas pour qu que qui sa se ses son sur ta te tes ton tu un une vos votre vous y c j m n s t est-ce comment quoi quel quelle quels quelles".split(" "),
);

/** Découpe un texte en mots (lettres et chiffres). */
export const MOT = /[\p{L}\p{N}]+/gu;

function termes(mot: string): string[] | null {
  const r = racine(mot);
  if (MOTS_VIDES.has(r)) return null;
  return [r, ...(SYNONYMES[r] ?? [])];
}

/** Construit l'index de recherche : le titre de la question pèse plus que la réponse. */
export function creerIndex(questions: QuestionCherchable[]): MiniSearch<QuestionCherchable> {
  const index = new MiniSearch<QuestionCherchable>({
    fields: ["q", "texte", "mots"],
    storeFields: ["id", "rubrique"],
    extractField: (doc, champ) => {
      if (champ === "texte") return doc.r.join(" ");
      if (champ === "mots") return (doc.mots ?? []).join(" ");
      return (doc as unknown as Record<string, string>)[champ];
    },
    tokenize: (texte) => texte.match(MOT) ?? [],
    processTerm: termes,
    searchOptions: {
      boost: { q: 3, mots: 2, texte: 1 },
      prefix: (terme) => terme.length >= 3,
      fuzzy: (terme) => (terme.length >= 5 ? 0.2 : terme.length >= 4 ? 1 : false),
    },
  });
  index.addAll(questions);
  return index;
}

/**
 * Cherche une question. Tous les mots tapés doivent se retrouver (au début d'un mot, ou à une
 * faute près) ; s'il n'y a rien, on se contente de l'un d'eux. Les meilleurs résultats d'abord.
 */
export function chercher(index: MiniSearch<QuestionCherchable>, texte: string, rubrique?: string): Resultat[] {
  if (!texte.trim()) return [];
  // Chaque mot tapé devient « lui ou l'un de ses synonymes » ; les mots tapés se combinent ensuite.
  const mots = (texte.match(MOT) ?? []).map(termes).filter((t): t is string[] => t !== null);
  if (mots.length === 0) return [];
  const requete = (combineWith: "AND" | "OR") => ({ combineWith, queries: mots.map((t) => ({ combineWith: "OR" as const, queries: t })) });
  const options = {
    processTerm: (t: string) => t,
    ...(rubrique ? { filter: (r: { [cle: string]: unknown }) => r.rubrique === rubrique } : {}),
  };
  let resultats = index.search(requete("AND"), options);
  if (resultats.length === 0 && mots.length > 1) resultats = index.search(requete("OR"), options);
  return resultats.map((r) => ({ id: r.id as string, termes: r.terms }));
}

/** Un morceau de texte, surligné ou non. */
export interface Morceau {
  texte: string;
  trouve: boolean;
}

/** Vrai si le mot du texte correspond à l'un des termes trouvés par la recherche. */
function correspond(mot: string, trouves: string[]): boolean {
  const formes = termes(mot);
  if (!formes) return false;
  return formes.some((f) => trouves.some((t) => f === t || (t.length >= 3 && f.startsWith(t))));
}

/** Découpe un texte pour surligner les mots trouvés, sans toucher à la ponctuation ni aux accents. */
export function surligner(texte: string, trouves: string[]): Morceau[] {
  if (trouves.length === 0) return [{ texte, trouve: false }];
  const morceaux: Morceau[] = [];
  let debut = 0;
  for (const m of texte.matchAll(MOT)) {
    if (!correspond(m[0], trouves)) continue;
    if (m.index > debut) morceaux.push({ texte: texte.slice(debut, m.index), trouve: false });
    morceaux.push({ texte: m[0], trouve: true });
    debut = m.index + m[0].length;
  }
  if (debut < texte.length) morceaux.push({ texte: texte.slice(debut), trouve: false });
  return morceaux;
}

/** La première phrase d'une réponse qui contient un mot trouvé : elle montre pourquoi la question sort. */
export function extrait(paragraphes: string[], trouves: string[]): string | null {
  for (const p of paragraphes) {
    for (const phrase of p.split(/(?<=[.?!])\s+/)) {
      if ([...phrase.matchAll(MOT)].some((m) => correspond(m[0], trouves))) return phrase;
    }
  }
  return null;
}
