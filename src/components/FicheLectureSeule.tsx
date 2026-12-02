"use client";

import { estLibre, type MedicamentLocal } from "@/lib/modele";
import { doseEnTexte } from "@/lib/dose";
import { periodeEnTexte } from "@/lib/periode";
import { plaquetteEnTexte, rythmeEnTexte } from "@/lib/rythme";
import { PrevenirQuandFait } from "./PrevenirQuandFait";
import { useTon } from "./Ton";

/**
 * Une fiche que ce téléphone ne règle pas (décision 38) : elle se lit, et dit qui la règle.
 * Les prises se notent toujours depuis Aujourd'hui.
 */
export function FicheLectureSeule({ fiche, mention }: { fiche: MedicamentLocal; mention: string }) {
  const { v } = useTon();
  const lignes = [
    !estLibre(fiche) && doseEnTexte(fiche),
    rythmeEnTexte(fiche),
    fiche.modeNotification === "heure_fixe" && fiche.plaquette && plaquetteEnTexte(fiche.plaquette),
    (fiche.dateDebut || fiche.dateFin) && periodeEnTexte(fiche.dateDebut, fiche.dateFin),
    fiche.statut !== "actif" && (fiche.statut === "pause" ? "Notifications en pause" : "Terminé"),
    fiche.consignes.trim(),
  ].filter((x): x is string => Boolean(x));

  return (
    <section className="app-carte" aria-labelledby="titre-fiche">
      <h2 id="titre-fiche" className="app-titre-editeur mt-0">{fiche.nom}</h2>
      <p className="app-bandeau">
        {mention} {v("depuis son téléphone. Pour changer quelque chose, demande-lui.", "depuis son téléphone. Pour changer quelque chose, demandez-lui.")}
      </p>
      {lignes.length > 0 && (
        <ul className="app-recap" aria-label="Réglages de la fiche">
          {lignes.map((l) => <li key={l}>{l}</li>)}
        </ul>
      )}
      <PrevenirQuandFait fiche={fiche} />
    </section>
  );
}
