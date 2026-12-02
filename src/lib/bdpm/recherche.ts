import MiniSearch from "minisearch";
import { MOT, MOTS_VIDES, racine } from "@/lib/faq/recherche";
import { cipDepuisCode } from "@/lib/import/codebarre";
import { URL_BDPM, type BaseMedicaments } from "./construire";

/**
 * Recherche dans la base des médicaments embarquée, la même pour l'ajout d'un médicament dans l'app
 * et pour la page publique /medicaments : par nom, par substance active ou par code-barres.
 * Tout se passe sur l'appareil : aucune recherche ne sort du téléphone ni du navigateur.
 */

type Brut = BaseMedicaments["medicaments"][number];

/** Un médicament de la base, tel que l'app et la page l'affichent. */
export interface Fiche {
  cis: string;
  nom: string;
  forme: string;
  /** mg par unité de prise, ou null quand la base ne donne pas la quantité par unité. */
  substances: { nom: string; mg: number | null }[];
  /** Codes-barres (CIP13) des boîtes de ce médicament. */
  codesBarres: string[];
}

export interface IndexMedicaments {
  miseAJour: string;
  nombre: number;
  fiche: (cis: string) => Fiche | undefined;
  /** Le médicament d'un code-barres (CIP13). */
  parCodeBarres: (cip13: string) => Fiche | undefined;
  moteur: MiniSearch<Brut>;
}

/** Un résultat : la fiche et les termes trouvés, pour les surligner. */
export interface Trouve {
  fiche: Fiche;
  termes: string[];
}

function termes(mot: string): string | null {
  const r = racine(mot);
  return MOTS_VIDES.has(r) ? null : r;
}

export function indexer(base: BaseMedicaments): IndexMedicaments {
  const codes = new Map<string, string[]>();
  for (const [cip, cis] of Object.entries(base.cip13)) {
    const liste = codes.get(cis);
    if (liste) liste.push(cip);
    else codes.set(cis, [cip]);
  }
  const parCis = new Map(base.medicaments.map((m) => [m.c, m]));
  const fiche = (cis: string): Fiche | undefined => {
    const m = parCis.get(cis);
    return m && {
      cis: m.c,
      nom: m.n,
      forme: m.f,
      substances: (m.s ?? []).map(([nom, mg]) => ({ nom, mg })),
      codesBarres: (codes.get(m.c) ?? []).sort(),
    };
  };
  const moteur = new MiniSearch<Brut>({
    idField: "c",
    fields: ["n", "s"],
    extractField: (doc, champ) => (champ === "s" ? (doc.s ?? []).map(([nom]) => nom).join(" ") : (doc as unknown as Record<string, string>)[champ]),
    tokenize: (texte) => texte.match(MOT) ?? [],
    processTerm: termes,
    searchOptions: {
      boost: { n: 3, s: 1 },
      prefix: true,
      fuzzy: (terme) => (terme.length >= 5 ? 0.2 : false),
      combineWith: "AND",
    },
  });
  moteur.addAll(base.medicaments);
  return {
    miseAJour: base.miseAJour,
    nombre: base.medicaments.length,
    fiche,
    parCodeBarres: (cip13) => {
      const cis = base.cip13[cip13];
      return cis ? fiche(cis) : undefined;
    },
    moteur,
  };
}

/**
 * Tous les mots tapés doivent se retrouver, dans le nom ou les substances (au début d'un mot,
 * ou à une faute près pour un mot de 5 lettres ou plus). Un code-barres de 13 chiffres ou un
 * code CIS de 8 chiffres donne directement son médicament.
 */
export function chercherMedicaments(index: IndexMedicaments, texte: string): Trouve[] {
  const chiffres = texte.replace(/\s/g, "");
  if (/^\d{13}$/.test(chiffres)) {
    const f = index.parCodeBarres(chiffres);
    return f ? [{ fiche: f, termes: [] }] : [];
  }
  if (/^\d{8}$/.test(chiffres)) {
    const f = index.fiche(chiffres);
    if (f) return [{ fiche: f, termes: [] }];
  }
  if (normaliserLongueur(texte) < 2) return [];
  return index.moteur
    .search(texte)
    .flatMap((r) => {
      const f = index.fiche(r.id as string);
      return f ? [{ fiche: f, termes: r.terms, palier: Math.round(Math.log(r.score) * 20) }] : [];
    })
    .sort((a, b) => b.palier - a.palier || ordreNoms.compare(a.fiche.nom, b.fiche.nom))
    .map(({ fiche, termes }) => ({ fiche, termes }));
}

