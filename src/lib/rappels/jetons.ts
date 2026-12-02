import type { Rappel } from "../modele";

/** Jeton de 16 octets aléatoires, en base64url. Il ne contient aucune information. */
export function jeton(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(16)));
}

function base64url(octets: Uint8Array): string {
  return btoa(String.fromCharCode(...octets)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Jeton d'un rappel : le même rappel (même fiche, même type, même heure) garde le même jeton d'un
 * recalcul à l'autre, même quand l'app et le service worker recalculent en même temps. Sans ça, le
 * relais pouvait garder un jeton que le téléphone venait d'oublier, et la notification arrivait vide.
 * Le relais ne voit qu'une empreinte : sans le secret, qui reste sur le téléphone, il n'en tire rien.
 */
export async function jetonDuRappel(secret: string, r: Omit<Rappel, "jeton">): Promise<string> {
  const texte = [secret, r.type, r.medicamentId, (r.groupe ?? []).join(","), r.envoyerA].join("|");
  return base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texte))).slice(0, 16));
}
