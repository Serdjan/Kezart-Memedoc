"use client";

import { useEffect } from "react";
import { suivreTheme, themeAffiche } from "@/lib/theme";

/** Change la scène de l'accueil quand le thème change (bouton soleil/lune ou réglage du téléphone). */
export function SceneDuTheme() {
  useEffect(() => {
    const d = document.documentElement;
    if (location.hash === "#jour" || location.hash === "#nuit") return;
    const poser = () => (d.dataset.scene = themeAffiche() === "dark" ? "nuit" : "jour");
    poser();
    return suivreTheme(poser);
  }, []);
  return null;
}
