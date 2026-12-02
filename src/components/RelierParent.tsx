"use client";

import { useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { profilsVisibles } from "@/lib/profils";
import { partageDuLien } from "@/lib/sync/personnesPartagees";
import { nomDuLien } from "@/lib/sync/liens";
import { RelierTelephone } from "./Synchro";
import { useTon } from "./Ton";

/**
 * Téléphone d'un mineur : ses médicaments viennent du téléphone de son parent (décision 38).
 * Tant qu'aucun parent n'est relié, le QR code à lui montrer s'affiche tout de suite ; ensuite, une
 * phrase dit qui les ajoute. Le même bloc sert au premier lancement, sur Aujourd'hui et dans Mes rappels.
 */
export function RelierParent() {
  const { v } = useTon();
  const profils = useLiveQuery(() => db.profils.toArray(), []);
  const pairs = useLiveQuery(() => db.pairs.toArray(), []);
  // Un QR code affiché reste là jusqu'à la fin de l'échange, qui dit lui-même que c'est relié :
  // le retirer dès l'enregistrement du lien couperait l'échange avant que l'autre téléphone ait fini.
  const [qrAffiche, setQrAffiche] = useState(false);
  if (!profils || !pairs) return null;
  const visibles = profilsVisibles(profils);
  const moi = visibles.find((p) => p.estMoi);
  if (!moi) return null;
  const parents = pairs.filter((p) => partageDuLien(p, "").envoyes.includes(moi.id));
  if (!parents.length && !qrAffiche) setQrAffiche(true);

  if (parents.length && !qrAffiche)
    return (
      <p className="app-note m-0" id="relier-parent">
        {v(
          `Tes médicaments sont ajoutés par ${parents.map((p) => nomDuLien(p, visibles)).join(" et ")}, depuis son téléphone. Ils arrivent ici tout seuls, et tu notes tes prises.`,
          `Vos médicaments sont ajoutés par ${parents.map((p) => nomDuLien(p, visibles)).join(" et ")}, depuis son téléphone. Ils arrivent ici tout seuls, et vous notez vos prises.`,
        )}
      </p>
    );

  return (
    <div className="grid scroll-mt-4 gap-3" id="relier-parent">
      <p className="app-note m-0">
        {v(
          "Avant 18 ans, ce sont tes parents qui ajoutent tes médicaments, depuis leur téléphone. Montre ce QR code à ton parent.",
          "Avant 18 ans, ce sont vos parents qui ajoutent vos médicaments, depuis leur téléphone. Montrez ce QR code à votre parent.",
        )}
      </p>
      <RelierTelephone pourParent pairs={pairs} estPatient profils={visibles} actifId={moi.id} />
    </div>
  );
}
