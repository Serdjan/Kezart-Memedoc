/** Adresse du relais de rappels et de mise en relation (sans slash final). */
export const RELAIS_URL = (process.env.NEXT_PUBLIC_RELAIS_URL ?? "").replace(/\/$/, "");

/** Adresse publique du site (sans slash final) : adresses canoniques, plan du site, image de partage. */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://memedoc.fr").replace(/\/$/, "");

/** Serveurs STUN/TURN pour la synchronisation pair-à-pair, en JSON (RTCIceServer[]). */
export const ICE_SERVERS: RTCIceServer[] = (() => {
  try {
    return JSON.parse(process.env.NEXT_PUBLIC_ICE_SERVERS ?? "[]") as RTCIceServer[];
  } catch {
    return [];
  }
})();

/**
 * Mentions légales : qui publie cette installation de Mémédoc et qui l'héberge. Ces valeurs
 * sont données au build par la personne qui déploie l'app (voir docs/deploiement.md).
 */
export const EDITEUR = {
  nom: process.env.NEXT_PUBLIC_EDITEUR_NOM ?? "",
  adresse: process.env.NEXT_PUBLIC_EDITEUR_ADRESSE ?? "",
  contact: process.env.NEXT_PUBLIC_EDITEUR_CONTACT ?? "",
  /** SIRET, pour une société ou une micro-entreprise ; vide pour un particulier. */
  siret: process.env.NEXT_PUBLIC_EDITEUR_SIRET ?? "",
  /** Capital social et ville d'immatriculation au RCS de Kézart Agency, écrits en dur (choix de Serdjan). */
  capital: "1\u00a0000\u00a0€",
  rcs: "Meaux",
  /** Directeur de la publication ; à défaut, l'éditeur lui-même. */
  directeur: process.env.NEXT_PUBLIC_EDITEUR_DIRECTEUR ?? "",
  /** Site du directeur de la publication (https://…) ; le nom devient alors un lien. */
  directeurUrl: process.env.NEXT_PUBLIC_EDITEUR_DIRECTEUR_URL ?? "",
  hebergeur: process.env.NEXT_PUBLIC_HEBERGEUR ?? "",
};

/**
 * Mesure d'audience des pages publiques, par Umami installé sur notre propre serveur.
 * Vide : aucune mesure. L'app installée n'envoie jamais rien à Umami (voir lib/compteurs.ts pour elle).
 */
export const UMAMI = {
  /** Adresse du script, https://stats.memedoc.fr/script.js par exemple. */
  script: process.env.NEXT_PUBLIC_UMAMI_SCRIPT ?? "",
  /** Identifiant du site dans Umami. */
  site: process.env.NEXT_PUBLIC_UMAMI_SITE ?? "",
};
