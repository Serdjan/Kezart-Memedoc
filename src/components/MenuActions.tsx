"use client";

import { Menu } from "@base-ui/react/menu";
import { MoreHorizontal } from "lucide-react";
import type { ReactNode } from "react";

export interface ActionMenu {
  libelle: string;
  icone: ReactNode;
  onChoisir: () => void;
  /** Action qui retire quelque chose : en rouge, sous un trait, toujours la dernière. */
  danger?: boolean;
}

interface Props {
  /** Nom complet pour le lecteur d'écran : « Actions de la prise de Lamaline à 22:18 ». */
  libelle: string;
  actions: ActionMenu[];
  /** Le déclencheur : « … » rond par défaut, ou un bouton avec son texte (« Exporter »). */
  declencheur?: ReactNode;
  /** Identifiant de l'élément visé, pour y rendre le focus après une action (`[data-menu-de=…]`). */
  cible?: string;
}

/**
 * La seule façon d'offrir plusieurs actions sur un élément (une prise, un export) : un bouton qui ouvre un menu.
 * Même menu que le sélecteur de personne (Base UI : clavier, focus et lecteur d'écran).
 */
export function MenuActions({ libelle, actions, declencheur, cible }: Props) {
  const normales = actions.filter((a) => !a.danger);
  const dangers = actions.filter((a) => a.danger);
  return (
    <Menu.Root>
      <Menu.Trigger className={declencheur ? "app-menu-bouton" : "app-bouton-rond"} aria-label={libelle} data-menu-de={cible}>
        {declencheur ?? <MoreHorizontal aria-hidden="true" size={22} />}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className="app-menu-position" sideOffset={6} align="end">
          <Menu.Popup className="app-menu">
            {normales.map((a) => (
              <Menu.Item key={a.libelle} className="app-menu-choix" onClick={a.onChoisir}>
                {a.icone}
                <span className="app-menu-libelle">{a.libelle}</span>
              </Menu.Item>
            ))}
            {dangers.length > 0 && normales.length > 0 && <Menu.Separator className="app-menu-separateur" />}
            {dangers.map((a) => (
              <Menu.Item key={a.libelle} className="app-menu-choix app-menu-danger" onClick={a.onChoisir}>
                {a.icone}
                <span className="app-menu-libelle">{a.libelle}</span>
              </Menu.Item>
            ))}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}
