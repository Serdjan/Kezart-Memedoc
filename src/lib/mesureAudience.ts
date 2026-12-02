/**
 * Réglages de la mesure d'audience des pages publiques (Umami), selon les critères de la CNIL
 * pour se passer de consentement : adresse sans paramètres, provenance réduite au domaine,
 * pas de taille d'écran, et un refus gardé dans le navigateur.
 */

/** Clé lue par le script Umami : quand elle vaut « 1 », il n'envoie plus rien. */
export const CLE_REFUS = "umami.disabled";

type Envoi = Record<string, unknown>;

/** Appelé par Umami avant chaque envoi (attribut data-before-send). */
export function nettoyerEnvoi(type: string, payload: Envoi): Envoi | false {
  if (type === "error") return false;
  const p: Envoi = { ...payload };
  // Jamais de paramètre ni de fragment : « ?carte= » ou une invitation à synchroniser (#rejoindre=…) ne doivent pas partir.
  if (typeof p.url === "string") p.url = p.url.split(/[?#]/)[0];
  if (typeof p.referrer === "string" && p.referrer) {
    try {
      p.referrer = `${new URL(p.referrer).origin}/`;
    } catch {
      p.referrer = "";
    }
  }
  delete p.screen;
  return p;
}

export function refusMesure(): boolean {
  try {
    return localStorage.getItem(CLE_REFUS) === "1";
  } catch {
    return false;
  }
}

export function choisirRefus(refus: boolean): void {
  try {
    if (refus) localStorage.setItem(CLE_REFUS, "1");
    else localStorage.removeItem(CLE_REFUS);
  } catch {
    /* stockage bloqué : le navigateur ne garde pas le choix */
  }
  window.dispatchEvent(new Event("memedoc-mesure"));
}

export function sAbonnerRefus(f: () => void): () => void {
  window.addEventListener("memedoc-mesure", f);
  window.addEventListener("storage", f);
  return () => {
    window.removeEventListener("memedoc-mesure", f);
    window.removeEventListener("storage", f);
  };
}
