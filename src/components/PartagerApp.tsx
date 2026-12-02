"use client";

import { SITE_URL } from "@/lib/config";
import { MESSAGE_RECOMMANDATION } from "@/lib/presentation";
import { useTon } from "./Ton";
import { EnvoyerTexte } from "./EnvoyerTexte";

/** Le titre de la page, et de sa ligne dans les Réglages. */
export const TITRE_PARTAGER_APP = "Envoyer Mémédoc à quelqu’un";

/**
 * Réglages, « Envoyer Mémédoc à quelqu’un » : un message prêt à envoyer avec le lien du site.
 * Le bouton le copie et ouvre le partage du téléphone (WhatsApp, SMS, e-mail, réseaux) ; sans partage, SMS ou e-mail.
 */
export function PartagerApp() {
  const { v } = useTon();
  const message = `${MESSAGE_RECOMMANDATION} ${SITE_URL}`;
  return (
    <fieldset>
      <legend>{TITRE_PARTAGER_APP}</legend>
      <p className="app-note">
        {v(
          "Ce message part avec le lien du site. Tu choisis à qui l’envoyer : WhatsApp, SMS, e-mail ou réseaux.",
          "Ce message part avec le lien du site. Vous choisissez à qui l’envoyer : WhatsApp, SMS, e-mail ou réseaux.",
        )}
      </p>
      <blockquote className="m-0 border-l-4 border-trait pl-3">{message}</blockquote>
      <EnvoyerTexte titre="Mémédoc" texte={message}>
        Envoyer le message
      </EnvoyerTexte>
    </fieldset>
  );
}
