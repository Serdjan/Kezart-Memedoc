"use client";

import { Check } from "lucide-react";
import {
  motion,
  useIsPresent,
  useReducedMotion,
  type Variants,
} from "motion/react";

/**
 * Les briques d'un parcours en étapes, une question par écran : le premier lancement et l'ajout
 * guidé d'un médicament les partagent, pour que les deux se ressemblent et bougent pareil.
 */

/** Courbe ease-out forte, la même que la mascotte. */
export const NETTE = [0.23, 1, 0.32, 1] as const;

/**
 * Changement d'étape : la nouvelle question entre du côté où l'on va (droite pour Suivant, gauche pour Retour)
 * pendant que l'ancienne sort, en même temps (popLayout). Mouvement réduit : un fondu.
 */
const glisse: Variants = {
  entre: (sens: number) => ({ opacity: 0, x: 28 * sens }),
  la: { opacity: 1, x: 0, transition: { duration: 0.26, ease: NETTE } },
  sort: (sens: number) => ({
    opacity: 0,
    x: -28 * sens,
    transition: { duration: 0.16, ease: NETTE },
  }),
};
const fondu: Variants = {
  entre: { opacity: 0 },
  la: { opacity: 1, transition: { duration: 0.2 } },
  sort: { opacity: 0, transition: { duration: 0.12 } },
};

/**
 * Une étape à l'écran, à placer dans `<AnimatePresence mode="popLayout" initial={false} custom={sens}>`.
 * Celle qui sort reste visible le temps du fondu, mais n'est plus ni cliquable ni lue par un lecteur
 * d'écran : on ne peut pas appuyer deux fois sur « Suivant ».
 */
export function Etape({
  sens,
  children,
  ref,
}: {
  sens: 1 | -1;
  children: React.ReactNode;
  ref?: React.Ref<HTMLDivElement>;
}) {
  const present = useIsPresent();
  const reduit = useReducedMotion();
  return (
    <motion.div
      ref={ref}
      className="app-etape grid gap-[18px]"
      custom={sens}
      variants={reduit ? fondu : glisse}
      initial="entre"
      animate="la"
      exit="sort"
      inert={!present}
      aria-hidden={!present || undefined}
    >
      {children}
    </motion.div>
  );
}

/** Barre de progression : la partie en cours, « Étape 2 sur 7 », et la barre qui se remplit. */
export function Progression({
  numero,
  total,
  partie,
  libelle,
}: {
  numero: number;
  total: number;
  partie: string;
  libelle: string;
}) {
  const reduit = useReducedMotion();
  return (
    <div className="app-progression">
      <div className="app-progression-texte">
        <span className="font-bold">{partie}</span>
        <span>
          Étape {numero + 1} sur {total}
        </span>
      </div>
      <div
        className="app-progression-piste"
        role="progressbar"
        aria-label={libelle}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={numero + 1}
      >
        <motion.div
          className="app-progression-barre"
          initial={false}
          animate={{ scaleX: (numero + 1) / total }}
          transition={reduit ? { duration: 0 } : { duration: 0.3, ease: NETTE }}
        />
      </div>
    </div>
  );
}

/** Boutons de choix, un seul ou plusieurs selon `estChoisi`, toujours de la même apparence. */
export function BoutonsChoix<T extends string>({
  estChoisi,
  options,
  choisir,
  colonnes = 1,
}: {
  /** Des choix courts (« Gélules », « Sachets » ; « Aujourd’hui », « Hier ») sur deux ou trois colonnes. */
  colonnes?: 1 | 2 | 3;
  estChoisi: (x: T) => boolean;
  options: { valeur: T; libelle: string }[];
  choisir: (x: T) => void;
}) {
  return (
    <div className={colonnes === 1 ? "app-choix" : `app-choix ${colonnes === 2 ? "grid-cols-2" : "grid-cols-3"}`}>
      {options.map((o) => (
        <button
          key={o.valeur}
          type="button"
          aria-pressed={estChoisi(o.valeur)}
          className={`app-choix-option ${estChoisi(o.valeur) ? "app-choisi" : ""}`}
          onClick={() => choisir(o.valeur)}
        >
          {estChoisi(o.valeur) && (
            <Check
              aria-hidden="true"
              className="app-coche size-5 flex-none text-accent"
              strokeWidth={2.5}
            />
          )}
          {o.libelle}
        </button>
      ))}
    </div>
  );
}
