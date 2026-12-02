"use client";

import { Bell, BellPlus, Check, Download, QrCode, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ecrireReglages } from "@/lib/db";
import { avancement, type CleMiseEnRoute, type EtapeMiseEnRoute } from "@/lib/miseEnRoute";
import { Mascotte } from "./Mascotte";
import { NETTE } from "./Etapes";
import { useTon } from "./Ton";

const ICONES: Record<CleMiseEnRoute, LucideIcon> = { installer: Download, rappel: BellPlus, parent: QrCode, notifications: Bell };

/** Anneau d'avancement : la part faite se remplit quand une étape est cochée. */
function Anneau({ faites, total }: { faites: number; total: number }) {
  const reduit = useReducedMotion();
  const r = 22;
  const tour = 2 * Math.PI * r;
  return (
    <div className="app-anneau relative grid size-16 flex-none place-items-center" aria-hidden="true">
      <svg viewBox="0 0 56 56" className="absolute inset-0 size-full -rotate-90">
        <circle cx="28" cy="28" r={r} fill="none" strokeWidth="6" className="stroke-ok-fond" />
        <motion.circle
          cx="28" cy="28" r={r} fill="none" strokeWidth="6" strokeLinecap="round" className="stroke-accent"
          strokeDasharray={tour}
          initial={false}
          animate={{ strokeDashoffset: tour * (1 - faites / total) }}
          transition={reduit ? { duration: 0 } : { duration: 0.35, ease: NETTE }}
        />
      </svg>
      <span className="font-chiffres text-[0.95rem] font-bold">{faites}/{total}</span>
    </div>
  );
}

/**
 * Carte « mise en route » de l'écran du jour : quelques étapes pour que l'app serve bien, chacune avec son bouton.
 * Une étape cochée fait un petit « pop », et Mémé félicite quand tout est prêt. Elle ne parle jamais des prises.
 */
export function MiseEnRoute({ etapes, sobre, aller }: { etapes: EtapeMiseEnRoute[]; sobre: boolean; aller: (cle: CleMiseEnRoute) => void }) {
  const { v, proche, t } = useTon();
  const reduit = useReducedMotion();
  const { faites, total, fini } = avancement(etapes);
  const libelles: Record<CleMiseEnRoute, { titre: string; bouton: string }> = {
    installer: { titre: t.installerApp, bouton: "Voir comment" },
    rappel: { titre: proche ? `Ajouter un premier rappel pour ${proche}` : "Ajouter un premier rappel", bouton: "Ajouter" },
    parent: { titre: v("Relier ton téléphone à celui d’un parent", "Relier votre téléphone à celui d’un parent"), bouton: "Voir le QR code" },
    notifications: { titre: "Activer les notifications", bouton: "Activer" },
  };

  return (
    <section className="app-carte app-mise-en-route" aria-labelledby="titre-mise-en-route">
      <div className="flex items-center gap-3.5">
        <Anneau faites={faites} total={total} />
        <div className="min-w-0">
          <h2 id="titre-mise-en-route" className="m-0">{v("Ta mise en route", "Votre mise en route")}</h2>
          <p className="app-note">{fini ? "Tout est prêt." : `${faites} sur ${total} : ${v("encore un petit effort pour que je te serve bien.", "encore un petit effort pour que je vous serve bien.")}`}</p>
        </div>
      </div>

      {fini && !sobre && <Mascotte humeur="fiere">Bravo, tout est prêt ! Je m’occupe du reste.</Mascotte>}

      <ul className="app-etapes-route">
        {etapes.map(({ cle, fait }) => {
          const Icone = ICONES[cle];
          return (
            <li key={cle} className={fait ? "app-fait" : ""}>
              <span className="app-pastille-route" aria-hidden="true">
                <AnimatePresence initial={false} mode="popLayout">
                  {fait ? (
                    <motion.span
                      key="fait"
                      className="grid place-items-center"
                      initial={reduit ? { opacity: 0 } : { scale: 0.4, opacity: 0 }}
                      animate={reduit ? { opacity: 1 } : { scale: [0.4, 1.18, 1], opacity: 1 }}
                      transition={{ duration: 0.4, ease: NETTE }}
                    >
                      <Check strokeWidth={3} />
                    </motion.span>
                  ) : (
                    <motion.span key="a-faire" className="grid place-items-center" exit={{ opacity: 0, transition: { duration: 0.1 } }}>
                      <Icone strokeWidth={2} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
              <span className="min-w-0 flex-1">
                {libelles[cle].titre}
                {fait && <span className="sr-only"> : fait</span>}
              </span>
              {!fait && (
                <button type="button" onClick={() => aller(cle)} aria-label={`${libelles[cle].bouton} : ${libelles[cle].titre}`}>
                  {libelles[cle].bouton}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <div className="app-actions">
        <button type="button" className={fini ? undefined : "app-discret"} onClick={() => void ecrireReglages({ miseEnRouteRangeeLe: Date.now() })}>
          {fini ? "Ranger la carte" : "Masquer pour l’instant"}
        </button>
      </div>
    </section>
  );
}
