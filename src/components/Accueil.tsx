"use client";

import { SousOnglets } from "./SousOnglets";
import { TutoInstallation } from "./TutoInstallation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { assurerProfils, db, demanderStockagePersistant, ecrireReglages } from "@/lib/db";
import { ajouterPersonne, choisirPersonne, preparerMoi } from "@/lib/personnesSuivies";
import { dictionnaire } from "@/lib/i18n/fr";
import { Check, CircleAlert, NotebookPen, ShieldCheck, Smartphone, TriangleAlert, type LucideIcon } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Mascotte, type Humeur } from "./Mascotte";
import { BoutonsChoix, Etape, NETTE, Progression } from "./Etapes";
import { FournisseurTon, useTon } from "./Ton";
import { Urgence } from "./Urgence";
import type { Reglages } from "@/lib/modele";
import { basculerSuivi, LIBELLES_SUIVIS, ORDRE_SUIVIS, type Suivis } from "@/lib/suivis";
import {
  MOTS, TRANCHES_AGE, phraseAccueil, rappelPlafondAdulte, v, vouvoiementPropose,
  type Perso, type TrancheAge, type Vocabulaire,
} from "@/lib/personnalisation";
import { texteNotification } from "@/lib/textesNotifications";
import { RELAIS_URL } from "@/lib/config";
import { NotificationsObligatoires } from "./Portes";
import { RelierParent } from "./RelierParent";
import { sAbonnerAucun } from "@/lib/abonnement";

type Plateforme = "ios" | "android" | "autre";

function plateforme(): Plateforme {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua) || (ua.includes("Mac") && "ontouchend" in document)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "autre";
}

/**
 * Safari d'iOS 26 et plus range Partager derrière le menu de la page (barre « compacte », le réglage par défaut).
 * Depuis iOS 26, Safari fige la version d'iOS dans son user agent, mais garde sa propre version (« Version/26.0 ») :
 * c'est elle qu'on lit. Un autre navigateur (Chrome, Firefox sur iPhone) ne la donne pas : on suppose un iOS récent.
 */
function iosRecent(): boolean {
  const ua = navigator.userAgent;
  if (/CriOS|FxiOS|EdgiOS/.test(ua)) return true;
  const version = /Version\/(\d+)/.exec(ua)?.[1];
  return version === undefined || Number(version) >= 26;
}

export const estInstallee = () =>
  typeof window !== "undefined" &&
  (window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true);

/** Le type de téléphone ne change pas pendant la session : rien à écouter. */

