"use client";

/**
 * Choix d'être compté ou non dans les statistiques anonymes : une phrase d'état et un bouton discret.
 * Un seul dessin pour le site (Umami) et pour l'app (compteurs du relais).
 */
export function ChoixComptage({
  refus,
  basculer,
  etat,
  bouton,
}: {
  refus: boolean;
  basculer: () => void;
  etat: { compte: string; refuse: string };
  bouton: { refuser: string; accepter: string };
}) {
  return (
    <div className="ui-choix-mesure grid gap-2">
      <p className="m-0" role="status">
        {refus ? etat.refuse : etat.compte}
      </p>
      <button type="button" className="ui-bouton-choix justify-self-start" onClick={basculer}>
        {refus ? bouton.accepter : bouton.refuser}
      </button>
    </div>
  );
}
