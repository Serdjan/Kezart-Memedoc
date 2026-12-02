"use client";

import type { EtatMedicament, Instant, Medicament } from "@/lib/calcul/types";
import { heureEtJour } from "@/lib/format";
import { estLibre, type MedicamentLocal } from "@/lib/modele";
import { MOTS, PERSO_PAR_DEFAUT, phraseAccueil, procheDe, salut, type Perso } from "@/lib/personnalisation";
import { motion, useReducedMotion, type MotionProps, type Transition } from "motion/react";
import { NETTE } from "./Etapes";

export type Humeur = "joyeuse" | "clin-doeil" | "patience" | "fiere";

/** Courbe ease-in-out forte, pour un mouvement qui reste à l’écran. */
const BALANCE = [0.77, 0, 0.175, 1] as const;
const FONDU: Transition = { duration: 0.2, ease: "easeOut" };

/**
 * Mémé Mémédoc et sa bulle. Elle ne fait que reformuler ce que montrent les cartes :
 * jamais de conseil, jamais d’information qui n’y serait pas.
 * Mouvement : apparition, deux balancements (ou deux petits sauts quand une prise est notée), puis calme.
 * Pas de boucle infinie. Mouvement réduit : un simple fondu.
 */
export function Mascotte({ humeur, children, taille = 76 }: { humeur: Humeur; children?: React.ReactNode; taille?: number }) {
  const reduit = useReducedMotion();
  const fiere = humeur === "fiere";
  const visage: MotionProps = reduit
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: FONDU }
    : {
        initial: { opacity: 0, scale: 0.92, rotate: -6, y: 0 },
        animate: fiere
          ? { opacity: 1, scale: [0.92, 1, 1.04, 0.98, 1, 1.04, 0.98, 1], rotate: 0, y: [0, 0, -10, 0, 0, -10, 0, 0] }
          : { opacity: 1, scale: 1, rotate: [-6, 0, -3, 3, 0], y: 0 },
        transition: fiere
          ? { opacity: { duration: 0.28, ease: NETTE }, rotate: { duration: 0.28, ease: NETTE }, default: { duration: 1.45, ease: NETTE, times: [0, 0.17, 0.34, 0.46, 0.59, 0.75, 0.88, 1] } }
          : { opacity: { duration: 0.28, ease: NETTE }, scale: { duration: 0.28, ease: NETTE }, rotate: { duration: 2.7, ease: BALANCE, times: [0, 0.104, 0.326, 0.77, 1] } },
      };
  const bulle: MotionProps = reduit
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: FONDU }
    : { initial: { opacity: 0, x: -8 }, animate: { opacity: 1, x: 0 }, transition: { duration: 0.24, ease: NETTE, delay: 0.08 } };

  return (
    <div className="app-mascotte grid grid-cols-[auto_1fr] items-end gap-2.5">
      <motion.img
        key={humeur}
        src={`/mascotte/${humeur}.webp`}
        alt=""
        width={taille}
        height={taille}
        className="app-visage block origin-[50%_90%]"
        {...visage}
      />
      {children && (
        <motion.p
          key={`b-${humeur}`}
          className="app-bulle relative mb-1.5 ml-2 min-w-0 rounded-[18px_18px_18px_0] bg-ok-fond px-3.5 py-2.5 text-base leading-[1.4] text-texte"
          role="status"
          aria-live="polite"
          {...bulle}
        >
          {children}
        </motion.p>
      )}
    </div>
  );
}

/**
 * Choisit l'humeur et la phrase de Mémé à partir des mêmes états que les cartes.
 * Garde-fou : elle dit qu'une prise est POSSIBLE, jamais qu'il faut la prendre.
 */