/** Tutoriel d'installation, iPhone et Android, avec le téléphone détecté ouvert par défaut. */
export function GuideInstallation({ replie = false }: { replie?: boolean }) {
  const { v, t } = useTon();
  // Le téléphone se lit pendant le rendu, côté navigateur seulement (l'export statique rend « autre »).
  const p = useSyncExternalStore(sAbonnerAucun, plateforme, () => "autre" as Plateforme);
  const [ongletChoisi, setOnglet] = useState<"ios" | "android" | null>(null);
  const onglet = ongletChoisi ?? (p === "android" ? "android" : "ios");
  const recent = useSyncExternalStore(sAbonnerAucun, iosRecent, () => true);
  const [iosChoisi, setIos] = useState<"ios26" | "ios" | null>(null);
  const ios = iosChoisi ?? (recent ? "ios26" : "ios");
  const [invite, setInvite] = useState<(Event & { prompt: () => Promise<void> }) | null>(null);
  useEffect(() => {
    const h = (e: Event) => {
      e.preventDefault();
      setInvite(e as Event & { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", h);
    return () => window.removeEventListener("beforeinstallprompt", h);
  }, []);

  if (estInstallee()) return <p className="app-bandeau">L’app est installée sur ce téléphone.</p>;
  const contenu = (
    <>
      <p className="app-note">
        Mémédoc s’installe depuis le navigateur, sans passer par l’App Store ni le Play Store. C’est <strong>indispensable</strong> pour
        recevoir les notifications, et pour que le téléphone ne supprime pas {v("tes", "vos")} données.
      </p>
      <SousOnglets
        defiler
        libelle="Téléphone"
        valeur={onglet}
        onChange={setOnglet}
        onglets={[
          { valeur: "ios", libelle: "iPhone / iPad", contenu: (
            <>
              <p className="app-note">
                {v(
                  "Ta barre Safari, en bas, montre déjà le carré Partager (une flèche vers le haut) ? Choisis « iOS plus ancien ».",
                  "Votre barre Safari, en bas, montre déjà le carré Partager (une flèche vers le haut) ? Choisissez « iOS plus ancien ».",
                )}
              </p>
              <SousOnglets
                libelle="Version d’iOS"
                valeur={ios}
                onChange={setIos}
                onglets={[
                  { valeur: "ios26", libelle: "iOS 26 et plus", contenu: (
                    <TutoInstallation
                      systeme="ios26"
                      etapes={[
                        { ecran: "page", texte: <>{v("Ouvre", "Ouvrez")} cette page dans <strong>Safari</strong>.</> },
                        { ecran: "menu", texte: <>{v("Touche", "Touchez")} les <strong>trois traits ≡</strong>, à gauche de l’adresse, en bas de l’écran (ou les <strong>trois points …</strong> s’il y en a).</> },
                        { ecran: "partager", texte: <>{v("Choisis", "Choisissez")} <strong>Partager</strong>.</> },
                        { ecran: "feuille", texte: <>{v("Fais défiler et choisis", "Faites défiler et choisissez")} <strong>« Sur l’écran d’accueil »</strong> ({v("touche", "touchez")} « Afficher plus » s’il n’apparaît pas).</> },
                        { ecran: "ajouter", texte: <>{v("Laisse", "Laissez")} <strong>« Ouvrir comme app web »</strong> activé, puis {v("touche", "touchez")} <strong>Ajouter</strong>.</> },
                        { ecran: "accueil", texte: <>{v("Ferme Safari et ouvre", "Fermez Safari et ouvrez")} <strong>Mémédoc</strong> depuis l’icône de Mémé.</> },
                      ]}
                    />
                  ) },
                  { valeur: "ios", libelle: "iOS plus ancien", contenu: (
                    <TutoInstallation
                      systeme="ios"
                      etapes={[
                        { ecran: "page", texte: <>{v("Ouvre", "Ouvrez")} cette page dans <strong>Safari</strong> (iOS 16.4 ou plus récent).</> },
                        { ecran: "partager", texte: <>{v("Touche", "Touchez")} <strong>Partager</strong>, le carré avec une flèche vers le haut (en haut sur iPad).</> },
                        { ecran: "feuille", texte: <>{v("Fais défiler et choisis", "Faites défiler et choisissez")} <strong>« Sur l’écran d’accueil »</strong>.</> },
                        { ecran: "ajouter", texte: <>{v("Touche", "Touchez")} <strong>Ajouter</strong>, en haut à droite.</> },
                        { ecran: "accueil", texte: <>{v("Ferme Safari et ouvre", "Fermez Safari et ouvrez")} <strong>Mémédoc</strong> depuis l’icône de Mémé.</> },
                      ]}
                    />
                  ) },
                ]}
              />
            </>
          ) },
          { valeur: "android", libelle: "Android", contenu: (
            <>
              {p === "android" && invite && (
                <button type="button" className="app-principal" onClick={() => void invite.prompt()}>Installer Mémédoc</button>
              )}
              <TutoInstallation
                systeme="android"
                etapes={[
                  { ecran: "partager", texte: <>{v("Ouvre", "Ouvrez")} cette page dans <strong>Chrome</strong> et {v("touche", "touchez")} les <strong>trois points</strong>, en haut à droite.</> },
                  { ecran: "menu", texte: <>{v("Choisis", "Choisissez")} <strong>« Installer l’application »</strong> (ou « Ajouter à l’écran d’accueil »).</> },
                  { ecran: "installer", texte: <>{v("Touche", "Touchez")} <strong>Installer</strong>.</> },
                  { ecran: "accueil", texte: <>{v("Ouvre", "Ouvrez")} <strong>Mémédoc</strong> depuis l’icône de Mémé.</> },
                ]}
              />
            </>
          ) },
        ]}
      />
      {p === "autre" && <p className="app-note">{v("Tu es sur un ordinateur : ouvre cette adresse sur ton téléphone pour l’installer.", "Vous êtes sur un ordinateur : ouvrez cette adresse sur votre téléphone pour l’installer.")}</p>}
    </>
  );
  if (replie)
    return (
      <details className="app-repli" id="installer">
        <summary>{t.installerApp}</summary>
        {contenu}
      </details>
    );
  return (
    <fieldset>
      <legend>{t.installerApp}</legend>
      {contenu}
    </fieldset>
  );
}

/** Où sont les données, et ce qui les efface. Affiché à l'accueil et dans les réglages. */
export function OuSontMesDonnees() {
  const { v } = useTon();
  return (
    <ul className="app-lignes-icone app-bandeau">
      <li>
        <ShieldCheck aria-hidden="true" className="app-icone-ligne text-accent" />
        <span>
          <strong>{v("Tout est gardé sur ton téléphone.", "Tout est gardé sur votre téléphone.")}</strong>{" "}
          {v(
            "Pas de compte, pas de serveur qui garde tes médicaments ou tes prises. Si tu relies le téléphone d’un proche, vos deux téléphones échangent directement, sans passer par un serveur.",
            "Pas de compte, pas de serveur qui garde vos médicaments ou vos prises. Si vous reliez le téléphone d’un proche, vos deux téléphones échangent directement, sans passer par un serveur.",
          )}
        </span>
      </li>
      <li>
        <TriangleAlert aria-hidden="true" className="app-icone-ligne text-arret" />
        <span>
          <strong className="app-mot-attention">Attention :</strong>{" "}
          {v(
            "si tu désinstalles l’app, ou si tu effaces les données de Safari ou de Chrome, tout est effacé, sans retour possible. Fais une sauvegarde de temps en temps (Réglages, Sauvegarde).",
            "si vous désinstallez l’app, ou si vous effacez les données de Safari ou de Chrome, tout est effacé, sans retour possible. Faites une sauvegarde de temps en temps (Réglages, Sauvegarde).",
          )}
        </span>
      </li>
    </ul>
  );
}

type Etape = "bonjour" | "notifications" | "pourqui" | "suivis" | "nom" | "age" | "age-proche" | "ton" | "mots" | "pense-bete" | "limites" | "donnees" | "accord";
/**
 * L'app est déjà installée ici. Les notifications sont obligatoires, sauf sur une installation sans serveur de rappels.
 * « Les miennes et celles d'un proche » ajoute l'âge du proche juste après le sien.
 */
function ordreDes(lesDeux: boolean): Etape[] {
  return [
    "bonjour",
    ...(RELAIS_URL ? (["notifications"] as const) : []),
    "pourqui", "suivis", "nom", "age",
    ...(lesDeux ? (["age-proche"] as const) : []),
    "ton", "mots", "pense-bete", "limites", "donnees", "accord",
  ];
}

/** Une des trois choses à accepter : une icône, un titre court, un texte, une seule idée par carte. */
function CarteAccord({ icone: Icone, titre, children }: { icone: LucideIcon; titre: string; children: React.ReactNode }) {
  return (
    <section className="app-carte" aria-label={titre}>
      <span className="app-accord-icone" aria-hidden="true"><Icone strokeWidth={2} /></span>
      <h2 className="m-0">{titre}</h2>
      {children}
    </section>
  );
}

/**
 * Premier lancement : Mémé pose ses questions, une par écran, toutes facultatives,
 * puis l'avertissement en trois cartes à accepter une à une, et le consentement. Rien ne quitte le téléphone.
 */
export function Accueil({ onFini, notificationsActives }: { onFini: () => void; notificationsActives: boolean }) {
  const [{ etape, sens }, setPosition] = useState<{ etape: Etape; sens: 1 | -1 }>({ etape: "bonjour", sens: 1 });
  const [nom, setNom] = useState("");
  const [pourProche, setPourProche] = useState<"moi" | "proche" | "les-deux" | null>(null);
  const [proche, setProche] = useState("");
  const [age, setAge] = useState<TrancheAge | null>(null);
  const [ageProche, setAgeProche] = useState<TrancheAge | null>(null);
  const [ton, setTon] = useState<Reglages["tonNotifications"] | null>(null);
  const [vocabulaire, setVocabulaire] = useState<Vocabulaire>("medocs");
  const [suivis, setSuivis] = useState<Suivis>({ medicaments: true, cycles: false, rappels: false });
  const [compris, setCompris] = useState(false);
  /** La personne « moi » existe avec son âge : un mineur peut montrer son QR code à son parent. */
  const [moiPret, setMoiPret] = useState(false);
  /** « Aller à l'essentiel » : seule la question de l'âge, indispensable, reste avant l'avertissement. */
  const [essentiel, setEssentiel] = useState(false);
  const reduit = useReducedMotion();
  // À chaque étape, le focus va au titre : un lecteur d'écran annonce la nouvelle question.
  const titre = useRef<HTMLHeadingElement>(null);
  const premiere = useRef(true);
  useEffect(() => {
    if (premiere.current) { premiere.current = false; return; }
    titre.current?.focus();
  }, [etape]);

  // En mode proche, l'âge est celui du proche : il ne sert pas à proposer le vouvoiement.
  const tonEffectif = ton ?? (pourProche !== "proche" && vouvoiementPropose(age) ? "mamie-vous" : "mamie");
  const sobre = tonEffectif === "sobre";
  const procheEffectif = pourProche === "proche" ? proche.trim() : "";
  const mineur = !procheEffectif && age === "moins-18";
  const relie = (useLiveQuery(() => db.pairs.count(), []) ?? 0) > 0;
  const perso: Perso = { vous: tonEffectif === "mamie-vous", surnom: nom, vocabulaire, proche: procheEffectif };
  const vv = (tu: string, vous: string) => v(perso, tu, vous);
  const textes = dictionnaire(perso);
  // Avant 18 ans, le téléphone est le sien seulement (décision 77) : le proche n'est pas ajouté.
  const lesDeux = pourProche === "les-deux" && proche.trim() !== "" && age !== "moins-18";
  const ORDRE = ordreDes(lesDeux);
  const numero = ORDRE.indexOf(etape);
  const aller = (cible: Etape) => setPosition({ etape: cible, sens: ORDRE.indexOf(cible) >= numero ? 1 : -1 });
  const suivant = () =>
    aller(essentiel && etape === "age" ? "pense-bete" : (ORDRE[Math.min(numero + 1, ORDRE.length - 1)] ?? "accord"));
  const precedent = () => {
    if (essentiel && etape === "pense-bete") return aller("age");
    if (essentiel && etape === "age") {
      setEssentiel(false);
      return aller(ORDRE[ORDRE.indexOf("pourqui") - 1] ?? "bonjour");
    }
    aller(ORDRE[Math.max(numero - 1, 0)] ?? "bonjour");
  };
  const allerALEssentiel = () => {
    setEssentiel(true);
    aller("age");
  };

  /**
   * Les actions d'une étape, toujours à la même place : l'action principale, puis « Retour » juste à côté ;
   * ce qui saute une question (« Passer », « Aller à l'essentiel ») est un lien discret dessous, jamais entre les deux.
   */
  const actions = (principal: React.ReactNode, lien?: React.ReactNode) => (
    <div className="app-actions-etape">
      <div className="app-actions">
        {principal}
        {numero > 0 && <button type="button" onClick={precedent}>Retour</button>}
      </div>
      {lien}
    </div>
  );
  const navigation = (peutPasser = true, libelle = "Suivant", pret = true) =>
    actions(
      <button type="button" className="app-principal" onClick={suivant} disabled={!pret}>{libelle}</button>,
      peutPasser && <button type="button" className="app-lien-bouton" onClick={suivant}>Passer</button>,
    );
  const accepter = (libelle = "J’ai compris") =>
    actions(
      <button type="button" className="app-principal" onClick={suivant}>
        <Check aria-hidden="true" className="size-5" strokeWidth={2.5} />
        {libelle}
      </button>,
    );
  /** Boutons de choix : un seul (`choix`) ou plusieurs (`boutonsChoix`), même apparence. */
  const boutonsChoix = <T extends string>(estChoisi: (x: T) => boolean, options: { valeur: T; libelle: string }[], choisir: (x: T) => void) => (
    <BoutonsChoix estChoisi={estChoisi} options={options} choisir={choisir} />
  );
  const choix = <T extends string>(valeur: T | null, options: { valeur: T; libelle: string }[], choisir: (x: T) => void) =>
    boutonsChoix((x) => x === valeur, options, choisir);
  /** Mémé ne parle pas en ton sobre. */
  const mamie = (humeur: Humeur, texte: React.ReactNode, taille = 96) => (sobre ? null : <Mascotte humeur={humeur} taille={taille}>{texte}</Mascotte>);
  /** Avant 18 ans, le repère public de paracétamol ne vaut pas : on le dit sous la question de l'âge. */
  const avertissementPlafond = (
    <p className="app-bandeau app-attention">
      Le repère de paracétamol utilisé sans plafond saisi (3 000 mg sur 24 h, ANSM) vaut pour un adulte de plus de 50 kg.
      Pour un enfant ou un adolescent, règle dans les réglages le plafond indiqué par le médecin.
    </p>
  );
  const titreAccord = <h1 tabIndex={-1} ref={titre}>À lire avant de commencer</h1>;
  const accepte = [
    { icone: NotebookPen, texte: "Un pense-bête, pas un médecin" },
    { icone: CircleAlert, texte: "Pas infaillible" },
    { icone: Smartphone, texte: vv("Tout reste sur ton téléphone", "Tout reste sur votre téléphone") },
  ];

  return (
    <FournisseurTon perso={perso}>
    <main className="app-page">
      <Progression numero={numero} total={ORDRE.length} partie={numero < ORDRE.indexOf("pense-bete") ? "Faisons connaissance" : "Mise en place"} libelle="Progression du premier lancement" />

      <div className="app-scene-etapes">
      <AnimatePresence mode="popLayout" initial={false} custom={sens}>
      <Etape key={etape} sens={sens}>

      {etape === "bonjour" && (
        <>
          <Mascotte humeur="joyeuse" taille={110}>
            Coucou, moi c’est Mémé ! {phraseAccueil(perso)} Je te pose quelques questions pour mieux te parler, et on commence.
          </Mascotte>
          <h1 tabIndex={-1} ref={titre}>Bienvenue dans Mémédoc</h1>
          <p>Tes médocs, boire de l’eau, bouger, une piqûre, un shampoing, tes règles, un proche à suivre : tout se retrouve au même endroit, avec un calendrier. Pour les médicaments, je redis seulement les réglages que tu as saisis depuis ton ordonnance, et combien tu en as pris dans la journée.</p>
          {actions(
            <button type="button" className="app-principal" onClick={suivant}>C’est parti</button>,
            !RELAIS_URL && <button type="button" className="app-lien-bouton" onClick={allerALEssentiel}>Aller à l’essentiel</button>,
          )}
        </>
      )}

      {etape === "notifications" && (
        <>
          <NotificationsObligatoires actives={notificationsActives} titre={<h1 className="sr-only" tabIndex={-1} ref={titre}>Activer les notifications</h1>} />
          {actions(
            notificationsActives && <button type="button" className="app-principal" onClick={suivant}>Suivant</button>,
            notificationsActives && <button type="button" className="app-lien-bouton" onClick={allerALEssentiel}>Aller à l’essentiel</button>,
          )}
        </>
      )}

      {etape === "pourqui" && (
        <>
          <h1 className="sr-only" tabIndex={-1} ref={titre}>Pour qui notes-tu les prises</h1>
          <Mascotte humeur="clin-doeil" taille={96}>Tu notes tes propres prises, ou celles d’un proche dont tu t’occupes ?</Mascotte>
          {choix(pourProche ?? "moi", [
            { valeur: "moi", libelle: "Mes propres prises" },
            { valeur: "proche", libelle: "Celles d’un proche" },
            { valeur: "les-deux", libelle: "Les miennes et celles d’un proche" },
          ], setPourProche)}
          {(pourProche === "proche" || pourProche === "les-deux") && (
            <label>
              Prénom du proche
              <span className="app-aide">Mémé parlera de ses médicaments avec ce prénom. Il reste sur ce téléphone.</span>
              <input name="proche" value={proche} onChange={(e) => setProche(e.target.value)} autoComplete="off" enterKeyHint="next" onKeyDown={(e) => e.key === "Enter" && proche.trim() && suivant()} />
            </label>
          )}
          {navigation(false, "Suivant", pourProche === null || pourProche === "moi" || proche.trim() !== "")}
        </>
      )}

      {etape === "suivis" && (
        <>
          <h1 className="sr-only" tabIndex={-1} ref={titre}>{vv("Ce que tu veux te faire rappeler", "Ce que vous voulez vous faire rappeler")}</h1>
          <Mascotte humeur="joyeuse" taille={96}>
            {procheEffectif
              ? `De quoi veux-tu que je te fasse penser pour ${procheEffectif} ? Tu peux en choisir plusieurs.`
              : vv("De quoi veux-tu que je te fasse penser ? Tu peux en choisir plusieurs.", "De quoi voulez-vous que je vous fasse penser ? Vous pouvez en choisir plusieurs.")}
          </Mascotte>
          {boutonsChoix(
            (x) => suivis[x],
            ORDRE_SUIVIS.map((x) => ({ valeur: x, libelle: LIBELLES_SUIVIS[x].long })),
            (x) => setSuivis((s) => basculerSuivi(s, x)),
          )}
          <p className="app-note">{vv("Tu pourras en ajouter ou en retirer dans Réglages.", "Vous pourrez en ajouter ou en retirer dans Réglages.")}</p>
          {navigation(false)}
        </>
      )}

      {etape === "nom" && (
        <>
          <h1 className="sr-only" tabIndex={-1} ref={titre}>Ton prénom</h1>
          <Mascotte humeur="clin-doeil" taille={96}>Comment veux-tu que je t’appelle ?</Mascotte>
          <label>
            Prénom ou surnom
            <span className="app-aide">Si un proche t’aide, il verra ce nom à côté des prises que tu notes.</span>
            <input name="prenom" value={nom} onChange={(e) => setNom(e.target.value)} autoComplete="given-name" enterKeyHint="next" onKeyDown={(e) => e.key === "Enter" && suivant()} />
          </label>
          {navigation()}
        </>
      )}

      {etape === "age" && (
        <>
          <h1 className="sr-only" tabIndex={-1} ref={titre}>{procheEffectif ? `L’âge de ${procheEffectif}` : "Ton âge"}</h1>
          <Mascotte humeur="joyeuse" taille={96}>
            {essentiel
              ? "Une seule question compte avant de commencer : quel âge as-tu ?"
              : `${nom.trim() ? `Enchantée, ${nom.trim()} ! ` : ""}${procheEffectif ? `Et quel âge a ${procheEffectif} ?` : "Et quel âge as-tu ?"}`}
          </Mascotte>
          {choix(age, TRANCHES_AGE, (x) => {
            setAge(x);
            setTon(null);
            // Ses propres prises, avant 18 ans : le QR code pour le parent s'affiche juste en dessous.
            if (!procheEffectif && x === "moins-18") void preparerMoi(nom, x).then(() => setMoiPret(true));
          })}
          <p className="app-note">
            {procheEffectif
              ? `Son âge me sert à te prévenir quand un repère ne vaut que pour un adulte. Il reste sur ce téléphone et ne change aucun calcul.`
              : mineur
              ? `${pourProche === "les-deux" && proche.trim() ? `Avant 18 ans, ce téléphone est le tien : je ne garde que ta fiche, pas celle de ${proche.trim()}. Tes` : "Avant 18 ans, tes"} médicaments sont ajoutés par ton parent. Ton âge reste sur ce téléphone, et sur celui de ton parent quand tu le relies. Il ne change aucun calcul.`
              : "Avant 18 ans, les médicaments sont ajoutés par un parent, depuis son téléphone. L’âge me sert aussi à choisir comment te parler. Il reste sur ce téléphone et ne change aucun calcul."}
          </p>
          {rappelPlafondAdulte(age) && avertissementPlafond}
          {mineur && moiPret && <RelierParent />}
          {navigation(false, mineur && !relie ? "Plus tard" : "Suivant", age !== null)}
        </>
      )}

      {etape === "age-proche" && (
        <>
          <h1 className="sr-only" tabIndex={-1} ref={titre}>{`L’âge de ${proche.trim()}`}</h1>
          <Mascotte humeur="joyeuse" taille={96}>{vv(`Et quel âge a ${proche.trim()} ?`, `Et quel âge a ${proche.trim()} ?`)}</Mascotte>
          {choix(ageProche, TRANCHES_AGE, setAgeProche)}
          <p className="app-note">
            {vv(
              "Son âge me sert à te prévenir quand un repère ne vaut que pour un adulte. Il reste sur ce téléphone et ne change aucun calcul.",
              "Son âge me sert à vous prévenir quand un repère ne vaut que pour un adulte. Il reste sur ce téléphone et ne change aucun calcul.",
            )}
          </p>
          {ageProche === "moins-18" && age === "moins-18" && (
            <p className="app-bandeau app-attention" role="alert">
              {vv(
                "Un enfant se suit depuis le téléphone d’un adulte. Ton parent peut ajouter les médicaments de ce proche depuis son téléphone.",
                "Un enfant se suit depuis le téléphone d’un adulte. Votre parent peut ajouter les médicaments de ce proche depuis son téléphone.",
              )}
            </p>
          )}
          {rappelPlafondAdulte(ageProche) && avertissementPlafond}
          {navigation(false, "Suivant", ageProche !== null && !(ageProche === "moins-18" && age === "moins-18"))}
        </>
      )}

      {etape === "ton" && (
        <>
          <h1 className="sr-only" tabIndex={-1} ref={titre}>Tutoiement ou vouvoiement</h1>
          <Mascotte humeur="clin-doeil" taille={96}>On se tutoie, ou tu préfères que je te vouvoie ?</Mascotte>
          {choix(tonEffectif, [
            { valeur: "mamie", libelle: "On se tutoie" },
            { valeur: "mamie-vous", libelle: "Vouvoyez-moi" },
            { valeur: "sobre", libelle: "Sobre, sans Mémé" },
          ], setTon)}
          <p className="app-note">Aperçu : « {texteNotification(tonEffectif, "possible", "", nom).body} »</p>
          {navigation()}
        </>
      )}

      {etape === "mots" && (
        <>
          <h1 className="sr-only" tabIndex={-1} ref={titre}>{vv("Le mot pour tes médicaments", "Le mot pour vos médicaments")}</h1>
          <Mascotte humeur="joyeuse" taille={96}>
            {vv("Et toi, comment tu les appelles ?", "Et vous, comment les appelez-vous ?")}
          </Mascotte>
          {choix(vocabulaire, (Object.keys(MOTS) as Vocabulaire[]).map((k) => ({ valeur: k, libelle: MOTS[k].charAt(0).toUpperCase() + MOTS[k].slice(1) })), setVocabulaire)}
          <p className="app-note">Aperçu : « {phraseAccueil(perso)} »</p>
          {navigation()}
        </>
      )}

      {etape === "pense-bete" && (
        <>
          {mamie("patience", "Trois petites choses à savoir avant de commencer. Une à la fois, promis.")}
          {titreAccord}
          <CarteAccord icone={NotebookPen} titre="Un pense-bête, pas un médecin">
            <p>{textes.pasDispositif}</p>
            <Urgence avant={vv("Elle ne remplace pas l’avis de ton médecin ou de ton pharmacien.", "Elle ne remplace pas l’avis de votre médecin ou de votre pharmacien.")} />
          </CarteAccord>
          {accepter()}
        </>
      )}

      {etape === "limites" && (
        <>
          {mamie("clin-doeil", "Personne n’est parfait, même pas moi.")}
          {titreAccord}
          <CarteAccord icone={CircleAlert} titre="Elle n’est pas infaillible">
            <p>{textes.pasInfaillible}</p>
          </CarteAccord>
          {accepter()}
        </>
      )}

      {etape === "donnees" && (
        <>
          {mamie("joyeuse", vv("Ce que tu notes reste ici, entre nous.", "Ce que vous notez reste ici, entre nous."))}
          {titreAccord}
          <CarteAccord icone={Smartphone} titre={vv("Où sont tes données", "Où sont vos données")}>
            <OuSontMesDonnees />
          </CarteAccord>
          {accepter("D’accord")}
        </>
      )}

      {etape === "accord" && (
        <>
          {mamie("fiere", "Plus qu’une case à cocher, et c’est parti !")}
          {titreAccord}
          <ul className="app-recap" aria-label={vv("Ce que tu as lu", "Ce que vous avez lu")}>
            {accepte.map(({ icone: Icone, texte }, i) => (
              <motion.li
                key={texte}
                initial={reduit ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                // Une vague courte, une seule fois : des écarts qui raccourcissent (0, 70, 120 ms).
                transition={{ duration: 0.3, ease: NETTE, delay: [0.08, 0.15, 0.2][i] }}
              >
                <Icone aria-hidden="true" className="app-icone-ligne text-discret" />
                <span className="flex-1">{texte}</span>
                <Check aria-label="lu" className="app-icone-ligne text-accent" strokeWidth={2.5} />
              </motion.li>
            ))}
          </ul>
          <label className="app-case app-case-accord">
            <input type="checkbox" checked={compris} onChange={(e) => setCompris(e.target.checked)} />
            {lesDeux
              ? `J’ai compris que l’app est un pense-bête qui applique les valeurs de mon ordonnance et de celle de ${proche.trim()} (ou, à défaut, un repère public) et peut se tromper, et nous acceptons que nos données de santé soient enregistrées sur ce téléphone.`
              : procheEffectif
              ? `J’ai compris que l’app est un pense-bête qui applique les valeurs de l’ordonnance de ${procheEffectif} (ou, à défaut, un repère public) et peut se tromper, et ${procheEffectif} accepte que ses données de santé soient enregistrées sur ce téléphone.`
              : "J’ai compris que l’app est un pense-bête qui applique les valeurs de mon ordonnance (ou, à défaut, un repère public) et peut se tromper, et j’accepte que mes données de santé soient enregistrées sur ce téléphone."}
          </label>
          <p className="app-note">{textes.avertissementPermanent}</p>
          <div className="app-actions">
            <button
              type="button"
              className="app-principal"
              disabled={!compris}
              onClick={async () => {
                const r = await ecrireReglages({ consentementLe: Date.now(), tonNotifications: tonEffectif, vocabulaire, age, procheNom: procheEffectif, suivis });
                await ecrireReglages({ moi: { ...r.moi, nom: nom.trim() } });
                if (pourProche !== "proche") await preparerMoi(nom, age);
                // « Les miennes et celles d'un proche » : deux personnes suivies, et l'app s'ouvre sur soi.
                if (lesDeux) {
                  await assurerProfils();
                  await ajouterPersonne({ prenom: proche, age: ageProche, poids: "" });
                  await choisirPersonne(r.patientId);
                }
                await demanderStockagePersistant();
                onFini();
              }}
            >
              Commencer
            </button>
            <button type="button" onClick={precedent}>Retour</button>
          </div>
        </>
      )}
      </Etape>
      </AnimatePresence>
      </div>
    </main>
    </FournisseurTon>
  );
}
