"use client";

import { CircleCheck } from "lucide-react";
import { Toaster, toast } from "sonner";

/** Message bref en bas de l'écran, avec un bouton « Annuler » facultatif. */
export interface MessageToast {
  titre?: string;
  texte: string;
  annuler?: { libelle: string; libelleAccessible: string; action: () => void | Promise<void> };
  /** Appelé quand le message disparaît (délai écoulé, glissé ou remplacé). */
  onFerme?: () => void;
}

/** Un seul message à la fois : le suivant remplace le précédent. */
const ID = "memedoc";
const DUREE_MS = 10_000;
/** Au-dessus de la barre de navigation, selon sa forme et la largeur (--toast-bas, globals.css). */
const AU_DESSUS_DES_ONGLETS = "var(--toast-bas)";

/** À monter une fois, à la racine de l'app. Sonner gère la pile, le glisser pour fermer et la durée. */
export function Toasts() {
  return (
    <Toaster
      position="bottom-center"
      duration={DUREE_MS}
      offset={{ bottom: AU_DESSUS_DES_ONGLETS }}
      mobileOffset={{ bottom: AU_DESSUS_DES_ONGLETS, left: "16px", right: "16px" }}
      style={{ "--width": "min(528px, calc(100vw - 32px))" } as React.CSSProperties}
    />
  );
}

export function afficherToast({ titre, texte, annuler, onFerme }: MessageToast) {
  toast.custom(
    () => (
      <div className="app-toast">
        <CircleCheck aria-hidden="true" className="app-toast-icone" strokeWidth={2.2} />
        <span className="app-toast-texte">
          {titre && <strong>{titre}</strong>} {texte}
        </span>
        {annuler && (
          <button type="button" className="app-toast-annuler" aria-label={annuler.libelleAccessible} onClick={() => void annuler.action()}>
            {annuler.libelle}
          </button>
        )}
      </div>
    ),
    { id: ID, onDismiss: onFerme, onAutoClose: onFerme },
  );
}

export const fermerToast = () => toast.dismiss(ID);
