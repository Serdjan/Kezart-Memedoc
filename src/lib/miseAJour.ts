/**
 * Mises à jour de l'app installée.
 *
 * Le service worker (src/app/sw.ts) prend la main dès qu'une nouvelle version est téléchargée
 * (skipWaiting, clientsClaim), mais la page ouverte garde l'ancien code tant qu'elle n'est pas
 * rechargée. Sur iPhone, une app installée reste ouverte des jours : on cherche donc une version
 * au retour à l'écran, et on propose de recharger dès qu'elle a pris la main.
 */

/** Date de construction, inscrite par next.config.mjs ; vide en développement et dans les tests. */
export const VERSION = process.env.NEXT_PUBLIC_VERSION ?? "";

/** « 29 novembre 2026 à 16:05 », à l'heure du téléphone. */
export function texteVersion(version = VERSION): string {
  const d = new Date(version);
  if (!version || Number.isNaN(d.getTime())) return "version de développement";
  return `${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
}

/** Au plus une recherche de version par quart d'heure quand l'app revient à l'écran. */
const ECART_RECHERCHE_MS = 15 * 60_000;

/** Si la nouvelle version tarde à prendre la main, on recharge quand même : la page prendra la bonne. */
const DELAI_MS = 15_000;

let nouvelle = false;
const abonnes = new Set<() => void>();
let ecoute = false;
let derniereRecherche = 0;

function ecouter() {
  const sw = typeof navigator === "undefined" ? undefined : navigator.serviceWorker;
  if (ecoute || !sw) return;
  ecoute = true;
  // Sans service worker au départ, le premier qui prend la main est l'installation, pas une mise à jour.
  let avait = Boolean(sw.controller);
  sw.addEventListener("controllerchange", () => {
    if (avait) {
      nouvelle = true;
      abonnes.forEach((f) => f());
    }
    avait = true;
  });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || Date.now() - derniereRecherche < ECART_RECHERCHE_MS) return;
    derniereRecherche = Date.now();
    void sw.getRegistration().then((r) => r?.update()).catch(() => undefined);
  });
}

// On écoute dès le chargement du code, avant que l'écran ne s'affiche : une version qui prend la main
// pendant que l'app lit sa base ne passe pas inaperçue.
if (typeof window !== "undefined") ecouter();

/** Pour useSyncExternalStore : vrai quand une nouvelle version a pris la main et attend un rechargement. */
export function sAbonnerNouvelleVersion(f: () => void) {
  ecouter();
  abonnes.add(f);
  return () => void abonnes.delete(f);
}
export const nouvelleVersionPrete = () => nouvelle;

export type ResultatRecherche = "a-jour" | "nouvelle" | "hors-ligne" | "indisponible";

/**
 * Demande au serveur s'il y a une nouvelle version. Si oui, elle s'installe et l'app se recharge
 * dès qu'elle a pris la main (au plus tard après DELAI_MS).
 */
export async function chercherMiseAJour(recharger = () => location.reload()): Promise<ResultatRecherche> {
  ecouter();
  if (!navigator.onLine) return "hors-ligne";
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg) return "indisponible";
  derniereRecherche = Date.now();
  try {
    await reg.update();
  } catch {
    return "hors-ligne";
  }
  const arrive = reg.installing ?? reg.waiting;
  if (!arrive && !nouvelle) return "a-jour";
  if (nouvelle) recharger();
  else {
    navigator.serviceWorker.addEventListener("controllerchange", recharger, { once: true });
    setTimeout(recharger, DELAI_MS);
  }
  return "nouvelle";
}
