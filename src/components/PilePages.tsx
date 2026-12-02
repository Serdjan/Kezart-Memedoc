"use client";

import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { defilement, defiler } from "@/lib/defilement";

/**
 * Une pile de deux pages, comme la navigation des apps du téléphone (iOS) : la page ouverte, opaque,
 * arrive de la droite par-dessus la liste, qui recule d'un tiers et s'assombrit à peine ; au retour,
 * l'inverse. Les deux pages restent montées pendant le glissement, sans transparence.
 *
 * - Un glissement du doigt depuis le bord gauche de la page ouverte la ramène en suivant le doigt
 *   (app installée : iOS n'y a pas de geste retour à lui).
 * - Si le navigateur a déjà animé le retour lui-même (geste retour de Safari), on ne rejoue rien
 *   (`PopStateEvent.hasUAVisualTransition`).
 * - Chaque page garde sa position de défilement : la liste revient là où on l'avait laissée.
 */

/** Durée et courbe d'une page poussée sur iOS (valeurs reprises d'Ionic, transition « ios »). */
const GLISSE = { duration: 0.5, ease: [0.32, 0.72, 0, 1] } as const;
/** Recul de la liste sous la page ouverte, comme iOS. */
const RECUL = "-30%";
/** Largeur du bord qui accepte le geste retour, en pixels. */
const BORD = 28;

/** Moment du dernier retour d'historique que le navigateur a déjà animé lui-même. */
let retourAnimeLe = -Infinity;
if (typeof window !== "undefined") {
  window.addEventListener(
    "popstate",
    (e) => {
      if (
        (e as PopStateEvent & { hasUAVisualTransition?: boolean })
          .hasUAVisualTransition
      )
        retourAnimeLe = performance.now();
    },
    { capture: true },
  );
}
const retourAnimeParNavigateur = () => performance.now() - retourAnimeLe < 500;

