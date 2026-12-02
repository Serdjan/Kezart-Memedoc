import { db } from "../db";
import type { Profil } from "../modele";
import { telephoneDeMineur } from "../profils";
import { envoyerJeton, replanifier } from "../rappels/client";
import { jeton } from "../rappels/jetons";
import { jetonsQuandFait, MAX_JETONS_RELAIS } from "./prevenirRegles";

/**
 * « Prévenir le parent quand c'est fait » (décision 79, Serdjan, 30/11/2026).
 *
 * Le parent (ou l'aidant) demande, fiche par fiche, à être prévenu : son téléphone crée un jeton
 * aléatoire, le confie au relais avec son abonnement, et le donne au téléphone suivi à la synchro.
 * Quand la personne suivie coche la fiche, son téléphone demande au relais d'envoyer ce jeton ; le
 * téléphone du parent retrouve la fiche dans sa propre base et écrit lui-même le texte. Le relais ne
 * voit que des jetons et une heure, jamais un nom de rappel ou de médicament.
 *
 * Sur le téléphone d'un mineur, la demande de son parent vaut : il le voit écrit sous la fiche.
 * Un adulte suivi l'accepte lui-même, fiche par fiche, décoché au départ.
 */

/** Le parent demande à être prévenu de cette fiche, ou ne le veut plus. Le téléphone suivi l'apprend à la synchro. */
export async function demanderAEtrePrevenu(pairId: string, ficheId: string, oui: boolean): Promise<void> {
  await db.transaction("rw", db.pairs, async () => {
    const p = await db.pairs.get(pairId);
    if (!p) return;
    const prevenirMoi = { ...p.prevenirMoi };
    if (oui) prevenirMoi[ficheId] ??= jeton();
    else delete prevenirMoi[ficheId];
    await db.pairs.put({ ...p, prevenirMoi });
  });
  // Le relais apprend le nouveau jeton (ou l'oublie), puis l'autre téléphone, dès que les deux apps sont ouvertes.
  await replanifier();
  // Chargé à la demande : le service worker, qui envoie les jetons, n'a pas besoin de la synchro.
  void import("./auto").then((m) => m.synchroniserMaintenant(pairId));
}

/** Un adulte suivi accepte, ou non, que ce lien soit prévenu quand il fait cette fiche. */
export async function accepterDePrevenir(pairId: string, ficheId: string, oui: boolean): Promise<void> {
  await db.transaction("rw", db.pairs, async () => {
    const p = await db.pairs.get(pairId);
    if (!p) return;
    const autres = (p.prevenirAccepte ?? []).filter((id) => id !== ficheId);
    await db.pairs.put({ ...p, prevenirAccepte: oui ? [...autres, ficheId] : autres });
  });
}

/**
 * Une fiche vient d'être faite (prise notée, rappel coché) sur ce téléphone : chaque lien qui l'a demandé
 * en reçoit la notification. Hors ligne, le jeton attend le retour du réseau (`envoyerEnAttente`).
 */
export async function prevenirQuandFait(ficheId: string): Promise<void> {
  const [pairs, profils] = await Promise.all([db.pairs.toArray(), db.profils.toArray()]);
  const jetons = jetonsQuandFait(pairs, ficheId, telephoneDeMineur(profils as Profil[]));
  for (const j of jetons) if (!(await envoyerJeton(j))) await mettreEnAttente(j);
}

/** Jetons pas encore partis (hors ligne), gardés dans les réglages de ce téléphone. */
async function mettreEnAttente(j: string): Promise<void> {
  await db.transaction("rw", db.reglages, async () => {
    const ligne = await db.reglages.get("reglages");
    if (!ligne) return;
    const attente = [...new Set([...(ligne.valeur.prevenirEnAttente ?? []), j])].slice(-MAX_JETONS_RELAIS);
    await db.reglages.put({ cle: "reglages", valeur: { ...ligne.valeur, prevenirEnAttente: attente } });
  });
}

/** Au retour du réseau ou à l'ouverture de l'app : les jetons en attente partent. */
export async function envoyerEnAttente(): Promise<void> {
  const ligne = await db.reglages.get("reglages");
  const attente = ligne?.valeur.prevenirEnAttente ?? [];
  if (!attente.length) return;
  const restants: string[] = [];
  for (const j of attente) if (!(await envoyerJeton(j))) restants.push(j);
  await db.transaction("rw", db.reglages, async () => {
    const l = await db.reglages.get("reglages");
    if (l) await db.reglages.put({ cle: "reglages", valeur: { ...l.valeur, prevenirEnAttente: restants } });
  });
}
