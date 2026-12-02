"use client";

import { useEffect } from "react";
import { UMAMI } from "@/lib/config";
import { nettoyerEnvoi, refusMesure } from "@/lib/mesureAudience";
import { ouvrirApp } from "../Porte";

declare global {
  interface Window {
    memedocAvantEnvoi?: typeof nettoyerEnvoi;
  }
}

/**
 * Charge Umami sur une page publique, sans cookie. Rien ne se charge si la mesure n'est pas configurée
 * ou si le visiteur l'a refusée. Ce composant n'est jamais rendu dans l'app installée.
 */
export function MesureAudience() {
  useEffect(() => {
    // Au premier rendu, la page d'accueil s'affiche aussi sous l'app : on ne mesure jamais l'app.
    if (!UMAMI.script || !UMAMI.site || refusMesure() || ouvrirApp()) return;
    if (document.querySelector("script[data-memedoc-mesure]")) return;
    window.memedocAvantEnvoi = nettoyerEnvoi;
    const s = document.createElement("script");
    s.defer = true;
    s.src = UMAMI.script;
    Object.assign(s.dataset, {
      websiteId: UMAMI.site,
      excludeSearch: "true",
      excludeHash: "true",
      doNotTrack: "true",
      beforeSend: "memedocAvantEnvoi",
      memedocMesure: "",
    });
    document.head.append(s);
  }, []);
  return null;
}
