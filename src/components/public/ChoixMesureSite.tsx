"use client";

import { useSyncExternalStore } from "react";
import { UMAMI } from "@/lib/config";
import { choisirRefus, refusMesure, sAbonnerRefus } from "@/lib/mesureAudience";
import { ChoixComptage } from "../ChoixComptage";

/** Bouton d'opposition à la mesure d'audience du site, demandé par la CNIL dans la politique de confidentialité. */
export function ChoixMesureSite() {
  const refus = useSyncExternalStore(sAbonnerRefus, refusMesure, () => false);
  if (!UMAMI.script) return null;
  return (
    <ChoixComptage
      refus={refus}
      basculer={() => choisirRefus(!refus)}
      etat={{ compte: "Vos visites sur ce navigateur sont comptées, de façon anonyme.", refuse: "Vos visites sur ce navigateur ne sont plus comptées." }}
      bouton={{ refuser: "Ne plus compter mes visites", accepter: "Compter à nouveau mes visites" }}
    />
  );
}
