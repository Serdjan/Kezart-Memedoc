"use client";

import { useLiveQuery } from "dexie-react-hooks";
import type { ReactNode } from "react";
import { ecrireReglages, lireReglagesSansEcrire } from "@/lib/db";
import type { Reglages } from "@/lib/modele";
import { replanifier } from "@/lib/rappels/client";

type CleBooleenne = { [K in keyof Reglages]-?: Reglages[K] extends boolean ? K : never }[keyof Reglages];

/** Une case liée à un réglage oui/non, avec sa phrase d'explication. Les rappels sont recalculés à chaque changement. */
export function CaseReglage({ cle, libelle, note }: { cle: CleBooleenne; libelle: string; note: ReactNode }) {
  const actif = useLiveQuery(async () => (await lireReglagesSansEcrire())?.[cle] ?? false, [cle]) ?? false;
  return (
    <>
      <label className="app-case">
        <input type="checkbox" checked={actif} onChange={(e) => void ecrireReglages({ [cle]: e.target.checked }).then(() => replanifier())} />
        {libelle}
      </label>
      <p className="app-note m-0">{note}</p>
    </>
  );
}
