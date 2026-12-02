"use client";

import { HeartHandshake, Lightbulb, Plus } from "lucide-react";
import type { MedicamentLocal } from "@/lib/modele";
import { IDEES, type IdeeRappel } from "@/lib/quotidien/idees";
import { LienExterne } from "./LienExterne";
import { useLienInfo } from "./LienInfo";
import { ListeLignes } from "./ListeLignes";
import { useTon } from "./Ton";

/** Rythme proposé par une idée, en clair : « 10:00, 12:00, 15:00 et 17:00 », « toutes les 2 h ». */
function reglageEnTexte(idee: IdeeRappel): string {
  if (idee.reglage.mode === "quand_possible") return `Toutes les ${idee.reglage.toutesLesH} h`;
  const h = idee.reglage.heures;
  return h.length === 1 ? `Chaque jour à ${h[0]}` : `Chaque jour à ${h.slice(0, -1).join(", ")} et ${h.at(-1)}`;
}

interface Props {
  /** Rappels libres de la personne affichée : une idée déjà ajoutée n'est plus proposée. */
  fiches: MedicamentLocal[];
  ajouter: (idee: IdeeRappel) => void;
}

/**
 * Idées de rappels du quotidien, reprises de recommandations publiques (décision 37), sous les rappels
 * de la personne et séparées d'eux. Une idée déjà ajoutée disparaît d'ici : elle se modifie dans la liste du haut.
 * Toucher une idée ouvre le formulaire d'un rappel libre déjà rempli ; rien n'est ajouté sans « Enregistrer ».
 */
export function IdeesRappels({ fiches, ajouter }: Props) {
  const { v } = useTon();
  const lienInfo = useLienInfo();
  const restantes = IDEES.filter((idee) => !fiches.some((m) => m.ideeId === idee.id));
  return (
    <section aria-labelledby="idees-rappels" className="app-suggestions">
      <h2 id="idees-rappels" className="app-rubrique">
        <Lightbulb aria-hidden="true" className="size-5 flex-none text-accent" />
        Idées à ajouter
      </h2>
      {restantes.length > 0 && (
        <p className="app-note m-0">
          {v(
            "Des repères publics pour le quotidien. Tu choisis une idée, tu changes ce que tu veux, puis tu enregistres.",
            "Des repères publics pour le quotidien. Vous choisissez une idée, vous changez ce que vous voulez, puis vous enregistrez.",
          )}
        </p>
      )}
      <ListeLignes
        lignes={[
          ...restantes.map((idee) => ({
            cle: idee.id,
            icone: Plus,
            titre: idee.nom,
            detail: reglageEnTexte(idee),
            libelle: `${idee.nom}, ${reglageEnTexte(idee)}. Ajouter`,
            onClick: () => ajouter(idee),
          })),
          { cle: "conseils", icone: HeartHandshake, titre: "Conseils de Mémé, sans médicament", ...lienInfo("/conseils") },
        ]}
      />
    </section>
  );
}

/** « Pourquoi ce rappel » : ce que dit la source de l'idée, ce qui passe avant, et le lien vers la page. */
export function PourquoiIdee({ idee }: { idee: IdeeRappel }) {
  return (
    <aside className="app-bandeau" aria-label="Pourquoi ce rappel">
      <strong className="text-texte">Pourquoi ce rappel</strong>
      <span>{idee.pourquoi}</span>
      {idee.prudence && <span>{idee.prudence}</span>}
      <LienExterne href={idee.source.url}>
        Source : {idee.source.organisme}, « {idee.source.titre} »
      </LienExterne>
    </aside>
  );
}
