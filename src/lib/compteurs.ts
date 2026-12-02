import { RELAIS_URL } from "./config";
import { ecrireReglages, lireReglages } from "./db";

/**
 * Compteurs d'usage anonymes : combien d'installations, combien d'appareils ouvrent l'app
 * chaque jour, chaque semaine, chaque mois. L'app envoie au relais au plus un signal par jour,
 * fait seulement de « vrai » ou rien (`{ jour: true, semaine: true }`) : aucun identifiant,
 * aucun médicament, aucune heure de prise. Le relais n'en garde que des totaux par jour.
 * La personne peut l'arrêter par un bouton du texte de confidentialité, dans Réglages (`mesureAnonyme`).
 */

/** Ce que cet appareil a déjà signalé : la dernière journée, semaine et mois comptés. */
export interface EtatCompteurs {
  installation: boolean;
  jour: string | null;
  semaine: string | null;
  mois: string | null;
}

export type Signal = Partial<Record<"installation" | "jour" | "semaine" | "mois", true>>;

export const ETAT_COMPTEURS_VIDE: EtatCompteurs = { installation: false, jour: null, semaine: null, mois: null };

const deux = (n: number) => String(n).padStart(2, "0");

/** Jour, semaine ISO et mois de la date, dans le fuseau du téléphone. */
export function periodes(d: Date): { jour: string; semaine: string; mois: string } {
  const jour = `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}`;
  // Semaine ISO : celle qui contient le jeudi.
  const jeudi = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  jeudi.setUTCDate(jeudi.getUTCDate() + 4 - (jeudi.getUTCDay() || 7));
  const debutAnnee = Date.UTC(jeudi.getUTCFullYear(), 0, 1);
  const numero = Math.ceil(((jeudi.getTime() - debutAnnee) / 86_400_000 + 1) / 7);
  const semaine = `${jeudi.getUTCFullYear()}-S${deux(numero)}`;
  return { jour, semaine, mois: jour.slice(0, 7) };
}

/** Ce qu'il reste à signaler, et l'état à garder une fois le signal parti. */
export function signauxDus(etat: EtatCompteurs, d: Date, installation = false): { signal: Signal; etat: EtatCompteurs } {
  const p = periodes(d);
  const signal: Signal = {};
  if (installation && !etat.installation) signal.installation = true;
  if (etat.jour !== p.jour) signal.jour = true;
  if (etat.semaine !== p.semaine) signal.semaine = true;
  if (etat.mois !== p.mois) signal.mois = true;
  return { signal, etat: { installation: etat.installation || installation, ...p } };
}

let enCours: Promise<void> | null = null;

/**
 * Signale l'ouverture de l'app (et l'installation, à l'activation des notifications).
 * Ne fait rien si la personne a arrêté la mesure, hors ligne, ou sans relais.
 */
export function signalerUsage({ installation = false } = {}): Promise<void> {
  const suite = (enCours ?? Promise.resolve()).then(() => envoyer(installation));
  enCours = suite.finally(() => {
    if (enCours === suite) enCours = null;
  });
  return suite;
}

async function envoyer(installation: boolean): Promise<void> {
  if (!RELAIS_URL) return;
  const reglages = await lireReglages();
  if (!reglages.mesureAnonyme) return;
  const { signal, etat } = signauxDus(reglages.compteurs, new Date(), installation);
  if (!Object.keys(signal).length) return;
  try {
    const r = await fetch(`${RELAIS_URL}/v1/compteurs`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(signal),
      keepalive: true,
    });
    if (r.ok) await ecrireReglages({ compteurs: etat });
  } catch {
    // Hors ligne : on réessaiera à la prochaine ouverture.
  }
}