/** À pertinence presque égale, l'ordre des noms, chiffres compris : « 500 mg » avant « 1000 mg ». */
const ordreNoms = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });

function normaliserLongueur(texte: string): number {
  return (texte.match(MOT) ?? []).join("").length;
}

let base: Promise<IndexMedicaments> | null = null;
/** Chargée et indexée une seule fois, puis gardée hors ligne par le service worker. */
export function chargerMedicaments(): Promise<IndexMedicaments> {
  base ??= fetch("/bdpm/medicaments.json").then(async (r) => {
    if (!r.ok) throw new Error("base indisponible");
    return indexer((await r.json()) as BaseMedicaments);
  });
  base.catch(() => (base = null));
  return base;
}

/**
 * Le médicament d'un code lu sur une boîte : sa fiche, « inconnu » si c'est bien le code d'un médicament
 * français absent de la base, ou null si ce n'est pas le code d'un médicament (un autre code-barres de la boîte).
 */
export async function ficheDuCode(texte: string): Promise<Fiche | "inconnu" | null> {
  const cip = cipDepuisCode(texte);
  if (!cip) return null;
  return (await chargerMedicaments()).parCodeBarres(cip) ?? "inconnu";
}

/** La fiche du médicament sur le site officiel de la base publique. */
export const ficheOfficielle = (cis: string) => `${URL_BDPM}/medicament/${cis}/extrait`;

/** Adresse de la fiche sur la page publique de Mémédoc. */
export const ancreFiche = (cis: string) => `cis-${cis}`;

/** Une substance comme on l'affiche : « Paracétamol, 1000 mg par unité ». */
export function libelleSubstance(s: Fiche["substances"][number]): string {
  return s.mg === null ? s.nom : `${s.nom}, ${s.mg.toLocaleString("fr-FR")}\u00a0mg par unité`;
}

/**
 * L'e-mail prérempli pour signaler une erreur de lecture de Mémédoc : il part de la messagerie
 * de la personne, rien ne passe par un serveur de Mémédoc.
 */
export function courrielErreur(contact: string, f: Fiche, miseAJour: string): string {
  const corps = [
    `Médicament : ${f.nom}`,
    `Code CIS : ${f.cis}`,
    `Fiche officielle : ${ficheOfficielle(f.cis)}`,
    `Base de Mémédoc du ${new Date(miseAJour).toLocaleDateString("fr-FR")}`,
    "",
    "Ce que Mémédoc affiche :",
    `- Forme : ${f.forme}`,
    ...f.substances.map((s) => `- Substance : ${libelleSubstance(s)}`),
    "",
    "Ce qui est faux :",
    "",
  ].join("\n");
  return `mailto:${contact}?subject=${encodeURIComponent(`Erreur sur un médicament : ${f.nom}`)}&body=${encodeURIComponent(corps)}`;
}

/** L'e-mail prérempli pour un médicament commercialisé qui manque à la base. */
export function courrielManquant(contact: string, recherche: string, miseAJour: string): string {
  const corps = [
    `J'ai cherché : ${recherche}`,
    `Base de Mémédoc du ${new Date(miseAJour).toLocaleDateString("fr-FR")}`,
    "",
    "Le nom exact sur la boîte :",
    "",
  ].join("\n");
  return `mailto:${contact}?subject=${encodeURIComponent("Médicament absent de la base")}&body=${encodeURIComponent(corps)}`;
}

const sansAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Vrai si les deux mots ne diffèrent que d'une lettre (changée, en plus ou en moins). */
function aUneLettrePres(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}

/**
 * Le médicament de la base dont le nom commence par ce mot, à une lettre près (lecture d'une ordonnance
 * sans IA, décision 75). Un mot de moins de 4 lettres ne suffit jamais.
 */
export function medicamentDuMot(index: IndexMedicaments, mot: string): Fiche | null {
  const cherche = sansAccents(mot);
  if (cherche.length < 4) return null;
  for (const r of index.moteur.search(mot, { fields: ["n"], prefix: false, fuzzy: cherche.length >= 6 ? 1 : false, combineWith: "AND" }).slice(0, 20)) {
    const f = index.fiche(r.id as string);
    const premier = f && sansAccents(f.nom).match(/[a-z]+/)?.[0];
    if (f && premier && aUneLettrePres(premier, cherche)) return f;
  }
  return null;
}
