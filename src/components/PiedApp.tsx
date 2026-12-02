"use client";

import { useTon } from "./Ton";

/** Le pied de chaque écran de l'app : l'urgence et « pense-bête, pas un dispositif médical ». */
export function PiedApp() {
  const { t } = useTon();
  return (
    <footer className="app-pied">
      <p className="app-pied-urgence mb-2"><strong>{t.avertissementPermanent}</strong></p>
      <p>{t.pasDispositif}</p>
    </footer>
  );
}
