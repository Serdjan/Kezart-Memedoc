"use client";

import { createContext, useContext } from "react";
import { ACCUEIL, ecrireAdresse, PAGE_DANS_L_APP, type Rubrique } from "@/lib/navigation";

/**
 * Les pages d'information (questions fréquentes, conseils, à propos, base des médicaments, confidentialité,
 * limites) existent deux fois à l'écran mais une seule fois dans le code : sur le site, page publique ;
 * dans l'app, page des Réglages. Ce contexte dit où l'on est : dans l'app, il ouvre la page des Réglages.
 */
const OuvrirDansLApp = createContext<((r: Rubrique) => void) | null>(null);

export function FournisseurPagesApp({ ouvrir, children }: { ouvrir: (r: Rubrique) => void; children: React.ReactNode }) {
  return <OuvrirDansLApp.Provider value={ouvrir}>{children}</OuvrirDansLApp.Provider>;
}

/** Vrai dans l'app, faux sur une page publique. */
export const useDansLApp = () => useContext(OuvrirDansLApp) !== null;

/**
 * Ce qu'il faut pour ouvrir une page d'information : sur le site, son adresse publique ;
 * dans l'app, l'adresse de sa page des Réglages et le geste qui l'ouvre sans quitter l'app.
 */
export function useLienInfo(): (href: string) => { href: string; onClick?: (e: React.MouseEvent) => void } {
  const ouvrir = useContext(OuvrirDansLApp);
  return (href) => {
    const rubrique = PAGE_DANS_L_APP[href];
    if (!ouvrir || !rubrique) return { href };
    return {
      href: ecrireAdresse({ ...ACCUEIL, onglet: "reglages", rubrique }),
      onClick: (e) => {
        e.preventDefault();
        ouvrir(rubrique);
      },
    };
  };
}

/** Un lien vers une page d'information, qui reste dans l'app quand on y est. */
export function LienInfo({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const lien = useLienInfo()(href);
  return (
    <a {...lien} className={className}>
      {children}
    </a>
  );
}
