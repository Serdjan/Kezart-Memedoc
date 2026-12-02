"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { defiler, garderFenetreEnPlace } from "@/lib/defilement";
import { estUnRepere, plafondsEffectifs, PLAFONDS_REFERENCE } from "@/lib/calcul/substances";
import { depassementsActuels, trierParProchaine } from "@/lib/calcul/regles";
import type { Journee } from "@/lib/calcul/temps";
import { assurerProfils, db, ecrireReglages, fuseauLocal, lireReglages, lireReglagesSansEcrire } from "@/lib/db";
import { heure, mg, nombre } from "@/lib/format";
import { f } from "@/lib/i18n/fr";
import { estLibre, type MedicamentLocal, type Pair, type Personne, type PriseLocale, type Profil, type Reglages as ReglagesApp, type Substance } from "@/lib/modele";
import { nomDansLesTextes, plafondsDe, profilActif, profilsVisibles } from "@/lib/profils";
import { SelecteurPersonne } from "./SelecteurPersonne";
import { EnTeteApp } from "./EnTeteApp";
import { BarreNavigation } from "./BarreNavigation";
import { EcranPersonne, type CiblePersonne } from "./EcranPersonne";
import { annulerPrise } from "@/lib/actions";
import { replanifier } from "@/lib/rappels/client";
import { estEnCours } from "@/lib/rappels/planifier";
import { Accueil, estInstallee } from "./Accueil";
import { CarteMedicament } from "./CarteMedicament";
import { EditeurMedicament } from "./EditeurMedicament";
import { CarteRappel } from "./CarteRappel";
import { CarteMoment } from "./CarteMoment";
import { momentsAMontrer } from "@/lib/moments";
import { nomsEnListe } from "@/lib/textesNotifications";
import { EditeurRappel } from "./EditeurRappel";
import { Historique } from "./Historique";
import { Mascotte, messageMascotte } from "./Mascotte";
import { persoDepuis, phraseAccueil, sesMots } from "@/lib/personnalisation";
import { AjouterMedicament, ImportOrdonnance, LireOrdonnance } from "./ImportOrdonnance";
import type { MedicamentPropose } from "@/lib/import/ordonnance";
import { codeDuFragment } from "@/lib/sync/invitation";
import { demarrerSynchroAuto } from "@/lib/sync/auto";
import { envoyerEnAttente } from "@/lib/sync/prevenir";
import { Reglages, titreRubrique } from "./Reglages";
import { FournisseurTon, useTon } from "./Ton";
import { FournisseurPagesApp } from "./LienInfo";
import { MesRappels } from "./MesRappels";
import { FicheLectureSeule } from "./FicheLectureSeule";
import { RelierParent } from "./RelierParent";
import { droitsDuTelephone, mentionFiche, peutAjouterMedicament } from "@/lib/gestion";
import { CarteCycle, SuiviCycles, useJoursDeRegles } from "./Cycles";
import { suivisActifs, type Suivi } from "@/lib/suivis";
import { afficherToast, Toasts } from "./Toast";
import { PiedApp } from "./PiedApp";
import { MiseEnRoute } from "./MiseEnRoute";
import { PremierRappel } from "./PremierRappel";
import { BandeauMiseAJour } from "./MiseAJour";
import { InstallationObligatoire, NotificationsObligatoires } from "./Portes";
import { etapesMiseEnRoute, type CleMiseEnRoute } from "@/lib/miseEnRoute";
import { RELAIS_URL } from "@/lib/config";
import { signalerUsage } from "@/lib/compteurs";
import { sAbonnerAucun } from "@/lib/abonnement";
import { ACCUEIL, FICHE_NOUVEAU_MEDICAMENT, FICHE_NOUVEAU_RAPPEL, FICHE_ORDONNANCE, FICHE_PREMIER_RAPPEL, lireAdresse, lireCarte, PERSONNE_AJOUTER, type Onglet } from "@/lib/navigation";
import { nomPersonne } from "@/lib/profils";
import { AvantDeQuitter, Fiche, useNavigation, type Navigation } from "./Navigation";
import { trouverIdee } from "@/lib/quotidien/idees";
import { appliquerTheme } from "@/lib/theme";

/** Le réseau : l'app marche sans lui, mais la synchro et les rappels du serveur attendent son retour. */
const sAbonnerReseau = (f: () => void) => {
  window.addEventListener("online", f);
  window.addEventListener("offline", f);
  return () => {
    window.removeEventListener("online", f);
    window.removeEventListener("offline", f);
  };
};

