"use client";

import { Lock } from "lucide-react";
import { useEffect, useRef } from "react";
import { HEURES_EXEMPLE } from "./exemple";
import { Telephone } from "./Telephone";

/** La carte de l'app en miniature, pour les petits téléphones de cette section (la vraie y serait illisible). */
function MiniCarte({ complete = false, arrivee = false }: { complete?: boolean; arrivee?: boolean }) {
  return (
    <div className="lp-mini-carte">
      <b>{complete ? "Doliprane 1000 mg" : "Doliprane"}</b>
      {complete && <small>1 comprimé · au moins 6 h d’écart · max 3 par jour</small>}
      <span className={arrivee ? "lp-mini-chiffres lp-arrivee" : "lp-mini-chiffres"}>
        <span className="lp-chiffre lp-chiffre-miel"><small>Notée</small>{HEURES_EXEMPLE.derniere}</span>
        {complete && <span className="lp-chiffre lp-chiffre-vert"><small>Aujourd’hui</small>1 / 3</span>}
      </span>
      <span className="lp-mini-prendre">{complete ? "J’ai pris maintenant" : "J’ai pris"}</span>
    </div>
  );
}

/** La prise reste sur le téléphone : la carte, et une étiquette qui le dit. Rien à toucher, la hauteur ne bouge pas. */
function SurLeTelephone() {
  return (
    <div className="lp-visuel">
      <div className="lp-reste">
        <Telephone className="lp-panneau-tel"><MiniCarte complete /></Telephone>
        <span className="lp-etiquette-reste"><Lock aria-hidden="true" />Reste ici</span>
      </div>
    </div>
  );
}

/** La prise notée chez l'aidant arrive chez le parent, une fois, quand les deux téléphones entrent à l'écran. */
function DeuxTelephones() {
  const duo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = duo.current;
    if (!el) return;
    const vu = new IntersectionObserver((es) => { if (es[0]?.isIntersecting) { el.classList.add("lp-joue"); vu.disconnect(); } }, { threshold: 0.6 });
    vu.observe(el);
    return () => vu.disconnect();
  }, []);
  return (
    <div className="lp-visuel">
      <div className="lp-duo" ref={duo}>
        <figure>
          <Telephone className="lp-duo-tel"><MiniCarte /></Telephone>
          <figcaption>Vous</figcaption>
        </figure>
        <svg className="lp-lien-sync" viewBox="0 0 40 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path className="lp-lien-sync-trait" d="M2 12h34" />
          <path d="m30 6 6 6-6 6" />
        </svg>
        <figure>
          <Telephone className="lp-duo-tel"><MiniCarte arrivee /></Telephone>
          <figcaption>Votre parent</figcaption>
        </figure>
      </div>
    </div>
  );
}

/** « Simple pour vous, discrète avec vos données » : la section vert franc, deux freins levés, chacun avec sa preuve. */
export function Confiance() {
  return (
    <section className="lp-profond lp-confiance" aria-labelledby="titre-points">
      <div className="lp-cadre lp-confiance-cadre">
        <h2 id="titre-points">Simple pour vous, discrète avec vos données</h2>
        <div className="lp-atouts">
          <article className="lp-atout">
            <SurLeTelephone />
            <h3>Vos données restent sur votre téléphone</h3>
            <p>Pas de compte à créer. Vos médicaments et vos prises restent sur votre téléphone, et sur ceux que vous choisissez de relier.</p>
          </article>
          <article className="lp-atout">
            <DeuxTelephones />
            <h3>Pour vous, un parent ou votre ado</h3>
            <p>Un aidant note les prises d’un proche. Votre ado a ses propres rappels, et vous recevez une notification quand c’est fait. Les téléphones se synchronisent directement entre eux.</p>
          </article>
        </div>
      </div>
    </section>
  );
}
