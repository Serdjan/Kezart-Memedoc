"use client";

import Image from "next/image";

/** L'emplacement du retour d'une page ouverte, dans la barre du haut (composant Retour). */
export const ID_RETOUR = "entete-retour";

/**
 * Haut des écrans de l'app, comme une barre de navigation d'iPhone : sur un onglet, le logo et « Mémédoc » ;
 * sur une page ouverte par-dessus (fiche, page des Réglages), le retour qui nomme l'écran d'avant prend leur place.
 * Le titre de l'écran n'y est jamais repris : il est dans la page, et deux fois le même mot l'un sur l'autre
 * ne dit rien de plus. À droite, le choix de la personne.
 *
 * Collé, opaque et d'un bord à l'autre de l'écran, au-dessus du rail sur écran large (décision 62) : c'est lui
 * qui garde le haut touchable sous le flou d'iOS 26 et plus (WebKit ne l'enlève que sous un bandeau collant
 * opaque qui couvre au moins 90 % de la largeur).
 */
export function EnTeteApp({ children }: { children: React.ReactNode }) {
  return (
    <header className="app-entete">
      <div className="app-entete-contenu">
        <div id={ID_RETOUR} className="app-entete-retour" />
        <div className="app-marque" aria-hidden="true">
          <Image src="/icons/icone-192.png" alt="" width={32} height={32} priority />
          <span className="app-marque-texte" translate="no">Mémédoc</span>
        </div>
        {children}
      </div>
    </header>
  );
}