/** Fiche ouverte dans l'onglet Mes rappels : un médicament ou un rappel libre, existant ou nouveau. */
type Edition = MedicamentLocal | "nouveau" | "nouveau-rappel" | null;

/** L'heure affichée, et de quoi la remettre à l'heure tout de suite (après une prise notée). */
function useMaintenant(): [number, () => void] {
  const [n, setN] = useState(() => Date.now());
  useEffect(() => {
    const tick = () => setN(Date.now());
    // Toutes les 15 s, et dès que l'app revient au premier plan.
    const id = setInterval(tick, 15_000);
    const vis = () => !document.hidden && tick();
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);
  return [n, () => setN(Date.now())];
}

export function App() {
  const reglages = useLiveQuery(() => lireReglagesSansEcrire(), []);
  useEffect(garderFenetreEnPlace, []); // iOS 26 et 27 : la fenêtre décalée rendait l'app sourde aux touchers
  useEffect(() => void lireReglages(), []); // crée les réglages au premier lancement
  const medicaments = useLiveQuery(() => db.medicaments.toArray(), []) ?? [];
  const prises = useLiveQuery(() => db.prises.toArray(), []) ?? [];
  const substances = useLiveQuery(() => db.substances.toArray(), []) ?? [];
  const personnes = useLiveQuery(() => db.personnes.toArray(), []) ?? [];
  const pairs = useLiveQuery(() => db.pairs.toArray(), []) ?? [];
  const tousProfils = useLiveQuery(() => db.profils.toArray(), []);
  // Après la mise en route (ou une remise à zéro), la première personne suivie naît des réglages.
  const consenti = reglages?.consentementLe != null;
  useEffect(() => {
    if (consenti) void assurerProfils();
  }, [consenti]);
  // Tant que l'app est ouverte, chaque téléphone lié se met à jour dès que son app s'ouvre aussi.
  useEffect(() => {
    if (!consenti) return;
    return demarrerSynchroAuto((r) => {
      if (r.recues) afficherToast({ texte: `Mis à jour avec ${r.autre} : ${nombre(r.recues, "nouveauté", "nouveautés")}.` });
    });
  }, [consenti]);
  const [maintenant, rafraichir] = useMaintenant();
  const nav = useNavigation();
  const { aller } = nav;
  /** Prise que le toast permet encore d'annuler : Mémé se tait tant qu'il est là. */
  const [priseAnnulable, setPriseAnnulable] = useState<string | null>(null);
  const fuseau = useMemo(() => fuseauLocal(), []);
  /** Les médicaments lus dans le code de l'IA, en attente de vérification. */
  const [lus, setLus] = useState<MedicamentPropose[] | null>(null);
  /** Code d'une invitation à synchroniser ouverte par un lien ou un QR code. */
  const [invitation, setInvitation] = useState<string | null>(null);
  const installee = useSyncExternalStore(sAbonnerAucun, estInstallee, () => false);

  useEffect(() => {
    const lire = () => {
      // Invitation à synchroniser (QR code scanné avec l'appareil photo, lien reçu) : Réglages, code rempli.
      const code = codeDuFragment(window.location.hash);
      if (!code) return;
      history.replaceState(history.state, "", window.location.pathname + window.location.search);
      setInvitation(code);
      aller({ ...ACCUEIL, onglet: "reglages", rubrique: "synchro" }, { remplacer: true });
    };
    lire();
    // Une notification ouvre « /?carte=… » : l'écran du jour, sur la carte dont elle parle.
    if (lireCarte(window.location.search)) aller(ACCUEIL, { remplacer: true, forcer: true });
    window.addEventListener("hashchange", lire);
    return () => window.removeEventListener("hashchange", lire);
  }, [aller]);
  /** La carte qu'une notification a demandé de montrer (« /?carte=… »). */
  const [carteVisee, setCarteVisee] = useState<string | null>(() => lireCarte(window.location.search));
  // L'app était déjà ouverte : le service worker lui donne l'adresse de la notification touchée.
  // Une fiche modifiée et pas enregistrée demande d'abord, comme pour tout changement d'écran.
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const ouvrir = (e: MessageEvent<{ type?: string; url?: string }>) => {
      if (e.data?.type !== "ouvrir" || !e.data.url) return;
      const recherche = new URL(e.data.url, window.location.origin).search;
      const carte = lireCarte(recherche);
      setCarteVisee(carte);
      aller(carte ? ACCUEIL : lireAdresse(recherche));
    };
    navigator.serviceWorker.addEventListener("message", ouvrir);
    return () => navigator.serviceWorker.removeEventListener("message", ouvrir);
  }, [aller]);
  // Elle appartient peut-être à une autre personne : on affiche d'abord celle-ci.
  const personneVisee = carteVisee && reglages ? (medicaments.find((m) => m.id === carteVisee)?.profilId ?? null) : null;
  useEffect(() => {
    if (personneVisee && reglages && reglages.profilActifId !== personneVisee) void ecrireReglages({ profilActifId: personneVisee });
  }, [personneVisee, reglages]);
  // L'écran de vérification s'ouvre en haut, une fois affiché.
  useEffect(() => {
    if (lus) defiler(0);
  }, [lus]);
  const fermerImport = (n: number) => {
    setLus(null);
    aller({ ...ACCUEIL, onglet: n ? "aujourdhui" : "rappels" }, { remplacer: true, forcer: true });
    if (n) afficherToast({ texte: `${nombre(n, "médicament ajouté", "médicaments ajoutés")}.` });
  };

  // Thème des Réglages ; il est aussi retenu pour les pages publiques (même choix sur le site)
  useEffect(() => {
    if (!reglages) return;
    appliquerTheme(reglages.theme === "clair" ? "light" : reglages.theme === "sombre" ? "dark" : null);
    // Forme de la barre de navigation (Réglages, Affichage) : capsule par défaut.
    if (reglages.barre === "droite") document.documentElement.dataset.barre = "droite";
    else delete document.documentElement.dataset.barre;
    // Côté du rail sur écran large : à gauche par défaut.
    if (reglages.coteNavigation === "droite") document.documentElement.dataset.cote = "droite";
    else delete document.documentElement.dataset.cote;
  }, [reglages]);

  // Au retour du réseau ou à l'ouverture, on redonne les rappels au relais, et les « c'est fait » en attente partent.
  useEffect(() => {
    const en = () => {
      void replanifier();
      void envoyerEnAttente();
    };
    en();
    window.addEventListener("online", en);
    return () => window.removeEventListener("online", en);
  }, []);

  // Une ouverture de l'app installée compte, sans identifiant, dans les statistiques d'usage.
  useEffect(() => {
    if (installee) void signalerUsage();
  }, [installee]);

  if (!reglages) return <main className="app-page" aria-busy="true"><p>Chargement…</p></main>;
  // L'app ne fonctionne qu'installée, avec les notifications (sauf installation sans serveur de rappels).
  if (!installee)
    return (
      <FournisseurTon perso={persoDepuis(reglages)}>
        <InstallationObligatoire />
      </FournisseurTon>
    );
  // L'écran du jour s'affiche dès que l'accord est écrit, avant la fin de la mise en route : si la personne
  // a déjà ouvert un autre écran (ajouter un médicament…), la fin de la mise en route ne l'y arrache pas.
  if (!reglages.consentementLe)
    return <Accueil onFini={() => !history.state?.memedoc && nav.aller(ACCUEIL, { remplacer: true })} notificationsActives={reglages.notificationsActives} />;
  if (RELAIS_URL && !reglages.notificationsActives)
    return (
      <FournisseurTon perso={persoDepuis(reglages)}>
        <main className="app-page">
          <NotificationsObligatoires titre={<h1>Mémédoc</h1>} />
        </main>
      </FournisseurTon>
    );
  const profils = profilsVisibles(tousProfils ?? []);
  const actif = profilActif(profils, reglages.profilActifId);
  if (!actif) return <main className="app-page" aria-busy="true"><p>Chargement…</p></main>;
  // Chaque écran montre la personne affichée : ses fiches, ses prises, et des phrases à son nom.
  const aActif = (m: MedicamentLocal) => (m.profilId ?? reglages.patientId) === actif.id;
  const sesFiches = medicaments.filter(aActif);
  const ids = new Set(sesFiches.map((m) => m.id));
  const sesPrises = prises.filter((p) => ids.has(p.medicamentId));
  return (
    <FournisseurTon perso={{ ...persoDepuis(reglages), proche: nomDansLesTextes(actif) }}>
      {/* Un lien vers une page d'information (questions, conseils, à propos…) ouvre sa page des Réglages, sans quitter l'app. */}
      <FournisseurPagesApp ouvrir={(rubrique) => nav.aller({ ...ACCUEIL, onglet: "reglages", rubrique })}>
        <Ecran
          {...{ reglages, medicaments: sesFiches, prises: sesPrises, substances, personnes, pairs, profils, actif, maintenant, rafraichir, nav, priseAnnulable, setPriseAnnulable, fuseau, lus, importer: setLus, fermerImport, invitation, oublierInvitation: () => setInvitation(null), carteVisee, oublierCarte: () => setCarteVisee(null) }}
        />
      </FournisseurPagesApp>
    </FournisseurTon>
  );
}

