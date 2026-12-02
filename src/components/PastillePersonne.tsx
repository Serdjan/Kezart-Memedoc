import type { Profil } from "@/lib/modele";
import { initiale } from "@/lib/profils";

/** L'initiale d'une personne suivie dans un rond : la même partout (sélecteur, Réglages). */
export function PastillePersonne({ profil }: { profil: Pick<Profil, "estMoi" | "prenom"> }) {
  return (
    <span className="app-pastille-personne" aria-hidden="true">
      {initiale(profil)}
    </span>
  );
}
