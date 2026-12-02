"use client";

import { ChevronDown, Link2, Search, X } from "lucide-react";
import { Fragment } from "react";
import type { ReactNode } from "react";
import { surligner } from "@/lib/faq/recherche";
import { useDansLApp } from "./LienInfo";

/**
 * Les pièces communes des pages cherchables (questions fréquentes, conseils de Mémé, base des
 * médicaments) : le champ de recherche, le texte surligné et l'élément repliable. Écrites une fois.
 */

/** Un texte dont les mots trouvés sont surlignés. */
export function Surligne({ texte, termes }: { texte: string; termes: string[] }) {
  return surligner(texte, termes).map((m, i) =>
    m.trouve ? <mark key={i} className="lp-faq-trouve">{m.texte}</mark> : <Fragment key={i}>{m.texte}</Fragment>,
  );
}

interface ChampProps {
  id: string;
  /** Libellé visible du champ : « Chercher dans les questions ». */
  libelle: string;
  /** Exemple dans le champ : « Exemple : oubli, Doliprane… ». */
  exemple: string;
  valeur: string;
  onChange: (valeur: string) => void;
  /** Ce qui s'affiche sous le champ, avant le compte (les rubriques). */
  children?: ReactNode;
  /** « 3 réponses pour « oubli » », annoncé aux lecteurs d'écran. */
  compte: ReactNode;
}

/** Le champ de recherche qui reste en haut de l'écran, son bouton pour l'effacer et le compte des résultats. */
export function ChampRecherche({ id, libelle, exemple, valeur, onChange, children, compte }: ChampProps) {
  return (
    <div role="search" className="lp-faq-recherche">
      <label htmlFor={id} className="lp-faq-libelle">{libelle}</label>
      <div className="lp-faq-champ">
        <Search aria-hidden="true" className="lp-faq-loupe" />
        <input
          id={id}
          type="search"
          value={valeur}
          onChange={(e) => onChange(e.target.value)}
          name="q"
          placeholder={exemple}
          autoComplete="off"
          enterKeyHint="search"
        />
        {valeur && (
          <button type="button" className="lp-faq-effacer" onClick={() => onChange("")} aria-label="Effacer la recherche">
            <X aria-hidden="true" className="size-5" />
          </button>
        )}
      </div>
      {children}
      <p className="lp-faq-compte" aria-live="polite">{compte}</p>
    </div>
  );
}

interface RepliableProps {
  /** L'adresse propre de l'élément (page#id). */
  id: string;
  titre: ReactNode;
  /** Une ligne sous le titre, dans le résumé (l'extrait qui montre pourquoi l'élément sort). */
  sousTitre?: ReactNode;
  ouverte?: boolean;
  /** « Lien vers cette question ». */
  lienAncre: string;
  children: ReactNode;
}

/** Un élément repliable avec son adresse propre : une question, un conseil, un médicament. */
export function Repliable({ id, titre, sousTitre, ouverte, lienAncre, children }: RepliableProps) {
  // Dans l'app, une adresse à copier n'a pas de sens : le lien vers l'élément n'est que sur le site.
  const dansLApp = useDansLApp();
  return (
    <details id={id} className="lp-question scroll-mt-24" open={ouverte}>
      <summary>
        <span>
          {titre}
          {sousTitre && <span className="lp-faq-extrait">{sousTitre}</span>}
        </span>
        <ChevronDown aria-hidden="true" className="lp-question-chevron" />
      </summary>
      {/* Le contenu dans un seul bloc : chaque élément repliable a la même structure, quel que soit son nombre de paragraphes. */}
      <div className="lp-question-corps">
        {children}
        {!dansLApp && (
          <a href={`#${id}`} className="lp-faq-ancre">
            <Link2 aria-hidden="true" className="size-4" />
            {lienAncre}
          </a>
        )}
      </div>
    </details>
  );
}
