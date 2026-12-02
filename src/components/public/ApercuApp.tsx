"use client";

import Image from "next/image";
import { CarteMedicament } from "@/components/CarteMedicament";
import { FournisseurTon } from "@/components/Ton";
import { etatMedicament } from "@/lib/calcul/regles";
import { EXEMPLE, FUSEAU, HEURES_EXEMPLE, MAINTENANT, PRISES } from "./accueil/exemple";
import { texteNotification } from "@/lib/textesNotifications";
import { Telephone } from "./accueil/Telephone";
import { PERSO_PUBLIC } from "./Public";

const rien = () => {};

/** L'écran « Aujourd'hui » de l'app, tel qu'il s'affiche avec l'ordonnance d'exemple. */
export function EcranAujourdhui() {
  const etat = etatMedicament(EXEMPLE, PRISES, MAINTENANT, { journee: { fuseau: FUSEAU, debutHeure: 0 } });
  return (
    <>
      <p className="lp-ecran-titre">Aujourd’hui</p>
      <p className="lp-ecran-date">dimanche 29 novembre</p>
      <FournisseurTon perso={PERSO_PUBLIC}>
        <CarteMedicament
          med={EXEMPLE}
          etat={etat}
          maintenant={MAINTENANT}
          fuseau={FUSEAU}
          nomSubstance={(id) => id}
          plafondsUtilisateur={[]}
          onNote={rien}
        />
      </FournisseurTon>
    </>
  );
}

/**
 * La scène du premier écran, posée sur la cuisine de Mémé : le haut d'un téléphone qui montre la vraie carte de l'app
 * (même composant, même calcul), Mémé qui fait un clin d'œil et sa notification avec son vrai texte, vouvoyé.
 * Les valeurs sont celles d'une ordonnance d'exemple ; l'aperçu est inerte, rien ne s'enregistre.
 */
export function ApercuApp() {
  const notif = texteNotification("mamie-vous", "possible", "Doliprane");
  return (
    <figure className="lp-scene" aria-label={`Exemple : l’écran Aujourd’hui de Mémédoc et la notification « ${notif.body} »`}>
      <Image className="lp-scene-meme" src="/mascotte/clin-doeil.webp" width={160} height={160} alt="" priority />
      <div className="lp-bulle" aria-hidden="true">
        <b>Mémédoc · {HEURES_EXEMPLE.prochaine}</b>
        <span>{notif.body}</span>
      </div>
      <Telephone className="lp-scene-tel">
        <EcranAujourdhui />
      </Telephone>
    </figure>
  );
}
