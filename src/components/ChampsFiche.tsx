"use client";

import { useId, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import type { Instant } from "@/lib/calcul/types";
import type { MedicamentLocal } from "@/lib/modele";
import { cleJourLocal, heureLocale, instantDepuisJourEtHeure } from "@/lib/calcul/temps";
import { MINUTE } from "@/lib/calcul/types";
import { ajouterJours, type CleJour } from "@/lib/periode";
import { BoutonsChoix } from "./Etapes";
import { lirePlaquette, PLAQUETTE_MAX_JOURS, plaquetteDuJour, type Plaquette } from "@/lib/rythme";
import { enUnites } from "@/lib/dose";

/**
 * Morceaux communs aux fiches (médicament, rappel libre) et à leurs cartes.
 * Un motif présent deux fois vit ici, une seule fois.
 */

/**
 * Statut d'une fiche : en cours ou terminé. Les notifications en pause (décision 84) restent « en cours » :
 * elles se règlent par la case de pause, à côté des notifications, et par la pause de la carte.
 */
export function ChampStatut({ valeur, onChange }: { valeur: MedicamentLocal["statut"]; onChange: (s: MedicamentLocal["statut"]) => void }) {
  return (
    <label>
      Statut
      <span className="app-aide">Terminé : la fiche quitte l’écran du jour, ses prises restent dans le Calendrier</span>
      <select value={valeur === "termine" ? "termine" : "en-cours"} onChange={(e) => onChange(e.target.value === "termine" ? "termine" : "actif")}>
        <option value="en-cours">En cours</option>
        <option value="termine">Terminé</option>
      </select>
    </label>
  );
}

/**
 * La pause des notifications dans la fiche : le même réglage que la pause de la carte du jour (décision 84).
 * Elle ne se montre que pour une fiche en cours qui a des notifications.
 */
export function CasePause({ statut, onChange }: { statut: MedicamentLocal["statut"]; onChange: (s: MedicamentLocal["statut"]) => void }) {
  if (statut === "termine") return null;
  return (
    <>
      <label className="app-case">
        <input type="checkbox" checked={statut === "pause"} onChange={(e) => onChange(e.target.checked ? "pause" : "actif")} />
        Mettre les notifications en pause
      </label>
      <p className="app-note m-0">La carte reste sur l’écran du jour, sans notification, jusqu’à ce que la case soit décochée.</p>
    </>
  );
}

/** Message quand aucune heure fixe n'est choisie, pour un médicament comme pour un rappel. */
export const heureManquante = (v: (tu: string, vous: string) => string) =>
  v("Choisis au moins une heure, puis touche « Ajouter ».", "Choisissez au moins une heure, puis touchez « Ajouter ».");

/** L'heure que le sélecteur propose : 08:00 au départ, puis une heure après la dernière choisie. */
function heureProposee(heures: string[]): string {
  const derniere = heures.at(-1);
  if (!derniere) return "08:00";
  const h = Math.min(Number(derniere.slice(0, 2)) + 1, 23);
  return `${String(h).padStart(2, "0")}:${derniere.slice(3)}`;
}

/** Un nombre qu'on règle avec « − » et « + », sans clavier : le nombre de gélules d'une prise, par exemple. */
export function Compteur({
  libelle,
  valeur,
  min,
  max,
  texte,
  onChange,
}: {
  libelle: string;
  valeur: number;
  min: number;
  max: number;
  /** Ce qui s'affiche entre les deux boutons : « 2 gélules ». Par défaut, le nombre seul. */
  texte?: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className="app-compteur" role="group" aria-label={libelle}>
      <button type="button" aria-label={`${libelle} : moins`} disabled={valeur <= min} onClick={() => onChange(valeur - 1)}>
        <Minus aria-hidden="true" className="size-5" />
      </button>
      <output aria-live="polite">{texte ?? valeur}</output>
      <button type="button" aria-label={`${libelle} : plus`} disabled={valeur >= max} onClick={() => onChange(valeur + 1)}>
        <Plus aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}

/** Dose qui varie à heures fixes : le nombre de chaque heure, entre `de` et `a` (décision 83). */
export interface NombresAuxHeures {
  de: number;
  a: number;
  unite: string;
  valeurs: Record<string, number>;
  onChange: (valeurs: Record<string, number>) => void;
}

/**
 * Heures fixes, pour un médicament comme pour un rappel : on choisit une heure dans le sélecteur
 * du téléphone, on l'ajoute, et chaque heure devient une puce qu'un « × » retire. Rien à taper.
 * Quand la dose varie, chaque heure devient une ligne avec son nombre (`nombres`).
 */
export function ChampHeuresFixes({ heures, onChange, nombres }: { heures: string[]; onChange: (h: string[]) => void; nombres?: NombresAuxHeures }) {
  const id = useId();
  const [choix, setChoix] = useState(() => heureProposee(heures));
  const deja = heures.includes(choix);
  const ajouter = () => {
    if (!choix || deja) return;
    const suite = [...heures, choix].sort();
    onChange(suite);
    setChoix(heureProposee(suite));
  };
  return (
    <div role="group" aria-labelledby={`${id}-titre`} className="grid gap-2">
      <span id={`${id}-titre`} className="text-[0.95rem] font-bold">Heures du rappel</span>
      {heures.length > 0 && nombres ? (
        <ul className="app-heures-nombres" aria-label="Heures choisies">
          {heures.map((h) => {
            const n = Math.min(Math.max(nombres.valeurs[h] ?? nombres.de, nombres.de), nombres.a);
            return (
              <li key={h}>
                <b>{h}</b>
                <Compteur
                  libelle={`À ${h}`}
                  valeur={n}
                  min={nombres.de}
                  max={nombres.a}
                  texte={enUnites(n, nombres.unite)}
                  onChange={(x) => nombres.onChange({ ...nombres.valeurs, [h]: x })}
                />
                <button type="button" className="app-retirer" aria-label={`Retirer ${h}`} onClick={() => onChange(heures.filter((x) => x !== h))}>
                  <X aria-hidden="true" className="size-5" />
                </button>
              </li>
            );
          })}
        </ul>
      ) : heures.length > 0 ? (
        <ul className="app-puces" aria-label="Heures choisies">
          {heures.map((h) => (
            <li key={h} className="app-puce">
              {h}
              <button type="button" aria-label={`Retirer ${h}`} onClick={() => onChange(heures.filter((x) => x !== h))}>
                <X aria-hidden="true" className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="app-note">Aucune heure pour l’instant.</p>
      )}
      <div className="app-ligne">
        <label className="sr-only" htmlFor={id}>Heure à ajouter</label>
        <input id={id} type="time" value={choix} onChange={(e) => setChoix(e.target.value)} className="app-heure-saisie w-auto flex-[1_1_120px]" />
        <button type="button" onClick={ajouter} disabled={deja || !choix}>
          <Plus aria-hidden="true" className="size-5" />
          {deja ? "Déjà ajoutée" : "Ajouter"}
        </button>
      </div>
    </div>
  );
}

/** Saisie d'une plaquette (jours de prise puis jours d'arrêt), telle que tapée. */
export interface SaisiePlaquette {
  active: boolean;
  prise: string;
  arret: string;
}

export const saisiePlaquette = (p: Plaquette | null | undefined): SaisiePlaquette =>
  p ? { active: true, prise: String(p.prise), arret: String(p.arret) } : { active: false, prise: "", arret: "" };

/** La plaquette saisie, `null` sans plaquette, ou un message d'erreur. */
export function lireSaisiePlaquette(
  s: SaisiePlaquette,
  premierJour: string | null,
  v: (tu: string, vous: string) => string,
): { plaquette: Plaquette | null } | { erreur: string } {
  if (!s.active) return { plaquette: null };
  const plaquette = lirePlaquette(s.prise, s.arret);
  if (!plaquette)
    return { erreur: v(`Indique le nombre de jours de prise et de jours d’arrêt, de 1 à ${PLAQUETTE_MAX_JOURS}.`, `Indiquez le nombre de jours de prise et de jours d’arrêt, de 1 à ${PLAQUETTE_MAX_JOURS}.`) };
  if (!premierJour)
    return { erreur: v("Touche dans le calendrier le premier jour de la plaquette : les jours se comptent à partir de lui.", "Touchez dans le calendrier le premier jour de la plaquette : les jours se comptent à partir de lui.") };
  return { plaquette };
}

/** Jours de prise puis jours d'arrêt, en boucle (une pilule 21 + 7…). Aucun nombre n'est proposé. */
export function ChampPlaquette({ valeur, onChange }: { valeur: SaisiePlaquette; onChange: (s: SaisiePlaquette) => void }) {
  return (
    <>
      <label className="app-case">
        <input type="checkbox" checked={valeur.active} onChange={(e) => onChange({ ...valeur, active: e.target.checked })} />
        Avec des jours d’arrêt (une plaquette de pilule, par exemple)
      </label>
      {valeur.active && (
        <>
          <div className="app-deux-colonnes">
            <label>
              Jours de prise
              <input inputMode="numeric" value={valeur.prise} onChange={(e) => onChange({ ...valeur, prise: e.target.value })} />
            </label>
            <label>
              Puis jours d’arrêt
              <input inputMode="numeric" value={valeur.arret} onChange={(e) => onChange({ ...valeur, arret: e.target.value })} />
            </label>
          </div>
          <p className="app-note m-0">
            Comme sur la notice ou l’ordonnance. Les jours se comptent depuis le premier jour choisi dans le calendrier : pas de rappel les jours d’arrêt.
          </p>
        </>
      )}
    </>
  );
}

/** Sur une carte : où en est la plaquette aujourd'hui, si la fiche en a une. */
export function LignePlaquette({ fiche, maintenant, fuseau }: { fiche: Pick<MedicamentLocal, "plaquette" | "dateDebut">; maintenant: Instant; fuseau: string }) {
  const texte = plaquetteDuJour(fiche, cleJourLocal(maintenant, fuseau));
  return texte ? <div className="app-dose">{`Plaquette : ${texte.charAt(0).toLowerCase()}${texte.slice(1)}`}</div> : null;
}

export function CaseRelance({ valeur, onChange }: { valeur: boolean; onChange: (b: boolean) => void }) {
  return (
    <label className="app-case">
      <input type="checkbox" checked={valeur} onChange={(e) => onChange(e.target.checked)} />
      Relancer si rien n’est noté après le rappel
    </label>
  );
}

/** Un jour et une heure locaux, tels que la personne les choisit. */
export interface JourHeure {
  jour: CleJour;
  heure: string;
}

type ChoixJour = "aujourdhui" | "hier" | "autre";

/**
 * Le jour et l'heure d'une prise passée : Aujourd'hui, Hier ou Autre jour (vraies dates du téléphone,
 * décision 86), puis l'heure. Sert à « Autre heure » sur les cartes et à « Changer l'heure » du Calendrier.
 * Une heure d'aujourd'hui pas encore venue le dit tout de suite et propose la veille, en un toucher.
 */
export function ChoixJourHeure({
  valeur,
  onChange,
  maintenant,
  fuseau,
  libelleHeure = "Heure",
}: {
  valeur: JourHeure;
  onChange: (v: JourHeure) => void;
  maintenant: Instant;
  fuseau: string;
  libelleHeure?: string;
}) {
  const id = useId();
  const aujourdhui = cleJourLocal(maintenant, fuseau);
  const hier = ajouterJours(aujourdhui, -1);
  const [autre, setAutre] = useState(valeur.jour !== aujourdhui && valeur.jour !== hier);
  const choix: ChoixJour = autre ? "autre" : valeur.jour === hier ? "hier" : "aujourdhui";
  const choisir = (c: ChoixJour) => {
    setAutre(c === "autre");
    if (c === "aujourdhui") onChange({ ...valeur, jour: aujourdhui });
    if (c === "hier") onChange({ ...valeur, jour: hier });
    if (c === "autre" && valeur.jour >= hier) onChange({ ...valeur, jour: ajouterJours(aujourdhui, -2) });
  };
  const a = instantDepuisJourEtHeure(valeur.jour, valeur.heure, fuseau);
  const pasEncore = a !== null && a > maintenant + MINUTE && valeur.jour === aujourdhui;
  return (
    <div className="app-jour-heure">
      <div role="group" aria-labelledby={`${id}-jour`} className="grid gap-1.5">
        <span id={`${id}-jour`} className="text-[0.95rem] font-bold">Jour</span>
        <BoutonsChoix<ChoixJour>
          colonnes={3}
          estChoisi={(c) => c === choix}
          choisir={choisir}
          options={[
            { valeur: "aujourdhui", libelle: "Aujourd’hui" },
            { valeur: "hier", libelle: "Hier" },
            { valeur: "autre", libelle: "Autre jour" },
          ]}
        />
      </div>
      <div className={autre ? "app-deux-colonnes" : "grid"}>
        {autre && (
          <label>
            Date
            <input type="date" value={valeur.jour} max={aujourdhui} required onChange={(e) => onChange({ ...valeur, jour: e.target.value })} />
          </label>
        )}
        <label htmlFor={`${id}-heure`}>
          {libelleHeure}
          <input id={`${id}-heure`} type="time" value={valeur.heure} required onChange={(e) => onChange({ ...valeur, heure: e.target.value })} className="app-heure-saisie" />
        </label>
      </div>
      {pasEncore && (
        <div className="app-bandeau app-attention" role="status">
          <p className="m-0">{`${valeur.heure} n’est pas encore passée aujourd’hui.`}</p>
          <button type="button" onClick={() => choisir("hier")}>
            {`C’était hier à ${valeur.heure}`}
          </button>
        </div>
      )}
    </div>
  );
}

/** Le jour et l'heure de `t`, pour remplir un ChoixJourHeure. */
export const jourHeureDe = (t: Instant, fuseau: string): JourHeure => ({ jour: cleJourLocal(t, fuseau), heure: heureLocale(t, fuseau) });

/**
 * « Autre heure » d'une carte : le jour et l'heure de la prise oubliée, puis Enregistrer.
 * `nombre` : la dose varie, le nombre pris se règle au-dessus.
 */
export function SaisieAutreHeure({
  bouton,
  maintenant,
  fuseau,
  onHeure,
  nombre,
}: {
  bouton: string;
  maintenant: Instant;
  fuseau: string;
  onHeure: (a: Instant) => void;
  nombre?: { valeur: number; min: number; max: number; unite: string; onChange: (n: number) => void };
}) {
  const [choix, setChoix] = useState(() => jourHeureDe(maintenant, fuseau));
  const a = instantDepuisJourEtHeure(choix.jour, choix.heure, fuseau);
  const valide = a !== null && a <= maintenant + MINUTE;
  return (
    <div className="app-saisie-autre grid gap-4">
      {nombre && (
        <div className="app-ligne-nombre">
          <span>Combien</span>
          <Compteur libelle="Combien" valeur={nombre.valeur} min={nombre.min} max={nombre.max} texte={enUnites(nombre.valeur, nombre.unite)} onChange={nombre.onChange} />
        </div>
      )}
      <ChoixJourHeure valeur={choix} onChange={setChoix} maintenant={maintenant} fuseau={fuseau} />
      <button type="button" className="app-principal" disabled={!valide} onClick={() => a !== null && onHeure(a)}>
        {bouton}
      </button>
    </div>
  );
}
