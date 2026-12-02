"use client";

import { useEffect, useRef, useState } from "react";
import type { EtatMedicament, Instant, PlafondSubstance, Probleme } from "@/lib/calcul/types";
import { estUnRepere, PLAFONDS_REFERENCE } from "@/lib/calcul/substances";
import { duree, heure, heureEtJour, mg } from "@/lib/format";
import { f } from "@/lib/i18n/fr";
import { BandeauProblemes } from "./BandeauProblemes";
import { useTon } from "./Ton";
import { DernieresPrises, type RecapCarte } from "./DernieresPrises";
import { LignePlaquette, SaisieAutreHeure } from "./ChampsFiche";
import { LignePause, TitreCarte } from "./OutilsCarte";
import type { MedicamentLocal, PriseLocale } from "@/lib/modele";
import { ajouterPrise, verifier } from "@/lib/actions";
import { auPluriel, doseEnTexte, doseVariable, enUnites, nombrePrevu, nombresPossibles, parPriseDe, uniteDe, uniteDuCompte } from "@/lib/dose";

interface Props {
  med: MedicamentLocal;
  etat: EtatMedicament;
  maintenant: Instant;
  fuseau: string;
  nomSubstance: (id: string) => string;
  /** Plafonds saisis par la personne : sans eux, un plafond de substance est un repère public. */
  plafondsUtilisateur: readonly PlafondSubstance[];
  onNote: (p: PriseLocale) => void;
  recap?: RecapCarte;
  /** Ouvre la fiche du médicament ; absent quand ce téléphone ne la règle pas (lecture seule). */
  modifier?: () => void;
}

