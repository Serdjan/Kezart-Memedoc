/**
 * Le thème clair ou sombre, choisi sur ce téléphone. Il vit dans l'app (Réglages, IndexedDB) et, en copie,
 * dans localStorage, pour que les pages publiques l'appliquent avant leur premier rendu, sans éclair blanc.
 * Absent : le thème suit le téléphone.
 */
export const CLE_THEME = "memedoc-theme";

export type ThemeEcran = "light" | "dark";

/** Script écrit dans <head> : pose data-theme sur <html> avant le rendu. */
export const SCRIPT_THEME = `(function(){try{var t=localStorage.getItem("${CLE_THEME}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}})()`;

/** Applique un thème (ou le retire : le téléphone décide) et le retient pour les pages publiques. */
export function appliquerTheme(theme: ThemeEcran | null) {
  const el = document.documentElement;
  if (theme) el.dataset.theme = theme;
  else delete el.dataset.theme;
  try {
    if (theme) localStorage.setItem(CLE_THEME, theme);
    else localStorage.removeItem(CLE_THEME);
  } catch {
    // Navigation privée ou stockage bloqué : le choix vaut pour cette page seulement.
  }
}

/** Le thème affiché en ce moment : celui choisi, sinon celui du téléphone. */
export function themeAffiche(): ThemeEcran {
  const t = document.documentElement.dataset.theme;
  if (t === "light" || t === "dark") return t;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Prévient quand le thème affiché change (choix, ou réglage du téléphone). */
export function suivreTheme(rappel: () => void): () => void {
  const obs = new MutationObserver(rappel);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  const mq = matchMedia("(prefers-color-scheme: dark)");
  mq.addEventListener("change", rappel);
  return () => {
    obs.disconnect();
    mq.removeEventListener("change", rappel);
  };
}

/**
 * La couleur de la barre du navigateur (balise theme-color), qui ne lit pas les variables CSS : les mêmes teintes
 * que le fond de l'app (--couleur-nuit-950 la nuit) et que le mur de la scène de l'accueil, écrites ici une seule fois.
 */
export const BARRE_NAVIGATEUR = {
  app: { jour: "#f3f6f4", nuit: "#101317" },
  accueil: { jour: "#faeddc", nuit: "#1b1310" },
} as const;

/** La forme attendue par Next.js : une couleur par thème du téléphone. */
export const couleursBarre = ({ jour, nuit }: { jour: string; nuit: string }) => [
  { media: "(prefers-color-scheme: light)", color: jour },
  { media: "(prefers-color-scheme: dark)", color: nuit },
];
