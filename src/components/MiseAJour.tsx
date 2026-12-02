"use client";

import { RefreshCw } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { chercherMiseAJour, nouvelleVersionPrete, sAbonnerNouvelleVersion, texteVersion, type ResultatRecherche } from "@/lib/miseAJour";
import { useTon } from "./Ton";

const nonPrete = () => false;

/** En haut de chaque écran, quand une nouvelle version a pris la main : un appui recharge l'app. */
export function BandeauMiseAJour() {
  const prete = useSyncExternalStore(sAbonnerNouvelleVersion, nouvelleVersionPrete, nonPrete);
  const [plusTard, setPlusTard] = useState(false);
  if (!prete || plusTard) return null;
  return (
    <div className="app-bandeau" role="status">
      <p className="m-0 font-bold text-texte">Une nouvelle version de Mémédoc est prête.</p>
      <div className="app-actions">
        <button type="button" className="app-principal" onClick={() => location.reload()}>
          <RefreshCw aria-hidden="true" className="size-5" />
          Mettre à jour
        </button>
        <button type="button" className="app-discret" onClick={() => setPlusTard(true)}>Plus tard</button>
      </div>
    </div>
  );
}

/** Dans Réglages : la version installée, et un bouton pour aller chercher la dernière tout de suite. */
export function VersionApp() {
  const { v } = useTon();
  const [etat, setEtat] = useState<ResultatRecherche | "recherche" | null>(null);
  const messages: Record<ResultatRecherche, string> = {
    "a-jour": v("Tu as la dernière version.", "Vous avez la dernière version."),
    nouvelle: "Nouvelle version trouvée : Mémédoc redémarre.",
    "hors-ligne": v("Pas de réseau. Réessaie quand le téléphone est connecté.", "Pas de réseau. Réessayez quand le téléphone est connecté."),
    indisponible: "Les mises à jour ne se vérifient que dans l’app installée.",
  };
  return (
    <fieldset>
      <legend>Version</legend>
      <p className="app-note">Mémédoc du {texteVersion()}. Les nouvelles versions s’installent d’elles-mêmes.</p>
      <div className="app-actions">
        <button
          type="button"
          disabled={etat === "recherche" || etat === "nouvelle"}
          onClick={async () => {
            setEtat("recherche");
            setEtat(await chercherMiseAJour());
          }}
        >
          <RefreshCw aria-hidden="true" className={`size-5 ${etat === "recherche" ? "motion-safe:animate-spin" : ""}`} />
          {etat === "recherche" ? "Vérification…" : "Vérifier les mises à jour"}
        </button>
      </div>
      {etat && etat !== "recherche" && <p className="app-bandeau" role="status">{messages[etat]}</p>}
    </fieldset>
  );
}
