"use client";

import { EDITEUR, ICE_SERVERS, RELAIS_URL, UMAMI } from "@/lib/config";
import { ChoixCompteursApp } from "./ChoixCompteursApp";
import { ChoixMesureSite } from "./public/ChoixMesureSite";
import { Bell, BellOff, ChartColumn, CircleAlert, Cookie, RefreshCw, ScanText, Scale, Search, ServerCrash, ShieldCheck, Smartphone, TriangleAlert, Users, type LucideIcon } from "lucide-react";
import { useTon } from "./Ton";
import { TitreRepli } from "./Repli";
import { Urgence } from "./Urgence";

const NON_RENSEIGNE = "non renseigné pour cette installation";

/** Les serveurs STUN de cette installation, par leur nom d'hôte (« stun:stun.cloudflare.com:3478 » → « stun.cloudflare.com »). */
const SERVEURS_STUN = [
  ...new Set(ICE_SERVERS.flatMap((s) => (Array.isArray(s.urls) ? s.urls : [s.urls])).map((u) => u.replace(/^stuns?:/, "").replace(/:\d+$/, ""))),
];

/** Icône d'une limite, dans la liste. */
function IconeLimite({ icone: Icone }: { icone: LucideIcon }) {
  return <Icone aria-hidden="true" className="app-icone-ligne text-attente" />;
}

/** Intertitre d'un texte légal, avec son icône. */
function Rubrique({ icone: Icone, children }: { icone: LucideIcon; children: React.ReactNode }) {
  return (
    <h2 className="app-rubrique">
      <Icone aria-hidden="true" className="app-icone-ligne mt-0 text-accent" />
      {children}
    </h2>
  );
}

/**
 * Politique de confidentialité et mentions légales, dans l'app :
 * ce qui est gardé, où, combien de temps, et qui publie cette installation. Le texte décrit le fonctionnement réel du code.
 */
/** Le titre de la page, et de sa ligne dans les Réglages. */
export const TITRE_CONFIDENTIALITE = "Confidentialité et mentions légales";

export function Confidentialite() {
  return (
    <fieldset className="app-confidentialite">
      <legend>{TITRE_CONFIDENTIALITE}</legend>
      <details className="app-repli">
        <TitreRepli icone={ShieldCheck}>Ce que Mémédoc garde, et où</TitreRepli>
        <TexteDonnees dansLApp />
      </details>
      <details className="app-repli">
        <TitreRepli icone={Scale}>Mentions légales</TitreRepli>
        <TexteMentions />
      </details>
    </fieldset>
  );
}

