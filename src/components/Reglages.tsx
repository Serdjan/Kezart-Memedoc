"use client";

import { ListeLignes } from "./ListeLignes";

import {
  Bell,
  CircleHelp,
  Database,
  Gauge,
  HandHeart,
  HeartHandshake,
  LifeBuoy,
  Info,
  Pill,
  ListChecks,
  Palette,
  RefreshCw,
  Save,
  ShieldCheck,
  Share2,
  Smile,
  Sunrise,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Retour } from "./Navigation";
import { PilePages } from "./PilePages";
import type { Rubrique } from "@/lib/navigation";
import { useState } from "react";
import { PLAFONDS_REFERENCE, validerPlafond } from "@/lib/calcul/substances";
import { ecrireReglages, toutEffacer } from "@/lib/db";
import type { Pair, Profil, Reglages as R, Substance } from "@/lib/modele";
import {
  activerNotifications,
  desactiverNotifications,
  replanifier,
  type ResultatActivation,
} from "@/lib/rappels/client";
import { Synchro } from "./Synchro";
import { PartagerApp, TITRE_PARTAGER_APP } from "./PartagerApp";
import { NOM_SYNCHRO } from "@/lib/sync/invitation";
import { ConfirmerSuppression } from "./Suppression";
import { afficherToast } from "./Toast";
import { OuSontMesDonnees } from "./Accueil";
import { MOTS, phraseAccueil, type Vocabulaire } from "@/lib/personnalisation";
import { nomPersonne, plafondsDe, rappelValeurAdulte } from "@/lib/profils";
import { PersonnesSuivies } from "./PersonnesSuivies";
import type { CiblePersonne } from "./EcranPersonne";
import { reglerPlafond } from "@/lib/personnesSuivies";
import { Confidentialite, TexteLimites, TITRE_CONFIDENTIALITE } from "./Confidentialite";
import { TITRE_LIMITES } from "@/lib/i18n/fr";
import { BlocSauvegarde } from "./Sauvegarde";
import { useTon } from "./Ton";
import { VersionApp } from "./MiseAJour";
import { ContenuAPropos, ContenuConseils, ContenuFaq, ContenuMedicaments } from "./PagesInfo";
import { PAGES_INFO } from "@/lib/pagesInfo";
import {
  basculerSuivi,
  LIBELLES_SUIVIS,
  ORDRE_SUIVIS,
  suivisActifs,
} from "@/lib/suivis";

/** Ce qu'on dit après une demande d'activation des notifications. */
export function texteActivation(
  r: ResultatActivation,
  v: (tu: string, vous: string) => string,
): string {
  switch (r) {
    case "ok":
      return "Notifications activées.";
    case "refuse":
      return v(
        "Tu as refusé les notifications. Pour changer d’avis, va dans les réglages du téléphone, puis Notifications, puis Mémédoc.",
        "Vous avez refusé les notifications. Pour changer d’avis, allez dans les réglages du téléphone, puis Notifications, puis Mémédoc.",
      );
    case "non-supporte":
      return v(
        "Ce navigateur ne permet pas les notifications. Essaie avec Chrome (Android) ou Safari (iPhone).",
        "Ce navigateur ne permet pas les notifications. Essayez avec Chrome (Android) ou Safari (iPhone).",
      );
    case "pas-installee":
      return v(
        "Sur iPhone, installe d’abord l’app : touche les trois traits ≡ à gauche de l’adresse puis Partager (avant iOS 26, directement Partager), choisis « Sur l’écran d’accueil », puis ouvre-la depuis l’icône.",
        "Sur iPhone, installez d’abord l’app : touchez les trois traits ≡ à gauche de l’adresse puis Partager (avant iOS 26, directement Partager), choisissez « Sur l’écran d’accueil », puis ouvrez-la depuis l’icône.",
      );
    case "relais-absent":
      return "Les notifications ne sont pas configurées sur cette installation.";
    case "erreur":
      return v(
        "Impossible d’activer les notifications pour l’instant. Vérifie ta connexion et réessaie.",
        "Impossible d’activer les notifications pour l’instant. Vérifiez votre connexion et réessayez.",
      );
  }
}

