"use client";

import { Tabs } from "@base-ui/react/tabs";
import { useRef, type ReactNode } from "react";

export interface SousOnglet<V extends string> {
  valeur: V;
  libelle: ReactNode;
  contenu: ReactNode;
}

interface Props<V extends string> {
  onglets: SousOnglet<V>[];
  valeur: V;
  onChange: (v: V) => void;
  /** Nom de la barre pour les lecteurs d'écran. */
  libelle: string;
  /** Toucher un onglet, même celui déjà ouvert, fait défiler jusqu'à son contenu (tuto d'installation). */
  defiler?: boolean;
}

/** Fait défiler la page jusqu'au panneau ouvert, sans animation si le mouvement est réduit. */
function defilerVers(trouver: () => HTMLElement | null | undefined) {
  const doux = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Le panneau d'un onglet fermé n'existe qu'après le rendu : on le cherche à l'image suivante.
  requestAnimationFrame(() => trouver()?.scrollIntoView({ behavior: doux ? "smooth" : "auto", block: "start" }));
}

/**
 * La seule barre d'onglets à l'intérieur d'un écran (tuto d'installation, « Mes rappels »).
 * Base UI gère les rôles ARIA et les flèches du clavier. Les panneaux se superposent (CSS) : la zone prend
 * la hauteur du plus haut, et rien ne bouge en dessous quand on change d'onglet. Avec un seul onglet, on montre
 * directement son contenu, sans barre.
 */
export function SousOnglets<V extends string>({ onglets, valeur, onChange, libelle, defiler = false }: Props<V>) {
  const panneaux = useRef(new Map<string, HTMLElement | null>());
  if (onglets.length === 1) return <>{onglets[0]!.contenu}</>;
  return (
    <Tabs.Root value={valeur} onValueChange={(v) => onChange(v as V)} className="app-sous-onglets">
      <Tabs.List aria-label={libelle} className="app-sous-onglets-liste" style={{ gridTemplateColumns: `repeat(${onglets.length}, minmax(0, 1fr))` }}>
        {onglets.map((o) => (
          <Tabs.Tab key={o.valeur} value={o.valeur} className="app-sous-onglet" onClick={defiler ? () => defilerVers(() => panneaux.current.get(o.valeur)) : undefined}>
            {o.libelle}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {onglets.map((o) => (
        <Tabs.Panel key={o.valeur} value={o.valeur} keepMounted className="app-sous-onglets-panneau" ref={(el) => void panneaux.current.set(o.valeur, el)}>
          {o.contenu}
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}
