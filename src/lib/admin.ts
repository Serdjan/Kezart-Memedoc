import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { RELAIS_URL } from "./config";
import type { Stats } from "./statistiques";

/**
 * Connexion à la page des statistiques, par passkey (SimpleWebAuthn). Le jeton de session vit
 * dans l'onglet (sessionStorage) : il disparaît quand on ferme l'onglet, et au bout de 8 heures.
 */
const CLE_SESSION = "memedoc.admin";

export class ErreurAdmin extends Error {
  constructor(public statut: number) {
    super(`Erreur ${statut}`);
  }
}

export function jetonEnregistre(): string | null {
  try {
    return sessionStorage.getItem(CLE_SESSION);
  } catch {
    return null;
  }
}
function garderJeton(j: string | null) {
  try {
    if (j) sessionStorage.setItem(CLE_SESSION, j);
    else sessionStorage.removeItem(CLE_SESSION);
  } catch {
    /* onglet privé : la session ne survivra pas au rechargement */
  }
}

async function appel<T>(chemin: string, { methode = "GET", corps, jeton }: { methode?: string; corps?: unknown; jeton?: string | null } = {}): Promise<T> {
  const r = await fetch(`${RELAIS_URL}${chemin}`, {
    method: methode,
    headers: { ...(corps !== undefined && { "content-type": "application/json" }), ...(jeton && { authorization: `Bearer ${jeton}` }) },
    body: corps === undefined ? undefined : JSON.stringify(corps),
  });
  if (!r.ok) throw new ErreurAdmin(r.status);
  return (r.status === 204 ? undefined : await r.json()) as T;
}

export const lireEtat = () => appel<{ inscriptionOuverte: boolean }>("/v1/admin/etat");

/** Première passkey (avec le code du journal du relais), ou passkey de plus (déjà connecté). */
export async function creerPasskey({ code, nom, jeton }: { code?: string; nom: string; jeton?: string | null }): Promise<string | null> {
  const optionsJSON = await appel<Parameters<typeof startRegistration>[0]["optionsJSON"]>("/v1/admin/inscription/options", { methode: "POST", corps: { code }, jeton });
  const reponse = await startRegistration({ optionsJSON });
  const r = await appel<{ jeton?: string }>("/v1/admin/inscription/verification", { methode: "POST", corps: { code, nom, reponse }, jeton });
  if (r.jeton) garderJeton(r.jeton);
  return r.jeton ?? jeton ?? null;
}

export async function seConnecter(): Promise<string> {
  const optionsJSON = await appel<Parameters<typeof startAuthentication>[0]["optionsJSON"]>("/v1/admin/connexion/options", { methode: "POST", corps: {} });
  const reponse = await startAuthentication({ optionsJSON });
  const { jeton } = await appel<{ jeton: string }>("/v1/admin/connexion/verification", { methode: "POST", corps: { reponse } });
  garderJeton(jeton);
  return jeton;
}

export async function seDeconnecter(jeton: string): Promise<void> {
  garderJeton(null);
  await appel("/v1/admin/deconnexion", { methode: "POST", corps: {}, jeton }).catch(() => undefined);
}

export function oublierSession() {
  garderJeton(null);
}

export const lireStats = (jeton: string) => appel<Stats>("/v1/admin/stats", { jeton });

export interface Passkey {
  id: string;
  nom: string;
  creeeLe: number;
}
export const lirePasskeys = (jeton: string) => appel<Passkey[]>("/v1/admin/cles", { jeton });
export const supprimerPasskey = (jeton: string, id: string) => appel<void>(`/v1/admin/cles/${encodeURIComponent(id)}`, { methode: "DELETE", jeton });

/** Message à montrer quand une étape échoue, sans jargon. */
export function messageErreur(e: unknown): string {
  if (e instanceof ErreurAdmin) {
    if (e.statut === 403) return "Ce code ne marche pas. Il est écrit dans le journal du serveur de rappels, et change au bout d’une heure ou de cinq essais.";
    if (e.statut === 401) return "Cette passkey n’est pas reconnue, ou la session a expiré. Reconnecte-toi.";
    if (e.statut === 429) return "Trop d’essais d’un coup. Attends une minute.";
    return "Le serveur a refusé la demande. Réessaie dans un instant.";
  }
  if (e instanceof Error && e.name === "NotAllowedError") return "La passkey a été annulée, ou le délai est passé.";
  if (e instanceof Error && e.name === "InvalidStateError") return "Cette passkey est déjà enregistrée.";
  return "Le serveur de rappels ne répond pas. Vérifie la connexion.";
}
