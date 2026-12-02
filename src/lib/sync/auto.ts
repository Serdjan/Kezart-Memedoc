import { liveQuery } from "dexie";
import { db } from "../db";
import type { Pair } from "../modele";
import { prevenirProche } from "../rappels/client";
import { ErreurSync, synchroniser, type EtapeSync, type ResultatSync } from "./pair";

/**
 * Synchronisation automatique : tant que l'app est à l'écran, chaque lien attend son proche dans
 * le relais. Dès que les deux apps sont ouvertes en même temps, les téléphones se mettent à jour
 * tout seuls, sans bouton. Rien n'est gardé sur le relais : sans les deux apps ouvertes, rien ne passe.
 */

/** Après une synchro réussie, une minute avant la suivante (sauf demande ou retour à l’écran) : les nouveautés passent vite sans échanges incessants. */
const PAUSE_APRES_SUCCES_MS = 60_000;
/** Après une erreur de réseau, on réessaie un peu plus tard. */
const PAUSE_APRES_ERREUR_MS = 30_000;

export type EtatLien = { etape: EtapeSync | "pause" | "hors-ecran" | "erreur" };

const etats = new Map<string, EtatLien>();
const abonnes = new Set<() => void>();
const prevenir = () => abonnes.forEach((f) => f());
function changer(id: string, e: EtatLien) {
  etats.set(id, e);
  prevenir();
}

/** Pour `useSyncExternalStore` : l'état d'un lien (en attente, échange en cours…). */
export const etatsLiens = {
  abonner(f: () => void) {
    abonnes.add(f);
    return () => abonnes.delete(f);
  },
  lire: (id: string): EtatLien | undefined => etats.get(id),
};

interface Boucle {
  arreter: () => void;
  /** Coupe la pause en cours : la boucle repart aussitôt. */
  reveiller: () => void;
  /** Abandonne l'attente en cours (app cachée) : la connexion au relais se ferme. */
  suspendre: () => void;
}
const boucles = new Map<string, Boucle>();

const visible = () => typeof document === "undefined" || document.visibilityState === "visible";

function boucle(pair: Pair, onReussite: (r: ResultatSync, pair: Pair) => void): Boucle {
  let actif = true;
  let tentative: AbortController | null = null;
  let pause: (() => void) | null = null;
  const attendre = (ms: number) =>
    new Promise<void>((ok) => {
      const t = setTimeout(fin, ms);
      function fin() {
        clearTimeout(t);
        pause = null;
        ok();
      }
      pause = fin;
    });

  void (async () => {
    while (actif) {
      if (!visible()) {
        changer(pair.id, { etape: "hors-ecran" });
        await attendre(PAUSE_APRES_ERREUR_MS);
        continue;
      }
      tentative = new AbortController();
      try {
        const r = await synchroniser(pair.code, { onEtape: (etape) => changer(pair.id, { etape }), signal: tentative.signal });
        changer(pair.id, { etape: "pause" });
        onReussite(r, pair);
        await attendre(PAUSE_APRES_SUCCES_MS);
      } catch (e) {
        if (!actif) break;
        // Personne en face : le relais a fermé la salle, on en rouvre une aussitôt.
        if (e instanceof ErreurSync && e.raison === "delai") continue;
        // Salle encore occupée par l'échange qui vient de finir (invitation) : on réessaie sans alarmer.
        if (e instanceof ErreurSync && e.raison === "plein") {
          changer(pair.id, { etape: "attente" });
          await attendre(5_000);
          continue;
        }
        if (tentative.signal.aborted) continue;
        changer(pair.id, { etape: "erreur" });
        await attendre(PAUSE_APRES_ERREUR_MS);
      }
    }
  })();

  return {
    arreter() {
      actif = false;
      tentative?.abort();
      pause?.();
      etats.delete(pair.id);
      prevenir();
    },
    reveiller() {
      pause?.();
    },
    suspendre() {
      tentative?.abort();
    },
  };
}

/** Relance tout de suite la synchro d'un lien (bouton « Synchroniser maintenant », retour à l'écran). */
export function synchroniserMaintenant(id?: string) {
  for (const [cle, b] of boucles) if (!id || cle === id) b.reveiller();
}

/** « Synchroniser » : relance la synchro de ce lien et prévient l'autre téléphone par une notification. */
export function synchroniserAvec(pair: Pick<Pair, "id" | "reveilAutre">) {
  synchroniserMaintenant(pair.id);
  void prevenirProche(pair.reveilAutre);
}

/** Démarre la synchro automatique de tous les liens. Renvoie la fonction qui l'arrête. */
export function demarrerSynchroAuto(onReussite: (r: ResultatSync, pair: Pair) => void): () => void {
  const abonnement = liveQuery(() => db.pairs.toArray()).subscribe((pairs) => {
    const ids = new Set(pairs.map((p) => p.id));
    for (const [id, b] of boucles)
      if (!ids.has(id)) {
        b.arreter();
        boucles.delete(id);
      }
    for (const p of pairs) if (!boucles.has(p.id)) boucles.set(p.id, boucle(p, onReussite));
  });
  // Retour à l'écran : on n'attend pas la fin de la pause. App cachée : on quitte le relais.
  const auRetour = () => {
    for (const b of boucles.values()) {
      if (visible()) b.reveiller();
      else b.suspendre();
    }
  };
  document.addEventListener("visibilitychange", auRetour);
  return () => {
    abonnement.unsubscribe();
    document.removeEventListener("visibilitychange", auRetour);
    for (const b of boucles.values()) b.arreter();
    boucles.clear();
  };
}
