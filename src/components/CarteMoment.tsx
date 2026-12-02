"use client";

import { useState } from "react";
import type { Instant, Probleme } from "@/lib/calcul/types";
import { heure } from "@/lib/format";
import type { MedicamentLocal, PriseLocale } from "@/lib/modele";
import type { Moment } from "@/lib/moments";
import { nomsEnListe } from "@/lib/textesNotifications";
import { ajouterPrise, verifier } from "@/lib/actions";
import { doseEnTexte, enUnites, nombrePrevu, uniteDe } from "@/lib/dose";
import { BandeauProblemes } from "./BandeauProblemes";
import { useTon } from "./Ton";

interface Props {
  moment: Moment;
  fuseau: string;
  nomSubstance: (id: string) => string;
  onNote: (p: PriseLocale[]) => void;
}

/**
 * Plusieurs médicaments réglés à la même heure fixe : un seul bouton pour tout noter (décision 52).
 * Si l'une des prises ne respecte pas les réglages, rien n'est noté : chacune se note alors sur sa
 * propre carte, avec sa double confirmation.
 */
export function CarteMoment({ moment, fuseau, nomSubstance, onNote }: Props) {
  const { v } = useTon();
  const [problemes, setProblemes] = useState<{ med: MedicamentLocal; problemes: Probleme[] }[] | null>(null);
  const titreId = `moment-${moment.heure}`;
  /** Le nombre de chaque fiche à cette heure : celui réglé pour l'heure quand la dose varie (décision 83). */
  const nombreA = (med: MedicamentLocal) => nombrePrevu(med, moment.a, fuseau) ?? 1;

  async function toutNoter() {
    const a: Instant = Date.now();
    const verifies = await Promise.all(moment.medicaments.map(async (med) => ({ med, problemes: await verifier(med.id, a, undefined, nombreA(med)) })));
    const bloques = verifies.filter((x) => x.problemes.length);
    if (bloques.length) return setProblemes(bloques);
    const notees: PriseLocale[] = [];
    for (const med of moment.medicaments) notees.push(await ajouterPrise(med.id, a, { nombre: nombreA(med) }));
    onNote(notees);
  }

  return (
    <section className="app-carte" aria-labelledby={titreId}>
      <div className="app-carte-haut">
        <div>
          <h3 className="app-nom" id={titreId}>{nomsEnListe(moment.medicaments.map((m) => m.nom))}</h3>
          {moment.medicaments.map((m) => (
            <div key={m.id} className="app-dose">{m.nom}{uniteDe(m) ? ` : ${enUnites(nombreA(m), uniteDe(m))}` : doseEnTexte(m) ? ` : ${doseEnTexte(m)}` : ""}</div>
          ))}
        </div>
        <span className="app-pastille app-attente">Ensemble à {heure(moment.a, fuseau)}</span>
      </div>
      {problemes ? (
        <BandeauProblemes problemes={problemes} nomSubstance={nomSubstance}>
          <p className="m-0">
            {v("Rien n’a été noté. Note-les une par une sur leurs cartes, plus bas.", "Rien n’a été noté. Notez-les une par une sur leurs cartes, plus bas.")}
          </p>
          <div className="app-actions">
            <button type="button" onClick={() => setProblemes(null)}>Fermer</button>
          </div>
        </BandeauProblemes>
      ) : (
        <div className="app-actions">
          <button type="button" className="app-prendre" onClick={() => void toutNoter()}>
            J’ai tout pris
          </button>
        </div>
      )}
    </section>
  );
}