export function PilePages({
  dessus,
  fermer,
  children,
}: {
  /** La page ouverte par-dessus la liste (`cle` change à chaque page), ou rien. */
  dessus: { cle: string; contenu: React.ReactNode } | null;
  /** Ferme la page ouverte (retour d'historique) : appelé à la fin du geste retour. */
  fermer: () => void;
  /** La liste, toujours montée sous la page ouverte. */
  children: React.ReactNode;
}) {
  const reduit = useReducedMotion();
  // 0 : la liste seule ; 1 : la page ouverte par-dessus.
  const progres = useMotionValue(dessus ? 1 : 0);
  const xBase = useTransform(progres, [0, 1], ["0%", RECUL]);
  const voile = useTransform(progres, [0, 1], [0, 0.1]);
  const xDessus = useTransform(progres, [0, 1], ["100%", "0%"]);
  const visibiliteBase = useTransform(progres, (p) =>
    p >= 1 ? "hidden" : "visible",
  );
  // Décalage vertical de la page qui n'est plus dans le flux, pour qu'elle ne saute pas quand le défilement change.
  const yBase = useMotionValue(0);
  const yDessus = useMotionValue(0);

  /** La page du dessus reste affichée le temps de son départ. */
  const [garde, setGarde] = useState(dessus);
  if (dessus && dessus.cle !== garde?.cle) setGarde(dessus);
  const affichee = dessus ?? garde;
  const defilementListe = useRef(0);
  const dernierDefilement = useRef(0);
  const fermeParGeste = useRef(false);
  const avant = useRef(dessus?.cle ?? null);
  const pile = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const suivre = () => (dernierDefilement.current = defilement());
    document.body.addEventListener("scroll", suivre, { passive: true });
    window.addEventListener("scroll", suivre, { passive: true });
    return () => {
      document.body.removeEventListener("scroll", suivre);
      window.removeEventListener("scroll", suivre);
    };
  }, []);

  useLayoutEffect(() => {
    const cle = dessus?.cle ?? null;
    const precedente = avant.current;
    avant.current = cle;
    if (cle === precedente) return;
    if (cle && precedente) return; // d'une page à une autre : on remplace sans glisser
    if (cle) {
      // Ouverture : la page commence en haut de l'écran (sans faire réapparaître ce qui est au-dessus de la pile),
      // la liste reste figée là où elle était.
      // Le haut de la pile se pose sous l'en-tête collant (sa marge de défilement, en CSS), jamais dessous.
      const s = defilementListe.current;
      const el = pile.current;
      const marge = el ? parseFloat(getComputedStyle(el).scrollMarginTop) || 0 : 0;
      const haut = Math.min(s, Math.max(0, (el?.getBoundingClientRect().top ?? 0) + defilement() - marge));
      yBase.set(haut - s);
      yDessus.set(0);
      defiler(haut);
      if (reduit) progres.set(1);
      else void animate(progres, 1, GLISSE);
      return;
    }
    // Retour : la liste reprend son défilement, la page qui part ne bouge pas à l'écran.
    const t = dernierDefilement.current;
    const s = defilementListe.current;
    yBase.set(0);
    defiler(s);
    yDessus.set(s - t);
    const fini = () => setGarde(null);
    if (reduit || fermeParGeste.current || retourAnimeParNavigateur()) {
      fermeParGeste.current = false;
      progres.set(0);
      fini();
    } else void animate(progres, 0, GLISSE).then(fini);
  }, [dessus, reduit, progres, yBase, yDessus]);

  /** Geste retour depuis le bord gauche : la page suit le doigt, puis se ferme ou revient. */
  const geste = useRef<{
    x0: number;
    y0: number;
    largeur: number;
    suivi: boolean | null;
    dernier: { x: number; t: number };
    vitesse: number;
  } | null>(null);
  const toucher = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dessus || e.button !== 0) return;
    const r = e.currentTarget.getBoundingClientRect();
    if (e.clientX - r.left > BORD) return;
    geste.current = {
      x0: e.clientX,
      y0: e.clientY,
      largeur: r.width,
      suivi: null,
      dernier: { x: e.clientX, t: e.timeStamp },
      vitesse: 0,
    };
  };
  const glisser = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = geste.current;
    if (!g) return;
    const dx = e.clientX - g.x0;
    if (g.suivi === null) {
      // On ne décide qu'après quelques pixels : un mouvement surtout vertical reste un défilement.
      if (Math.hypot(dx, e.clientY - g.y0) < 8) return;
      g.suivi = dx > Math.abs(e.clientY - g.y0);
      if (!g.suivi) return void (geste.current = null);
      e.currentTarget.setPointerCapture(e.pointerId);
      progres.stop();
    }
    const dt = Math.max(1, e.timeStamp - g.dernier.t);
    g.vitesse = (e.clientX - g.dernier.x) / dt;
    g.dernier = { x: e.clientX, t: e.timeStamp };
    progres.set(1 - Math.min(1, Math.max(0, dx / g.largeur)));
  };
  const lacher = () => {
    const g = geste.current;
    geste.current = null;
    if (!g?.suivi) return;
    // Lancé vers la droite, ou passé la moitié : la page se ferme ; sinon elle revient.
    const ferme = g.vitesse > 0.5 || (progres.get() < 0.5 && g.vitesse > -0.3);
    if (!ferme) return void animate(progres, 1, { ...GLISSE, duration: 0.35 });
    fermeParGeste.current = true;
    void animate(progres, 0, { ...GLISSE, duration: 0.3 }).then(fermer);
  };

  return (
    <div
      ref={pile}
      className="app-pile"
      onClickCapture={() => !dessus && (defilementListe.current = defilement())}
    >
      <motion.div
        className={`app-pile-page ${dessus ? "app-pile-dessous" : ""}`}
        style={{ x: xBase, y: yBase, visibility: visibiliteBase }}
        inert={!!dessus}
        aria-hidden={!!dessus || undefined}
      >
        {children}
        <motion.div
          className="app-pile-voile"
          style={{ opacity: voile }}
          aria-hidden="true"
        />
      </motion.div>
      {affichee && (
        <motion.div
          key={affichee.cle}
          className={`app-pile-page app-pile-haut ${dessus ? "" : "app-pile-dessous"}`}
          style={{ x: xDessus, y: yDessus }}
          inert={!dessus}
          aria-hidden={!dessus || undefined}
          onPointerDown={toucher}
          onPointerMove={glisser}
          onPointerUp={lacher}
          onPointerCancel={lacher}
        >
          {affichee.contenu}
        </motion.div>
      )}
    </div>
  );
}