type EtatApp = {
  reglages: ReglagesApp;
  medicaments: MedicamentLocal[];
  prises: PriseLocale[];
  substances: Substance[];
  personnes: Personne[];
  pairs: Pair[];
  /** Personnes suivies visibles, et celle affichée. */
  profils: Profil[];
  actif: Profil;
  maintenant: number;
  rafraichir: () => void;
  nav: Navigation;
  priseAnnulable: string | null;
  setPriseAnnulable: (id: string | null) => void;
  fuseau: string;
  lus: MedicamentPropose[] | null;
  importer: (medicaments: MedicamentPropose[]) => void;
  fermerImport: (n: number) => void;
  invitation: string | null;
  oublierInvitation: () => void;
  carteVisee: string | null;
  oublierCarte: () => void;
};

function Ecran({ reglages, medicaments, prises, substances, personnes, pairs, profils, actif, maintenant, rafraichir, nav, priseAnnulable, setPriseAnnulable, fuseau, lus, importer, fermerImport, invitation, oublierInvitation, carteVisee, oublierCarte }: EtatApp) {
  const { t, v, perso, proche } = useTon();
  const { adresse, aller, revenir } = nav;
  const enLigne = useSyncExternalStore(sAbonnerReseau, () => navigator.onLine, () => true);
  // La carte ouverte par une notification vient à l'écran, une fois affichée.
  useEffect(() => {
    if (!carteVisee) return;
    const el = document.getElementById(`carte-${carteVisee}`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    // Elle ressort un instant, pour qu'on sache de quelle carte parlait la notification.
    el.classList.remove("app-carte-visee");
    void el.offsetWidth;
    el.classList.add("app-carte-visee");
    el.addEventListener("animationend", () => el.classList.remove("app-carte-visee"), { once: true });
    oublierCarte();
  });
  const onglet = adresse.onglet;
  // Une fiche ouverte par le crayon d'une carte : refermée, l'écran du jour revient sur cette carte, pas en haut.
  const carteDeLaFiche = useRef<string | null>(null);
  useEffect(() => {
    if (onglet === "aujourdhui" && adresse.fiche) carteDeLaFiche.current = adresse.fiche;
    else if (carteDeLaFiche.current && !adresse.fiche) {
      if (onglet === "aujourdhui") document.getElementById(`carte-${carteDeLaFiche.current}`)?.scrollIntoView({ block: "center" });
      carteDeLaFiche.current = null;
    }
  }, [adresse.fiche, onglet]);
  const suivi: Suivi = adresse.liste ?? "medicaments";
  // Le dernier sous-onglet de « Mes rappels » revient quand on y retourne par la navigation.
  const [dernierSuivi, setDernierSuivi] = useState<Suivi>(suivi);
  if (onglet === "rappels" && suivi !== dernierSuivi) setDernierSuivi(suivi);
  /** Fiche sur laquelle le Calendrier s'ouvre filtré, depuis le récap d'une carte du jour ; la navigation l'oublie. */
  const [filtreCalendrier, setFiltreCalendrier] = useState("");
  const setOnglet = (o: Onglet) => {
    setFiltreCalendrier("");
    aller({ ...ACCUEIL, onglet: o, liste: o === "rappels" && dernierSuivi !== "medicaments" ? dernierSuivi : null });
  };
  const voirCalendrier = (ficheId: string) => {
    setFiltreCalendrier(ficheId);
    aller({ ...ACCUEIL, onglet: "historique" });
  };
  const setSuivi = (s: Suivi) => aller({ ...adresse, liste: s, fiche: null }, { remplacer: true });
  /** Fiche ouverte : lue dans l'adresse, retrouvée parmi les fiches de la personne affichée. */
  const edition: Edition =
    adresse.fiche === FICHE_NOUVEAU_MEDICAMENT ? "nouveau"
    : adresse.fiche === FICHE_NOUVEAU_RAPPEL ? "nouveau-rappel"
    : (medicaments.find((m) => m.id === adresse.fiche && !m.supprimeLe) ?? null);
  const ouvrirFiche = (m: MedicamentLocal) => aller({ ...adresse, onglet: "rappels", fiche: m.id, personne: null });
  /** Ferme la fiche : après un enregistrement ou « Annuler », sans prévenir ; par le retour en haut, en prévenant. */
  const fermerFiche = (forcer = true) => revenir({ ...adresse, fiche: null }, forcer);

  const actifs = medicaments.filter((m) => !m.supprimeLe);
  // Qui règle les fiches de la personne qui tient ce téléphone (un mineur, un adulte suivi : décision 38).
  const droits = droitsDuTelephone(profils, pairs, reglages.moi.id);
  const ajoutMedicament = peutAjouterMedicament(droits, actif.id);
  /** Le premier rappel peut-il être un médicament ? Pas pour un mineur, ni sans suivi des médicaments. */
  const medicamentPossible = ajoutMedicament && reglages.suivis.medicaments;
  const nomDe = (id: string) => personnes.find((p) => p.id === id)?.nom || undefined;
  const mention = (m: MedicamentLocal) => mentionFiche(droits, { ...m, profilId: m.profilId ?? reglages.patientId }, nomDe);
  const joursDeRegles = useJoursDeRegles(reglages.suivis.cycles);
  /** Ouvre « Mes rappels » sur le bon sous-onglet, avec une fiche vide ou remplie par une idée du quotidien. */
  const ajouter = (genre: "medicament" | "rappel", ideeId?: string, options?: { remplacer: boolean }) =>
    aller(
      {
        onglet: "rappels",
        liste: genre === "medicament" ? "medicaments" : "rappels",
        fiche: genre === "medicament" ? FICHE_NOUVEAU_MEDICAMENT : FICHE_NOUVEAU_RAPPEL,
        personne: null,
        ...(genre === "rappel" && ideeId ? { idee: ideeId } : {}),
      },
      options,
    );
  /** Ouvre la page « J’ai une ordonnance », par-dessus Mes rappels. */
  const ouvrirOrdonnance = (options?: { remplacer: boolean }) =>
    aller({ onglet: "rappels", liste: "medicaments", fiche: FICHE_ORDONNANCE, personne: null }, options);
  const plafonds = plafondsEffectifs(reglages.plafonds, [actif.id]);
  // Plafonds saisis pour la personne affichée, sans son nom : les cartes ne voient qu'elle.
  const sesPlafonds = plafondsDe(reglages, actif.id);
  /** Écran d'une personne (fiche ou ajout), affiché à la place du contenu de l'onglet. */
  const ecranPersonne: CiblePersonne | null =
    adresse.personne === PERSONNE_AJOUTER ? "ajouter" : (profils.find((p) => p.id === adresse.personne) ?? null);
  const ouvrirPersonne = (cible: CiblePersonne) => aller({ ...adresse, fiche: null, personne: cible === "ajouter" ? PERSONNE_AJOUTER : cible.id });
  const fermerPersonne = () => revenir({ ...adresse, personne: null }, true);

  // Le titre de l'onglet du navigateur (et du sélecteur d'apps) dit l'écran affiché.
  const titreEcran = ecranPersonne
    ? ecranPersonne === "ajouter" ? (droits.mineur ? "Relier à mon parent" : "Ajouter une personne") : `Fiche de ${nomPersonne(ecranPersonne)}`
    : onglet === "rappels" && adresse.fiche === FICHE_ORDONNANCE
      ? "Lire mon ordonnance"
    : onglet === "rappels" && adresse.fiche === FICHE_PREMIER_RAPPEL
      ? "Ajouter un premier rappel"
    : onglet === "rappels" && edition
      ? edition === "nouveau" ? "Ajouter un médicament" : edition === "nouveau-rappel" ? "Ajouter un rappel" : `Modifier ${edition.nom}`
      : t.onglets[onglet];
  useEffect(() => {
    document.title = `${titreEcran} · Mémédoc`;
  }, [titreEcran]);
  const nomSubstance = (id: string) => substances.find((s) => s.id === id)?.nom ?? PLAFONDS_REFERENCE[id]?.nom ?? id;
  const enCours = actifs.filter((m) => estEnCours(m, maintenant, fuseau));
  const journee: Journee = { fuseau, debutHeure: reglages.debutJournee };
  const cartes = trierParProchaine(enCours, prises, plafonds, maintenant, journee);
  const moments = momentsAMontrer(enCours, prises, maintenant, fuseau);
  const depassements = depassementsActuels(actifs, prises, plafonds, maintenant);

  /** Fait défiler jusqu'à une section, une fois l'onglet affiché. */
  const defilerVers = (id: string) =>
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (el instanceof HTMLDetailsElement) el.open = true;
      el?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
  const allerMiseEnRoute = (cle: CleMiseEnRoute) => {
    if (cle === "installer") return defilerVers("installer");
    if (cle === "rappel") {
      // Sans médicament possible ici, la seule réponse est un rappel du quotidien : on y va tout droit.
      if (!medicamentPossible) return ajouter("rappel");
      return aller({ onglet: "rappels", liste: null, fiche: FICHE_PREMIER_RAPPEL, personne: null });
    }
    if (cle === "parent") {
      aller({ onglet: "rappels", liste: "medicaments", fiche: null, personne: null });
      return defilerVers("relier-parent");
    }
    aller({ ...ACCUEIL, onglet: "reglages", rubrique: "notifications" });
  };
  const etapesRoute = etapesMiseEnRoute({
    installee: estInstallee(),
    nbFiches: actifs.length,
    notificationsPossibles: Boolean(RELAIS_URL),
    notificationsActives: reglages.notificationsActives,
    parentRelie: droits.mineur ? droits.lie : null,
  });

  /** Une prise, ou plusieurs notées d'un coup (« J'ai tout pris ») : un seul toast, qui les annule toutes. */
  const onNote = (notees: PriseLocale | PriseLocale[]) => {
    // La prise est datée de maintenant : l'heure affichée doit suivre, sinon la carte l'ignore jusqu'au prochain tic.
    rafraichir();
    const liste = Array.isArray(notees) ? notees : [notees];
    const p = liste[0];
    if (!p) return;
    setPriseAnnulable(p.id);
    afficherToast({
      titre: nomsEnListe(liste.map((x) => medicaments.find((m) => m.id === x.medicamentId)?.nom ?? "")),
      texte: f(t.toast.note, { heure: heure(p.prisA, fuseau) }),
      onFerme: () => setPriseAnnulable(null),
      annuler: {
        libelle: t.toast.annuler,
        libelleAccessible: t.toast.annulerLaPrise,
        action: async () => {
          for (const x of liste) await annulerPrise(x.id);
          setPriseAnnulable(null);
          afficherToast({ texte: t.toast.annule });
        },
      },
    });
  };

  /** « Ne plus suivre le cycle » sur sa carte : même effet que la case dans Réglages, annulable depuis le toast. */
  const basculerCycle = async (remettre = false) => {
    const r = await lireReglages();
    await ecrireReglages({ suivis: { ...r.suivis, cycles: remettre } });
    await replanifier();
    afficherToast(
      remettre
        ? { texte: "Le suivi du cycle est revenu." }
        : {
            texte: v("Le cycle n’est plus suivi. Tu peux le remettre dans Réglages.", "Le cycle n’est plus suivi. Vous pouvez le remettre dans Réglages."),
            annuler: { libelle: t.toast.annuler, libelleAccessible: "Suivre à nouveau le cycle", action: () => basculerCycle(true) },
          },
    );
  };

  /**
   * La fiche ouverte d'un médicament ou d'un rappel : dans Mes rappels, ou sur Aujourd'hui depuis le crayon
   * d'une carte (décision 84). Son retour nomme l'onglet d'où elle s'ouvre, et y ramène.
   */
  const ficheOuverte = (e: NonNullable<Edition>) => (
    <Fiche nav={nav} retour={t.onglets[onglet]} onRetour={() => fermerFiche(false)}>
      {e !== "nouveau" && e !== "nouveau-rappel" && mention(e).lectureSeule ? (
        <FicheLectureSeule key={e.id} fiche={e} mention={mention(e).texte ?? ""} />
      ) : e === "nouveau-rappel" || (e !== "nouveau" && estLibre(e)) ? (
        <EditeurRappel
          key={e === "nouveau-rappel" ? `nouveau-rappel-${adresse.idee ?? ""}` : e.id}
          initial={e === "nouveau-rappel" ? null : e}
          idee={e === "nouveau-rappel" ? trouverIdee(adresse.idee) : undefined}
          onFini={() => fermerFiche()}
          sobre={reglages.tonNotifications === "sobre"}
          pasAPas={reglages.ajoutGuide}
        />
      ) : (
        <EditeurMedicament
          key={e === "nouveau" ? "nouveau" : e.id}
          initial={e === "nouveau" ? null : e}
          substances={substances}
          onFini={() => fermerFiche()}
          personne={actif}
          sobre={reglages.tonNotifications === "sobre"}
          pasAPas={reglages.ajoutGuide}
        />
      )}
    </Fiche>
  );
  /** Le crayon d'une carte du jour ouvre sa fiche sur Aujourd'hui ; une fiche reçue en lecture seule n'en a pas. */
  const modifierDepuisCarte = (m: MedicamentLocal) => (mention(m).lectureSeule ? undefined : () => aller({ ...adresse, fiche: m.id, personne: null }));

  return (
    <>
      {!lus && (
        <EnTeteApp>
          <SelecteurPersonne profils={profils} actif={actif} parents={droits.mineur ? droits.liensDeMoi : null} onAjouter={() => ouvrirPersonne("ajouter")} />
        </EnTeteApp>
      )}
      <main className="app-page">
        {!enLigne && (
          <p className="app-bandeau app-attention" role="status">
            {v(
              "Pas de réseau. Tu peux noter tes prises : elles restent sur ce téléphone. La synchro avec tes proches reprendra avec le réseau.",
              "Pas de réseau. Vous pouvez noter vos prises : elles restent sur ce téléphone. La synchro avec vos proches reprendra avec le réseau.",
            )}
          </p>
        )}
        <BandeauMiseAJour />
        <AvantDeQuitter nav={nav} />
        {!lus && ecranPersonne && (
          <Fiche nav={nav} retour={onglet === "reglages" && adresse.rubrique ? titreRubrique(adresse.rubrique, v) : t.onglets[onglet]} onRetour={() => revenir({ ...adresse, personne: null })}>
            <EcranPersonne
              key={ecranPersonne === "ajouter" ? "ajouter" : ecranPersonne.id}
              cible={ecranPersonne}
              profils={profils}
              pairs={pairs}
              actifId={actif.id}
              estPatient={reglages.moi.id === reglages.patientId}
              mineur={droits.mineur}
              onFini={fermerPersonne}
            />
          </Fiche>
        )}
        {lus && <ImportOrdonnance medicaments={lus} onFini={fermerImport} />}
        {!lus && !ecranPersonne && onglet === "aujourdhui" && edition && ficheOuverte(edition)}
        {!lus && !ecranPersonne && onglet === "aujourdhui" && !edition && (
          <>
            <div>
              <h1>{t.onglets.aujourdhui}</h1>
              <div className="app-heure">
                {new Date(maintenant).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} ·{" "}
                {heure(maintenant, fuseau)}
              </div>
            </div>
            {(() => {
              // Ton sobre : pas de mascotte.
              if (reglages.tonNotifications === "sobre") return null;
              const m = messageMascotte(cartes, maintenant, fuseau, priseAnnulable !== null, perso, ajoutMedicament);
              return <Mascotte humeur={m.humeur}>{m.texte}</Mascotte>;
            })()}
            {depassements.map((d) => (
              <p key={d.substanceId} className="app-bandeau app-arret" role="alert">
                Attention : {mg(d.totalMg)} de {nomSubstance(d.substanceId)} sur les dernières 24 h, au-dessus{" "}
                {estUnRepere(d.substanceId, sesPlafonds)
                  ? `du repère courant de ${mg(d.plafondMg)} (${PLAFONDS_REFERENCE[d.substanceId]?.source})`
                  : `${proche ? "du plafond réglé" : v("de ton plafond", "de votre plafond")} de ${mg(d.plafondMg)}`}
                . {v("En cas de doute, appelle ton médecin, ton pharmacien ou le 15.", "En cas de doute, appelez votre médecin, votre pharmacien ou le 15.")}
              </p>
            ))}
            {cartes.length === 0 && (
              <div className="app-carte">
                {reglages.suivis.medicaments && !ajoutMedicament ? (
                  <RelierParent />
                ) : (
                  <p className="app-vide-texte m-0">
                    {reglages.tonNotifications === "sobre" && `${phraseAccueil(perso)} `}
                    {reglages.suivis.medicaments
                      ? v(
                          `Ajoute ${sesMots({ ...perso, vocabulaire: "medicaments" })} à partir de ${perso.proche.trim() ? "l’" : "ton "}ordonnance pour commencer.`,
                          `Ajoutez ${sesMots({ ...perso, vocabulaire: "medicaments" })} à partir de ${perso.proche.trim() ? "l’" : "votre "}ordonnance pour commencer.`,
                        )
                      : v("Ajoute un premier rappel pour commencer.", "Ajoutez un premier rappel pour commencer.")}
                  </p>
                )}
                {reglages.suivis.medicaments && ajoutMedicament && (
                  <AjouterMedicament aLaMain={() => ajouter("medicament")} ordonnance={() => ouvrirOrdonnance()} />
                )}
                {reglages.suivis.rappels && (
                  <div className="app-actions">
                    <button type="button" className={reglages.suivis.medicaments ? undefined : "app-principal"} onClick={() => ajouter("rappel")}>
                      Ajouter un autre rappel
                    </button>
                  </div>
                )}
              </div>
            )}
            {moments.map((m) => (
              <CarteMoment key={m.heure} moment={m} fuseau={fuseau} nomSubstance={nomSubstance} onNote={onNote} />
            ))}
            {cartes.map(({ medicament, etat }) =>
              estLibre(medicament as MedicamentLocal) ? (
                <CarteRappel key={medicament.id} rappel={medicament as MedicamentLocal} etat={etat} maintenant={maintenant} fuseau={fuseau} onNote={onNote} recap={{ prises, journee, voirCalendrier: () => voirCalendrier(medicament.id) }} modifier={modifierDepuisCarte(medicament as MedicamentLocal)} />
              ) : (
              <CarteMedicament
                key={medicament.id}
                med={medicament as MedicamentLocal}
                etat={etat}
                maintenant={maintenant}
                fuseau={fuseau}
                nomSubstance={nomSubstance}
                plafondsUtilisateur={sesPlafonds}
                onNote={onNote}
                recap={{ prises, journee, voirCalendrier: () => voirCalendrier(medicament.id) }}
                modifier={modifierDepuisCarte(medicament as MedicamentLocal)}
              />
              ),
            )}
            {reglages.suivis.cycles && (
              <CarteCycle
                allerAuSuivi={() => aller({ ...ACCUEIL, onglet: "rappels", liste: "cycles" })}
                retirer={suivisActifs(reglages.suivis).length > 1 ? () => void basculerCycle() : undefined}
              />
            )}
            {reglages.miseEnRouteRangeeLe === null && (
              <MiseEnRoute etapes={etapesRoute} sobre={reglages.tonNotifications === "sobre"} aller={allerMiseEnRoute} />
            )}
          </>
        )}

        {!lus && !ecranPersonne && onglet === "historique" && (
          <Historique joursDeRegles={joursDeRegles} prises={prises} medicaments={medicaments} personnes={personnes} substances={substances} moiId={reglages.moi.id} maintenant={maintenant} fuseau={fuseau} allerAujourdhui={() => setOnglet("aujourdhui")} filtreDepart={filtreCalendrier} />
        )}

        {!lus && !ecranPersonne && onglet === "rappels" &&
          (adresse.fiche === FICHE_PREMIER_RAPPEL ? (
            <Fiche nav={nav} retour={t.onglets.aujourdhui} onRetour={() => fermerFiche(false)}>
              <PremierRappel
                medicament={medicamentPossible}
                sobre={reglages.tonNotifications === "sobre"}
                // L'ajout remplace la question : enregistrer ou annuler ramène là d'où l'on venait.
                ajouter={(genre) => ajouter(genre, undefined, { remplacer: true })}
                ordonnance={() => ouvrirOrdonnance({ remplacer: true })}
                onAnnuler={() => fermerFiche()}
              />
            </Fiche>
          ) : adresse.fiche === FICHE_ORDONNANCE ? (
            <Fiche nav={nav} retour={t.onglets.rappels} onRetour={() => fermerFiche(false)}>
              <LireOrdonnance importer={importer} aLaMain={() => ajouter("medicament")} />
            </Fiche>
          ) : edition ? (
            ficheOuverte(edition)
          ) : (
            <MesRappels suivis={reglages.suivis} suivi={suivi} setSuivi={setSuivi} fiches={actifs} ouvrir={ouvrirFiche} nouveau={ajouter} ordonnance={() => ouvrirOrdonnance()} cycles={<SuiviCycles />} ajoutMedicament={ajoutMedicament} mention={mention} />
          ))}

        {!lus && !ecranPersonne && onglet === "reglages" && (
          <Reglages
            reglages={reglages}
            substances={substances}
            substancesUtilisees={[...new Set(actifs.flatMap((m) => m.substances.filter((s) => s.quantiteMgParPrise).map((s) => s.substanceId)))]}
            pairs={pairs}
            profils={profils}
            actif={actif}
            invitation={invitation}
            oublierInvitation={oublierInvitation}
            ouvrirPersonne={ouvrirPersonne}
            rubrique={adresse.rubrique ?? null}
            ouvrirRubrique={(r) => (r ? aller({ ...adresse, rubrique: r }) : revenir({ ...adresse, rubrique: null }))}
            key={actif.id}
          />
        )}

        {onglet !== "reglages" && <PiedApp />}
      </main>

      <Toasts />

      <BarreNavigation actif={onglet} libelles={t.onglets} choisir={setOnglet} />
    </>
  );
}
