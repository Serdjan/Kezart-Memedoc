"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { EDITEUR } from "@/lib/config";
import { URL_BDPM } from "@/lib/bdpm/construire";
import {
  ancreFiche,
  chargerMedicaments,
  chercherMedicaments,
  courrielErreur,
  courrielManquant,
  ficheOfficielle,
  libelleSubstance,
  type Fiche,
  type IndexMedicaments,
  type Trouve,
} from "@/lib/bdpm/recherche";
import { ChampRecherche, Repliable, Surligne } from "./Recherche";
import { useTon } from "./Ton";

/** Au-delà, la liste devient trop longue à parcourir : on demande de préciser. */
const AFFICHES = 20;

const lienExterne = { target: "_blank", rel: "noopener noreferrer" } as const;

/** Les textes de la base, à la typographie du site : apostrophe courbe, unité jamais seule en début de ligne. */
const typo = (texte: string) => texte.replace(/'/g, "’").replace(/(\d) (mg|g|ml|µg|UI|%)/g, "$1\u00a0$2");

/**
 * Ce que la base dit d'un médicament, son lien vers la fiche officielle et les deux façons de signaler une erreur.
 * Sur la page de la base, dans chaque médicament ; dans l'app, sous le médicament choisi.
 */
export function DetailFiche({ fiche: f, miseAJour }: { fiche: Fiche; miseAJour: string }) {
  const { v } = useTon();
  const substances = f.substances.map((s) => typo(libelleSubstance(s)));
  return (
    <>
      <dl className="lp-fiche">
        <dt>Forme</dt>
        <dd>{f.forme}</dd>
        <dt>{substances.length > 1 ? "Substances actives" : "Substance active"}</dt>
        <dd>
          {substances.length === 0 ? "Aucune dans la base" : (
            <ul>{substances.map((s) => <li key={s}>{s}</li>)}</ul>
          )}
          {f.substances.some((s) => s.mg === null) && (
            <span className="lp-fiche-note">Sans quantité : la base ne la donne pas par unité (par exemple pour 100 ml).</span>
          )}
        </dd>
        <dt>Code CIS</dt>
        <dd>{f.cis}</dd>
        <dt>{f.codesBarres.length > 1 ? "Codes-barres" : "Code-barres"}</dt>
        <dd>{f.codesBarres.length === 0 ? "Aucun dans la base" : <ul>{f.codesBarres.map((c) => <li key={c}>{c}</li>)}</ul>}</dd>
      </dl>
      <p>
        <a href={ficheOfficielle(f.cis)} {...lienExterne}>Voir la fiche officielle</a> pour la comparer.
      </p>
      <div className="lp-fiche-erreur">
        <p><strong>{v("Tu vois une erreur ?", "Vous voyez une erreur ?")}</strong></p>
        <ul>
          <li>
            Elle est aussi sur la fiche officielle : <a href={`${URL_BDPM}/contact`} {...lienExterne}>{v("signale-la à la base publique", "signalez-la à la base publique")}</a>.
          </li>
          {EDITEUR.contact && (
            <li>
              Elle n’est que sur Mémédoc : <a href={courrielErreur(EDITEUR.contact, f, miseAJour)} className="whitespace-nowrap">{v("écris-nous", "écrivez-nous")}</a>, l’e-mail est déjà rempli.
            </li>
          )}
        </ul>
      </div>
    </>
  );
}

function FicheRepliable({ fiche: f, termes, ouverte, miseAJour }: { fiche: Fiche; termes: string[]; ouverte?: boolean; miseAJour: string }) {
  return (
    <Repliable
      id={ancreFiche(f.cis)}
      titre={<Surligne texte={typo(f.nom)} termes={termes} />}
      sousTitre={f.substances.length > 0 && <Surligne texte={typo(f.substances.map((s) => s.nom).join(", "))} termes={termes} />}
      ouverte={ouverte}
      lienAncre="Lien vers ce médicament"
    >
      <DetailFiche fiche={f} miseAJour={miseAJour} />
    </Repliable>
  );
}

/**
 * La base des médicaments embarquée dans l'app, cherchable comme les questions fréquentes, pour la
 * comparer aux fiches officielles et signaler une erreur. La base se charge dans le navigateur et la
 * recherche s'y fait : rien de ce qui est tapé ne part vers un serveur.
 */
export function Medicaments() {
  const { v } = useTon();
  const [index, setIndex] = useState<IndexMedicaments | null>(null);
  const [erreur, setErreur] = useState(false);
  const [saisie, setSaisie] = useState("");
  const [cible, setCible] = useState<string | null>(null);
  const texte = useDeferredValue(saisie);

  useEffect(() => {
    chargerMedicaments().then(setIndex, () => setErreur(true));
  }, []);

  // Une adresse /medicaments#cis-… montre ce médicament, ouvert.
  useEffect(() => {
    if (!index) return;
    function suivre() {
      const cis = decodeURIComponent(location.hash.slice(1)).replace(/^cis-/, "");
      if (!index?.fiche(cis)) return;
      setSaisie("");
      setCible(cis);
      requestAnimationFrame(() => document.getElementById(ancreFiche(cis))?.scrollIntoView({ block: "start" }));
    }
    suivre();
    window.addEventListener("hashchange", suivre);
    return () => window.removeEventListener("hashchange", suivre);
  }, [index]);

  const resultats = useMemo<Trouve[]>(() => {
    if (!index) return [];
    if (texte.trim()) return chercherMedicaments(index, texte);
    const f = cible ? index.fiche(cible) : undefined;
    return f ? [{ fiche: f, termes: [] }] : [];
  }, [index, texte, cible]);
  const nombre = resultats.length;
  const cherche = texte.trim();

  const compte = erreur
    ? v("La base n’a pas pu se charger. Recharge la page.", "La base n’a pas pu se charger. Rechargez la page.")
    : !index
      ? "Chargement de la base…"
      : !cherche
        ? `${index.nombre.toLocaleString("fr-FR")} médicaments, base du ${new Date(index.miseAJour).toLocaleDateString("fr-FR")}.`
        : `${nombre === 0 ? "Aucun médicament" : nombre === 1 ? "1 médicament" : `${nombre.toLocaleString("fr-FR")} médicaments`} pour « ${cherche} »${nombre > AFFICHES ? ` : voici les ${AFFICHES} premiers, ajoutez un mot (dosage, forme) pour préciser` : ""}.`;

  return (
    <div className="lp-faq">
      <ChampRecherche
        id="medicaments-recherche"
        libelle="Chercher un médicament"
        exemple="Nom, substance ou code-barres"
        valeur={saisie}
        onChange={(v) => {
          setSaisie(v);
          setCible(null);
        }}
        compte={compte}
      />

      {index && cherche && nombre === 0 && (
        <div className="lp-faq-vide">
          <p>Aucun médicament ne contient ces mots. Essayez le début du nom, par exemple « dolip », ou le nom de la substance.</p>
          <p>
            Seuls les médicaments commercialisés sont dans la base.
            {EDITEUR.contact && <> Un médicament vendu en pharmacie manque ? <a href={courrielManquant(EDITEUR.contact, cherche, index.miseAJour)}>{v("Écris-nous", "Écrivez-nous")}</a>.</>}
          </p>
        </div>
      )}

      {index && nombre > 0 && (
        <div className="lp-questions">
          {resultats.slice(0, AFFICHES).map(({ fiche, termes }) => (
            <FicheRepliable key={fiche.cis} fiche={fiche} termes={termes} miseAJour={index.miseAJour} ouverte={cible === fiche.cis || undefined} />
          ))}
        </div>
      )}
    </div>
  );
}
