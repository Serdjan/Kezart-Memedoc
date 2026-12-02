/**
 * Comment Mémédoc se présente hors de l'app : lien partagé (iMessage, WhatsApp, réseaux), moteurs de
 * recherche, application installée. C'est l'accroche de la landing, au vouvoiement comme elle.
 * L'image public/partage.png reprend ces textes : relancer `node scripts/image-partage.mjs` après
 * tout changement ici. Ce fichier n'importe rien, pour que le script le lise directement avec Node.
 */
export const NOM = "Mémédoc";

/** Le titre de la landing, repris dans le titre de la page d'accueil et sur l'image. */
export const ACCROCHE = "vous rappelle quand c’est l’heure";

/** Ce qu'elle rappelle, en mots courts pour l'image. */
export const CE_QU_ELLE_RAPPELLE = "Médicaments, exercices, verre\u00a0d’eau, soins, règles, un proche à\u00a0suivre.";

/** Description des pages et de l'application installée. */
export const DESCRIPTION =
  "Médicaments, exercices du kiné, soins, règles, votre ado ou un parent à suivre : Mémédoc vous rappelle tout. Gratuit, sans compte, données sur le téléphone.";

/** Texte de remplacement de l'image de partage : ce qui y est écrit. */
export const ALT_IMAGE = `${NOM} ${ACCROCHE}. ${CE_QU_ELLE_RAPPELLE}`;

/**
 * Le message qu'une personne envoie pour faire connaître Mémédoc (Réglages, « Envoyer Mémédoc à quelqu’un »).
 * Écrit à la première personne, sans tutoiement ni vouvoiement : il part vers n'importe qui. Le lien du site suit.
 */
export const MESSAGE_RECOMMANDATION =
  "J’utilise Mémédoc pour ne pas oublier mes médicaments et mes petits rappels du quotidien. C’est gratuit, sans compte, et tout reste sur le téléphone.";