export function CarteMedicament({ med, etat, maintenant, fuseau, nomSubstance, plafondsUtilisateur, onNote, recap, modifier }: Props) {
  const { t, v } = useTon();
  const [arme, setArme] = useState(false);
  const [autre, setAutre] = useState(false);
  const [problemes, setProblemes] = useState<{ a: Instant; nombre: number; liste: Probleme[] } | null>(null);
  // Dose qui varie (décision 83) : le nombre prévu à cette heure, ou `null` s'il se choisit en notant.
  const varie = doseVariable(med);
  const prevu = nombrePrevu(med, maintenant, fuseau);
  const { de, a: nombreMax } = parPriseDe(med);
  const [nombreAutre, setNombreAutre] = useState(prevu ?? de);
  const uniteCompte = uniteDuCompte(med);
  /** Dépassement d'un repère public, sans plafond d'ordonnance : il faut cocher « j'en parle à mon médecin ». */
  const [medecinCompris, setMedecinCompris] = useState(false);
  const minuteur = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(minuteur.current), []);

  const bloque = etat.prochaine === null;
  const statut = etat.possibleMaintenant ? "app-ok" : etat.maxAtteint || etat.raison === "substance" ? "app-arret" : "app-attente";
  const badge = etat.possibleMaintenant
    ? t.etat.possible
    : bloque
      ? t.etat.jamais
      : etat.maxAtteint
        ? t.etat.maximum
        : etat.raison === "substance"
          ? etat.substanceBloquante && estUnRepere(etat.substanceBloquante, plafondsUtilisateur)
            ? t.etat.repere
            : t.etat.plafond
          : f(t.etat.attendre, { heure: heure(etat.prochaine!, fuseau) });

  async function noter(a: Instant, nombre: number, forcer: Probleme[] = []) {
    const horsRegle = [...new Set(forcer.filter((p) => p.type !== "futur").map((p) => p.type))] as PriseLocale["horsRegle"];
    const p = await ajouterPrise(med.id, a, { horsRegle, nombre });
    setProblemes(null);
    setAutre(false);
    setArme(false);
    onNote(p);
  }

  /** Vérifie la prise ; s'il y a un problème, on l'explique et on demande une confirmation. */
  async function tenter(a: Instant, nombre: number) {
    const liste = await verifier(med.id, a, undefined, nombre);
    if (liste.some((p) => p.type === "futur")) {
      setProblemes({ a, nombre, liste });
      return;
    }
    if (!liste.length) return noter(a, nombre);
    setProblemes({ a, nombre, liste });
  }

  function clicPrincipal() {
    const nombre = prevu ?? de;
    if (etat.possibleMaintenant) return tenter(Date.now(), nombre);
    // Trop tôt : première pression = avertissement, deuxième = explication détaillée.
    if (!arme) {
      setArme(true);
      clearTimeout(minuteur.current);
      minuteur.current = setTimeout(() => setArme(false), 6000);
      return;
    }
    setArme(false);
    void tenter(Date.now(), nombre);
  }

  const titreId = `med-${med.id}`;
  const raison =
    etat.raison === "substance" && etat.substanceBloquante
      ? f(t.carte.raison.substance, { substance: nomSubstance(etat.substanceBloquante) })
      : etat.raison === "ecart" && etat.ecartAvec
        ? f(t.carte.raison.ecart, { duree: duree(etat.ecartAvec.heures * 3600_000), nom: etat.ecartAvec.nom })
        : etat.raison && etat.raison !== "ecart"
        ? t.carte.raison[etat.raison]
        : null;

  return (
    <section id={`carte-${med.id}`} className="app-carte scroll-mt-24" aria-labelledby={titreId}>
      <div className="app-carte-haut">
        <div>
          <TitreCarte fiche={med} id={titreId} modifier={modifier} />
          <div className="app-dose">
            {doseEnTexte(med)}
            {med.intervalleMinH > 0 && `\u00a0· au moins ${duree(med.intervalleMinH * 3600_000)} d’écart`}
            {med.maxPar24h > 0 && `\u00a0· max\u00a0${uniteCompte ? enUnites(med.maxPar24h, uniteCompte) : med.maxPar24h}\u00a0par\u00a0jour`}
          </div>
          <LignePlaquette fiche={med} maintenant={maintenant} fuseau={fuseau} />
          <LignePause fiche={med} />
        </div>
        <span className={`app-pastille ${statut}`}>{badge}</span>
      </div>

      {/* Possible : la pastille le dit déjà ; le grand chiffre ne sert qu'à l'heure d'après ou au blocage. */}
      {!etat.possibleMaintenant && <div className={`app-grand${bloque ? " app-grand-texte" : ""}`} aria-live="polite">
        {bloque ? (
          <>
            Plafond de {nomSubstance(etat.substanceBloquante ?? "")} plus bas qu’une seule prise
            <small>{v("Vérifie la quantité par prise et le plafond dans les réglages.", "Vérifiez la quantité par prise et le plafond dans les réglages.")}</small>
          </>
        ) : (
          <>
            {heureEtJour(etat.prochaine!, maintenant, fuseau)}
            <small>
              {f(t.carte.dans, { duree: duree(etat.prochaine! - maintenant) })}
              {raison && ` (${raison})`}
            </small>
          </>
        )}
      </div>}

      <div className="app-stats">
        <div className="app-stat">
          <b>{etat.derniere ? heureEtJour(etat.derniere, maintenant, fuseau) : "—"}</b>
          <span>{etat.derniere ? f(t.carte.ilYa, { duree: duree(maintenant - etat.derniere) }) : t.carte.derniere}</span>
        </div>
        <div className="app-stat">
          <b>{med.maxPar24h > 0 ? `${etat.nbAujourdhui} / ${med.maxPar24h}` : etat.nbAujourdhui}</b>
          <span>{uniteCompte ? `${auPluriel(uniteCompte).charAt(0).toUpperCase()}${auPluriel(uniteCompte).slice(1)} aujourd’hui` : t.carte.aujourdhui}</span>
          {med.maxPar24h > 0 && med.maxPar24h <= 12 && (
            <div className="app-points" aria-hidden="true">
              {Array.from({ length: med.maxPar24h }, (_, i) => (
                <i key={i} className={`app-point${i < etat.nbAujourdhui ? " app-plein" : ""}`} />
              ))}
            </div>
          )}
        </div>
      </div>

      {recap && <DernieresPrises ficheId={med.id} prises={recap.prises} maintenant={maintenant} fuseau={fuseau} journee={recap.journee} titre="Dernières prises" voirCalendrier={recap.voirCalendrier} />}

      {med.consignes && <p className="app-note">{med.consignes}</p>}
      {med.substances.some((s) => s.quantiteMgParPrise) && (
        <p className="app-note">
          Contient :{" "}
          {med.substances
            .filter((s) => s.quantiteMgParPrise)
            .map((s) => `${nomSubstance(s.substanceId)} ${mg(s.quantiteMgParPrise!)}`)
            .join(", ")}
        </p>
      )}

      {problemes ? (
        <BandeauProblemes problemes={problemes.liste} med={med} nomSubstance={nomSubstance}>
          {(() => {
            const futur = problemes.liste.some((p) => p.type === "futur");
            const reperes = problemes.liste.flatMap((p) =>
              p.type === "substance" && estUnRepere(p.substanceId, plafondsUtilisateur) ? [PLAFONDS_REFERENCE[p.substanceId]] : [],
            );
            const fermer = () => {
              setProblemes(null);
              setMedecinCompris(false);
            };
            return (
              <>
                {reperes.map((r) => r && (
                  <p key={r.nom} className="m-0">
                    {v(
                      `Ce plafond est le repère courant, pas celui de ton ordonnance (${r.source}). C’est une recommandation, pas une obligation.`,
                      `Ce plafond est le repère courant, pas celui de votre ordonnance (${r.source}). C’est une recommandation, pas une obligation.`,
                    )}
                  </p>
                ))}
                {reperes.length > 0 && (
                  <label className="app-case">
                    <input type="checkbox" checked={medecinCompris} onChange={(e) => setMedecinCompris(e.target.checked)} />
                    J’ai compris : pour en prendre plus, je dois d’abord en parler à mon médecin ou à mon pharmacien.
                  </label>
                )}
                <div className="app-actions">
                  {!futur && (
                    <button
                      type="button"
                      className="app-danger"
                      disabled={reperes.length > 0 && !medecinCompris}
                      onClick={() => {
                        setMedecinCompris(false);
                        void noter(problemes.a, problemes.nombre, problemes.liste);
                      }}
                    >
                      {reperes.length > 0 ? "Prendre quand même" : t.problemes.confirmer}
                    </button>
                  )}
                  <button type="button" onClick={fermer}>
                    Ne rien noter
                  </button>
                </div>
              </>
            );
          })()}
        </BandeauProblemes>
      ) : (
        <div className="app-actions">
          {etat.possibleMaintenant && varie && prevu === null ? (
            // Dose qui varie sans heure fixe : un bouton par nombre, « 1 gélule », « 2 gélules ».
            <div className="app-prendre-nombres" role="group" aria-labelledby={`${titreId}-pris`}>
              <span id={`${titreId}-pris`}>{t.carte.jaiPris} :</span>
              <div>
                {nombresPossibles(med).map((n) => (
                  <button key={n} type="button" className="app-prendre" onClick={() => void tenter(Date.now(), n)}>
                    {enUnites(n, uniteDe(med))}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <button
              type="button"
              className={`app-prendre${etat.possibleMaintenant ? "" : arme ? " app-arme" : " app-bientot"}`}
              onClick={clicPrincipal}
            >
              {etat.possibleMaintenant
                ? varie && prevu !== null
                  ? f(t.carte.jaiPrisNombre, { nombre: enUnites(prevu, uniteDe(med)) })
                  : t.carte.jaiPris
                : arme
                  ? t.carte.confirmerTot
                  : bloque
                    ? "Prise bloquée"
                    : f(t.carte.pasAvant, { heure: heure(etat.prochaine!, fuseau) })}
            </button>
          )}
          <button type="button" className="app-discret" aria-expanded={autre} onClick={() => setAutre(!autre)}>
            {varie ? t.carte.autreHeureNombre : t.carte.autreHeure}
          </button>
        </div>
      )}

      {autre && !problemes && (
        <SaisieAutreHeure
          bouton={t.carte.enregistrerHeure}
          maintenant={maintenant}
          fuseau={fuseau}
          onHeure={(a) => void tenter(a, varie ? nombreAutre : (prevu ?? de))}
          nombre={varie ? { valeur: nombreAutre, min: de, max: nombreMax, unite: uniteDe(med) ?? "prise", onChange: setNombreAutre } : undefined}
        />
      )}
    </section>
  );
}
