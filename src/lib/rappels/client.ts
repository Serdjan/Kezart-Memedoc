import { signalerUsage } from "../compteurs";
import { RELAIS_URL } from "../config";
import { db, fuseauLocal, lireReglages, plafondsDuTelephone } from "../db";
import type { Rappel } from "../modele";
import { estimerProchaines, reglesDepuisJours } from "../cycles";
import { profilDesJours } from "../joursCycle";
import { jeton, jetonDuRappel } from "./jetons";
import { planifierRappels } from "./planifier";
import { jetonsDuRelais } from "../sync/prevenirRegles";

async function abonnementActuel(): Promise<PushSubscription | null> {
  if (typeof self === "undefined" || !("registration" in self || "serviceWorker" in navigator)) return null;
  const reg: ServiceWorkerRegistration | undefined =
    "registration" in self ? (self as unknown as ServiceWorkerGlobalScope).registration : await navigator.serviceWorker.ready;
  return (await reg?.pushManager.getSubscription()) ?? null;
}

async function secretDesRappels(): Promise<string> {
  return db.transaction("rw", db.reglages, async () => {
    const r = await lireReglages();
    if (r.secretRappels) return r.secretRappels;
    const secret = jeton();
    await db.reglages.put({ cle: "reglages", valeur: { ...r, secretRappels: secret } });
    return secret;
  });
}

let enCours: Promise<void> | null = null;
let encore = false;

/**
 * Recalcule les rappels et les confie au relais. Appelée après chaque prise,
 * suppression ou réglage, depuis la page comme depuis le service worker.
 * Les appels rapprochés sont regroupés.
 */
export function replanifier(): Promise<void> {
  if (enCours) {
    encore = true;
    return enCours;
  }
  enCours = (async () => {
    try {
      do {
        encore = false;
        await replanifierUneFois();
      } while (encore);
    } finally {
      enCours = null;
    }
  })();
  return enCours;
}

async function replanifierUneFois(): Promise<void> {
  const maintenant = Date.now();
  const [medicaments, prises, reglages, reports, jours] = await Promise.all([
    db.medicaments.toArray(),
    db.prises.toArray(),
    lireReglages(),
    db.reports.toArray(),
    db.jours.toArray(),
  ]);
  const joursSuivis = jours.filter((j) => j.profilId === profilDesJours(reglages));
  const estimation = estimerProchaines(reglesDepuisJours(joursSuivis));
  // Les reports passés ne servent plus.
  await db.reports.where("id").anyOf(reports.filter((r) => r.a <= maintenant).map((r) => r.id!)).delete();

  // Sur le téléphone d'un proche, on ne reçoit les rappels que s'il les a activés lui aussi.
  const plan = reglages.notificationsActives
    ? planifierRappels({
        medicaments,
        prises,
        plafonds: await plafondsDuTelephone(reglages),
        silence: reglages.silence,
        relanceMinutes: reglages.relanceMinutes,
        reports,
        fuseau: fuseauLocal(),
        debutJournee: reglages.debutJournee,
        maintenant,
        prochainesRegles: reglages.suivis.cycles && reglages.rappelCycle && estimation.ok ? estimation.debut : null,
      })
    : [];
  const secret = await secretDesRappels();
  const rappels: Rappel[] = await Promise.all(plan.map(async (r) => ({ ...r, jeton: await jetonDuRappel(secret, r) })));
  await db.transaction("rw", db.rappels, async () => {
    await db.rappels.clear();
    await db.rappels.bulkPut(rappels);
  });
  // Un jeton de réveil par téléphone lié, et un par fiche suivie (décision 79) : l'autre téléphone
  // peut demander au relais de prévenir celui-ci.
  const reveils = jetonsDuRelais(await db.pairs.toArray());
  await envoyerAuRelais(reglages.appareilId, rappels, reveils);
}

async function envoyerAuRelais(appareilId: string, rappels: Rappel[], reveils: string[]): Promise<void> {
  if (!RELAIS_URL) return;
  const abonnement = await abonnementActuel();
  if (!abonnement && rappels.length) return;
  if (!abonnement) reveils = [];
  try {
    await fetch(`${RELAIS_URL}/v1/rappels`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      // Seuls l'abonnement, les heures et des jetons opaques partent : jamais un nom de médicament.
      body: JSON.stringify({
        appareil: appareilId,
        abonnement: abonnement?.toJSON() ?? null,
        rappels: rappels.map((r) => ({ id: r.jeton, envoyerA: r.envoyerA })),
        reveils,
      }),
      keepalive: true,
    });
  } catch {
    // Hors ligne : on réessaiera au prochain recalcul (retour du réseau, ouverture de l'app).
  }
}

function cleVapid(base64: string): Uint8Array {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4);
  const b = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

export type ResultatActivation = "ok" | "refuse" | "non-supporte" | "pas-installee" | "relais-absent" | "erreur";

/** À appeler uniquement depuis un clic de l'utilisateur (exigence d'iOS). */
export async function activerNotifications(): Promise<ResultatActivation> {
  if (!RELAIS_URL) return "relais-absent";
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const installee = window.matchMedia("(display-mode: standalone)").matches;
    return ios && !installee ? "pas-installee" : "non-supporte";
  }
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "refuse";
  try {
    const { cle } = (await (await fetch(`${RELAIS_URL}/v1/vapid`)).json()) as { cle: string };
    const reg = await navigator.serviceWorker.ready;
    const ancien = await reg.pushManager.getSubscription();
    if (!ancien) await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cleVapid(cle) as BufferSource });
    await db.transaction("rw", db.reglages, async () => {
      const r = await lireReglages();
      await db.reglages.put({ cle: "reglages", valeur: { ...r, notificationsActives: true } });
    });
    await replanifier();
    void signalerUsage({ installation: true });
    return "ok";
  } catch {
    return "erreur";
  }
}

export async function desactiverNotifications(): Promise<void> {
  const r = await lireReglages();
  await db.reglages.put({ cle: "reglages", valeur: { ...r, notificationsActives: false } });
  await replanifier();
  try {
    const reg = await navigator.serviceWorker.ready;
    await (await reg.pushManager.getSubscription())?.unsubscribe();
    if (RELAIS_URL) await fetch(`${RELAIS_URL}/v1/appareils/${r.appareilId}`, { method: "DELETE" });
  } catch {
    /* rien */
  }
}

/**
 * Demande au relais de prévenir le téléphone lié (« Papa veut se synchroniser »). Seul le jeton part :
 * le téléphone prévenu écrit lui-même le texte. Sans effet si l'autre n'a pas activé les notifications.
 */
export async function prevenirProche(reveilAutre: string | undefined): Promise<void> {
  // Hors ligne : la synchro se fera à la prochaine ouverture des deux apps.
  if (reveilAutre) await envoyerJeton(reveilAutre);
}

/** Demande au relais d'envoyer ce jeton au téléphone qui l'a confié. Faux si le relais n'a pas été joint. */
export async function envoyerJeton(id: string): Promise<boolean> {
  if (!RELAIS_URL) return true;
  try {
    const r = await fetch(`${RELAIS_URL}/v1/reveil`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
    return r.status < 500 && r.status !== 429;
  } catch {
    return false;
  }
}
