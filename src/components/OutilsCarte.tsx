"use client";

import { Bell, BellOff, Pause, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { basculerPause } from "@/lib/actions";
import type { MedicamentLocal } from "@/lib/modele";
import { afficherToast } from "./Toast";

/**
 * Le haut d'une carte du jour, médicament ou rappel (décision 84) : son nom, et à droite deux icônes seules,
 * le crayon qui ouvre sa fiche et la pause de ses notifications. Une fiche reçue en lecture seule n'a ni l'un
 * ni l'autre : ce téléphone ne la règle pas.
 */
export function TitreCarte({ fiche, id, modifier }: { fiche: MedicamentLocal; id: string; modifier?: () => void }) {
  const enPause = fiche.statut === "pause";
  async function basculer() {
    if (!(await basculerPause(fiche))) return;
    afficherToast({
      texte: enPause ? `Notifications de ${fiche.nom} relancées.` : `Notifications de ${fiche.nom} en pause.`,
      annuler: { libelle: "Annuler", libelleAccessible: enPause ? "Remettre en pause" : "Relancer les notifications", action: () => void basculerPause({ ...fiche, statut: enPause ? "actif" : "pause" }) },
    });
  }
  return (
    <div className="app-carte-titre">
      <h3 className="app-nom" id={id}>{fiche.nom}</h3>
      {modifier && (
        <div className="app-carte-outils">
          {(enPause || fiche.modeNotification !== "aucun") && <button
            type="button"
            className={`app-bouton-rond${enPause ? " app-actif" : ""}`}
            aria-label={enPause ? `Relancer les notifications de ${fiche.nom}` : `Mettre en pause les notifications de ${fiche.nom}`}
            title={enPause ? "Relancer les notifications" : "Mettre en pause les notifications"}
            onClick={() => void basculer()}
          >
            {enPause ? <Bell aria-hidden="true" size={20} /> : <Pause aria-hidden="true" size={20} />}
          </button>}
          <button type="button" className="app-bouton-rond" aria-label={`Modifier ${fiche.nom}`} title="Modifier" onClick={modifier}>
            <Pencil aria-hidden="true" size={20} />
          </button>
        </div>
      )}
    </div>
  );
}

/** La ligne qui dit, sur la carte, que ses notifications sont en pause. */
export function LignePause({ fiche }: { fiche: Pick<MedicamentLocal, "statut"> }): ReactNode {
  if (fiche.statut !== "pause") return null;
  return (
    <div className="app-dose flex items-center gap-1.5">
      <BellOff aria-hidden="true" size={16} strokeWidth={2} />
      Notifications en pause
    </div>
  );
}
