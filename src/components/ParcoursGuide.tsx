"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "motion/react";
import { ecrireReglages } from "@/lib/db";
import { Etape, Progression } from "./Etapes";
import { Mascotte } from "./Mascotte";
import { useTon } from "./Ton";

/**
 * L'ajout pas à pas d'un médicament ou d'un rappel (décisions 46 et 78) : une question de Mémé par
 * écran, Retour à chaque étape, un récapitulatif où chaque ligne se modifie, et « Tout remplir d'un
 * coup » pour passer à la fiche complète. Les deux éditeurs le partagent : même allure, même mouvement.
 */

/** L'étape en cours, le sens du mouvement, et le titre de l'étape qui reçoit le focus à chaque changement. */
export function useParcours<E extends string>(etapes: readonly E[]) {
  const [{ etape, sens }, setPosition] = useState<{ etape: E; sens: 1 | -1 }>({ etape: etapes[0]!, sens: 1 });
  const numero = etapes.indexOf(etape);
  const titreRef = useRef<HTMLHeadingElement>(null);
  const premiere = useRef(true);
  useEffect(() => {
    if (premiere.current) return void (premiere.current = false);
    titreRef.current?.focus();
  }, [etape]);
  return {
    etape,
    sens,
    numero,
    total: etapes.length,
    titreRef,
    aller: (cible: E) => setPosition({ etape: cible, sens: etapes.indexOf(cible) >= numero ? 1 : -1 }),
    suivante: etapes[numero + 1],
    precedente: etapes[numero - 1],
  };
}

/**
 * Le pas à pas d'un ajout, ou la fiche complète : `depart` dit lequel s'ouvre. Changer d'étape ou de mode
 * efface l'erreur affichée, et le mode choisi est retenu pour le prochain ajout.
 */
export function useAjoutGuide<E extends string>(etapes: readonly E[], depart: boolean, effacerErreur: () => void) {
  const [guide, setGuide] = useState(depart);
  const parcours = useParcours(etapes);
  return {
    ...parcours,
    guide,
    aller: (cible: E) => {
      effacerErreur();
      parcours.aller(cible);
    },
    /** Passer du pas à pas à la fiche complète, ou l'inverse : les réponses restent, et le choix est retenu. */
    basculer: (pas: boolean) => {
      effacerErreur();
      setGuide(pas);
      retenirModeAjout(pas);
    },
  };
}

/** La première question d'un rappel, à l'ajout comme au premier rappel de la mise en route. */
export function questionOublier(v: (tu: string, vous: string) => string, proche: string): string {
  return proche ? `Qu’est-ce que ${proche} ne doit plus oublier\u00a0?` : v("Qu’est-ce que tu ne veux plus oublier\u00a0?", "Qu’est-ce que vous ne voulez plus oublier\u00a0?");
}

/** Mémé pose la question de l'étape ; en ton sobre, la question reste seule. */
export function Question({ titre, mot, sobre, titreRef }: { titre: string; mot?: string; sobre: boolean; titreRef: React.Ref<HTMLHeadingElement> }) {
  return (
    <>
      {mot && !sobre && <Mascotte humeur="joyeuse" taille={72}>{mot}</Mascotte>}
      <h2 className="m-0 text-balance leading-[1.2]" tabIndex={-1} ref={titreRef}>{titre}</h2>
    </>
  );
}

/** Le récapitulatif : chaque réponse sur sa ligne, avec « Modifier » qui ramène à son étape. */
export function Recapitulatif<E extends string>({ libelle, lignes, modifier }: { libelle: string; lignes: { etape: E; libelle: string; valeur: string }[]; modifier: (e: E) => void }) {
  return (
    <ul className="app-recap" aria-label={libelle}>
      {lignes.map((r) => (
        <li key={r.etape} className="justify-between">
          <span className="min-w-0">
            <span className="block text-[0.9rem] font-normal text-discret">{r.libelle}</span>
            {r.valeur}
          </span>
          <button type="button" className="app-discret min-h-11 font-normal" onClick={() => modifier(r.etape)} aria-label={`Modifier : ${r.libelle}`}>Modifier</button>
        </li>
      ))}
    </ul>
  );
}

/** L'app retient la façon d'ajouter choisie en dernier : pas à pas, ou la fiche complète. */
export function retenirModeAjout(guide: boolean) {
  void ecrireReglages({ ajoutGuide: guide });
}

/** Sous la fiche complète d'un ajout : revenir au pas à pas. */
export function LienPasAPas({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="app-lien-bouton" onClick={onClick}>Remplir pas à pas</button>
  );
}

interface PropsFormulaire<E extends string> {
  /** Ce qu'on ajoute : il donne le titre, la partie et le libellé de la progression. */
  objet: "médicament" | "rappel";
  /** Le parcours de l'éditeur (`useAjoutGuide`), dont la dernière étape est le récapitulatif. */
  parcours: ReturnType<typeof useAjoutGuide<E | "recap">>;
  /** La question et ses champs. */
  children: React.ReactNode;
  /** Le message d'erreur de l'étape, s'il y en a un. */
  erreur: React.ReactNode;
  onSuivant: () => void;
  onEnregistrer: () => void;
  /** À la première étape, le bouton secondaire devient « Annuler ». */
  onAnnuler: () => void;
}

/** Le formulaire du pas à pas : progression, étape animée, boutons toujours à la même place. */
export function FormulaireGuide<E extends string>({ objet, parcours, children, erreur, onSuivant, onEnregistrer, onAnnuler }: PropsFormulaire<E>) {
  const { v } = useTon();
  const dernier = parcours.etape === "recap";
  const precedente = parcours.precedente;
  return (
    <>
      <h1>{`Ajouter un ${objet}`}</h1>
      <form
        className="app-carte"
        onSubmit={(e) => {
          e.preventDefault();
          // « Entrée » dans un champ passe à l'étape suivante ; seul le récapitulatif enregistre.
          if (dernier) onEnregistrer();
          else onSuivant();
        }}
      >
        <Progression
          numero={parcours.numero}
          total={parcours.total}
          partie={dernier ? "Dernière étape" : v(`Ton ${objet}`, `Votre ${objet}`)}
          libelle={`Progression de l’ajout du ${objet}`}
        />
        <div className="app-scene-etapes">
          <AnimatePresence mode="popLayout" initial={false} custom={parcours.sens}>
            <Etape key={parcours.etape} sens={parcours.sens}>
              {children}
              {erreur}
              <div className="app-actions-etape mt-3">
                <div className="app-actions">
                  <button type="submit" className={`app-principal ${dernier ? "flex-1" : ""}`}>{dernier ? "Enregistrer" : "Suivant"}</button>
                  {precedente ? (
                    <button type="button" onClick={() => parcours.aller(precedente)}>Retour</button>
                  ) : (
                    <button type="button" onClick={onAnnuler}>Annuler</button>
                  )}
                </div>
                {/* Au récapitulatif, tout est rempli : le lien n'a plus d'objet. */}
                {!dernier && (
                  <button type="button" className="app-lien-bouton" onClick={() => parcours.basculer(false)}>Tout remplir d’un coup</button>
                )}
              </div>
            </Etape>
          </AnimatePresence>
        </div>
      </form>
    </>
  );
}
