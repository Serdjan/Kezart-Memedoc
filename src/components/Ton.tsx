"use client";

import { createContext, useContext, useMemo } from "react";
import { dictionnaire, type Dictionnaire } from "@/lib/i18n/fr";
import { PERSO_PAR_DEFAUT, procheDe, type Perso } from "@/lib/personnalisation";

export interface Ton {
  perso: Perso;
  t: Dictionnaire;
  /** Choisit la phrase tutoyée ou vouvoyée. */
  v: (tu: string, vous: string) => string;
  /** Prénom du proche dont on note les prises, vide si on note pour soi. */
  proche: string;
}

function creerTon(perso: Perso): Ton {
  return { perso, t: dictionnaire(perso), v: (tu, vous) => (perso.vous ? vous : tu), proche: procheDe(perso) };
}

const TonContexte = createContext<Ton>(creerTon(PERSO_PAR_DEFAUT));

/** Toute l'interface suit le tutoiement ou le vouvoiement choisi, et le mode « pour un proche ». */
export function FournisseurTon({ perso, children }: { perso: Perso; children: React.ReactNode }) {
  const { vous, surnom, vocabulaire, proche } = perso;
  const ton = useMemo(() => creerTon({ vous, surnom, vocabulaire, proche }), [vous, surnom, vocabulaire, proche]);
  return <TonContexte.Provider value={ton}>{children}</TonContexte.Provider>;
}

export const useTon = () => useContext(TonContexte);
