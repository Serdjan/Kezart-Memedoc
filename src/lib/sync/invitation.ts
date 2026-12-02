import { afficherCode, normaliserCode } from "./pair";

/**
 * Invitation à synchroniser : le code voyage dans un QR code ou dans un message (SMS, e-mail).
 * Le code est dans le fragment (#) de l'adresse : il n'est jamais envoyé à un serveur.
 */

const CLE = "rejoindre=";
const LONGUEUR_CODE = 8;

/** Adresse ouverte par le QR code ou par le lien du message : l'app s'ouvre sur la synchro, code rempli. */
export function lienInvitation(origine: string, code: string): string {
  return `${origine}/?app#${CLE}${afficherCode(code)}`;
}

/** Le code contenu dans un texte lu (QR code scanné, lien collé, code tapé), ou null. */
export function codeDepuisTexte(texte: string): string | null {
  const i = texte.indexOf(CLE);
  const brut = i >= 0 ? texte.slice(i + CLE.length).split(/[&\s]/)[0] ?? "" : texte;
  const code = normaliserCode(decodeURIComponent(brut));
  return code.length === LONGUEUR_CODE ? code : null;
}

/** Le code d'une adresse ouverte par une invitation (`#rejoindre=…`), ou null. */
export function codeDuFragment(fragment: string): string | null {
  return fragment.startsWith(`#${CLE}`) ? codeDepuisTexte(fragment) : null;
}

/**
 * Le nom de la page des Réglages où l'on relie son téléphone à celui d'un proche : sa ligne, son titre,
 * et chaque texte qui y mène (message d'invitation, questions fréquentes).
 */
export const NOM_SYNCHRO = "Un proche suit mes rappels";

/** Message prêt à envoyer. Le code y est en clair : sur iPhone, le lien s'ouvre dans Safari, pas dans l'app. */
export function messageInvitation(code: string, lien: string, vous: boolean): string {
  return vous
    ? `Pour relier nos téléphones sur Mémédoc, ouvrez l’app, allez dans Réglages, « ${NOM_SYNCHRO} », « J’ai un code », et tapez ${afficherCode(code)}. Ou ouvrez ce lien sur votre téléphone : ${lien}`
    : `Pour relier nos téléphones sur Mémédoc, ouvre l’app, va dans Réglages, « ${NOM_SYNCHRO} », « J’ai un code », et tape ${afficherCode(code)}. Ou ouvre ce lien sur ton téléphone : ${lien}`;
}
