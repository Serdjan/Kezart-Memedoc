"use client";

import { ChevronLeft } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { ID_RETOUR } from "./EnTeteApp";
import { ecrireAdresse, lireAdresse, type Adresse } from "@/lib/navigation";
import { defiler } from "@/lib/defilement";
import { useTon } from "./Ton";

export interface Navigation {
  adresse: Adresse;
  /** Va vers un écran : une nouvelle entrée d'historique (ou la même, avec `remplacer`). */
  aller: (a: Adresse, o?: { remplacer?: boolean; forcer?: boolean }) => void;
  /** Ferme l'écran ouvert : revient à l'entrée d'avant si elle est dans l'app, sinon va à `defaut`. */
  revenir: (defaut: Adresse, forcer?: boolean) => void;
  /** Une fiche ouverte a été modifiée sans être enregistrée. */
  modifiee: boolean;
  marquerModifiee: () => void;
  /** L'écran où la personne voulait aller pendant qu'une fiche modifiée était ouverte. */
  enAttente: Adresse | null;
  annulerDepart: () => void;
}

/** La profondeur de l'entrée d'historique dans l'app : 0 pour la première, qui sort de l'app au retour. */
const profondeur = () => (typeof history.state?.memedoc === "number" ? (history.state.memedoc as number) : 0);
const quitteLaFiche = (de: Adresse, vers: Adresse) =>
  (de.fiche !== null || de.personne !== null) && (vers.fiche !== de.fiche || vers.personne !== de.personne || vers.onglet !== de.onglet);

export function useNavigation(): Navigation {
  const [adresse, setAdresse] = useState<Adresse>(() => lireAdresse(window.location.search));
  const [modifiee, setModifiee] = useState(false);
  const [enAttente, setEnAttente] = useState<Adresse | null>(null);
  const etat = useRef({ adresse, modifiee });
  useEffect(() => {
    etat.current = { adresse, modifiee };
  });
  // Chaque nouvel écran s'ouvre en haut, y compris au retour (fiche enregistrée ou annulée, geste retour) :
  // sinon la liste, plus courte que la fiche refermée, s'affiche défilée sur du vide.
  const cle = ecrireAdresse(adresse);
  useLayoutEffect(() => enHaut(), [cle]);

  useEffect(() => {
    if (history.state?.memedoc === undefined) history.replaceState({ ...history.state, memedoc: 0 }, "");
    // Le geste retour du téléphone : on suit l'adresse, sauf s'il ferait perdre une fiche modifiée.
    const retour = () => {
      const vers = lireAdresse(window.location.search);
      const { adresse: de, modifiee: m } = etat.current;
      if (m && quitteLaFiche(de, vers)) {
        history.pushState({ memedoc: profondeur() + 1 }, "", ecrireAdresse(de));
        setEnAttente(vers);
        enHaut();
        return;
      }
      setModifiee(false);
      setEnAttente(null);
      setAdresse(vers);
    };
    window.addEventListener("popstate", retour);
    return () => window.removeEventListener("popstate", retour);
  }, []);

  const aller: Navigation["aller"] = useCallback((a, { remplacer = false, forcer = false } = {}) => {
    const { adresse: de, modifiee: m } = etat.current;
    if (!forcer && m && quitteLaFiche(de, a)) {
      setEnAttente(a);
      enHaut();
      return;
    }
    setModifiee(false);
    setEnAttente(null);
    const url = ecrireAdresse(a);
    if (remplacer) history.replaceState({ ...history.state, memedoc: profondeur() }, "", url);
    else if (url !== ecrireAdresse(de)) history.pushState({ memedoc: profondeur() + 1 }, "", url);
    setAdresse(a);
    enHaut();
  }, []);

  const revenir: Navigation["revenir"] = (defaut, forcer = false) => {
    const { modifiee: m } = etat.current;
    if (!forcer && m) {
      setEnAttente(defaut);
      enHaut();
      return;
    }
    setModifiee(false);
    setEnAttente(null);
    if (profondeur() > 0) history.back();
    else aller(defaut, { remplacer: true, forcer: true });
  };

  return {
    adresse,
    aller,
    revenir,
    modifiee,
    marquerModifiee: () => setModifiee(true),
    enAttente,
    annulerDepart: () => setEnAttente(null),
  };
}

/**
 * Un écran ouvert par-dessus un onglet (fiche d'un médicament, d'un rappel, d'une personne) :
 * un retour en haut qui nomme où il mène, et toute saisie qui marque la fiche comme modifiée.
 */
export function Fiche({ nav, retour, onRetour, children }: { nav: Navigation; retour: string; onRetour: () => void; children: React.ReactNode }) {
  return (
    <div className="grid gap-3" onInput={nav.marquerModifiee} onChange={nav.marquerModifiee}>
      <Retour vers={retour} onRetour={onRetour} />
      {children}
    </div>
  );
}

/**
 * Le retour d'un écran ouvert par-dessus un autre : il nomme où il mène, et se place dans la barre du haut,
 * à la place du logo, comme sur iPhone. Sans barre du haut (lien d'import), il reste en tête de la page.
 */
export function Retour({ vers, onRetour }: { vers: string; onRetour: () => void }) {
  // L'emplacement est dans la barre du haut, montée en même temps : React relit après le premier rendu.
  const cible = useSyncExternalStore(sansAbonnement, () => document.getElementById(ID_RETOUR), () => null);
  const bouton = (
    <button type="button" className="app-retour" onClick={onRetour}>
      <ChevronLeft aria-hidden="true" size={22} /> {vers}
    </button>
  );
  return cible ? createPortal(bouton, cible) : bouton;
}

const sansAbonnement = () => () => {};

/** Avant de quitter une fiche modifiée : la saisie n'est jamais perdue sans que la personne l'ait choisi. */
export function AvantDeQuitter({ nav }: { nav: Navigation }) {
  const { v } = useTon();
  if (!nav.enAttente) return null;
  const vers = nav.enAttente;
  return (
    <div className="app-bandeau app-attention" role="alert">
      <p className="m-0">
        <strong>{v("Tu as modifié cette fiche sans l’enregistrer.", "Vous avez modifié cette fiche sans l’enregistrer.")}</strong>{" "}
        {v("Si tu la quittes maintenant, tes changements seront perdus.", "Si vous la quittez maintenant, vos changements seront perdus.")}
      </p>
      <div className="app-actions">
        <button type="button" className="app-danger" onClick={() => nav.aller(vers, { forcer: true })}>Quitter sans enregistrer</button>
        <button type="button" className="app-principal" onClick={nav.annulerDepart}>Rester sur la fiche</button>
      </div>
    </div>
  );
}

/** Remonte en haut de l'écran. */
const enHaut = () => defiler(0);