/** Ce qu'est Mémédoc et ses limites. Dans Réglages et sur la page publique correspondante. */
export function TexteLimites() {
  const { v } = useTon();
  return (
    <div className="app-texte-legal grid gap-2.5 pt-2">
      <Urgence />
      <p>
        {v(
          "Mémédoc est un pense-bête : elle t’aide à ne pas oublier tes médicaments, tes gestes du quotidien, tes soins et ton cycle ; pour les médicaments, avec les valeurs de ton ordonnance que tu as saisies. Ce n’est pas un dispositif médical. Elle ne donne aucun conseil de dose et ne remplace ni ton médecin, ni ton pharmacien, ni la notice.",
          "Mémédoc est un pense-bête : elle vous aide à ne pas oublier vos médicaments, vos gestes du quotidien, vos soins et votre cycle ; pour les médicaments, avec les valeurs de votre ordonnance que vous avez saisies. Ce n’est pas un dispositif médical. Elle ne donne aucun conseil de dose et ne remplace ni votre médecin, ni votre pharmacien, ni la notice.",
        )}
      </p>
      <Rubrique icone={CircleAlert}>Elle n’est pas infaillible</Rubrique>
      <ul className="app-limites app-lignes-icone">
        <li>
          <IconeLimite icone={TriangleAlert} />
          <span>{v("Une erreur reste possible : de saisie, de calcul ou d’affichage. En cas de doute, fie-toi à ton ordonnance.", "Une erreur reste possible : de saisie, de calcul ou d’affichage. En cas de doute, fiez-vous à votre ordonnance.")}</span>
        </li>
        <li>
          <IconeLimite icone={BellOff} />
          <span>
          Les rappels n’arrivent que si les notifications sont autorisées, l’app installée et le téléphone allumé, chargé et
          connecté à internet. Le mode silencieux, « Ne pas déranger » ou l’économie d’énergie peuvent les retarder ou les bloquer.
        </span>
        </li>
        <li>
          <IconeLimite icone={ServerCrash} />
          <span>Le serveur de rappels peut être momentanément indisponible : un rappel peut alors arriver en retard, ou pas du tout.</span>
        </li>
        <li>
          <IconeLimite icone={Smartphone} />
          <span>
          Aucun serveur ne garde de copie des données : désinstaller l’app, effacer les données du navigateur, perdre ou casser le
          téléphone efface tout ce qui n’est ni dans une sauvegarde ni sur un téléphone relié.
        </span>
        </li>
        <li>
          <IconeLimite icone={RefreshCw} />
          <span>Avec un proche, les prises notées sur l’autre téléphone n’apparaissent qu’après une synchronisation.</span>
        </li>
        <li>
          <IconeLimite icone={Search} />
          <span>La base des médicaments et la lecture d’ordonnance par une IA peuvent être incomplètes ou se tromper : chaque ligne se vérifie.</span>
        </li>
      </ul>
      <p className="mt-3">
        {v(
          "Tu restes responsable de tes prises. Mémédoc est gratuite et fournie telle quelle : dans les limites permises par la loi, l’éditeur ne répond pas d’un oubli, d’un rappel manqué ou en retard, d’une erreur de saisie ou de calcul, ni d’une perte de données.",
          "Vous restez responsable de vos prises. Mémédoc est gratuite et fournie telle quelle : dans les limites permises par la loi, l’éditeur ne répond pas d’un oubli, d’un rappel manqué ou en retard, d’une erreur de saisie ou de calcul, ni d’une perte de données.",
        )}
      </p>
    </div>
  );
}

/**
 * Ce que Mémédoc garde, où, et combien de temps. Dans Réglages et sur la page publique correspondante.
 * `dansLApp` ajoute le bouton qui arrête les compteurs de ce téléphone.
 */
