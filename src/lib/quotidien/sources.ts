/**
 * Une page publique française d'où vient une phrase de Mémédoc. L'app nomme l'organisme et met le lien ;
 * elle ne parle jamais d'« État » (règle du projet). `verifieLe` : jour où la phrase a été relue sur la page.
 */
export interface Source {
  organisme: string;
  titre: string;
  url: string;
  verifieLe: string;
}

/** Les seuls sites d'où Mémédoc reprend un conseil ou une idée de rappel. */
export const SITES_AUTORISES = ["www.mangerbouger.fr", "www.santepubliquefrance.fr", "www.sante.fr"] as const;

const MANGERBOUGER = "https://www.mangerbouger.fr/l-essentiel/les-recommandations-sur-l-alimentation-l-activite-physique-et-la-sedentarite";

export const SOURCES = {
  eau: {
    organisme: "Santé publique France (mangerbouger.fr)",
    titre: "Réduire les boissons sucrées",
    url: `${MANGERBOUGER}/reduire/reduire-les-boissons-sucrees-aliments-gras-sucres-sales-et-ultra-transformes`,
    verifieLe: "2026-11-29",
  },
  tempsAssis: {
    organisme: "Santé publique France (mangerbouger.fr)",
    titre: "Réduire le temps passé assis",
    url: `${MANGERBOUGER}/reduire/reduire-le-temps-passe-assis`,
    verifieLe: "2026-11-29",
  },
  fruitsLegumes: {
    organisme: "Santé publique France (mangerbouger.fr)",
    titre: "Augmenter les fruits et légumes",
    url: `${MANGERBOUGER}/augmenter/augmenter-les-fruits-et-legumes`,
    verifieLe: "2026-11-29",
  },
  airInterieur: {
    organisme: "Santé publique France",
    titre: "Comment réduire les polluants de l’air intérieur",
    url: "https://www.santepubliquefrance.fr/air-et-environnements-interieurs/comment-peut-reduire-les-polluants-de-lair-interieur",
    verifieLe: "2026-11-29",
  },
  chaleur: {
    organisme: "Santé publique France",
    titre: "Quelles mesures pour prévenir les risques liés à la chaleur",
    url: "https://www.santepubliquefrance.fr/fortes-chaleurs-canicule/quelles-mesures-pour-prevenir-les-risques-lies-a-la-chaleur",
    verifieLe: "2026-11-29",
  },
  dos: {
    organisme: "sante.fr",
    titre: "Mal de dos (lombalgie)",
    url: "https://www.sante.fr/mal-de-dos-lombalgie",
    verifieLe: "2026-11-29",
  },
  entorse: {
    organisme: "sante.fr",
    titre: "Entorse",
    url: "https://www.sante.fr/entorse",
    verifieLe: "2026-11-29",
  },
  rhume: {
    organisme: "sante.fr",
    titre: "Rhinopharyngite ou rhume",
    url: "https://www.sante.fr/antibiomalin-pour-savoir-comment-bien-utiliser-les-antibiotiques/rhinopharyngite-ou-rhume",
    verifieLe: "2026-11-29",
  },
  gorge: {
    organisme: "sante.fr",
    titre: "Angine",
    url: "https://www.sante.fr/antibiomalin-pour-savoir-comment-bien-utiliser-les-antibiotiques/angine-definition-diagnostic-traitement-prevention",
    verifieLe: "2026-11-29",
  },
} satisfies Record<string, Source>;
