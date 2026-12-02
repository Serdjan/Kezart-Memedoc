"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { memePersonne } from "@/lib/calcul/regles";
import { duree } from "@/lib/format";
import { estLibre } from "@/lib/modele";
import type { SaisieEcart } from "@/lib/ecarts";
import { useTon } from "./Ton";

interface Props {
  /** La fiche en cours (absente des choix). */
  medicamentId: string;
  profilId: string | undefined;
  valeur: SaisieEcart[];
  onChange: (v: SaisieEcart[]) => void;
}

/**
 * « Avec mes autres médicaments » : espacer cette fiche d'un autre médicament de la même personne,
 * d'un nombre d'heures que la personne tape elle-même (décision 52). Rien ne s'affiche tant que la
 * personne n'a pas d'autre médicament.
 */
export function ChampEcarts({ medicamentId, profilId, valeur, onChange }: Props) {
  const { v } = useTon();
  const tous = useLiveQuery(() => db.medicaments.toArray(), []) ?? [];
  const autres = tous
    .filter((m) => m.id !== medicamentId && !m.supprimeLe && !estLibre(m) && memePersonne(m, { profilId }))
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
  // Écarts réglés sur les autres fiches : ils valent aussi pour celle-ci.
  const reglesAilleurs = autres.flatMap((m) =>
    (m.espacerDe ?? []).filter((e) => e.medicamentId === medicamentId && !valeur.some((l) => l.medicamentId === m.id)).map((e) => ({ nom: m.nom, heures: e.heures })),
  );
  if (!autres.length) return null;
  const maj = (i: number, x: Partial<SaisieEcart>) => onChange(valeur.map((l, j) => (j === i ? { ...l, ...x } : l)));

  return (
    <fieldset>
      <legend>Avec mes autres médicaments</legend>
      <p className="app-note">
        {v(
          "Seulement si ton médecin, ton pharmacien ou la notice demande de ne pas le prendre en même temps qu’un autre médicament : indique l’écart à garder. L’app n’en propose aucun.",
          "Seulement si votre médecin, votre pharmacien ou la notice demande de ne pas le prendre en même temps qu’un autre médicament : indiquez l’écart à garder. L’app n’en propose aucun.",
        )}
      </p>
      {reglesAilleurs.map((e) => (
        <p key={e.nom} className="app-note">
          Déjà réglé sur la fiche de {e.nom} : au moins {duree(e.heures * 3600_000)} d’écart.
        </p>
      ))}
      {valeur.map((l, i) => (
        <div key={i} className="app-deux-colonnes">
          <label>
            Espacer de
            <select value={l.medicamentId} onChange={(e) => maj(i, { medicamentId: e.target.value })}>
              <option value="">Choisir…</option>
              {autres.map((m) => (
                <option key={m.id} value={m.id}>{m.nom}</option>
              ))}
            </select>
          </label>
          <label>
            Au moins (heures)
            <input inputMode="decimal" value={l.heures} onChange={(e) => maj(i, { heures: e.target.value })} />
          </label>
          <button type="button" className="app-discret col-span-2 justify-self-start" onClick={() => onChange(valeur.filter((_, j) => j !== i))}>
            Retirer cet écart
          </button>
        </div>
      ))}
      <div className="app-actions">
        <button type="button" onClick={() => onChange([...valeur, { medicamentId: "", heures: "" }])}>
          Espacer d’un autre médicament
        </button>
      </div>
    </fieldset>
  );
}
