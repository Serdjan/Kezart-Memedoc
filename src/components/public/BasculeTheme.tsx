"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { appliquerTheme, suivreTheme, themeAffiche } from "@/lib/theme";

/** Le bouton clair / sombre des pages publiques : une lune pour passer en sombre, un soleil pour revenir au clair. */
export function BasculeTheme() {
  const theme = useSyncExternalStore(suivreTheme, themeAffiche, () => "light" as const);
  const sombre = theme === "dark";
  return (
    <button
      type="button"
      className="lp-bascule-theme"
      aria-label={sombre ? "Passer en mode clair" : "Passer en mode sombre"}
      onClick={() => appliquerTheme(sombre ? "light" : "dark")}
    >
      {sombre ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
    </button>
  );
}