interface Props {
  reglages: R;
  substances: Substance[];
  substancesUtilisees: string[];
  pairs: Pair[];
  /** Personnes suivies visibles, et celle affichée (dont on règle ici les plafonds). */
  profils: Profil[];
  actif: Profil;
  /** Code d'une invitation à synchroniser ouverte par un lien ou un QR code. */
  invitation?: string | null;
  oublierInvitation?: () => void;
  /** Ouvre l'écran d'une personne (sa fiche, ou l'ajout). */
  ouvrirPersonne: (cible: CiblePersonne) => void;
  /** La rubrique ouverte, ou la liste des rubriques. */
  rubrique: Rubrique | null;
  ouvrirRubrique: (r: Rubrique | null) => void;
}

/** Le titre d'une rubrique : la ligne de la liste et le titre de sa page. */
/** Heures pile possibles pour le début de la journée (décision 86), de minuit à midi. */
const HEURES_DEBUT_JOURNEE = Array.from({ length: 13 }, (_, h) => h);

export function titreRubrique(
  r: Rubrique,
  v: (tu: string, vous: string) => string,
): string {
  const titres: Record<Rubrique, string> = {
    rappels: v("Ce que je te rappelle", "Ce que je vous rappelle"),
    personnes: "Personnes suivies",
    notifications: "Notifications",
    journee: "Début de la journée",
    plafonds: "Plafonds par substance",
    meme: "Mémé",
    affichage: "Affichage",
    synchro: NOM_SYNCHRO,
    partager: TITRE_PARTAGER_APP,
    sauvegarde: "Sauvegarde",
    donnees: "Mes données",
    confidentialite: TITRE_CONFIDENTIALITE,
    version: "Version de l’app",
    limites: TITRE_LIMITES,
    faq: "Questions fréquentes",
    conseils: "Conseils de Mémé",
    medicaments: "Base des médicaments",
    "a-propos": "À propos et crédits",
  };
  return titres[r];
}

type Ligne = { rubrique: Rubrique; icone: LucideIcon };

/**
 * Les Réglages, comme dans les apps du téléphone : une liste de lignes, chacune ouvre sa page,
 * qui arrive de la droite. L'aide en fait partie, comme le reste.
 */
const GROUPES: { cle: string; titre: string; lignes: Ligne[] }[] = [
  {
    cle: "rappels",
    titre: "Rappels et proches",
    lignes: [
      { rubrique: "rappels", icone: ListChecks },
      { rubrique: "personnes", icone: Users },
      { rubrique: "notifications", icone: Bell },
      { rubrique: "journee", icone: Sunrise },
      { rubrique: "plafonds", icone: Gauge },
      { rubrique: "synchro", icone: HandHeart },
    ],
  },
  {
    cle: "app",
    titre: "L’app",
    lignes: [
      { rubrique: "meme", icone: Smile },
      { rubrique: "affichage", icone: Palette },
      { rubrique: "sauvegarde", icone: Save },
      { rubrique: "donnees", icone: Database },
      { rubrique: "confidentialite", icone: ShieldCheck },
      { rubrique: "version", icone: RefreshCw },
    ],
  },
  {
    cle: "partager",
    titre: "Partager",
    lignes: [{ rubrique: "partager", icone: Share2 }],
  },
  {
    cle: "aide",
    titre: "Aide",
    lignes: [
      { rubrique: "faq", icone: CircleHelp },
      { rubrique: "conseils", icone: HeartHandshake },
      { rubrique: "limites", icone: LifeBuoy },
      { rubrique: "medicaments", icone: Pill },
      { rubrique: "a-propos", icone: Info },
    ],
  },
];

/** Une page d'information du site ouverte dans les Réglages : son chapeau, puis son contenu. */
function PageInfo({ chapo, children }: { chapo: readonly [string, string]; children: React.ReactNode }) {
  const { v } = useTon();
  return (
    <div className="app-page-info">
      <p className="app-chapo">{v(...chapo)}</p>
      {children}
    </div>
  );
}

