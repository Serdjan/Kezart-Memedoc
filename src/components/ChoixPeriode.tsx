"use client";

import { useState } from "react";
import { Calendrier } from "./Calendrier";
import { cleJourLocal } from "@/lib/calcul/temps";
import { fuseauLocal } from "@/lib/db";
import { useTon } from "./Ton";
import { choisirJour, dureeEnJours, finDepuisDuree, periodeEnTexte, type CleJour, type Periode } from "@/lib/periode";

export interface ValeurPeriode extends Periode {
  /** La personne a dit qu'il n'y a pas de fin prévue (traitement au long cours). */
  sansFin: boolean;
}

interface Props {
  valeur: ValeurPeriode;
  onChange: (v: ValeurPeriode) => void;
  aujourdhui: CleJour;
  /** « traitement » pour un médicament, « rappel » pour un rappel libre. */
  objet: ObjetPeriode;
  /** Dans l'ajout pas à pas, la question de Mémé sert de titre : celui-ci ne reste que pour les lecteurs d'écran. */
  titreMasque?: boolean;
}

export type ObjetPeriode = "traitement" | "rappel";

/**
 * Période « du… au… » d'un médicament ou d'un rappel : un nombre de jours (souvent écrit sur
 * l'ordonnance) ou deux appuis sur le calendrier, et une case pour « sans date de fin ».
 * Partagée par les deux formulaires ; la validation reste à l'appelant.
 */
export function ChoixPeriode({ valeur, onChange, aujourdhui, objet, titreMasque = false }: Props) {
  const { v } = useTon();
  const { debut, fin, sansFin } = valeur;
  const [jours, setJours] = useState(debut && fin ? String(dureeEnJours(debut, fin)) : "");
  const dureeValide = lireNombreJours(jours);

  const changer = (p: Partial<ValeurPeriode>) => {
    const suivant = { ...valeur, ...p };
    if (suivant.debut && suivant.fin) setJours(String(dureeEnJours(suivant.debut, suivant.fin)));
    onChange(suivant);
  };

  const resume = periodeEnTexte(debut, sansFin ? null : fin);
  const consigne = sansFin
    ? v("Touche le premier jour.", "Touchez le premier jour.")
    : debut && !fin
      ? v("Touche maintenant le dernier jour.", "Touchez maintenant le dernier jour.")
      : v("Touche le premier jour, puis le dernier.", "Touchez le premier jour, puis le dernier.");

  return (
    <div className="app-periode grid gap-3" role="group" aria-labelledby="periode-titre">
      <p id="periode-titre" className={titreMasque ? "sr-only" : "app-periode-titre font-bold"}>{objet === "traitement" ? "Durée du traitement" : "Période du rappel"}</p>
      {!sansFin && (
        <ChampNombreJours
          objet={objet}
          valeur={jours}
          onChange={(texte, n) => {
            setJours(texte);
            if (n) onChange({ ...valeur, debut: debut ?? aujourdhui, fin: finDepuisDuree(debut ?? aujourdhui, n) });
          }}
        />
      )}
      <p className="app-note">{consigne}</p>
      <Calendrier
        aujourdhui={aujourdhui}
        depart={debut}
        libelle={objet === "traitement" ? "Calendrier du traitement" : "Calendrier du rappel"}
        periode={{ debut, fin: sansFin ? null : fin }}
        onChoisir={(j) => changer({ ...choisirJour(valeur, j, dureeValide, sansFin), sansFin })}
      />
      <p className="app-periode-resume" aria-live="polite">
        {resume ? `${objet === "traitement" ? "Traitement" : "Rappel"} ${resume}${sansFin ? ", sans date de fin" : ""}.` : "Aucune date choisie."}
      </p>
      <CaseSansFin objet={objet} valeur={sansFin} onChange={(b) => changer({ sansFin: b, fin: b ? null : fin })} />
    </div>
  );
}

/** Valeur de départ du choix de période pour une fiche existante, ou nouvelle (`obligatoire` : la durée doit être dite). */
export function periodeDepuisFiche(m: { dateDebut?: string | null; dateFin: string | null } | null, aujourdhui: CleJour, obligatoire: boolean): ValeurPeriode {
  if (!m) return obligatoire ? { debut: aujourdhui, fin: null, sansFin: false } : { debut: null, fin: null, sansFin: true };
  return { debut: m.dateDebut ?? null, fin: m.dateFin, sansFin: !m.dateFin };
}

/** Erreur à afficher, ou "" si la période est complète. Un traitement dit sa fin ou qu'il n'en a pas. */
export function erreurPeriode(p: ValeurPeriode, obligatoire: boolean, v: (tu: string, vous: string) => string): string {
  if (p.debut && p.fin && p.fin < p.debut) return v("Le dernier jour doit venir après le premier.", "Le dernier jour doit venir après le premier.");
  if (obligatoire && !p.sansFin && !p.fin)
    return v(
      "Indique combien de jours dure le traitement (souvent écrit sur l’ordonnance), ou coche « Sans date de fin ».",
      "Indiquez combien de jours dure le traitement (souvent écrit sur l’ordonnance), ou cochez « Sans date de fin ».",
    );
  return "";
}

/** Le jour d'aujourd'hui, figé à l'ouverture du formulaire. */
export function useAujourdhui(): CleJour {
  const [jour] = useState(() => cleJourLocal(Date.now(), fuseauLocal()));
  return jour;
}

/** Nombre de jours saisi (1 à 3650), ou `null`. */
export function lireNombreJours(texte: string): number | null {
  const n = Number(texte.trim());
  return Number.isInteger(n) && n >= 1 && n <= 3650 ? n : null;
}

/** « Nombre de jours », souvent écrit sur l'ordonnance. Partagé par le choix de période et l'import d'ordonnance. */
export function ChampNombreJours({ objet, valeur, onChange }: { objet: ObjetPeriode; valeur: string; onChange: (texte: string, jours: number | null) => void }) {
  return (
    <label>
      Nombre de jours
      <span className="app-aide">
        {objet === "traitement"
          ? "Souvent écrit sur l’ordonnance, par exemple « pendant 7 jours »."
          : "Facultatif."}
      </span>
      <input inputMode="numeric" value={valeur} onChange={(e) => onChange(e.target.value, lireNombreJours(e.target.value))} />
    </label>
  );
}

export function CaseSansFin({ objet, valeur, onChange }: { objet: ObjetPeriode; valeur: boolean; onChange: (b: boolean) => void }) {
  return (
    <label className="app-case">
      <input type="checkbox" checked={valeur} onChange={(e) => onChange(e.target.checked)} />
      {objet === "traitement" ? "Sans date de fin (traitement au long cours)" : "Sans date de fin"}
    </label>
  );
}
