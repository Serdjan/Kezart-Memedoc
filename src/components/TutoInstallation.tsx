"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { BookOpen, Bookmark, ChevronLeft, ChevronRight, Copy, EllipsisVertical, Glasses, History, Menu, Plus, RotateCw, Search, Share, SquarePlus, Star, Smartphone } from "lucide-react";
import Image from "next/image";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Telephone } from "./public/accueil/Telephone";

/**
 * Le tuto d'installation animé (décision 51) : un téléphone dessiné rejoue les gestes, étape par étape,
 * et la liste des étapes, à côté, dit la même chose en mots (le téléphone est décoratif).
 * L'étape en cours avance seule ; toucher une étape l'affiche et arrête la lecture. Mouvement réduit : rien ne bouge seul.
 */
export interface EtapeTuto {
  /** Le texte de l'étape, dans la liste. */
  texte: React.ReactNode;
  /** Ce que montre l'écran du téléphone. */
  ecran: "page" | "partager" | "feuille" | "ajouter" | "menu" | "installer" | "accueil";
}

const DUREE = 2800;

/** « ios26 » : le Safari compact d'iOS 26, où Partager se cache derrière le menu de la page (≡, à gauche de l'adresse). */
export type SystemeTuto = "ios" | "ios26" | "android";

export function TutoInstallation({ systeme, etapes }: { systeme: SystemeTuto; etapes: EtapeTuto[] }) {
  const reduit = useReducedMotion();
  const [i, setI] = useState(0);
  const [lecture, setLecture] = useState(true);
  const auto = lecture && !reduit;
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => setI((n) => (n + 1) % etapes.length), DUREE);
    return () => clearTimeout(t);
  }, [auto, i, etapes.length]);
  const choisir = (n: number) => {
    setLecture(false);
    setI((n + etapes.length) % etapes.length);
  };
  const ecran = etapes[i]!.ecran;

  return (
    <div className="app-tuto">
      <Telephone className="app-tuto-tel">
        <div className="app-tuto-ecran" data-systeme={systeme}>
          {systeme === "android" ? <EcranAndroid ecran={ecran} reduit={!!reduit} /> : <EcranIos ecran={ecran} reduit={!!reduit} compact={systeme === "ios26"} />}
        </div>
      </Telephone>
      <div className="app-tuto-texte">
        <ol className="app-tuto-etapes">
          {etapes.map((e, n) => (
            <li key={n} aria-current={n === i ? "step" : undefined}>
              <button type="button" onClick={() => choisir(n)}>
                <span className="app-tuto-numero" aria-hidden="true">{n + 1}</span>
                <span>{e.texte}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="app-tuto-commandes">
          <button type="button" aria-label="Étape précédente" onClick={() => choisir(i - 1)}><ChevronLeft aria-hidden="true" /></button>
          <span className="app-tuto-compte">Étape {i + 1} sur {etapes.length}</span>
          <button type="button" aria-label="Étape suivante" onClick={() => choisir(i + 1)}><ChevronRight aria-hidden="true" /></button>
        </div>
      </div>
    </div>
  );
}

/**
 * Le doigt : un rond soleil qui se pose sur ce qu'il faut toucher (l'élément marqué data-cible de l'étape), et pulse.
 * La position se mesure sans les transformations (offsetLeft/Top) : le doigt vise la place finale d'un panneau qui glisse.
 */
function Doigt({ ecran, reduit }: { ecran: EtapeTuto["ecran"]; reduit: boolean }) {
  const moi = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  useLayoutEffect(() => {
    const zone = moi.current?.parentElement;
    let el = zone?.querySelector<HTMLElement>(`[data-cible="${ecran}"]`) ?? null;
    if (!zone || !el) return setPos(null);
    let x = el.offsetWidth / 2, y = el.offsetHeight / 2;
    while (el && el !== zone) {
      x += el.offsetLeft;
      y += el.offsetTop;
      el = el.offsetParent as HTMLElement | null;
    }
    setPos({ x, y });
  }, [ecran]);
  return (
    <motion.span
      ref={moi}
      className="app-tuto-doigt"
      initial={false}
      animate={pos ? { left: pos.x, top: pos.y, opacity: 1 } : { opacity: 0 }}
      transition={reduit ? { duration: 0 } : { type: "spring", stiffness: 160, damping: 22 }}
    >
      {!reduit && <motion.i animate={{ scale: [1, 1.8], opacity: [0.6, 0] }} transition={{ duration: 1.1, repeat: Infinity, ease: "easeOut" }} />}
    </motion.span>
  );
}

/** Ce qui glisse depuis un bord : feuille de partage, menu, fenêtre. */
function Panneau({ visible, depuis, className, reduit, children }: { visible: boolean; depuis: "bas" | "haut" | "centre"; className: string; reduit: boolean; children: React.ReactNode }) {
  const cache = depuis === "bas" ? { y: "100%" } : depuis === "haut" ? { opacity: 0, scale: 0.9, y: -12 } : { opacity: 0, scale: 0.92 };
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className={className}
          initial={reduit ? false : cache}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={reduit ? { opacity: 0, transition: { duration: 0 } } : cache}
          transition={{ type: "spring", stiffness: 260, damping: 30 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** La page de Mémédoc ouverte dans le navigateur, en petit. */
function PageMemedoc() {
  return (
    <div className="app-tuto-page">
      <Image src="/mascotte/clin-doeil.webp" alt="" width={56} height={56} />
      <b>Mémédoc vous rappelle quand c’est l’heure</b>
      <i /><i /><i />
      <span className="app-tuto-bouton">Installer Mémédoc</span>
    </div>
  );
}

/** L'écran d'accueil du téléphone, où l'icône de Mémé arrive. */
function EcranAccueil({ reduit }: { reduit: boolean }) {
  return (
    <div className="app-tuto-apps">
      {Array.from({ length: 9 }, (_, n) => <i key={`a${n}`} />)}
      <motion.span
        className="app-tuto-icone"
        data-cible="accueil"
        initial={reduit ? false : { scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 14, delay: 0.2 }}
      >
        <Image src="/icons/icone-192.png" alt="" width={56} height={56} />
        <small>Mémédoc</small>
      </motion.span>
      {Array.from({ length: 10 }, (_, n) => <i key={`b${n}`} />)}
    </div>
  );
}

/** Safari sur iPhone. `compact` : la barre d'iOS 26 (retour, ≡ et adresse, onglets), où Partager passe par le menu de la page. */
function EcranIos({ ecran, reduit, compact }: { ecran: EtapeTuto["ecran"]; reduit: boolean; compact: boolean }) {
  return (
    <>
      {ecran === "accueil" ? <EcranAccueil reduit={reduit} /> : <PageMemedoc />}
      {ecran !== "accueil" && !compact && (
        <div className="app-tuto-safari">
          <span className="app-tuto-adresse">memedoc.fr</span>
          <span className="app-tuto-outils">
            <ChevronLeft /><ChevronRight /><span data-cible="partager" data-vise={ecran === "partager" || undefined}><Share /></span><BookOpen /><Copy />
          </span>
        </div>
      )}
      {ecran !== "accueil" && compact && (
        <div className="app-tuto-safari-compact">
          <span className="app-tuto-rond"><ChevronLeft /></span>
          <span className="app-tuto-adresse">
            <span data-cible="menu" data-vise={ecran === "menu" || ecran === "partager" || undefined}><Menu /></span>
            memedoc.fr
            <RotateCw />
          </span>
          <span className="app-tuto-rond"><Copy /></span>
        </div>
      )}
      <Panneau visible={compact && ecran === "partager"} depuis="centre" className="app-tuto-menu-page" reduit={reduit}>
        <span className="app-tuto-ligne" data-vise data-cible="partager"><Share />Partager</span>
        <span className="app-tuto-ligne"><Bookmark />Ajouter un signet</span>
        <span className="app-tuto-ligne"><Search />Rechercher sur la page</span>
        <span className="app-tuto-ligne"><Plus />Nouvel onglet</span>
      </Panneau>
      <Panneau visible={ecran === "feuille"} depuis="bas" className="app-tuto-feuille" reduit={reduit}>
        <span className="app-tuto-feuille-haut"><Image src="/icons/icone-192.png" alt="" width={36} height={36} /><b>Mémédoc</b><small>memedoc.fr</small></span>
        <span className="app-tuto-ligne"><Copy />Copier</span>
        <span className="app-tuto-ligne"><Glasses />Ajouter à la liste de lecture</span>
        <span className="app-tuto-ligne"><Star />Ajouter aux favoris</span>
        <span className="app-tuto-ligne" data-vise data-cible="feuille"><SquarePlus />Sur l’écran d’accueil</span>
      </Panneau>
      <Panneau visible={ecran === "ajouter"} depuis="bas" className="app-tuto-fenetre-ios" reduit={reduit}>
        <span className="app-tuto-barre"><small>Annuler</small><b>Écran d’accueil</b><strong data-vise data-cible="ajouter">Ajouter</strong></span>
        <span className="app-tuto-carte-app"><Image src="/icons/icone-192.png" alt="" width={56} height={56} /><span><b>Mémédoc</b><small>memedoc.fr</small></span></span>
        {compact && <span className="app-tuto-interrupteur">Ouvrir comme app web<i /></span>}
        <span className="app-tuto-clavier">{Array.from({ length: 29 }, (_, n) => <i key={n} />)}</span>
      </Panneau>
      <Doigt ecran={ecran} reduit={reduit} />
    </>
  );
}

function EcranAndroid({ ecran, reduit }: { ecran: EtapeTuto["ecran"]; reduit: boolean }) {
  return (
    <>
      {ecran !== "accueil" && (
        <div className="app-tuto-chrome">
          <span className="app-tuto-adresse">memedoc.fr</span>
          <span data-cible="partager" data-vise={ecran === "partager" || undefined}><EllipsisVertical /></span>
        </div>
      )}
      {ecran === "accueil" ? <EcranAccueil reduit={reduit} /> : <PageMemedoc />}
      <Panneau visible={ecran === "menu"} depuis="haut" className="app-tuto-menu" reduit={reduit}>
        <span className="app-tuto-ligne"><Plus />Nouvel onglet</span>
        <span className="app-tuto-ligne"><History />Historique</span>
        <span className="app-tuto-ligne"><Star />Favoris</span>
        <span className="app-tuto-ligne" data-vise data-cible="menu"><Smartphone />Installer l’application</span>
      </Panneau>
      <Panneau visible={ecran === "installer"} depuis="centre" className="app-tuto-fenetre-android" reduit={reduit}>
        <b>Installer l’application ?</b>
        <span className="app-tuto-carte-app"><Image src="/icons/icone-192.png" alt="" width={48} height={48} /><span><b>Mémédoc</b><small>memedoc.fr</small></span></span>
        <span className="app-tuto-actions"><small>Annuler</small><strong data-vise data-cible="installer">Installer</strong></span>
      </Panneau>
      <Doigt ecran={ecran} reduit={reduit} />
    </>
  );
}
