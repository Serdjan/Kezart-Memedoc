import type { Lien } from "../faq/questions";
import type { QuestionCherchable } from "../faq/recherche";
import { SOURCES, type Source } from "./sources";

/**
 * Les conseils de Mémé : se soulager sans médicament, d'après une page publique, au vouvoiement
 * (page publique /conseils). Chaque conseil cite sa source, dit quand consulter, et finit par le rappel
 * qu'il ne remplace pas un médecin. Aucun ne parle d'un médicament ni d'une dose (décision 37).
 */
export interface Conseil extends QuestionCherchable {
  liens: Lien[];
  source: Source;
}

export const RUBRIQUES_CONSEILS = [
  { id: "douleurs", titre: "Douleurs et entorses" },
  { id: "hiver", titre: "Rhume et mal de gorge" },
  { id: "chaleur", titre: "Fortes chaleurs" },
] as const;

/** Dernier paragraphe de chaque conseil. */
export const AVIS_MEDECIN = "Ce conseil ne remplace pas l’avis de votre médecin ou de votre pharmacien. En cas d’urgence, appelez le 15.";

function conseil(c: Omit<Conseil, "liens" | "r"> & { r: string[] }): Conseil {
  const texte = `${c.source.organisme}, « ${c.source.titre} »`;
  return { ...c, r: [...c.r, `Source : ${texte}.`, AVIS_MEDECIN], liens: [{ texte, href: c.source.url }] };
}

export const CONSEILS: readonly Conseil[] = [
  conseil({
    id: "mal-de-dos",
    rubrique: "douleurs",
    q: "Mal de dos : que faire sans médicament ?",
    r: [
      "Restez mobile : le repos aide, mais « l’immobilité complète dans un lit est le plus souvent néfaste » et ne doit jamais durer plus de trois jours.",
      "La chaleur, en bain ou en sachet chauffant, aide à détendre les muscles.",
      "Un avis médical urgent s’impose si la douleur s’accompagne de fièvre, de frissons ou d’un malaise général, de sensations inhabituelles dans les bras ou les jambes, de difficultés à bouger les doigts ou les orteils, ou de troubles pour uriner ou aller à la selle.",
    ],
    mots: ["lombalgie", "lumbago", "dos", "reins", "bloque"],
    source: SOURCES.dos,
  }),
  conseil({
    id: "entorse",
    rubrique: "douleurs",
    q: "Entorse : que faire tout de suite ?",
    r: [
      "Arrêtez l’activité et limitez le gonflement : glace, repos, membre surélevé et bande de maintien.",
      "Consultez dans la journée si la douleur est violente, si vous ne pouvez plus marcher ni vous servir du membre, si l’articulation « a du jeu », ou si elle est très enflée ou couverte d’un gros bleu.",
      "Sans amélioration au bout de 48 heures, consultez dans les jours qui viennent.",
    ],
    mots: ["cheville", "foulure", "torsion", "glace", "poignet", "genou"],
    source: SOURCES.entorse,
  }),
  conseil({
    id: "rhume",
    rubrique: "hiver",
    q: "Rhume : comment se soulager sans médicament ?",
    r: [
      "Reposez-vous si possible et buvez suffisamment.",
      "Le lavage du nez au sérum physiologique peut aider à le déboucher. Gardez une pièce fraîche, entre 18 et 20 °C, et aérez régulièrement.",
      "Un rhume vient d’un virus : les antibiotiques n’y font rien. Consultez votre médecin si la fièvre dure plus de 3 jours.",
    ],
    mots: ["rhinopharyngite", "nez bouche", "nez qui coule", "enrhume", "serum"],
    source: SOURCES.rhume,
  }),
  conseil({
    id: "mal-de-gorge",
    rubrique: "hiver",
    q: "Mal de gorge : que faire sans médicament ?",
    r: [
      "Buvez bien (eau, tisanes…) et reposez-vous autant que possible si vous vous sentez fatigué.",
      "Consultez votre médecin si la fièvre dure plus de 3 jours ou revient, si le mal de gorge s’aggrave, en cas de gêne pour respirer, de gonflement du cou ou du visage, ou de tout autre signe inquiétant.",
    ],
    mots: ["angine", "gorge", "avaler", "pharyngite"],
    source: SOURCES.gorge,
  }),
  conseil({
    id: "fortes-chaleurs",
    rubrique: "chaleur",
    q: "Fortes chaleurs : comment se protéger ?",
    r: [
      "Buvez régulièrement de l’eau et passez du temps dans un endroit frais, comme un cinéma, une bibliothèque ou un supermarché.",
      "Chez vous, fermez les volets le jour et aérez la nuit.",
      "La chaleur agit très vite : l’état de santé peut se dégrader rapidement et demander des soins urgents. Une personne âgée appelle son médecin, ou le 15 en cas d’urgence.",
    ],
    mots: ["canicule", "chaud", "chaleur", "ete", "deshydratation", "volets"],
    source: SOURCES.chaleur,
  }),
];