export function Reglages({
  reglages: r,
  substances,
  substancesUtilisees,
  pairs,
  profils,
  actif,
  invitation,
  oublierInvitation,
  ouvrirPersonne,
  rubrique,
  ouvrirRubrique,
}: Props) {
  const [msgNotif, setMsgNotif] = useState("");
  const [plafondSaisie, setPlafondSaisie] = useState<Record<string, string>>(
    {},
  );
  const [avertir, setAvertir] = useState<string | null>(null);
  const { v, perso, proche } = useTon();

  const nomSubstance = (id: string) =>
    substances.find((s) => s.id === id)?.nom ??
    PLAFONDS_REFERENCE[id]?.nom ??
    id;
  // Les plafonds réglés ici sont ceux de la personne affichée ; les autres personnes gardent les leurs.
  const miens = plafondsDe(r, actif.id);
  const idsPlafonds = [
    ...new Set([
      ...Object.keys(PLAFONDS_REFERENCE),
      ...substancesUtilisees,
      ...miens.map((p) => p.substanceId),
    ]),
  ];
  const plafondActuel = (id: string) =>
    miens.find((p) => p.substanceId === id)?.plafondMg24h ??
    PLAFONDS_REFERENCE[id]?.plafondMg24h ??
    null;

  async function majSilence(x: Partial<R["silence"]>) {
    await ecrireReglages({ silence: { ...r.silence, ...x } });
    await replanifier();
  }

  async function enregistrerPlafond(id: string, accepte = false) {
    const brut = (plafondSaisie[id] ?? "").trim().replace(",", ".");
    if (brut === "") return revenirAuRepere(id);
    const valide = validerPlafond(id, Number(brut), accepte);
    if (!valide.ok && valide.raison === "au-dessus-reference")
      return setAvertir(id);
    if (!valide.ok) return;
    setAvertir(null);
    await reglerPlafond(actif.id, valide.plafond, accepte);
    afficherToast({
      texte: `Plafond de ${nomSubstance(id)} enregistré : ${valide.plafond.plafondMg24h.toLocaleString("fr-FR")}\u00a0mg sur 24\u00a0h.`,
    });
  }

  /** Efface le plafond saisi : le repère courant s'applique de nouveau (ou aucun plafond, sans repère). */
  async function revenirAuRepere(id: string) {
    await reglerPlafond(actif.id, { substanceId: id, plafondMg24h: null });
    setPlafondSaisie({ ...plafondSaisie, [id]: "" });
    setAvertir(null);
    afficherToast({
      texte: PLAFONDS_REFERENCE[id]
        ? `${nomSubstance(id)} : retour au repère courant.`
        : `${nomSubstance(id)} : plus de plafond.`,
    });
  }

  const pages: Record<Rubrique, React.ReactNode> = {
    rappels: (
      <>
        <fieldset>
          <legend>
            {v("Ce que je te rappelle", "Ce que je vous rappelle")}
          </legend>
          <p className="app-note">
            {v(
              "Chaque choix ajoute un sous-onglet dans « Mes rappels ». Il en faut au moins un.",
              "Chaque choix ajoute un sous-onglet dans « Mes rappels ». Il en faut au moins un.",
            )}
          </p>
          {ORDRE_SUIVIS.map((x) => (
            <label key={x} className="app-case">
              <input
                type="checkbox"
                checked={r.suivis[x]}
                disabled={r.suivis[x] && suivisActifs(r.suivis).length === 1}
                onChange={() =>
                  void ecrireReglages({
                    suivis: basculerSuivi(r.suivis, x),
                  }).then(() => replanifier())
                }
              />
              {LIBELLES_SUIVIS[x].long}
            </label>
          ))}
        </fieldset>
      </>
    ),
    personnes: (
      <>
        <PersonnesSuivies profils={profils} ouvrir={ouvrirPersonne} />
      </>
    ),
    meme: (
      <>
        <fieldset>
          <legend>Mémé</legend>
          <p className="app-note">
            {phraseAccueil(perso)} Ces choix ne changent que les phrases, jamais
            un calcul.
          </p>
          <label>
            {v("Comment Mémé t’appelle", "Comment Mémé vous appelle")}
            <span className="app-aide">
              {v(
                "Prénom ou surnom, facultatif. Un proche qui synchronise son téléphone le voit à côté des prises que tu notes.",
                "Prénom ou surnom, facultatif. Un proche qui synchronise son téléphone le voit à côté des prises que vous notez.",
              )}
            </span>
            <input
              value={r.moi.nom}
              onChange={(e) =>
                void ecrireReglages({ moi: { ...r.moi, nom: e.target.value } })
              }
              autoComplete="given-name"
            />
          </label>
          <label>
            {v(
              "Comment Mémé te parle, et les notifications",
              "Comment Mémé vous parle, et les notifications",
            )}
            <select
              value={r.tonNotifications}
              onChange={(e) =>
                void ecrireReglages({
                  tonNotifications: e.target.value as R["tonNotifications"],
                })
              }
            >
              <option value="mamie">Tutoiement</option>
              <option value="mamie-vous">Vouvoiement</option>
              <option value="sobre">Sobre, sans Mémé</option>
            </select>
          </label>
          <label>
            {v("Le mot pour tes médicaments", "Le mot pour vos médicaments")}
            <select
              value={r.vocabulaire}
              onChange={(e) =>
                void ecrireReglages({
                  vocabulaire: e.target.value as Vocabulaire,
                })
              }
            >
              {(Object.keys(MOTS) as Vocabulaire[]).map((k) => (
                <option key={k} value={k}>
                  {MOTS[k]}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
      </>
    ),
    notifications: (
      <>
        <fieldset id="notifications" className="scroll-mt-4">
          <legend>Notifications</legend>
          {r.notificationsActives ? (
            <>
              <p className="app-note">
                {v(
                  "Notifications activées sur ce téléphone. Elles sont nécessaires à l’app : pour en recevoir moins, choisis « Jamais » dans la fiche d’un médicament, ou règle les heures de silence.",
                  "Notifications activées sur ce téléphone. Elles sont nécessaires à l’app : pour en recevoir moins, choisissez « Jamais » dans la fiche d’un médicament, ou réglez les heures de silence.",
                )}
              </p>
            </>
          ) : (
            <>
              <p className="app-note">
                {proche
                  ? `Pour recevoir un rappel quand une prise de ${proche} redevient possible selon les réglages.`
                  : v(
                      "Pour recevoir un rappel quand une prise redevient possible selon tes réglages.",
                      "Pour recevoir un rappel quand une prise redevient possible selon vos réglages.",
                    )}{" "}
                Le serveur de rappels ne reçoit qu’une heure et un code au
                hasard : jamais le nom d’un médicament.
              </p>
              <button
                type="button"
                className="app-principal"
                onClick={async () =>
                  setMsgNotif(texteActivation(await activerNotifications(), v))
                }
              >
                Activer les notifications
              </button>
            </>
          )}
          {msgNotif && (
            <p className="app-bandeau" role="status">
              {msgNotif}
            </p>
          )}

          <label className="app-case">
            <input
              type="checkbox"
              checked={r.silence.actif}
              onChange={(e) => void majSilence({ actif: e.target.checked })}
            />
            Heures de silence la nuit
          </label>
          {r.silence.actif && (
            <div className="app-deux-colonnes">
              <label>
                De
                <input
                  type="time"
                  value={r.silence.debut}
                  onChange={(e) => void majSilence({ debut: e.target.value })}
                />
              </label>
              <label>
                À
                <input
                  type="time"
                  value={r.silence.fin}
                  onChange={(e) => void majSilence({ fin: e.target.value })}
                />
              </label>
            </div>
          )}
          <label>
            Relance si rien n’est noté après un rappel
            <select
              value={r.relanceMinutes ?? 0}
              onChange={async (e) => {
                const v = Number(e.target.value);
                await ecrireReglages({ relanceMinutes: v || null });
                await replanifier();
              }}
            >
              <option value={0}>Pas de relance</option>
              {[15, 30, 45, 60, 90, 120].map((m) => (
                <option key={m} value={m}>
                  Après {m} min
                </option>
              ))}
            </select>
          </label>
        </fieldset>
      </>
    ),
    journee: (
      <fieldset>
        <legend>Début de la journée</legend>
        <label>
          {v("Ta journée commence à", "Votre journée commence à")}
          <select
            value={r.debutJournee}
            onChange={async (e) => {
              await ecrireReglages({ debutJournee: Number(e.target.value) });
              await replanifier();
            }}
          >
            {HEURES_DEBUT_JOURNEE.map((h) => (
              <option key={h} value={h}>
                {h === 0 ? "Minuit" : h === 12 ? "Midi" : `${h} h`}
              </option>
            ))}
          </select>
        </label>
        <p className="app-note">
          {v(
            "Le nombre de prises du jour et le maximum par jour repartent à zéro à cette heure. Si tu te couches après minuit, choisis l’heure de ton réveil : une prise à 1 h du matin comptera avec celles de la veille.",
            "Le nombre de prises du jour et le maximum par jour repartent à zéro à cette heure. Si vous vous couchez après minuit, choisissez l’heure de votre réveil : une prise à 1 h du matin comptera avec celles de la veille.",
          )}
        </p>
        <p className="app-note">L’intervalle entre deux prises compte toujours, à toute heure. Le Calendrier garde les vraies dates.</p>
      </fieldset>
    ),
    plafonds: (
      <>
        <fieldset>
          <legend>
            {profils.length > 1
              ? `Plafonds de ${nomPersonne(actif)} par substance (sur 24 h)`
              : "Plafonds par substance (sur 24 h)"}
          </legend>
          {rappelValeurAdulte(actif) && (
            <p className="app-bandeau app-attention">
              {v(
                "Le repère du paracétamol (3 000 mg sur 24 h, ANSM) concerne un adulte de plus de 50 kg. Pour un enfant, un adolescent ou une personne plus légère, règle ici le plafond indiqué par le médecin.",
                "Le repère du paracétamol (3 000 mg sur 24 h, ANSM) concerne un adulte de plus de 50 kg. Pour un enfant, un adolescent ou une personne plus légère, réglez ici le plafond indiqué par le médecin.",
              )}
            </p>
          )}
          <p className="app-note">
            {v(
              "Une même substance est additionnée sur tous les médicaments. Sans plafond saisi, Mémédoc utilise le repère courant, une recommandation et non une obligation. Ton ordonnance passe avant tout : saisis ici le plafond qu’elle indique. Le relever au-dessus du repère demande une confirmation, une seule fois.",
              "Une même substance est additionnée sur tous les médicaments. Sans plafond saisi, Mémédoc utilise le repère courant, une recommandation et non une obligation. Votre ordonnance passe avant tout : saisissez ici le plafond qu’elle indique. Le relever au-dessus du repère demande une confirmation, une seule fois.",
            )}
          </p>
          {idsPlafonds.map((id) => {
            const ref = PLAFONDS_REFERENCE[id];
            const actuel = plafondActuel(id);
            return (
              <div key={id} className="app-plafond grid gap-2">
                <label>
                  {nomSubstance(id)} (mg)
                  <span className="app-aide">
                    {actuel === null
                      ? "Pas de plafond"
                      : `Actuel : ${actuel.toLocaleString("fr-FR")} mg`}
                    {ref &&
                      ` · repère ${ref.plafondMg24h.toLocaleString("fr-FR")} mg (${ref.source})`}
                  </span>
                  <div className="app-ligne">
                    <input
                      inputMode="decimal"
                      className="app-saisie-plafond flex-[1_1_120px]"
                      value={
                        plafondSaisie[id] ??
                        miens
                          .find((p) => p.substanceId === id)
                          ?.plafondMg24h.toString() ??
                        ""
                      }
                      placeholder={ref ? String(ref.plafondMg24h) : "aucun"}
                      onChange={(e) =>
                        setPlafondSaisie({
                          ...plafondSaisie,
                          [id]: e.target.value,
                        })
                      }
                    />
                    <button
                      type="button"
                      className="app-principal"
                      onClick={() => void enregistrerPlafond(id)}
                    >
                      Enregistrer
                    </button>
                  </div>
                </label>
                {miens.some((p) => p.substanceId === id) && (
                  <button
                    type="button"
                    className="app-discret justify-self-start"
                    onClick={() => void revenirAuRepere(id)}
                  >
                    {ref ? "Revenir au repère" : "Retirer le plafond"}
                  </button>
                )}
                {avertir === id && (
                  <div className="app-bandeau app-arret" role="alert">
                    <strong>
                      Ce plafond dépasse le repère courant (
                      {ref?.plafondMg24h.toLocaleString("fr-FR")} mg).
                    </strong>
                    <span>
                      {v(
                        "Ne le relève que si le médecin l’a prescrit par écrit.",
                        "Ne le relevez que si le médecin l’a prescrit par écrit.",
                      )}
                    </span>
                    <div className="app-actions">
                      <button
                        type="button"
                        className="app-danger"
                        onClick={() => void enregistrerPlafond(id, true)}
                      >
                        Le médecin l’a prescrit, enregistrer
                      </button>
                      <button type="button" onClick={() => setAvertir(null)}>
                        Annuler
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </fieldset>
      </>
    ),
    synchro: (
      <>
        <Synchro
          pairs={pairs}
          estPatient={r.moi.id === r.patientId}
          cycles={r.suivis.cycles}
          profils={profils}
          actifId={actif.id}
          invitation={invitation}
          oublierInvitation={oublierInvitation}
        />
      </>
    ),
    partager: <PartagerApp />,
    sauvegarde: (
      <>
        <fieldset id="sauvegarde" className="app-sauvegarde scroll-mt-4">
          <legend>Sauvegarde</legend>
          <p className="app-note">
            {v(
              "Tes données sont sur ce téléphone, et sur ceux que tu relies : aucun serveur n’en garde de copie. Fais une sauvegarde chiffrée de temps en temps, et garde le fichier dans tes documents. Elle sert aussi à passer sur un nouveau téléphone.",
              "Vos données sont sur ce téléphone, et sur ceux que vous reliez : aucun serveur n’en garde de copie. Faites une sauvegarde chiffrée de temps en temps, et gardez le fichier dans vos documents. Elle sert aussi à passer sur un nouveau téléphone.",
            )}
            {r.derniereSauvegardeLe &&
              ` Dernière sauvegarde : ${new Date(r.derniereSauvegardeLe).toLocaleDateString("fr-FR")}.`}
          </p>
          <BlocSauvegarde />
        </fieldset>
      </>
    ),
    affichage: (
      <>
        <fieldset>
          <legend>Affichage</legend>
          <label>
            Thème
            <select
              value={r.theme}
              onChange={(e) =>
                void ecrireReglages({ theme: e.target.value as R["theme"] })
              }
            >
              <option value="auto">Automatique (comme le téléphone)</option>
              <option value="clair">Clair</option>
              <option value="sombre">Sombre</option>
            </select>
          </label>
          <label>
            Barre de navigation
            <select
              value={r.barre ?? "capsule"}
              onChange={(e) =>
                void ecrireReglages({ barre: e.target.value as R["barre"] })
              }
            >
              <option value="capsule">Capsule flottante</option>
              <option value="droite">Droite, d’un bord à l’autre</option>
            </select>
          </label>
          <label>
            Côté de la barre sur grand écran
            <span className="app-aide">Téléphone à l’horizontale, écran pliant ouvert, tablette ou ordinateur.</span>
            <select
              value={r.coteNavigation ?? "gauche"}
              onChange={(e) =>
                void ecrireReglages({ coteNavigation: e.target.value as R["coteNavigation"] })
              }
            >
              <option value="gauche">À gauche</option>
              <option value="droite">À droite</option>
            </select>
          </label>
          <label className="app-case">
            <input
              type="checkbox"
              checked={r.miseEnRouteRangeeLe === null}
              onChange={(e) =>
                void ecrireReglages({
                  miseEnRouteRangeeLe: e.target.checked ? null : Date.now(),
                })
              }
            />
            Montrer la mise en route sur l’écran du jour
          </label>
        </fieldset>
      </>
    ),
    donnees: (
      <>
        <fieldset>
          <legend>Mes données</legend>
          <OuSontMesDonnees />
          <h2 className="text-[1.05rem]">Remettre l’app à zéro</h2>
          <p className="app-note">
            Efface définitivement de ce téléphone tous les médicaments, les
            prises, les réglages et les proches enregistrés, et supprime les
            rappels en attente sur le serveur de notifications. L’app redémarre
            comme au premier jour.
            {r.derniereSauvegardeLe
              ? ` Dernière sauvegarde : ${new Date(r.derniereSauvegardeLe).toLocaleDateString("fr-FR")}.`
              : v(
                  " Tu n’as encore fait aucune sauvegarde : fais-en une dans Réglages, Sauvegarde, si tu veux pouvoir tout récupérer.",
                  " Vous n’avez encore fait aucune sauvegarde : faites-en une dans Réglages, Sauvegarde, si vous voulez pouvoir tout récupérer.",
                )}
          </p>
          <div className="app-actions">
            <ConfirmerSuppression
              nom="toutes les données de ce téléphone"
              libelle="Remettre à zéro"
              confirmer="Oui, tout supprimer"
              consequence="Tout disparaîtra de ce téléphone, sans retour possible."
              onConfirme={async () => {
                await desactiverNotifications();
                await toutEffacer();
                location.reload();
              }}
            />
          </div>
        </fieldset>
      </>
    ),
    confidentialite: <Confidentialite />,
    version: <VersionApp />,
    limites: (
      <fieldset>
        <legend>{TITRE_LIMITES}</legend>
        <TexteLimites />
      </fieldset>
    ),
    // Les pages d'information du site, avec le même contenu, dans l'app (PagesInfo).
    faq: <PageInfo chapo={PAGES_INFO.faq.chapo}><ContenuFaq /></PageInfo>,
    conseils: <PageInfo chapo={PAGES_INFO.conseils.chapo}><ContenuConseils /></PageInfo>,
    medicaments: <PageInfo chapo={PAGES_INFO.medicaments.chapo}><ContenuMedicaments /></PageInfo>,
    "a-propos": <PageInfo chapo={PAGES_INFO.aPropos.chapo}><ContenuAPropos /></PageInfo>,
  };

  return (
    <div className="app-scene-reglages">
      <PilePages
        fermer={() => ouvrirRubrique(null)}
        dessus={
          rubrique && {
            cle: rubrique,
            contenu: (
              <>
                <Retour vers="Réglages" onRetour={() => ouvrirRubrique(null)} />
                <h1 tabIndex={-1}>{titreRubrique(rubrique, v)}</h1>
                <div className="app-sous-reglage grid gap-4">
                  {pages[rubrique]}
                </div>
              </>
            ),
          }
        }
      >
        <>
          <h1>Réglages</h1>
          {GROUPES.map((g) => (
            <section
              key={g.titre}
              className="app-reglages-groupe"
              aria-labelledby={`groupe-${g.cle}`}
            >
              <h2 id={`groupe-${g.cle}`}>{g.titre}</h2>
              <ListeLignes
                lignes={g.lignes.map((l) => ({
                  cle: l.rubrique,
                  icone: l.icone,
                  titre: titreRubrique(l.rubrique, v),
                  onClick: () => ouvrirRubrique(l.rubrique),
                }))}
              />
            </section>
          ))}
        </>
      </PilePages>
    </div>
  );
}