export function TexteDonnees({ dansLApp = false }: { dansLApp?: boolean }) {
  const { v } = useTon();
  return (
    <div className="app-texte-legal grid gap-2.5 pt-2">
      <p>
        {v(
          "Tes médicaments, tes prises, tes réglages, ton prénom et ton âge sont enregistrés sur ce téléphone, dans le stockage du navigateur, et sur les téléphones que tu relies, s’il y en a. Il n’y a pas de compte. Personne d’autre, ni l’éditeur ni l’hébergeur, ne peut les lire.",
          "Vos médicaments, vos prises, vos réglages, votre prénom et votre âge sont enregistrés sur ce téléphone, dans le stockage du navigateur, et sur les téléphones que vous reliez, s’il y en a. Il n’y a pas de compte. Personne d’autre, ni l’éditeur ni l’hébergeur, ne peut les lire.",
        )}
      </p>
      <Rubrique icone={Bell}>Rappels</Rubrique>
      <p>
        Pour envoyer une notification, le serveur de rappels reçoit seulement l’adresse technique de notification du navigateur, une
        heure d’envoi et un code tiré au hasard. Il ne reçoit jamais le nom d’un médicament, une prise ou un prénom. Un rappel
        se programme au plus 8 jours à l’avance et il est effacé dès qu’il est envoyé. Le serveur de rappels ne tient aucun journal et
        n’enregistre aucune adresse IP.
      </p>
      <Rubrique icone={Users}>Synchronisation avec un proche</Rubrique>
      <p>
        Les deux téléphones échangent leurs données directement entre eux, chiffrées. Le serveur ne fait que les mettre en relation,
        en mémoire, pendant 2 minutes au plus, puis oublie tout. Pour qu’un téléphone puisse prévenir l’autre qu’il veut se
        synchroniser, le serveur de rappels garde aussi, avec l’adresse technique de notification, un code tiré au hasard par
        téléphone relié, sans nom ni donnée de santé. Il est effacé quand le lien est retiré.
        Un parent qui demande à être prévenu quand un rappel est fait y ajoute un autre code tiré au hasard, un par rappel
        suivi. Le téléphone qui coche le rappel envoie seulement ce code, et c’est le téléphone du parent qui retrouve de quel
        rappel il s’agit. Un adolescent le voit écrit sur sa fiche ; un adulte suivi l’accepte lui-même, rappel par rappel.
      </p>
      <Rubrique icone={Users}>Mineurs et proches qui gèrent</Rubrique>
      <p>
        Avant 18 ans, Mémédoc demande de relier le téléphone à celui d’un parent : c’est le parent qui ajoute les médicaments, et l’adolescent note ses prises. Avant 15 ans, la loi demande l’accord d’un parent pour traiter ces données. Elles restent sur les deux téléphones : le serveur ne fait que les mettre en relation, sans rien garder. Ce n’est pas un contrôle parental : un enfant peut toujours désinstaller l’app ou effacer ses données.
      </p>
      <p>
        Un adulte peut laisser un proche gérer ses médicaments. C’est lui seul qui coche la case, sur son propre téléphone, et il peut la décocher quand il veut.
      </p>
      {SERVEURS_STUN.length > 0 && (
        <p>
          Pour se trouver d’un réseau à l’autre, chaque téléphone demande son adresse publique à {SERVEURS_STUN.join(", ")} (serveur
          STUN). Ce serveur voit seulement l’adresse IP du téléphone, au moment de la synchronisation, et rien de ce qui est échangé.
        </p>
      )}
      <Rubrique icone={ScanText}>Lecture d’ordonnance</Rubrique>
      <p>
        {v(
          "Si tu choisis de faire lire ton ordonnance par une IA (ChatGPT, Claude, Gemini, Mistral…), la photo part dans ton propre compte chez son éditeur, selon ses conditions. Mémédoc ne la reçoit pas.",
          "Si vous choisissez de faire lire votre ordonnance par une IA (ChatGPT, Claude, Gemini, Mistral…), la photo part dans votre propre compte chez son éditeur, selon ses conditions. Mémédoc ne la reçoit pas.",
        )}
      </p>
      <Rubrique icone={Scale}>{v("Tes droits", "Vos droits")}</Rubrique>
      <p>
        {v(
          "Tu peux tout consulter, modifier, exporter (Calendrier, Sauvegarde) ou effacer (Remettre à zéro) à tout moment, depuis l’app. Comme rien n’est gardé ailleurs, l’éditeur n’a aucune donnée à te transmettre ou à effacer. Tu peux aussi saisir la CNIL\u00a0:",
          "Vous pouvez tout consulter, modifier, exporter (Calendrier, Sauvegarde) ou effacer (Remettre à zéro) à tout moment, depuis l’app. Comme rien n’est gardé ailleurs, l’éditeur n’a aucune donnée à vous transmettre ou à effacer. Vous pouvez aussi saisir la CNIL\u00a0:",
        )}{" "}
        <a href="https://www.cnil.fr" target="_blank" rel="noopener noreferrer" className="underline">cnil.fr</a>.
      </p>
      <Rubrique icone={Cookie}>Cookies</Rubrique>
      <p>
        Mémédoc ne dépose aucun cookie et n’affiche aucune publicité. L’app et le serveur de rappels ne tiennent aucun journal des
        visites.
      </p>
      <Rubrique icone={ChartColumn}>Statistiques anonymes</Rubrique>
      <p>
        Pour savoir combien de personnes utilisent Mémédoc, l’éditeur tient des statistiques anonymes, réservées à son seul usage.
        Elles se font sans demander d’accord, dans le cadre que la CNIL prévoit pour la mesure d’audience.
      </p>
      {RELAIS_URL && (
        <p>
          {v(
            "Dans l’app : une fois par jour au plus, ce téléphone signale au serveur de rappels qu’il a ouvert l’app, et la première fois qu’il a activé les notifications. Ce signal ne contient aucun identifiant, aucun médicament ni aucune heure de prise. Le serveur n’en garde que des totaux par jour (« 120 ouvertures le 29 novembre »). Pour ne plus être compté, le bouton « Ne plus compter ce téléphone » se trouve dans Réglages, sous « Ce que Mémédoc garde, et où ».",
            "Dans l’app : une fois par jour au plus, ce téléphone signale au serveur de rappels qu’il a ouvert l’app, et la première fois qu’il a activé les notifications. Ce signal ne contient aucun identifiant, aucun médicament ni aucune heure de prise. Le serveur n’en garde que des totaux par jour (« 120 ouvertures le 29 novembre »). Pour ne plus être compté, le bouton « Ne plus compter ce téléphone » se trouve dans Réglages, sous « Ce que Mémédoc garde, et où ».",
          )}
        </p>
      )}
      {dansLApp && <ChoixCompteursApp />}
      {UMAMI.script && (
        <>
          <p>
            {v(
              `Sur le site : les pages publiques (accueil, questions fréquentes, à propos, confidentialité, mentions) sont comptées par Umami, un logiciel libre installé sur notre propre serveur (${new URL(UMAMI.script).host}). Il reçoit l’adresse de la page sans ses paramètres, le nom du site d’où tu viens, le type d’appareil, le navigateur, la langue, le pays et la ville. Il ne garde pas ton adresse IP, ne dépose rien sur ton appareil et ne te suit pas d’un site à l’autre. Les données sont effacées au bout de 25 mois. L’app installée n’envoie rien à Umami.`,
              `Sur le site : les pages publiques (accueil, questions fréquentes, à propos, confidentialité, mentions) sont comptées par Umami, un logiciel libre installé sur notre propre serveur (${new URL(UMAMI.script).host}). Il reçoit l’adresse de la page sans ses paramètres, le nom du site d’où vous venez, le type d’appareil, le navigateur, la langue, le pays et la ville. Il ne garde pas votre adresse IP, ne dépose rien sur votre appareil et ne vous suit pas d’un site à l’autre. Les données sont effacées au bout de 25 mois. L’app installée n’envoie rien à Umami.`,
            )}
          </p>
          <ChoixMesureSite />
        </>
      )}
    </div>
  );
}

