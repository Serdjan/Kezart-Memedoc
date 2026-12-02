"use client";

import { BellRing } from "lucide-react";
import { useState } from "react";
import type { EtatMedicament, Instant } from "@/lib/calcul/types";
import { duree, heure, heureEtJour } from "@/lib/format";
import { useTon } from "./Ton";
import { DernieresPrises, type RecapCarte } from "./DernieresPrises";
import { SaisieAutreHeure, LignePlaquette } from "./ChampsFiche";
import { LignePause, TitreCarte } from "./OutilsCarte";
import type { MedicamentLocal, PriseLocale } from "@/lib/modele";
import { ajouterPrise, verifier } from "@/lib/actions";
import { prochaineHeureFixe } from "@/lib/rappels/planifier";
import { rythmeEnTexte } from "@/lib/rythme";

interface Props {
  rappel: MedicamentLocal;
  etat: EtatMedicament;
  maintenant: Instant;
  fuseau: string;
  onNote: (p: PriseLocale) => void;
  recap?: RecapCarte;
  /** Ouvre la fiche du rappel ; absent quand ce téléphone ne la règle pas (lecture seule). */
  modifier?: () => void;
}

/** Prochain rappel d'un rappel libre, ou `null` s'il n'y en a pas (sans rappel, ou jamais encore fait). */
export function prochainRappel(r: MedicamentLocal, etat: EtatMedicament, maintenant: Instant, fuseau: string): Instant | null {
  if (r.modeNotification === "heure_fixe") {
    const t = r.heuresFixes.map((h) => prochaineHeureFixe(h, maintenant, fuseau, r)).filter((x): x is Instant => x !== null);
    return t.length ? Math.min(...t) : null;
  }
  if (r.modeNotification === "quand_possible" && r.intervalleMinH > 0 && etat.derniere !== null) return etat.prochaine;
  return null;
}

/**
 * Carte d'un rappel libre. Elle rappelle le rythme choisi et note le geste quand il est fait,
 * plus tôt comme plus tard, sans jamais le retenir ni le conseiller.
 */
export function CarteRappel({ rappel, etat, maintenant, fuseau, onNote, recap, modifier }: Props) {
  const { v, t } = useTon();
  const [autre, setAutre] = useState(false);
  const [futur, setFutur] = useState(false);

  const prochain = prochainRappel(rappel, etat, maintenant, fuseau);
  const aFaire = prochain !== null && prochain <= maintenant;
  const pastille = etat.derniere === null ? "Pas encore fait" : aFaire ? "C’est l’heure" : prochain !== null ? `Prochain à ${heure(prochain, fuseau)}` : "Noté";

  async function noter(a: Instant) {
    const liste = await verifier(rappel.id, a);
    if (liste.length) return setFutur(true);
    const p = await ajouterPrise(rappel.id, a);
    setFutur(false);
    setAutre(false);
    onNote(p);
  }

  const titreId = `rap-${rappel.id}`;
  return (
    <section id={`carte-${rappel.id}`} className="app-carte app-carte-rappel scroll-mt-24" aria-labelledby={titreId}>
      <div className="app-carte-haut">
        <div>
          <TitreCarte fiche={rappel} id={titreId} modifier={modifier} />
          <div className="app-dose app-dose-rappel inline-flex items-center gap-1.5">
            <BellRing aria-hidden="true" size={16} strokeWidth={2} />
            {rythmeEnTexte(rappel)}
          </div>
          <LignePlaquette fiche={rappel} maintenant={maintenant} fuseau={fuseau} />
          <LignePause fiche={rappel} />
        </div>
        <span className={`app-pastille ${aFaire || etat.derniere === null ? "app-ok" : "app-attente"}`}>{pastille}</span>
      </div>

      <div className={`app-grand${aFaire || prochain === null ? " app-grand-texte" : ""}`} aria-live="polite">
        {aFaire ? (
          <>
            {v("C’est l’heure que tu as réglée", "C’est l’heure que vous avez réglée")}
            <small>Depuis {heureEtJour(prochain, maintenant, fuseau)}</small>
          </>
        ) : prochain !== null ? (
          <>
            {heureEtJour(prochain, maintenant, fuseau)}
            <small>{rappel.statut === "pause" ? `Dans ${duree(prochain - maintenant)}, sans notification` : `Prochain rappel dans ${duree(prochain - maintenant)}`}</small>
          </>
        ) : etat.derniere === null ? (
          v("Coche-le la première fois que c’est fait.", "Cochez-le la première fois que c’est fait.")
        ) : (
          "Pas de rappel réglé"
        )}
      </div>

      <div className="app-stats">
        <div className="app-stat">
          <b>{etat.derniere ? heureEtJour(etat.derniere, maintenant, fuseau) : "—"}</b>
          <span>{etat.derniere ? maintenant - etat.derniere < 60_000 ? "Dernière fois, à l’instant" : `Dernière fois, il y a ${duree(maintenant - etat.derniere)}` : "Dernière fois"}</span>
        </div>
        <div className="app-stat">
          <b>{etat.nbAujourdhui}</b>
          <span>Aujourd’hui</span>
        </div>
      </div>

      {recap && <DernieresPrises ficheId={rappel.id} prises={recap.prises} maintenant={maintenant} fuseau={fuseau} journee={recap.journee} titre="Dernières fois" voirCalendrier={recap.voirCalendrier} />}

      {rappel.consignes && <p className="app-note">{rappel.consignes}</p>}

      {futur && (
        <div className="app-bandeau app-arret" role="alert">
          <strong>{t.problemes.futur}</strong>
          <p className="m-0">{t.problemes.futurAide}</p>
          <div className="app-actions">
            <button type="button" onClick={() => setFutur(false)}>Ne rien noter</button>
          </div>
        </div>
      )}

      {!futur && (
        <div className="app-actions">
          <button type="button" className="app-prendre" onClick={() => void noter(Date.now())}>
            C’est fait
          </button>
          <button type="button" className="app-discret" aria-expanded={autre} onClick={() => setAutre(!autre)}>
            Autre heure
          </button>
        </div>
      )}

      {autre && !futur && (
        <SaisieAutreHeure bouton={"Enregistrer à cette heure"} maintenant={maintenant} fuseau={fuseau} onHeure={(a) => void noter(a)} />
      )}
    </section>
  );
}
