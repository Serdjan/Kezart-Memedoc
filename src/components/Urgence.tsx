"use client";

import { Phone } from "lucide-react";
import { useTon } from "./Ton";

/** L'encart rouge « médecin ou 15 », le même partout ; `avant` ajoute une phrase devant (facultatif). */
export function Urgence({ avant }: { avant?: string }) {
  const { t } = useTon();
  return (
    <p className="app-urgence">
      <Phone aria-hidden="true" className="app-icone-ligne" />
      <span>
        {avant && <>{avant} </>}
        <strong>{t.avertissementPermanent}</strong>
      </span>
    </p>
  );
}
