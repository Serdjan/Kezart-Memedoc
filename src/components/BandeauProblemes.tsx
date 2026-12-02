"use client";

import type { ReactNode } from "react";
import type { Probleme } from "@/lib/calcul/types";
import { deNom, duree } from "@/lib/format";
import { enUnites, uniteDuCompte } from "@/lib/dose";
import { f, type Dictionnaire } from "@/lib/i18n/fr";
import type { MedicamentLocal } from "@/lib/modele";
import { useTon } from "./Ton";

export function texteProbleme(t: Dictionnaire, p: Probleme, med: MedicamentLocal, nomSubstance: (id: string) => string): string {
  switch (p.type) {
    case "intervalle":
      return f(t.problemes.intervalle, { duree: duree(med.intervalleMinH * 3600_000) });
    case "ecart":
      return f(t.problemes.ecart, { duree: duree(p.heures * 3600_000), deNom: deNom(p.nom) });
    case "maximum":
      // En unités quand la fiche en a une : « 11 gélules », sinon « 4 prises » (décision 83).
      return f(t.problemes.maximum, { nb: enUnites(p.nbDansLaJournee, uniteDuCompte(med)), max: p.max });
    case "substance":
      return f(t.problemes.substance, {
        total: p.totalMg.toLocaleString("fr-FR"),
        substance: nomSubstance(p.substanceId),
        plafond: p.plafondMg.toLocaleString("fr-FR"),
      });
    case "futur":
      return t.problemes.futur;
  }
}

interface Props {
  /** Problèmes d'une seule fiche (`med`), ou de plusieurs fiches à la fois (moment partagé), chacune nommée. */
  problemes: Probleme[] | { med: MedicamentLocal; problemes: Probleme[] }[];
  med?: MedicamentLocal;
  nomSubstance: (id: string) => string;
  /** Les repères et les boutons propres à l'écran, sous la liste des raisons. */
  children?: ReactNode;
}

/** Ce qui empêche de noter une prise à cette heure : une heure future, ou la liste des règles dépassées. */
export function BandeauProblemes({ problemes, med, nomSubstance, children }: Props) {
  const { t } = useTon();
  const lignes = problemes.flatMap((x) =>
    "type" in x ? (med ? [{ cle: "", texte: texteProbleme(t, x, med, nomSubstance), futur: x.type === "futur" }] : []) : x.problemes.map((p) => ({ cle: x.med.nom, texte: `${x.med.nom} : ${texteProbleme(t, p, x.med, nomSubstance)}`, futur: p.type === "futur" })),
  );
  return (
    <div className="app-bandeau app-arret" role="alert">
      {lignes.some((l) => l.futur) ? (
        <>
          <strong>{t.problemes.futur}</strong>
          <p className="m-0">{t.problemes.futurAide}</p>
        </>
      ) : (
        <>
          <strong>{t.problemes.titre}</strong>
          <ul className="app-raisons m-0 list-disc pl-[1.2em]">
            {lignes.map((l, i) => (
              <li key={i}>{l.texte}</li>
            ))}
          </ul>
        </>
      )}
      {children}
    </div>
  );
}
