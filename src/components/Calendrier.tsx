"use client";

import { DayPicker } from "react-day-picker";
import { fr } from "react-day-picker/locale";
import "react-day-picker/style.css";
import { depuisDate, versDate, type CleJour, type Periode } from "@/lib/periode";

/** Marques possibles sur un jour, chacune dessinée par la classe `app-jour-<marque>`. */
export type MarqueJour = "prise" | "regles" | "estime" | "note";

const LEGENDES: Record<MarqueJour, string> = {
  prise: "Prise ou rappel noté",
  regles: "Règles",
  estime: "Fourchette des prochaines règles",
  note: "Symptôme ou note",
};

interface Props {
  /** Jour d'aujourd'hui (souligné). */
  aujourdhui: CleJour;
  /** Mois affiché au départ (un jour de ce mois), aujourd'hui par défaut. */
  depart?: CleJour | null;
  /** Période choisie, dessinée en plage (début et fin pleins, jours du milieu teintés). */
  periode?: Periode | null;
  /** Jours marqués (règles, fourchette estimée, jour avec une note…). */
  marques?: Partial<Record<MarqueJour, CleJour[]>>;
  onChoisir: (jour: CleJour) => void;
  /** Nom du calendrier pour les lecteurs d'écran. */
  libelle: string;
}

/**
 * Le seul calendrier de l'app, sur react-day-picker (français, lundi en premier, clavier et
 * lecteurs d'écran). Il n'a aucune logique de choix : la page dit quoi dessiner et reçoit le jour touché.
 */
export function Calendrier({ aujourdhui, depart, periode, marques = {}, onChoisir, libelle }: Props) {
  const plage = periode?.debut ? { from: versDate(periode.debut), to: periode.fin ? versDate(periode.fin) : undefined } : undefined;
  const modifiers = Object.fromEntries(Object.entries(marques).map(([m, jours]) => [m, (jours ?? []).map(versDate)]));
  const legende = (Object.keys(marques) as MarqueJour[]).filter((m) => marques[m]?.length);
  return (
    <div className="grid gap-2">
    <div className="app-calendrier" role="group" aria-label={libelle}>
      <DayPicker
        mode="range"
        locale={fr}
        weekStartsOn={1}
        showOutsideDays
        fixedWeeks
        today={versDate(aujourdhui)}
        defaultMonth={versDate(depart ?? aujourdhui)}
        selected={plage}
        // Sélection contrôlée : c'est `onChoisir` (et la logique de la page) qui décide.
        onSelect={() => {}}
        onDayClick={(d) => onChoisir(depuisDate(d))}
        modifiers={modifiers}
        modifiersClassNames={Object.fromEntries(Object.keys(marques).map((m) => [m, `app-jour-${m}`]))}
      />
    </div>
    {legende.length > 0 && (
      <p className="app-note m-0 flex flex-wrap gap-x-4 gap-y-2">
        {legende.map((m) => (
          <span key={m}><span className={`app-legende app-jour-${m}`} aria-hidden="true" /> {LEGENDES[m]}</span>
        ))}
      </p>
    )}
    </div>
  );
}
