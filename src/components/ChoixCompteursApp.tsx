"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { RELAIS_URL } from "@/lib/config";
import { ecrireReglages, lireReglagesSansEcrire } from "@/lib/db";
import { ChoixComptage } from "./ChoixComptage";

/**
 * Refus des compteurs anonymes de l'app, rangé dans le texte de confidentialité et non dans Réglages (choix de Serdjan) :
 * les signaux ne portent aucune donnée personnelle, ce bouton reste une porte de sortie discrète.
 */
export function ChoixCompteursApp() {
  const reglages = useLiveQuery(() => lireReglagesSansEcrire(), []);
  if (!RELAIS_URL || !reglages) return null;
  const refus = !reglages.mesureAnonyme;
  return (
    <ChoixComptage
      refus={refus}
      basculer={() => void ecrireReglages({ mesureAnonyme: refus })}
      etat={{ compte: "Ce téléphone est compté, de façon anonyme.", refuse: "Ce téléphone n’est plus compté." }}
      bouton={{ refuser: "Ne plus compter ce téléphone", accepter: "Compter à nouveau ce téléphone" }}
    />
  );
}
