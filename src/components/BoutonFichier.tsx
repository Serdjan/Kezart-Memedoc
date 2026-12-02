"use client";

import type { ReactNode } from "react";

/**
 * Le seul bouton qui choisit un fichier : un libellé qui a exactement l'apparence d'un bouton, autour d'un champ
 * fichier caché (jamais le « Choisir un fichier » du navigateur, en anglais sur certains téléphones).
 */
export function BoutonFichier({ children, accept, onFichier }: { children: ReactNode; accept: string; onFichier: (f: File) => void }) {
  return (
    <label className="app-bouton justify-self-start font-normal">
      {children}
      <input
        type="file"
        accept={accept}
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFichier(f);
          e.target.value = "";
        }}
      />
    </label>
  );
}

