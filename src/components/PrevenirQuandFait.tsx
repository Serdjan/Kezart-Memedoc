"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { estLibre, type MedicamentLocal } from "@/lib/modele";
import { nomPersonne, profilsVisibles, telephoneDeMineur } from "@/lib/profils";
import { nomDuLien } from "@/lib/sync/liens";
import { accepterDePrevenir, demanderAEtrePrevenu } from "@/lib/sync/prevenir";
import { liensDeLaPersonne } from "@/lib/sync/prevenirRegles";
import { useTon } from "./Ton";

/**
 * « Prévenir quand c'est fait » sur la fiche d'un médicament ou d'un rappel (décision 79), des deux côtés :
 * - sur le téléphone du parent, pour une personne reçue d'un autre téléphone : « Me prévenir quand Léa le fait » ;
 * - sur le téléphone suivi : un mineur lit que son parent est prévenu, un adulte l'accepte lui-même.
 * Rien ne s'affiche sans téléphone relié.
 */
export function PrevenirQuandFait({ fiche }: { fiche: Pick<MedicamentLocal, "id" | "profilId" | "genre"> }) {
  const { v } = useTon();
  const pairs = useLiveQuery(() => db.pairs.toArray(), []);
  const tous = useLiveQuery(() => db.profils.toArray(), []);
  if (!pairs || !tous) return null;
  const profils = profilsVisibles(tous);
  const libre = estLibre(fiche);
  const personne = profils.find((p) => p.id === fiche.profilId);
  const mineur = telephoneDeMineur(tous);
  const demandes = pairs.filter((p) => p.prevenirAutre?.[fiche.id]);
  // Un mineur ne demande pas à être prévenu : c'est son parent qui le fait.
  const parents = mineur ? [] : liensDeLaPersonne(pairs, fiche.profilId);
  if (!demandes.length && !parents.length) return null;

  // Chaque case s'enregistre aussitôt : elle ne marque pas la fiche comme modifiée (voir `Fiche`).
  const garder = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <fieldset onChange={garder} onInput={garder}>
      <legend>Prévenir quand c’est fait</legend>
      {parents.map((pair) => (
        <label key={pair.id} className="app-case">
          <input
            type="checkbox"
            checked={Boolean(pair.prevenirMoi?.[fiche.id])}
            onChange={(e) => void demanderAEtrePrevenu(pair.id, fiche.id, e.target.checked)}
          />
          {`Me prévenir quand ${personne ? nomPersonne(personne) : nomDuLien(pair, profils)} ${libre ? "le fait" : "note une prise"}`}
        </label>
      ))}
      {parents.length > 0 && (
        <p className="app-note m-0">
          {v(
            "Une notification arrive ici à chaque fois. Ton proche le voit écrit sur sa fiche, et un adulte doit l’accepter sur son téléphone.",
            "Une notification arrive ici à chaque fois. Votre proche le voit écrit sur sa fiche, et un adulte doit l’accepter sur son téléphone.",
          )}
        </p>
      )}
      {demandes.map((pair) => {
        const nom = nomDuLien(pair, profils);
        return mineur ? (
          <p key={pair.id} className="app-note m-0">
            {libre
              ? v(`${nom} reçoit une notification quand tu le fais.`, `${nom} reçoit une notification quand vous le faites.`)
              : v(`${nom} reçoit une notification quand tu notes une prise.`, `${nom} reçoit une notification quand vous notez une prise.`)}
          </p>
        ) : (
          <label key={pair.id} className="app-case">
            <input
              type="checkbox"
              checked={Boolean(pair.prevenirAccepte?.includes(fiche.id))}
              onChange={(e) => void accepterDePrevenir(pair.id, fiche.id, e.target.checked)}
            />
            {`Prévenir ${nom} quand ${libre ? "je le fais" : "je note une prise"} (${nom} l’a demandé)`}
          </label>
        );
      })}
    </fieldset>
  );
}
