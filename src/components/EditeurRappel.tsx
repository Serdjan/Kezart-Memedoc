"use client";

import { useState } from "react";
import { useTon } from "./Ton";
import type { MedicamentLocal } from "@/lib/modele";
import { enregistrerMedicament, restaurerMedicament, supprimerMedicament } from "@/lib/actions";
import { annoncerSuppression, ConfirmerSuppression } from "./Suppression";
import { afficherToast } from "./Toast";
import { rythmeDepuisHeures, rythmeEnHeures, rythmeEnTexte, RYTHME_MAX_H, type UniteRythme } from "@/lib/rythme";
import { periodeEnTexte } from "@/lib/periode";
import { FormulaireGuide, LienPasAPas, Question, questionOublier, Recapitulatif, useAjoutGuide } from "./ParcoursGuide";
import { nouveauMedicament } from "./EditeurMedicament";
import { CaseRelance, ChampHeuresFixes, heureManquante, ChampPlaquette, lireSaisiePlaquette, saisiePlaquette, ChampStatut, CasePause } from "./ChampsFiche";
import { ChoixPeriode, erreurPeriode, periodeDepuisFiche, useAujourdhui } from "./ChoixPeriode";
import { champsDepuisIdee, trouverIdee, type IdeeRappel } from "@/lib/quotidien/idees";
import { PourquoiIdee } from "./IdeesRappels";
import { PrevenirQuandFait } from "./PrevenirQuandFait";

interface Props {
  initial: MedicamentLocal | null;
  /** Idée du quotidien qui remplit un nouveau rappel (lib/quotidien/idees). */
  idee?: IdeeRappel;
  onFini: () => void;
  /** Ton sobre : pas de Mémé dans l'ajout pas à pas. */
  sobre?: boolean;
  /** Un ajout commence pas à pas (vrai par défaut), ou par la fiche complète : le dernier choix retenu. */
  pasAPas?: boolean;
}

/** Un nouveau rappel s'ajoute pas à pas (décision 78) ; modifier une fiche garde le formulaire complet. */
const ETAPES = ["quoi", "rythme", "periode", "recap"] as const;
type EtapeRappel = (typeof ETAPES)[number];

export function nouveauRappel(): MedicamentLocal {
  return { ...nouveauMedicament(), genre: "libre", relance: false };
}

/**
 * Rappel libre : la personne décrit le geste et choisit le rythme. Aucun maximum ni substance n'est demandé ;
 * seule une idée du quotidien, choisie par la personne, remplit le formulaire, qu'elle change à son gré.
 * Les champs sont écrits une fois : le pas à pas et le formulaire complet les reprennent tels quels.
 */
