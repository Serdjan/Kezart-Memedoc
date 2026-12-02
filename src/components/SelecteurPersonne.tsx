"use client";

import { Menu } from "@base-ui/react/menu";
import { Check, ChevronDown, Link2, Plus, RefreshCw } from "lucide-react";
import type { Pair, Profil } from "@/lib/modele";
import { choisirPersonne } from "@/lib/personnesSuivies";
import { libellePersonne, nomPersonne } from "@/lib/profils";
import { synchroniserAvec } from "@/lib/sync/auto";
import { nomDuLien } from "@/lib/sync/liens";
import { PastillePersonne } from "./PastillePersonne";
import { texteSynchroLancee } from "./Synchro";
import { afficherToast } from "./Toast";
import { useTon } from "./Ton";

interface Props {
  /** Personnes visibles, dans l'ordre d'affichage. */
  profils: Profil[];
  actif: Profil;
  /**
   * Téléphone d'un mineur (décision 77) : ses parents reliés. Le menu ne propose alors pas d'ajouter
   * une personne, mais de se synchroniser avec chacun et de relier un parent.
   */
  parents: Pair[] | null;
  /** Ouvre l'ajout d'une personne, ou, sur le téléphone d'un mineur, le QR code pour son parent. */
  onAjouter: () => void;
}

/**
 * Le seul moyen de changer de personne suivie, en haut des écrans. Toujours là, même avec une seule
 * personne : c'est d'ici qu'on en ajoute une (sur ce téléphone ou avec son téléphone). Sur le
 * téléphone d'un mineur, c'est d'ici qu'il se relie à son parent et se synchronise avec lui.
 * Base UI gère le clavier, le focus et le lecteur d'écran.
 */
export function SelecteurPersonne({ profils, actif, parents, onAjouter }: Props) {
  const { v } = useTon();
  const AjoutIcone = parents ? Link2 : Plus;
  const ajout = !parents ? "Ajouter une personne" : parents.length ? "Relier un autre parent" : "Relier à mon parent";

  return (
    <Menu.Root>
      <Menu.Trigger
        className="app-selecteur-personne"
        aria-label={`Personne suivie : ${nomPersonne(actif)}. ${parents ? "Mon parent et la synchro" : "Changer de personne"}`}
      >
        <PastillePersonne profil={actif} />
        <span className="app-selecteur-nom">{nomPersonne(actif)}</span>
        <ChevronDown aria-hidden="true" size={18} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="app-menu-position" sideOffset={6} align="end">
          <Menu.Popup className="app-menu">
            <Menu.RadioGroup value={actif.id} onValueChange={(id) => void choisirPersonne(String(id))}>
              {profils.map((p) => (
                <Menu.RadioItem key={p.id} value={p.id} className="app-menu-choix" closeOnClick>
                  <PastillePersonne profil={p} />
                  <span className="app-menu-libelle">{libellePersonne(p)}</span>
                  <Menu.RadioItemIndicator className="app-menu-coche">
                    <Check aria-hidden="true" size={18} />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
            <Menu.Separator className="app-menu-separateur" />
            {parents?.map((pair) => {
              const nom = nomDuLien(pair, profils);
              return (
                <Menu.Item
                  key={pair.id}
                  className="app-menu-choix"
                  onClick={() => {
                    synchroniserAvec(pair);
                    afficherToast({ texte: texteSynchroLancee(v, nom) });
                  }}
                >
                  <RefreshCw aria-hidden="true" size={20} />
                  <span className="app-menu-libelle">Synchroniser avec {nom}</span>
                </Menu.Item>
              );
            })}
            <Menu.Item className="app-menu-choix" onClick={onAjouter}>
              <AjoutIcone aria-hidden="true" size={20} />
              <span className="app-menu-libelle">{ajout}</span>
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
