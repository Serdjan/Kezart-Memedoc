"use client";

import { Bell, CalendarDays, Clock, Settings, type LucideIcon } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Onglet } from "@/lib/navigation";

const ICONES: Record<Onglet, LucideIcon> = { aujourdhui: Clock, historique: CalendarDays, rappels: Bell, reglages: Settings };
export const ONGLETS = Object.keys(ICONES) as Onglet[];

/**
 * La barre de navigation, un seul composant pour toutes ses formes (capsule ou droite, en bas ou en rail, à gauche
 * ou à droite ; décisions 48 et 76). La pastille de l'onglet actif glisse d'un onglet à l'autre, comme la barre
 * d'onglets d'iOS 26 et 27 ; ses mesures (retrait, marges, arrondis) sont dans globals.css, `.app-onglets`.
 */
export function BarreNavigation({ actif, libelles, choisir }: { actif: Onglet; libelles: Record<Onglet, string>; choisir: (o: Onglet) => void }) {
  const reduit = useReducedMotion();
  // L'arrondi de la pastille, donné à Motion pour qu'il reste rond pendant le glissement entre deux onglets de
  // largeurs différentes (un arrondi venu d'une classe CSS s'étirerait). Lu sur le bouton, qui le tient de la forme
  // de la barre (capsule, droite, rail) : il suit donc les réglages et la largeur de l'écran.
  const barre = useRef<HTMLElement>(null);
  const [rayon, setRayon] = useState(0);
  const lireRayon = () => {
    const b = barre.current?.querySelector("button");
    if (!b) return;
    const r = Math.min(parseFloat(getComputedStyle(b).borderTopLeftRadius) || 0, b.offsetHeight / 2);
    setRayon((avant) => (Math.abs(avant - r) < 0.5 ? avant : r));
  };
  useLayoutEffect(lireRayon);
  useEffect(() => {
    window.addEventListener("resize", lireRayon);
    return () => window.removeEventListener("resize", lireRayon);
  }, []);
  return (
    <nav ref={barre} className="app-onglets" aria-label="Navigation">
      {ONGLETS.map((o) => {
        const Icone = ICONES[o];
        return (
          <button key={o} type="button" aria-current={actif === o ? "page" : undefined} onClick={() => choisir(o)}>
            {actif === o && (
              <motion.span
                className="app-onglet-pastille"
                layoutId="onglet-actif"
                aria-hidden="true"
                style={{ borderRadius: rayon }}
                transition={reduit ? { duration: 0 } : { type: "spring", duration: 0.4, bounce: 0.18 }}
              />
            )}
            <Icone aria-hidden="true" strokeWidth={2} />
            <span className="app-onglet-libelle">{libelles[o]}</span>
          </button>
        );
      })}
    </nav>
  );
}
