"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { Lien, Question } from "@/lib/faq/questions";
import { chercher, creerIndex, extrait, surligner } from "@/lib/faq/recherche";
import { ChampRecherche, Repliable, Surligne } from "./Recherche";
import { LienInfo } from "./LienInfo";

/** Un paragraphe de réponse : ses liens, puis les mots trouvés surlignés. */
function Paragraphe({ texte, liens, termes }: { texte: string; liens: Lien[]; termes: string[] }) {
  const lien = liens.find((l) => texte.includes(l.texte));
  if (!lien) return <Surligne texte={texte} termes={termes} />;
  const [avant, ...reste] = texte.split(lien.texte);
  const externe = lien.href.startsWith("http");
  return (
    <>
      <Surligne texte={avant!} termes={termes} />
      {externe ? (
        <a href={lien.href} target="_blank" rel="noopener noreferrer">
          <Surligne texte={lien.texte} termes={termes} />
        </a>
      ) : (
        <LienInfo href={lien.href}>
          <Surligne texte={lien.texte} termes={termes} />
        </LienInfo>
      )}
      <Paragraphe texte={reste.join(lien.texte)} liens={liens} termes={termes} />
    </>
  );
}

/** Les deux derniers mots d'un titre restent ensemble : un titre ne finit jamais sur un mot seul. */
const sansMotSeul = (titre: string) => titre.replace(/ (\S+)$/, "\u00a0$1");

/** Une question repliable, avec son adresse propre (/faq#id). */
function QuestionRepliable({ question: x, termes, ouverte }: { question: QuestionAffichee; termes: string[]; ouverte?: boolean }) {
  const phrase = termes.length > 0 ? extrait(x.r, termes) : null;
  const montrerExtrait = phrase !== null && surligner(x.q, termes).every((m) => !m.trouve);
  return (
    <Repliable
      id={x.id}
      titre={<Surligne texte={x.q} termes={termes} />}
      sousTitre={montrerExtrait && <Surligne texte={phrase} termes={termes} />}
      ouverte={ouverte}
      lienAncre="Lien vers cette question"
    >
      {x.r.map((p) => <p key={p}><Paragraphe texte={p} liens={x.liens ?? []} termes={termes} /></p>)}
    </Repliable>
  );
}

/** Une question affichée : celles de la FAQ, ou toute liste rangée par rubriques (conseils de Mémé). */
export type QuestionAffichee = Omit<Question, "rubrique"> & { rubrique: string };

interface Props {
  questions: QuestionAffichee[];
  rubriques: readonly { id: string; titre: string }[];
  /** Libellé du champ de recherche : « Chercher dans les questions ». */
  libelle: string;
  /** Exemple du champ de recherche : « Exemple : oubli, Doliprane… ». */
  exemple: string;
  /** Ce qui s'affiche quand aucune question ne contient les mots tapés. */
  vide: ReactNode;
  /** Ce qu'on compte, au singulier et au pluriel, et le filtre qui montre tout : « réponse », « réponses », « Aucune réponse » et « Toutes ». */
  unite?: [string, string, string];
  tous?: string;
}

/**
 * Des questions repliables, avec leur recherche (la FAQ, les conseils de Mémé). Toutes les réponses
 * sont écrites dans la page (moteurs de recherche, assistants, lecture sans JavaScript) ; la recherche ne fait que filtrer.
 */
export function Faq({ questions: QUESTIONS, rubriques: RUBRIQUES, libelle, exemple, vide, unite = ["réponse", "réponses", "Aucune réponse"], tous = "Toutes" }: Props) {
  const index = useMemo(() => creerIndex(QUESTIONS), [QUESTIONS]);
  const [saisie, setSaisie] = useState("");
  const [rubrique, setRubrique] = useState<string | null>(null);
  const [cible, setCible] = useState<string | null>(null);
  const texte = useDeferredValue(saisie);

  // Une adresse /faq#id ouvre la question et la fait défiler jusqu'à elle.
  useEffect(() => {
    function suivre() {
      const id = decodeURIComponent(location.hash.slice(1));
      if (!QUESTIONS.some((q) => q.id === id)) return;
      setSaisie("");
      setRubrique(null);
      setCible(id);
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ block: "start" }));
    }
    suivre();
    window.addEventListener("hashchange", suivre);
    return () => window.removeEventListener("hashchange", suivre);
  }, [QUESTIONS]);

  const resultats = useMemo(() => (texte.trim() ? chercher(index, texte, rubrique ?? undefined) : null), [index, texte, rubrique]);
  const visibles = resultats
    ? resultats.map((r) => ({ question: QUESTIONS.find((q) => q.id === r.id)!, termes: r.termes }))
    : QUESTIONS.filter((q) => !rubrique || q.rubrique === rubrique).map((question) => ({ question, termes: [] as string[] }));
  const nombre = visibles.length;

  return (
    <div className="lp-faq">
      <ChampRecherche
        id="faq-recherche"
        libelle={libelle}
        exemple={exemple}
        valeur={saisie}
        onChange={setSaisie}
        compte={
          <>
            {nombre === 0 ? unite[2] : nombre === 1 ? `1 ${unite[0]}` : `${nombre} ${unite[1]}`}
            {texte.trim() && ` pour « ${texte.trim()} »`}
          </>
        }
      >
        <div className="lp-faq-rubriques" role="group" aria-label="Rubriques">
          <button type="button" aria-pressed={rubrique === null} onClick={() => setRubrique(null)}>{tous}</button>
          {RUBRIQUES.map((r) => (
            <button key={r.id} type="button" aria-pressed={rubrique === r.id} onClick={() => setRubrique(rubrique === r.id ? null : r.id)}>
              {r.titre}
            </button>
          ))}
        </div>
      </ChampRecherche>

      {nombre === 0 && (
        <div className="lp-faq-vide">{vide}</div>
      )}

      {resultats ? (
        <div className="lp-questions">
          {visibles.map(({ question, termes }) => <QuestionRepliable key={question.id} question={question} termes={termes} />)}
        </div>
      ) : (
        RUBRIQUES.filter((r) => !rubrique || r.id === rubrique).map((r) => (
          <section key={r.id} aria-labelledby={`rubrique-${r.id}`} className="lp-faq-rubrique">
            <h2 id={`rubrique-${r.id}`}>{sansMotSeul(r.titre)}</h2>
            <div className="lp-questions">
              {QUESTIONS.filter((q) => q.rubrique === r.id).map((q) => (
                <QuestionRepliable key={q.id} question={q} termes={[]} ouverte={cible === q.id || undefined} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
