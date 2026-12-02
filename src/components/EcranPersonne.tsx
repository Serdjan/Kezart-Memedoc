"use client";

import { useState } from "react";
import type { Pair, Profil } from "@/lib/modele";
import { nomPersonne } from "@/lib/profils";
import { FichePersonne } from "./FichePersonne";
import { SousOnglets } from "./SousOnglets";
import { RelierTelephone } from "./Synchro";
import { useTon } from "./Ton";

/** Ce que l'écran montre : l'ajout d'une personne, ou la fiche d'une personne existante. */
export type CiblePersonne = "ajouter" | Profil;

interface Props {
  cible: CiblePersonne;
  profils: Profil[];
  pairs: Pair[];
  actifId: string;
  estPatient: boolean;
  /** Téléphone d'un mineur (décision 77) : « ajouter » montre le QR code pour relier un parent. */
  mineur: boolean;
  onFini: () => void;
}

/**
 * L'écran d'une personne, à la place du contenu de l'onglet (comme la fiche d'un médicament).
 * « Ajouter une personne » propose les deux façons de suivre quelqu'un : sur ce téléphone, ou en
 * reliant son téléphone. Le même écran s'ouvre depuis le sélecteur de personne et depuis Réglages.
 */
export function EcranPersonne({ cible, profils, pairs, actifId, estPatient, mineur, onFini }: Props) {
  const { v } = useTon();
  const [facon, setFacon] = useState<"ici" | "relier">("ici");
  const proposerMoi = !profils.some((p) => p.estMoi);

  if (cible !== "ajouter")
    return (
      <>
      <h1 id="titre-personne">Fiche de {nomPersonne(cible)}</h1>
      <section className="app-carte" aria-labelledby="titre-personne">
        <FichePersonne profil={cible} onFermer={onFini} />
      </section>
    </>
    );

  const moi = profils.find((p) => p.estMoi);
  if (mineur && moi)
    return (
      <>
        <h1 id="titre-personne">Relier à mon parent</h1>
        <section className="app-carte grid gap-3" aria-labelledby="titre-personne">
          <p className="app-note m-0">
            {v(
              "Ce téléphone est le tien : tu n’y ajoutes personne d’autre. Montre ce QR code à ton parent. Il reçoit tes rappels, et vos deux apps se mettent à jour toutes seules quand elles sont ouvertes en même temps.",
              "Ce téléphone est le vôtre : vous n’y ajoutez personne d’autre. Montrez ce QR code à votre parent. Il reçoit vos rappels, et vos deux apps se mettent à jour toutes seules quand elles sont ouvertes en même temps.",
            )}
          </p>
          <RelierTelephone pourParent pairs={pairs} estPatient={estPatient} profils={profils} actifId={moi.id} />
          <div className="app-actions">
            <button type="button" onClick={onFini}>Retour</button>
          </div>
        </section>
      </>
    );

  return (
    <>
      <h1 id="titre-personne">Ajouter une personne</h1>
      <section className="app-carte" aria-labelledby="titre-personne">
      <SousOnglets
        libelle="Comment suivre cette personne"
        valeur={facon}
        onChange={setFacon}
        onglets={[
          { valeur: "ici", libelle: "Sur ce téléphone", contenu: <FichePersonne onFermer={onFini} proposerMoi={proposerMoi} /> },
          {
            valeur: "relier",
            libelle: "Avec son téléphone",
            contenu: (
              <div className="grid gap-3">
                <p className="app-note mt-0">
                  {v(
                    "Ton proche a Mémédoc sur son téléphone : reliez vos deux téléphones. Chacun choisit ce qu’il envoie, et vos apps se mettent à jour toutes seules quand elles sont ouvertes en même temps.",
                    "Votre proche a Mémédoc sur son téléphone : reliez vos deux téléphones. Chacun choisit ce qu’il envoie, et vos apps se mettent à jour toutes seules quand elles sont ouvertes en même temps.",
                  )}
                </p>
                <RelierTelephone pairs={pairs} estPatient={estPatient} profils={profils} actifId={actifId} />
                <div className="app-actions">
                  <button type="button" onClick={onFini}>Retour</button>
                </div>
              </div>
            ),
          },
        ]}
      />
    </section>
    </>
  );
}
