"use client";

import { Faq } from "./Faq";
import { LienInfo } from "./LienInfo";
import { Medicaments } from "./Medicaments";
import { Credits } from "./public/Credits";
import { URL_BDPM } from "@/lib/bdpm/construire";
import { QUESTIONS, RUBRIQUES } from "@/lib/faq/questions";
import { useTon } from "./Ton";
import { CONSEILS, RUBRIQUES_CONSEILS } from "@/lib/quotidien/conseils";

/**
 * Le contenu des pages d'information, écrit une fois : la page publique (src/app/…/page.tsx) le met
 * sous l'en-tête du site, l'app le met dans une page des Réglages. Les liens d'une page vers une autre
 * passent par `LienInfo`, qui reste dans l'app quand on y est.
 */

export function ContenuFaq() {
  const { v } = useTon();
  return (
    <Faq
      questions={QUESTIONS}
      rubriques={RUBRIQUES}
      libelle="Chercher dans les questions"
      exemple="Exemple : oubli, Doliprane…"
      vide={
        <>
          <p>
            {v("Aucune question ne contient ces mots. Essaie un mot plus court ou un autre mot", "Aucune question ne contient ces mots. Essayez un mot plus court ou un autre mot")}, par exemple « rappel » plutôt que « alarme ».
          </p>
          <p>
            {v("Ta question n’y est pas ? Écris-nous depuis la page", "Votre question n’y est pas ? Écrivez-nous depuis la page")} <LienInfo href="/mentions-legales">Mentions légales et limites</LienInfo>.{" "}
            {v("Pour une question de santé, appelle ton pharmacien ou ton médecin, et le 15 en cas d’urgence.", "Pour une question de santé, appelez votre pharmacien ou votre médecin, et le 15 en cas d’urgence.")}
          </p>
        </>
      }
    />
  );
}

export function ContenuConseils() {
  const { v } = useTon();
  return (
    <Faq
      unite={["conseil", "conseils", "Aucun conseil"]}
      tous="Tous"
      questions={[...CONSEILS]}
      rubriques={RUBRIQUES_CONSEILS}
      libelle="Chercher dans les conseils"
      exemple="Exemple : mal de dos"
      vide={
        <>
          <p>
            {v("Aucun conseil ne contient ces mots. Essaie un mot plus court ou un autre mot", "Aucun conseil ne contient ces mots. Essayez un mot plus court ou un autre mot")}, par exemple « dos » plutôt que « lombaires ».
          </p>
          <p>{v("Pour une question de santé, appelle ton pharmacien ou ton médecin, et le 15 en cas d’urgence.", "Pour une question de santé, appelez votre pharmacien ou votre médecin, et le 15 en cas d’urgence.")}</p>
        </>
      }
    />
  );
}

export function ContenuMedicaments() {
  const { v } = useTon();
  return (
    <>
      <Medicaments />
      <section aria-labelledby="medicaments-source" className="lp-faq-rubrique">
        <h2 id="medicaments-source">D’où vient cette liste</h2>
        <p>
          Elle est copiée de la <a href={URL_BDPM} target="_blank" rel="noopener noreferrer">base de données publique des médicaments</a>,
          publiée par l’ANSM, la HAS et l’Assurance maladie sous Licence Ouverte. Mémédoc la recopie à chaque nouvelle version de l’app et chaque lundi.
        </p>
        <p>
          Mémédoc ne garde que le nom, la forme, les substances actives et les codes-barres des médicaments commercialisés.{" "}
          {v(
            "Aucune posologie n’en est reprise : la dose, l’intervalle et le maximum par jour sont ceux de ton ordonnance, que tu saisis dans l’app.",
            "Aucune posologie n’en est reprise : la dose, l’intervalle et le maximum par jour sont ceux de votre ordonnance, que vous saisissez dans l’app.",
          )}
        </p>
        <p>{v("La recherche se fait sur ton téléphone : ce que tu tapes n’est envoyé nulle part.", "La recherche se fait dans votre navigateur : ce que vous tapez n’est envoyé nulle part.")}</p>
      </section>
    </>
  );
}

export function ContenuAPropos() {
  const { v } = useTon();
  return (
    <>
      <h2>Comment est née Mémédoc</h2>
      <p>
        L’idée vient d’un membre de l’équipe de Kézart Agency, rentré chez lui après une opération avec plusieurs antidouleurs à prendre.
        Chacun avait sa règle : l’un toutes les 6 heures, l’autre avec un maximum par jour, et certains contenaient la même molécule.
      </p>
      <p>
        Entre la fatigue et les médicaments, il ne savait plus à quelle heure il avait pris quoi, ni quand son ordonnance prévoyait la prise
        suivante. Il a donc fait une petite page, « Mes prises », pour noter chaque prise et voir d’un coup d’œil l’heure suivante prévue.
      </p>
      <p>
        La page lui a tant simplifié la convalescence que l’équipe en a fait une vraie application, avec des rappels, pour les personnes
        qui sortent de l’hôpital ou suivent un traitement. « Mes prises » est devenue Mémédoc.
      </p>

      <h2>Offerte gratuitement</h2>
      <p>
        Mémédoc est mise à disposition gratuitement, au service des Français et de toute personne qui en a besoin, en France comme ailleurs.{" "}
        {v("Elle est sans publicité ni abonnement, et tes données restent sur ton téléphone.", "Elle est sans publicité ni abonnement, et vos données restent sur votre téléphone.")}
      </p>
      <p>
        Son code est un logiciel libre, sous licence AGPL-3.0 : chacun peut le lire, le vérifier et l’améliorer, à condition de partager ses
        améliorations sous la même licence.
      </p>

      <h2>Codée avec l’intelligence artificielle</h2>
      <p>
        Mémédoc a été entièrement codée avec l’intelligence artificielle : Claude (Anthropic), ChatGPT (OpenAI) et Mistral (Mistral AI) ont
        écrit son code, ses tests et ses textes, sous la direction de Kézart Agency, qui a pris chaque décision.
      </p>
      <p>
        Les règles de calcul sont vérifiées par des tests automatiques, et chaque parcours de l’app est rejoué par un robot sur ordinateur et
        sur téléphone avant chaque version.
      </p>

      <h2>Les logiciels libres qui la font tourner</h2>
      <Credits />

      <h2>Données et illustrations</h2>
      <ul className="lp-credits-liste">
        <li>
          <p>La recherche de médicaments utilise la <a href="https://base-donnees-publique.medicaments.gouv.fr">base de données publique des
          médicaments</a> (ANSM, HAS, Assurance maladie), sous Licence Ouverte. Cette réutilisation n’implique aucune validation par ces
          organismes.</p>
        </li>
        <li><p>Le repère de 3 000 mg de paracétamol sur 24 heures vient de l’ANSM, dossier « Le paracétamol », 2024.</p></li>
        <li>
          <p>Les idées de rappels du quotidien et les <LienInfo href="/conseils">conseils de Mémé</LienInfo> reprennent des pages de Santé publique
          France (mangerbouger.fr, santepubliquefrance.fr) et de sante.fr, relues le 29 novembre 2026. Chacun cite sa page.</p>
        </li>
        <li><p>Mémé, mascotte de Mémédoc, a été créée pour l’app avec l’intelligence artificielle.</p></li>
      </ul>
    </>
  );
}
