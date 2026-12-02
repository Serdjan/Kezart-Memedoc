"use client";

import { BellRing, Check, Copy, Smartphone } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { activerNotifications } from "@/lib/rappels/client";
import { GuideInstallation } from "./Accueil";
import { Mascotte } from "./Mascotte";
import { texteActivation } from "./Reglages";
import { CodeQR } from "./CodeQR";
import { useTon } from "./Ton";
import { EnvoyerTexte } from "./EnvoyerTexte";
import { sAbonnerAucun } from "@/lib/abonnement";

/** Téléphone ou tablette tactile : là où l'app peut s'installer. */
const estMobile = () => /iPhone|iPad|iPod|Android/.test(navigator.userAgent) || (navigator.userAgent.includes("Mac") && "ontouchend" in document);

/**
 * L'app ne fonctionne qu'installée : sans installation, pas de notifications, et le téléphone peut effacer
 * les données du navigateur. Cet écran ne laisse donc pas aller plus loin.
 */
export function InstallationObligatoire() {
  const { v } = useTon();
  const mobile = useSyncExternalStore(sAbonnerAucun, estMobile, () => true);
  const adresse = useSyncExternalStore(sAbonnerAucun, () => window.location.host, () => "");
  // L'adresse complète : un lien de notification (?carte=) ouvert sur l'ordinateur passe ainsi au téléphone.
  const lien = useSyncExternalStore(sAbonnerAucun, () => window.location.href, () => "");
  const [copie, setCopie] = useState(false);

  return (
    <main className="app-page">
      <Mascotte humeur="clin-doeil" taille={96}>
        {v(
          "Pour que je puisse te prévenir et garder tes données, il faut m’installer sur ton téléphone. C’est gratuit, et ça ne passe pas par l’App Store.",
          "Pour que je puisse vous prévenir et garder vos données, il faut m’installer sur votre téléphone. C’est gratuit, et ça ne passe pas par l’App Store.",
        )}
      </Mascotte>
      <h1>{v("Installe Mémédoc pour commencer", "Installez Mémédoc pour commencer")}</h1>

      {mobile ? (
        <>
          <GuideInstallation />
          <p className="app-note">
            {v(
              "Une fois installée, ferme cette page et ouvre Mémédoc depuis l’icône de Mémé : la suite se passe là.",
              "Une fois installée, fermez cette page et ouvrez Mémédoc depuis l’icône de Mémé : la suite se passe là.",
            )}
          </p>
        </>
      ) : (
        <section className="app-carte" aria-labelledby="titre-telephone">
          <span className="app-accord-icone" aria-hidden="true"><Smartphone strokeWidth={2} /></span>
          <h2 id="titre-telephone" className="m-0">Mémédoc s’utilise sur un téléphone</h2>
          <p>
            {v(
              "Sur un ordinateur, l’app ne peut pas te prévenir au bon moment. Vise ce code avec l’appareil photo de ton téléphone : Mémédoc s’ouvre, prête à installer.",
              "Sur un ordinateur, l’app ne peut pas vous prévenir au bon moment. Visez ce code avec l’appareil photo de votre téléphone : Mémédoc s’ouvre, prête à installer.",
            )}
          </p>
          {lien && <CodeQR texte={lien} legende={v("Code à scanner avec ton téléphone pour ouvrir Mémédoc", "Code à scanner avec votre téléphone pour ouvrir Mémédoc")} />}
          <p className="app-note">
            {v("Sans appareil photo, ouvre cette adresse dans Safari (iPhone) ou Chrome (Android) :", "Sans appareil photo, ouvrez cette adresse dans Safari (iPhone) ou Chrome (Android) :")}
          </p>
          <p className="app-adresse">{adresse}</p>
          <div className="app-actions">
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(window.location.href);
                  setCopie(true);
                } catch {
                  setCopie(false);
                }
              }}
            >
              <Copy aria-hidden="true" className="size-5" />
              Copier le lien
            </button>
            {lien && <EnvoyerTexte titre="Mémédoc" texte={lien}>M’envoyer le lien</EnvoyerTexte>}
          </div>
          {copie && <p className="app-note" role="status">{v("Lien copié. Envoie-le sur ton téléphone, par message ou par e-mail.", "Lien copié. Envoyez-le sur votre téléphone, par message ou par e-mail.")}</p>}
        </section>
      )}
    </main>
  );
}

/**
 * Les rappels sont la raison d'être de l'app : tant que les notifications ne sont pas activées, on ne va pas plus loin.
 * En cas de refus, l'écran dit comment les rouvrir dans les réglages du téléphone, et propose de réessayer.
 */
export function NotificationsObligatoires({ titre, actives = false }: { titre?: React.ReactNode; actives?: boolean }) {
  const { v, proche } = useTon();
  const [enCours, setEnCours] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <>
      <Mascotte humeur="clin-doeil" taille={96}>
        {proche
          ? v(`Pour te prévenir quand une prise de ${proche} redevient possible selon les réglages, j’ai besoin des notifications.`, `Pour vous prévenir quand une prise de ${proche} redevient possible selon les réglages, j’ai besoin des notifications.`)
          : v("Pour te prévenir au bon moment, j’ai besoin des notifications. C’est tout mon travail !", "Pour vous prévenir au bon moment, j’ai besoin des notifications. C’est tout mon travail !")}
      </Mascotte>
      {titre}
      <section className="app-carte" aria-label="Notifications">
        <span className="app-accord-icone" aria-hidden="true"><BellRing strokeWidth={2} /></span>
        <h2 className="m-0">{v("Active les notifications", "Activez les notifications")}</h2>
        <p>
          {v(
            "Le téléphone va te demander l’autorisation : appuie sur « Autoriser ». Tu choisiras ensuite, médicament par médicament, quand je te préviens.",
            "Le téléphone va vous demander l’autorisation : appuyez sur « Autoriser ». Vous choisirez ensuite, médicament par médicament, quand je vous préviens.",
          )}
        </p>
        {actives ? (
          <p className="app-bandeau app-reussite" role="status">
            <Check aria-hidden="true" className="app-icone-ligne mt-0" strokeWidth={2.5} />
            {v("C’est fait : je pourrai te prévenir.", "C’est fait : je pourrai vous prévenir.")}
          </p>
        ) : (
        <div className="app-actions">
          <button
            type="button"
            className="app-principal"
            disabled={enCours}
            onClick={async () => {
              setEnCours(true);
              try {
                const r = await activerNotifications();
                setMessage(r === "ok" ? "" : texteActivation(r, v));
              } finally {
                setEnCours(false);
              }
            }}
          >
            {enCours ? "Activation…" : message ? "Réessayer" : "Activer les notifications"}
          </button>
        </div>
        )}
        {message && !actives && <p className="app-bandeau app-attention" role="alert">{message}</p>}
      </section>
    </>
  );
}
