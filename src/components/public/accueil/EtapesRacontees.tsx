"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { HEURES_EXEMPLE } from "./exemple";
import { Telephone } from "./Telephone";

const ETAPES = [
  {
    titre: "Installez l’app depuis le navigateur",
    texte: "Sur iPhone avec Safari, sur Android avec Chrome. Mémédoc s’ajoute à l’écran d’accueil, sans passer par un magasin d’applications.",
  },
  {
    titre: "Ajoutez un rappel, Mémé vous guide",
    texte:
      "Mémé pose une question à la fois. Pour un médicament, photographiez l’ordonnance ou scannez la boîte, puis vérifiez chaque valeur. Pour des exercices ou un soin, quelques mots suffisent.",
  },
  {
    titre: "Cochez d’un appui quand c’est fait",
    texte: "« J’ai pris maintenant » ou « C’est fait », et l’heure est notée. Le calendrier des prises s’imprime ou s’enregistre en PDF pour la prochaine consultation.",
  },
];

/** Écran 1 : l'icône de Mémédoc parmi les autres apps. */
function EcranAccueil() {
  return (
    <div className="lp-ecran-accueil">
      {Array.from({ length: 5 }, (_, i) => <i key={`a${i}`} />)}
      <span className="lp-ecran-app">
        <Image src="/icons/icone-192.png" width={48} height={48} alt="" />
      </span>
      {Array.from({ length: 14 }, (_, i) => <i key={`b${i}`} />)}
    </div>
  );
}

/** Écran 2 : la ligne d'ordonnance, puis les valeurs lues, à vérifier. */
function EcranOrdonnance() {
  return (
    <div className="lp-ecran-ordonnance">
      <p className="lp-ordonnance">Doliprane 1000 mg<br />1 cp toutes les 6 h<br />max 3 par jour</p>
      <ul className="lp-lu">
        <li>1 comprimé</li>
        <li>6 h d’écart minimum</li>
        <li>3 au plus par jour</li>
      </ul>
      <span className="lp-mini-prendre">Enregistrer</span>
    </div>
  );
}

/** Écran 3 : la prise notée, et les jours de la semaine déjà notés. */
function EcranNote() {
  return (
    <div className="lp-ecran-note">
      <div className="lp-mini-carte">
        <b>Doliprane</b>
        <span className="lp-mini-chiffres">
          <span className="lp-chiffre lp-chiffre-miel"><small>Notée</small>{HEURES_EXEMPLE.derniere}</span>
          <span className="lp-chiffre lp-chiffre-vert"><small>Aujourd’hui</small>1 / 3</span>
        </span>
        <span className="lp-mini-prendre">✓ C’est noté</span>
      </div>
      <span className="lp-semaine">
        {Array.from({ length: 7 }, (_, i) => <i key={i} data-jour={i < 5 ? "note" : i === 5 ? "aujourdhui" : "a-venir"} />)}
      </span>
      <div className="lp-calendrier">
        <b>Calendrier des prises</b>
        <span>Sam. 28 · 08:05 · 14:20 · 21:10</span>
        <span>Ven. 27 · 08:30 · 15:00</span>
        <small>Exporter en PDF pour le médecin</small>
      </div>
    </div>
  );
}

const ECRANS = [EcranAccueil, EcranOrdonnance, EcranNote];

/**
 * « Trois étapes pour commencer ». Le téléphone reste fixe, sur ordinateur comme sur téléphone, et change d'écran
 * avec l'étape lue ; sa pastille dit le numéro. Les étapes défilent dessous, chacune sur sa carte de couleur.
 */
export function EtapesRacontees() {
  const [lue, setLue] = useState(1);
  const liste = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const etapes = [...(liste.current?.querySelectorAll<HTMLElement>("[data-etape]") ?? [])];
    // L'étape qui passe sous le téléphone (téléphone) ou au milieu de l'écran (ordinateur) choisit l'écran.
    const large = matchMedia("(min-width: 1024px)").matches;
    const suivi = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setLue(Number((e.target as HTMLElement).dataset.etape))),
      { rootMargin: large ? "-45% 0px -45% 0px" : "-62% 0px -30% 0px" },
    );
    etapes.forEach((e) => suivi.observe(e));
    return () => suivi.disconnect();
  }, []);

  return (
    <section className="lp-cadre lp-section lp-etapes" aria-labelledby="titre-etapes">
      <h2 id="titre-etapes">Trois étapes pour commencer</h2>
      <div className="lp-raconte">
        <div className="lp-fixe" aria-hidden="true">
          <span className="lp-pastille" data-etape={lue}>{lue}</span>
          <Telephone className="lp-fixe-tel">
            {ECRANS.map((Ecran, i) => (
              <div key={i} className="lp-fixe-ecran" data-actif={lue === i + 1}><Ecran /></div>
            ))}
          </Telephone>
        </div>
        <ol className="lp-etapes-liste" ref={liste}>
          {ETAPES.map((e, i) => (
            <li key={e.titre} className="lp-etape" data-etape={i + 1} data-lue={lue === i + 1}>
              <span className="lp-etape-numero">Étape {i + 1}</span>
              <h3>{e.titre}</h3>
              <p>{e.texte}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