export function messageMascotte(
  toutes: readonly { medicament: Medicament; etat: EtatMedicament }[],
  maintenant: Instant,
  fuseau: string,
  vientDeNoter: boolean,
  perso: Perso = PERSO_PAR_DEFAUT,
  /** Faux sur le téléphone d'un mineur : ses médicaments viennent de son parent (décision 38). */
  ajoutPossible = true,
): { humeur: Humeur; texte: string } {
  const v = (tu: string, vous: string) => (perso.vous ? vous : tu);
  let cartes = toutes;
  const mots = MOTS[perso.vocabulaire];
  const proche = procheDe(perso);
  if (vientDeNoter) return { humeur: "fiere", texte: v("C’est noté. Je garde l’heure pour toi.", "C’est noté. Je garde l’heure pour vous.") };
  if (cartes.length === 0)
    return {
      humeur: "joyeuse",
      texte: `${salut(perso)} ${phraseAccueil(perso)} ${
        !ajoutPossible
          ? v(
              `Ils arrivent du téléphone de ton parent, et je te rappellerai ce que disent leurs réglages.`,
              `Ils arrivent du téléphone de votre parent, et je vous rappellerai ce que disent leurs réglages.`,
            )
          : proche
          ? v(
              `Ajoute ses ${mots}, et je te rappellerai ce que disent leurs réglages.`,
              `Ajoutez ses ${mots}, et je vous rappellerai ce que disent leurs réglages.`,
            )
          : v(
              `Ajoute tes ${mots}, et je te rappellerai ce que disent tes réglages.`,
              `Ajoutez vos ${mots}, et je vous rappellerai ce que disent vos réglages.`,
            )
      }`,
    };
  // Les rappels libres ne sont jamais « possibles » : Mémé rappelle seulement l'heure réglée.
  const rappels = cartes.filter((c) => estLibre(c.medicament as MedicamentLocal));
  cartes = cartes.filter((c) => !estLibre(c.medicament as MedicamentLocal));
  const possibles = cartes.filter((c) => c.etat.possibleMaintenant);
  const [seule] = possibles;
  if (seule && possibles.length === 1)
    return {
      humeur: "clin-doeil",
      texte: proche
        ? `${seule.medicament.nom} est possible pour ${proche} d’après les réglages, en cas de besoin.`
        : v(
            `${seule.medicament.nom} est possible d’après tes réglages, si tu en as besoin.`,
            `${seule.medicament.nom} est possible d’après vos réglages, si vous en avez besoin.`,
          ),
    };
  if (possibles.length > 1)
    return {
      humeur: "clin-doeil",
      texte: proche
        ? `${possibles.length} des ${mots} de ${proche} sont possibles d’après les réglages, en cas de besoin.`
        : v(
            `${possibles.length} de tes ${mots} sont possibles d’après tes réglages, si tu en as besoin.`,
            `${possibles.length} de vos ${mots} sont possibles d’après vos réglages, si vous en avez besoin.`,
          ),
    };
  const rappelDu = rappels.find(
    (c) => c.medicament.intervalleMinH > 0 && (c.medicament as MedicamentLocal).modeNotification === "quand_possible" && c.etat.derniere !== null && c.etat.possibleMaintenant,
  );
  if (rappelDu)
    return {
      humeur: "clin-doeil",
      texte: proche
        ? v(
            `${rappelDu.medicament.nom} : c’est l’heure que tu as réglée pour ${proche}.`,
            `${rappelDu.medicament.nom} : c’est l’heure que vous avez réglée pour ${proche}.`,
          )
        : v(`${rappelDu.medicament.nom} : c’est l’heure que tu as réglée.`, `${rappelDu.medicament.nom} : c’est l’heure que vous avez réglée.`),
    };
  const suivante = cartes.find((c) => c.etat.prochaine !== null);
  if (suivante?.etat.prochaine)
    return {
      humeur: "patience",
      texte: `Pas encore. Prochaine prise selon les réglages : ${suivante.medicament.nom}, ${heureEtJour(suivante.etat.prochaine, maintenant, fuseau)}.`,
    };
  if (!cartes.length) return { humeur: "joyeuse", texte: v("Je garde l’œil sur tes rappels.", "Je garde l’œil sur vos rappels.") };
  return { humeur: "joyeuse", texte: "Rien de possible pour l’instant, d’après les réglages." };
}