export function EditeurRappel({ initial, idee, onFini, sobre = false, pasAPas = true }: Props) {
  const { v, proche } = useTon();
  const [m, setM] = useState<MedicamentLocal>(() => initial ?? { ...nouveauRappel(), ...(idee ? champsDepuisIdee(idee) : {}) });
  const depart = rythmeDepuisHeures(m.intervalleMinH);
  const [nombre, setNombre] = useState(depart.nombre);
  const [unite, setUnite] = useState<UniteRythme>(depart.unite);
  const [heures, setHeures] = useState<string[]>(m.heuresFixes);
  const ideeOrigine = idee ?? trouverIdee(initial?.ideeId);
  const [plaquette, setPlaquette] = useState(() => saisiePlaquette(initial?.plaquette));
  const [erreur, setErreur] = useState("");
  const aujourdhui = useAujourdhui();
  const [periode, setPeriode] = useState(() => periodeDepuisFiche(initial, aujourdhui, false));
  const maj = (x: Partial<MedicamentLocal>) => setM((a) => ({ ...a, ...x }));

  const parcours = useAjoutGuide(ETAPES, !initial && pasAPas, () => setErreur(""));
  const { etape, guide, aller, basculer } = parcours;

  /** Ce qui manque ou ne va pas à une étape, sinon une chaîne vide. */
  function erreurDe(e: EtapeRappel): string {
    switch (e) {
      case "quoi":
        return m.nom.trim() ? "" : v("Écris ce que c’est, par exemple « Piqûre » ou « Lotion cheveux ».", "Écrivez ce que c’est, par exemple « Piqûre » ou « Lotion cheveux ».");
      case "rythme": {
        if (m.modeNotification === "quand_possible" && rythmeEnHeures(nombre, unite) === null)
          return v(
            `Indique tous les combien, entre quelques heures et ${RYTHME_MAX_H / 24} jours.`,
            `Indiquez tous les combien, entre quelques heures et ${RYTHME_MAX_H / 24} jours.`,
          );
        if (m.modeNotification !== "heure_fixe") return "";
        if (!heures.length) return heureManquante(v);
        const lp = lireSaisiePlaquette(plaquette, periode.debut, v);
        return "erreur" in lp ? lp.erreur : "";
      }
      case "periode":
        return erreurPeriode(periode, false, v);
      default:
        return "";
    }
  }

  async function enregistrer() {
    // Les contrôles de chaque étape, dans l'ordre du parcours : le premier qui échoue est dit.
    for (const e of ETAPES) {
      const probleme = erreurDe(e);
      if (probleme) {
        if (guide) aller(e);
        return setErreur(probleme);
      }
    }
    const intervalleMinH = m.modeNotification === "quand_possible" ? (rythmeEnHeures(nombre, unite) ?? 0) : 0;
    const heuresFixes = m.modeNotification === "heure_fixe" ? heures : [];
    const lp = m.modeNotification === "heure_fixe" ? lireSaisiePlaquette(plaquette, periode.debut, v) : { plaquette: null };
    if ("erreur" in lp) return setErreur(lp.erreur);
    await enregistrerMedicament({
      ...m,
      dateDebut: periode.debut,
      dateFin: periode.sansFin ? null : periode.fin,
      genre: "libre",
      nom: m.nom.trim(),
      consignes: m.consignes.trim(),
      formeDose: "",
      intervalleMinH,
      maxPar24h: 0,
      substances: [],
      heuresFixes,
      plaquette: lp.plaquette,
      relance: m.modeNotification === "quand_possible" && m.relance,
    });
    onFini();
    afficherToast({ texte: `${m.nom.trim()} ${initial ? "modifié" : "ajouté"}.` });
  }

  /** Les champs, écrits une fois. */
  const champs = {
    nom: (
      <label>
        Ce que c’est
        <span className="app-aide">« Piqûre », « Exercices du talon », « Pansement »…</span>
        <input value={m.nom} onChange={(e) => maj({ nom: e.target.value })} autoComplete="off" />
      </label>
    ),
    details: (
      <label>
        Détails
        <span className="app-aide">{v("Où, comment, avec quoi : ce qui t’aide à t’en souvenir. Facultatif.", "Où, comment, avec quoi : ce qui vous aide à vous en souvenir. Facultatif.")}</span>
        <textarea rows={2} value={m.consignes} onChange={(e) => maj({ consignes: e.target.value })} />
      </label>
    ),
    rythme: (
      <fieldset>
        <legend className={guide ? "sr-only" : undefined}>Rythme</legend>
        <label>
          Me le rappeler
          <select value={m.modeNotification} onChange={(e) => maj({ modeNotification: e.target.value as MedicamentLocal["modeNotification"] })}>
            <option value="quand_possible">Après la dernière fois</option>
            <option value="heure_fixe">À heures fixes</option>
            <option value="aucun">Jamais (je note seulement)</option>
          </select>
        </label>
        {m.modeNotification === "quand_possible" && (
          <>
            <div className="app-deux-colonnes">
              <label>
                Tous les
                <input inputMode="decimal" value={nombre} onChange={(e) => setNombre(e.target.value)} />
              </label>
              <label>
                Unité
                <select value={unite} onChange={(e) => setUnite(e.target.value as UniteRythme)}>
                  <option value="heures">heures</option>
                  <option value="jours">jours</option>
                </select>
              </label>
            </div>
            <CaseRelance valeur={m.relance} onChange={(relance) => maj({ relance })} />
          </>
        )}
        {m.modeNotification === "heure_fixe" && (
          <>
            <ChampHeuresFixes heures={heures} onChange={setHeures} />
            <ChampPlaquette valeur={plaquette} onChange={setPlaquette} />
          </>
        )}
        {initial && m.modeNotification !== "aucun" && <CasePause statut={m.statut} onChange={(statut) => maj({ statut })} />}
        <p className="app-note mb-0">
          {v(
            "Mémédoc rappelle le rythme que tu choisis, sans rien vérifier d’autre. Pour un soin prescrit, reprends celui de l’ordonnance.",
            "Mémédoc rappelle le rythme que vous choisissez, sans rien vérifier d’autre. Pour un soin prescrit, reprenez celui de l’ordonnance.",
          )}
        </p>
      </fieldset>
    ),
    periode: <ChoixPeriode valeur={periode} onChange={setPeriode} aujourdhui={aujourdhui} objet="rappel" titreMasque={guide} />,
    erreur: erreur && <p className="app-bandeau app-arret" role="alert">{erreur}</p>,
  };

  if (guide) {
    const question = (titre: string, mot?: string) => <Question titre={titre} mot={mot} sobre={sobre} titreRef={parcours.titreRef} />;
    const rythme = rythmeEnTexte({ intervalleMinH: rythmeEnHeures(nombre, unite) ?? 0, modeNotification: m.modeNotification, heuresFixes: heures, plaquette: null });
    const etapes: Record<EtapeRappel, React.ReactNode> = {
      quoi: (
        <>
          {question(
            questionOublier(v, proche),
            v("Des exercices, une piqûre, un soin : dis-le avec tes mots.", "Des exercices, une piqûre, un soin : dites-le avec vos mots."),
          )}
          {ideeOrigine && <PourquoiIdee idee={ideeOrigine} />}
          {champs.nom}
          {champs.details}
        </>
      ),
      rythme: (
        <>
          {question(v("Quand veux-tu que je te le rappelle ?", "Quand voulez-vous que je vous le rappelle ?"), "À heures fixes, ou un moment après la dernière fois.")}
          {champs.rythme}
        </>
      ),
      periode: (
        <>
          {question("Pendant combien de temps ?", v("Sans date de fin, il revient tant que tu le gardes.", "Sans date de fin, il revient tant que vous le gardez."))}
          {champs.periode}
        </>
      ),
      recap: (
        <>
          {question("On vérifie ensemble ?")}
          <Recapitulatif
            libelle={v("Ce que tu as saisi", "Ce que vous avez saisi")}
            modifier={aller}
            lignes={[
              { etape: "quoi", libelle: "Ce que c’est", valeur: m.nom.trim() },
              { etape: "rythme", libelle: "Me le rappeler", valeur: m.modeNotification === "aucun" ? "Jamais, je note seulement" : rythme },
              { etape: "periode", libelle: "Période", valeur: periode.sansFin ? "Sans date de fin" : periodeEnTexte(periode.debut, periode.fin) },
            ]}
          />
        </>
      ),
    };
    return (
      <FormulaireGuide
        objet="rappel"
        parcours={parcours}
        erreur={champs.erreur}
        onSuivant={() => {
          const probleme = erreurDe(etape);
          if (probleme) return setErreur(probleme);
          aller(parcours.suivante ?? "recap");
        }}
        onEnregistrer={() => {
          setErreur("");
          void enregistrer();
        }}
        onAnnuler={onFini}
      >
        {etapes[etape]}
      </FormulaireGuide>
    );
  }

  return (
    <>
      <h1>{initial ? `Modifier ${initial.nom}` : "Ajouter un rappel"}</h1>
      <form
      className="app-carte"
      onSubmit={(e) => {
        e.preventDefault();
        setErreur("");
        void enregistrer();
      }}
    >
      <p className="app-note mt-0">
        {idee ? v(
          "Une idée de rappel, déjà remplie : change ce que tu veux, puis enregistre.",
          "Une idée de rappel, déjà remplie : changez ce que vous voulez, puis enregistrez.",
        ) : v(
          `Pour tout ce qui n’est pas un comprimé : une piqûre, un soin, un produit à appliquer. Tu décris le geste, tu choisis le rythme, et tu le coches quand c’est fait${proche ? ` pour ${proche}` : ""}.`,
          `Pour tout ce qui n’est pas un comprimé : une piqûre, un soin, un produit à appliquer. Vous décrivez le geste, vous choisissez le rythme, et vous le cochez quand c’est fait${proche ? ` pour ${proche}` : ""}.`,
        )}
      </p>

      {ideeOrigine && <PourquoiIdee idee={ideeOrigine} />}

      {champs.nom}
      {champs.details}
      {champs.rythme}
      {champs.periode}
      <ChampStatut valeur={m.statut} onChange={(statut) => maj({ statut })} />
      {initial && <PrevenirQuandFait fiche={initial} />}

      {champs.erreur}

      <div className="app-actions">
        <button type="submit" className="app-principal flex-1">Enregistrer le rappel</button>
        <button type="button" onClick={onFini}>Annuler</button>
      </div>
      {!initial && <LienPasAPas onClick={() => basculer(true)} />}
      {initial && (
        <ConfirmerSuppression
          nom={initial.nom}
          consequence="Ses rappels s’arrêtent et il disparaît de la liste. Ce qui est déjà noté reste dans le calendrier."
          onConfirme={async () => {
            await supprimerMedicament(initial);
            onFini();
            annoncerSuppression(`${initial.nom} supprimé.`, () => restaurerMedicament(initial));
          }}
        />
      )}
    </form>
    </>
  );
}
