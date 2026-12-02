"use client";

import { Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { afficherToast } from "./Toast";

interface Props {
  /** Ce qui est supprimé, nommé : « Doliprane », « Léa et ses rappels », « la prise de 08:00 ». */
  nom: string;
  /** Ce qui se passe ensuite, en une phrase. */
  consequence: string;
  /** Le libellé du bouton qui confirme (par défaut « Supprimer {nom} »). */
  confirmer?: string;
  /** Le libellé du bouton qui ouvre la question (par défaut le même). */
  libelle?: string;
  /** Un bouton discret, pour une ligne de liste : son libellé court, et le nom complet pour les lecteurs d'écran. */
  discret?: boolean;
  onConfirme: () => void | Promise<void>;
}

/**
 * La seule façon de supprimer, partout : un bouton qui nomme l'objet, puis sur place la question,
 * sa conséquence, et deux choix. Jamais de fenêtre par-dessus l'écran.
 */
export function ConfirmerSuppression({ nom, consequence, confirmer, libelle, discret = false, onConfirme }: Props) {
  const [ouvert, setOuvert] = useState(false);
  const [occupe, setOccupe] = useState(false);
  const id = useId();
  const texte = libelle ?? `Supprimer ${nom}`;
  // En bas d'une fiche, la suppression est à part, sous un trait : jamais collée à « Enregistrer ».
  const zone = (contenu: React.ReactNode) => (discret ? contenu : <div className="app-zone-suppression">{contenu}</div>);
  if (!ouvert)
    return zone(
      <button type="button" className={discret ? "app-discret" : "app-danger"} aria-label={discret && libelle ? `Supprimer ${nom}` : undefined} onClick={() => setOuvert(true)}>
        <Trash2 aria-hidden="true" size={18} /> {texte}
      </button>,
    );
  return zone(
    <div className="app-bandeau app-attention basis-full" role="group" aria-labelledby={id}>
      <p className="m-0">
        <strong id={id}>Supprimer {nom} ?</strong> {consequence}
      </p>
      <div className="app-actions">
        <button
          type="button"
          className="app-danger"
          disabled={occupe}
          aria-busy={occupe}
          onClick={async () => {
            setOccupe(true);
            try {
              await onConfirme();
            } finally {
              setOccupe(false);
              setOuvert(false);
            }
          }}
        >
          <Trash2 aria-hidden="true" size={18} /> {confirmer ?? `Supprimer ${nom}`}
        </button>
        <button type="button" autoFocus onClick={() => setOuvert(false)}>Garder</button>
      </div>
    </div>,
  );
}

/** Après une suppression : le message bref, avec « Annuler » tant qu'il est affiché. */
export function annoncerSuppression(texte: string, annuler: () => Promise<void>) {
  afficherToast({
    texte,
    annuler: {
      libelle: "Annuler",
      libelleAccessible: `Annuler : ${texte}`,
      action: async () => {
        await annuler();
        afficherToast({ texte: "C’est rétabli." });
      },
    },
  });
}
