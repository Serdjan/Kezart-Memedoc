import { QUESTIONS } from "./faq/questions";

/**
 * Titre et chapeau des pages d'information (src/components/PagesInfo.tsx). Le titre sert la page publique ;
 * dans l'app, le titre est celui de la ligne des Réglages. Le chapeau existe tutoyé et vouvoyé : [tu, vous].
 */
export const PAGES_INFO = {
  faq: {
    titre: "Questions fréquentes sur Mémédoc",
    chapo: [
      `${QUESTIONS.length} réponses sur l’installation, les rappels, tes médicaments et tes données. Tape un mot pour trouver la tienne.`,
      `${QUESTIONS.length} réponses sur l’installation, les rappels, vos médicaments et vos données. Tapez un mot pour trouver la vôtre.`,
    ],
  },
  conseils: {
    titre: "Conseils de Mémé",
    chapo: [
      "Des gestes simples pour se soulager sans médicament, repris des pages de Santé publique France et de sante.fr. Chaque conseil dit quand consulter, et ne remplace jamais ton médecin.",
      "Des gestes simples pour se soulager sans médicament, repris des pages de Santé publique France et de sante.fr. Chaque conseil dit quand consulter, et ne remplace jamais votre médecin.",
    ],
  },
  aPropos: {
    titre: "À propos de Mémédoc",
    chapo: [
      "Mémédoc est née d’une convalescence. Elle a été codée avec l’intelligence artificielle et elle est offerte gratuitement à toute personne qui suit un traitement.",
      "Mémédoc est née d’une convalescence. Elle a été codée avec l’intelligence artificielle et elle est offerte gratuitement à toute personne qui suit un traitement.",
    ],
  },
  medicaments: {
    titre: "Médicaments de la base publique",
    chapo: [
      "Les médicaments que Mémédoc connaît quand tu en ajoutes un. Cherche le tien, compare-le à sa fiche officielle et signale une erreur.",
      "Les médicaments que Mémédoc connaît quand vous en ajoutez un. Cherchez le vôtre, comparez-le à sa fiche officielle et signalez une erreur.",
    ],
  },
} as const;

/** Le titre et le chapeau vouvoyé, pour une page publique. */
export const pagePublique = (p: (typeof PAGES_INFO)[keyof typeof PAGES_INFO]) => ({ titre: p.titre, chapo: p.chapo[1] });
