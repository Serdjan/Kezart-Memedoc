"use client";

import { Link2, Plus } from "lucide-react";
import { ListeLignes } from "./ListeLignes";
import type { Profil } from "@/lib/modele";
import { TRANCHES_AGE } from "@/lib/personnalisation";
import { formatPoids, nomPersonne, telephoneDeMineur } from "@/lib/profils";
import type { CiblePersonne } from "./EcranPersonne";
import { PastillePersonne } from "./PastillePersonne";
import { useTon } from "./Ton";

interface Props {
  /** Personnes visibles, dans l'ordre d'affichage. */
  profils: Profil[];
  /** Ouvre l'écran d'une personne : sa fiche, ou l'ajout (sur ce téléphone ou relié à son téléphone). */
  ouvrir: (cible: CiblePersonne) => void;
}

/** Réglages, « Personnes suivies » : la liste, l'ajout, la fiche et le retrait d'une personne. */
export function PersonnesSuivies({ profils, ouvrir }: Props) {
  const { v } = useTon();
  const mineur = telephoneDeMineur(profils);

  const details = (p: Profil) =>
    [
      p.estMoi && nomPersonne(p) !== "Moi" ? "Moi" : null,
      TRANCHES_AGE.find((a) => a.valeur === p.age)?.libelle,
      p.poidsKg != null ? formatPoids(p.poidsKg) : null,
    ]
      .filter(Boolean)
      .join(" · ");

  return (
    <section id="personnes" className="grid scroll-mt-4 gap-3" aria-label="Personnes suivies">
      <p className="app-note m-0">
        {mineur
          ? v(
              "Ta fiche est ici. Avant 18 ans, tes médicaments sont ajoutés par ton parent, depuis son téléphone.",
              "Votre fiche est ici. Avant 18 ans, vos médicaments sont ajoutés par votre parent, depuis son téléphone.",
            )
          : v(
          "Tu peux suivre tes rappels et ceux de tes proches, par exemple tes enfants, sur ce téléphone. Chaque personne a ses propres calculs.",
          "Vous pouvez suivre vos rappels et ceux de vos proches, par exemple vos enfants, sur ce téléphone. Chaque personne a ses propres calculs.",
            )}
      </p>
      <ListeLignes
        className="app-personnes"
        lignes={[
          ...profils.map((p) => ({
            cle: p.id,
            visuel: <PastillePersonne profil={p} />,
            titre: nomPersonne(p),
            detail: details(p) || undefined,
            libelle: `${nomPersonne(p)}${details(p) ? `, ${details(p)}` : ""}. Modifier sa fiche`,
            onClick: () => ouvrir(p),
          })),
          mineur
            ? { cle: "ajouter", icone: Link2, titre: "Relier à mon parent", onClick: () => ouvrir("ajouter") }
            : { cle: "ajouter", icone: Plus, titre: "Ajouter une personne", onClick: () => ouvrir("ajouter") },
        ]}
      />
    </section>
  );
}
