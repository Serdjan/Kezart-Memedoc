"use client";

import { Footprints, Pill } from "lucide-react";
import { AnimatePresence } from "motion/react";
import { Etape } from "./Etapes";
import { AjouterMedicament } from "./ImportOrdonnance";
import { ListeLignes } from "./ListeLignes";
import { Question, questionOublier, useParcours } from "./ParcoursGuide";
import { useTon } from "./Ton";

const ETAPES = ["quoi", "medicament"] as const;

interface Props {
  /** Un médicament peut s'ajouter ici (faux sur le téléphone d'un mineur, ou sans suivi des médicaments). */
  medicament: boolean;
  sobre: boolean;
  /** Ouvre l'ajout, pas à pas, d'un médicament (à la main ou après le scan) ou d'un rappel du quotidien. */
  ajouter: (genre: "medicament" | "rappel") => void;
  ordonnance: () => void;
  onAnnuler: () => void;
}

/**
 * Le premier rappel, depuis la mise en route (décision 78) : Mémé demande d'abord ce qu'on ne veut plus
 * oublier, puis, pour un médicament, comment l'ajouter. Chaque choix ouvre l'ajout pas à pas.
 */
export function PremierRappel({ medicament, sobre, ajouter, ordonnance, onAnnuler }: Props) {
  const { v, proche } = useTon();
  const parcours = useParcours(ETAPES);
  const { etape, sens, titreRef } = parcours;

  return (
    <>
      <h1>Ajouter un premier rappel</h1>
      <section className="app-carte" aria-label="Premier rappel">
        <div className="app-scene-etapes">
          <AnimatePresence mode="popLayout" initial={false} custom={sens}>
            <Etape key={etape} sens={sens}>
              {etape === "quoi" ? (
                <>
                  <Question
                    sobre={sobre}
                    titreRef={titreRef}
                    titre={questionOublier(v, proche)}
                    mot={v("Je te pose quelques questions, une à la fois. Tu pourras tout changer ensuite.", "Je vous pose quelques questions, une à la fois. Vous pourrez tout changer ensuite.")}
                  />
                  <ListeLignes
                    libelle="Ce qu’il ne faut plus oublier"
                    lignes={[
                      ...(medicament
                        ? [{ cle: "medicament", icone: Pill, titre: "Un médicament", detail: "Une boîte, une ordonnance", onClick: () => parcours.aller("medicament") }]
                        : []),
                      { cle: "rappel", icone: Footprints, titre: "Un exercice, un geste du quotidien", detail: "Des exercices, une piqûre, un soin, boire de l’eau", onClick: () => ajouter("rappel") },
                    ]}
                  />
                  <div className="app-actions">
                    <button type="button" onClick={onAnnuler}>Annuler</button>
                  </div>
                </>
              ) : (
                <>
                  <Question
                    sobre={sobre}
                    titreRef={titreRef}
                    titre={v("Comment veux-tu l’ajouter ?", "Comment voulez-vous l’ajouter ?")}
                    mot={v("Le plus simple, c’est de scanner la boîte.", "Le plus simple, c’est de scanner la boîte.")}
                  />
                  <AjouterMedicament aLaMain={() => ajouter("medicament")} ordonnance={ordonnance} />
                  <div className="app-actions">
                    <button type="button" onClick={() => parcours.aller("quoi")}>Retour</button>
                  </div>
                </>
              )}
            </Etape>
          </AnimatePresence>
        </div>
      </section>
    </>
  );
}
