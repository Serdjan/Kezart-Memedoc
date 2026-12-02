import { ChevronRight } from "lucide-react";

/** La fin de toute ligne qui ouvre une fiche : un chevron, comme dans les Réglages ; le mot reste pour les lecteurs d'écran. */
export function TexteModifier({ voir = false }: { voir?: boolean }) {
  return (
    <span className="app-modifier">
      <span className="sr-only">{voir ? "Voir" : "Modifier"}</span>
      <ChevronRight aria-hidden="true" className="app-reglages-fleche" />
    </span>
  );
}
