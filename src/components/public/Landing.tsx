import Image from "next/image";
import { TriangleAlert } from "lucide-react";
import { dictionnaire } from "@/lib/i18n/fr";
import { ApercuApp } from "./ApercuApp";
import { SceneDuTheme } from "./SceneDuTheme";
import { Confiance } from "./accueil/Confiance";
import { EtapesRacontees } from "./accueil/EtapesRacontees";
import { BoutonInstaller, EnTetePublic, PERSO_PUBLIC, PiedPublic } from "./Public";

/**
 * La scène suit le thème : de nuit en mode sombre (choisi ou celui du téléphone), de jour en mode clair (décision 50).
 * Écrit avant le premier rendu, sur <html> (hors de l'arbre React) : pas de saut d'image ni d'écart d'hydratation.
 * SceneDuTheme la change ensuite avec le bouton soleil/lune. « #jour » ou « #nuit » dans l'adresse force une version.
 */
const SCRIPT_SCENE = `(function(){var d=document.documentElement,q=location.hash,t=d.dataset.theme;d.dataset.scene=q==="#jour"?"jour":q==="#nuit"?"nuit":t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches)?"nuit":"jour"})()`;

/** Le ruban qui défile sous l'ouverture. */
const RASSURANCES = ["Gratuit", "Sans compte", "Sans publicité", "Sur iPhone avec Safari", "Sur Android avec Chrome"];

/**
 * Page d'accueil publique, rendue au build. Elle vouvoie ses visiteurs.
 * Concept « L'heure de Mémé » : le temps passé depuis la dernière prise, et ce que disent les réglages.
 */
export function Landing() {
  const t = dictionnaire(PERSO_PUBLIC);
  return (
    <div className="lp-page lp-page-accueil">
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_SCENE }} />
      <SceneDuTheme />
      <a href="#contenu" className="lp-evitement">Aller au contenu</a>
      <div className="lp-cadre">
        <EnTetePublic />
      </div>
      <main id="contenu">
        <section className="lp-haut" aria-labelledby="titre-accueil">
          <div className="lp-cadre lp-haut-grille">
            <div className="lp-haut-texte">
              <h1 id="titre-accueil">Mémédoc vous rappelle quand c’est <span className="lp-surligne">l’heure</span></h1>
              <p className="lp-chapo">
                Vos médicaments, les exercices du kiné, un verre d’eau, une piqûre, vos règles, un parent ou votre ado à suivre :
                Mémédoc vous rappelle tout. Pour les médicaments, elle vous redit ce que disent les réglages recopiés de votre ordonnance.
              </p>
              <div className="lp-actions">
                <BoutonInstaller />
                <a href="#titre-etapes" className="lp-lien">Comment ça marche</a>
              </div>
            </div>
            <ApercuApp />
          </div>
        </section>

        {/* Une seule liste ; sa copie, pour un défilement sans fin, n'est qu'un décor caché aux lecteurs d'écran */}
        <div className="lp-ruban">
          <ul className="lp-ruban-piste" aria-label="En bref">
            {RASSURANCES.map((r) => <li key={r}>{r}</li>)}
          </ul>
          <div className="lp-ruban-piste" aria-hidden="true">
            {RASSURANCES.map((r) => <span key={r}>{r}</span>)}
          </div>
        </div>

        <EtapesRacontees />
        <Confiance />

        <section className="lp-cadre lp-section lp-fin" aria-labelledby="titre-relance">
          <div className="lp-relance">
            <Image className="lp-relance-meme" src="/mascotte/fiere.webp" alt="" width={160} height={160} />
            <div className="lp-relance-texte">
              <h2 id="titre-relance">Installez Mémédoc depuis votre navigateur</h2>
              <p>Sur iPhone avec Safari, sur Android avec Chrome. Gratuit, et sans compte.</p>
            </div>
            <BoutonInstaller />
          </div>
          <aside className="lp-alerte" aria-label="Avertissement">
            <TriangleAlert aria-hidden="true" />
            <p>
              <strong>{t.avertissementPermanent}</strong> {t.pasDispositif}
            </p>
          </aside>
        </section>

        {/* Le mot de la fin : Mémé nous parle, dans sa bulle */}
        <figure className="lp-cadre lp-mot">
          <Image className="lp-mot-meme" src="/mascotte/joyeuse.webp" alt="Mémé, la mascotte de Mémédoc" width={112} height={112} />
          <blockquote className="lp-mot-bulle">
            <p>Grâce à Mémédoc, l’application qui me rappelle quand c’est l’heure, et depuis, je n’oublie plus jamais mes médocs, mon verre d’eau, ma petite marche, ni mon shampoing&#8239;!</p>
          </blockquote>
        </figure>
      </main>
      <div className="lp-cadre">
        <PiedPublic />
      </div>
    </div>
  );
}
