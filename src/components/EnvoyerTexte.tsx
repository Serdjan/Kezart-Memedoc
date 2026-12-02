"use client";

import { Mail, MessageSquare, Share2 } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useTon } from "./Ton";

/**
 * Envoie un texte à quelqu'un : copie le texte, puis ouvre le partage du téléphone (SMS, e-mail,
 * messageries). Sans partage (ordinateur, vieux navigateur), propose un SMS ou un e-mail déjà rédigé.
 */
export function EnvoyerTexte({ titre, texte, children }: { titre: string; texte: string; children: ReactNode }) {
  const { v } = useTon();
  const [repli, setRepli] = useState(false);
  const [copie, setCopie] = useState(false);

  async function envoyer() {
    try {
      await navigator.clipboard.writeText(texte);
      setCopie(true);
    } catch {
      setCopie(false);
    }
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: titre, text: texte });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return; // fermé par la personne
      }
    }
    setRepli(true);
  }

  const corps = encodeURIComponent(texte);
  return (
    <div className="app-envoyer">
      <button type="button" onClick={() => void envoyer()}>
        <Share2 aria-hidden="true" className="size-5" />
        {children}
      </button>
      {repli && (
        <div className="app-actions" role="group" aria-label="Envoyer par">
          <a className="app-bouton" href={`sms:?&body=${corps}`}>
            <MessageSquare aria-hidden="true" className="size-5" /> Par SMS
          </a>
          <a className="app-bouton" href={`mailto:?subject=${encodeURIComponent(titre)}&body=${corps}`}>
            <Mail aria-hidden="true" className="size-5" /> Par e-mail
          </a>
        </div>
      )}
      {copie && (
        <p className="app-note" role="status">
          {v("Copié : tu peux aussi le coller dans n’importe quel message.", "Copié : vous pouvez aussi le coller dans n’importe quel message.")}
        </p>
      )}
    </div>
  );
}