/** Mentions légales de cette installation. Dans Réglages et sur la page publique correspondante. */
export function TexteMentions() {
  return (
    <dl className="app-mentions grid gap-1.5 pt-2">
      <dt className="font-bold">Éditeur de cette installation</dt>
      <dd className="m-0">{EDITEUR.nom || NON_RENSEIGNE}{EDITEUR.adresse && `, ${EDITEUR.adresse}`}</dd>
      {EDITEUR.siret && (
        <>
          <dt className="font-bold">SIRET</dt>
          <dd className="m-0">{EDITEUR.siret}</dd>
        </>
      )}
      <dt className="font-bold">Société</dt>
      <dd className="m-0">
        Capital de {EDITEUR.capital}, RCS {EDITEUR.rcs}
      </dd>
      <dt className="font-bold">Directeur de la publication</dt>
      <dd className="m-0">
        {EDITEUR.directeurUrl.startsWith("https://") ? (
          <a href={EDITEUR.directeurUrl} target="_blank" rel="noopener noreferrer" className="underline">
            {EDITEUR.directeur || EDITEUR.nom || EDITEUR.directeurUrl}
          </a>
        ) : (
          EDITEUR.directeur || EDITEUR.nom || NON_RENSEIGNE
        )}
      </dd>
      <dt className="font-bold">Contact</dt>
      <dd className="m-0">
        {/^[^\s@]+@[^\s@]+$/.test(EDITEUR.contact) ? (
          <a href={`mailto:${EDITEUR.contact}`} className="underline">{EDITEUR.contact}</a>
        ) : (
          EDITEUR.contact || NON_RENSEIGNE
        )}
      </dd>
      <dt className="font-bold">Hébergeur</dt>
      <dd className="m-0">{EDITEUR.hebergeur || NON_RENSEIGNE}</dd>
      <dt className="font-bold">Serveur de rappels</dt>
      <dd className="m-0 break-words">
        {RELAIS_URL ? <a href={RELAIS_URL} className="underline">{RELAIS_URL}</a> : "aucun : les rappels sont désactivés"}
      </dd>
      <dt className="font-bold">Code source</dt>
      <dd className="m-0">Logiciel libre sous licence AGPL-3.0.</dd>
    </dl>
  );
}
