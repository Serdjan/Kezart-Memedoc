"use client";

import { useRef, useState } from "react";
import { useTon } from "./Ton";
import { db, idAleatoire, lireReglages } from "@/lib/db";
import { ordonnanceAuDelaDuRepere, PLAFONDS_REFERENCE } from "@/lib/calcul/substances";
import { idSubstance } from "@/lib/format";
import type { MedicamentLocal, Profil, Substance } from "@/lib/modele";
import { enregistrerMedicament, restaurerMedicament, supprimerMedicament } from "@/lib/actions";
import { annoncerSuppression, ConfirmerSuppression } from "./Suppression";
import { afficherToast } from "./Toast";
import { consigneNotice, plafondsDe, profilDeLaFiche } from "@/lib/profils";
import { reglerPlafond } from "@/lib/personnesSuivies";
import { ChoixMedicament, prendreFicheEnAttente, type ResultatBase } from "./ChoixMedicament";
import { CaseRelance, ChampHeuresFixes, heureManquante, ChampPlaquette, lireSaisiePlaquette, saisiePlaquette, ChampStatut, CasePause, Compteur } from "./ChampsFiche";
import { BoutonsChoix } from "./Etapes";
import { auPluriel, doseEnTexte, enUnites, lireDose, NOMBRE_MAX_PAR_PRISE, UNITES_COURANTES, uniteLisible } from "@/lib/dose";
import { ChoixPeriode, erreurPeriode, periodeDepuisFiche, useAujourdhui } from "./ChoixPeriode";
import { periodeEnTexte } from "@/lib/periode";
import { intervalleSuggere } from "@/lib/import/ordonnance";
import { lireMax, RepereIntervalle } from "./RepereIntervalle";
import { FormulaireGuide, LienPasAPas, Question, Recapitulatif, useAjoutGuide } from "./ParcoursGuide";
import { ChampEcarts } from "./ChampEcarts";
import { lireSaisieEcarts, saisieEcarts } from "@/lib/ecarts";
import { PrevenirQuandFait } from "./PrevenirQuandFait";

interface Props {
  initial: MedicamentLocal | null;
  substances: Substance[];
  onFini: () => void;
  /** Personne à qui va la fiche : pour un enfant, on rappelle de recopier la notice. */
  personne?: Profil;
  /** Ton sobre : pas de Mémé dans l'ajout pas à pas. */
  sobre?: boolean;
  /** Un ajout commence pas à pas (vrai par défaut), ou par la fiche complète : le dernier choix retenu. */
  pasAPas?: boolean;
}

interface LigneSubstance {
  nom: string;
  mg: string;
}

/** La dose telle que réglée dans la fiche (décision 83) : un nombre fixe, ou de `de` à `a`, d'une unité. */
interface SaisieDose {
  varie: boolean;
  de: number;
  a: number;
  unite: string;
  /** Dose qui varie à heures fixes : le nombre de chaque heure. */
  parHeure: Record<string, number>;
}

/** La dose d'une fiche, ou celle que dit son texte (« 1 gélule ») pour une fiche saisie avant les unités. */
function saisieDose(m: Pick<MedicamentLocal, "formeDose" | "unite" | "parPrise" | "nombreAHeure"> | null): SaisieDose {
  if (m?.unite) {
    const de = m.parPrise?.de ?? 1;
    const a = Math.max(de, m.parPrise?.a ?? de);
    return { varie: de < a, de, a, unite: uniteLisible(m.unite) ?? "", parHeure: m.nombreAHeure ?? {} };
  }
  const lue = lireDose(m?.formeDose ?? "");
  if (lue) return { varie: lue.de < lue.a, de: lue.de, a: lue.a, unite: lue.unite, parHeure: {} };
  // Un texte qui n'est qu'un nombre (« 1 ») dit combien, pas quoi : l'unité reste à écrire.
  const texte = m?.formeDose.trim() ?? "";
  const nombre = /^\d+$/.test(texte) ? Math.min(Math.max(1, Number(texte)), NOMBRE_MAX_PAR_PRISE) : null;
  return nombre ? { varie: false, de: nombre, a: nombre, unite: "", parHeure: {} } : { varie: false, de: 1, a: 1, unite: texte, parHeure: {} };
}

/** La forme de la boîte (« comprimé pelliculé ») ramenée à une unité courante (« comprimé ») quand elle en est une. */
function uniteDepuisForme(forme: string): string {
  const f = forme.trim().toLowerCase();
  return UNITES_COURANTES.find((u) => f.startsWith(u)) ?? uniteLisible(forme) ?? "";
}

/**
 * Un nouveau médicament s'ajoute pas à pas, une question par écran (décision 46) ; modifier une fiche
 * garde le formulaire complet. Les champs sont les mêmes dans les deux cas.
 */
const ETAPES = ["medicament", "dose", "max", "intervalle", "duree", "rappel", "recap"] as const;
type EtapeAjout = (typeof ETAPES)[number];

export function nouveauMedicament(): MedicamentLocal {
  return {
    id: idAleatoire(),
    nom: "",
    formeDose: "",
    intervalleMinH: 0,
    maxPar24h: 0,
    substances: [],
    consignes: "",
    dateFin: null,
    statut: "actif",
    modeNotification: "quand_possible",
    heuresFixes: [],
    relance: true,
    modifieLe: 0,
    modifiePar: "",
  };
}

/** La base publique ne fournit que le nom, la forme et la composition. Jamais l'intervalle ni le maximum. */
function remplirDepuis(r: ResultatBase): Partial<MedicamentLocal> {
  return { nom: r.nom, cis: r.cis };
}
const lignesDepuis = (r: ResultatBase): LigneSubstance[] => r.substances.map((s) => ({ nom: s.nom, mg: s.mg?.toString() ?? "" }));

export function EditeurMedicament({ initial, substances, onFini, personne, sobre = false, pasAPas = true }: Props) {
  // Une boîte scannée avant d'ouvrir la fiche (Aujourd'hui, Mes rappels) la remplit dès l'ouverture.
  const [fiche, setFiche] = useState<ResultatBase | null>(() => (initial ? null : prendreFicheEnAttente()));
  const [m, setM] = useState<MedicamentLocal>(() => initial ?? { ...nouveauMedicament(), ...(fiche ? remplirDepuis(fiche) : {}) });
  // La forme de la boîte (« gélule ») devient l'unité tant qu'aucune n'est écrite.
  const [dose, setDose] = useState<SaisieDose>(() => ({ ...saisieDose(initial), ...(fiche && !initial ? { unite: uniteDepuisForme(fiche.forme) } : {}) }));
  // « Autre » : l'unité s'écrit (« cuillère à café »), faute d'être parmi les courantes.
  const [autreUnite, setAutreUnite] = useState(() => !!dose.unite.trim() && !(UNITES_COURANTES as readonly string[]).includes(dose.unite.trim()));
  const majDose = (x: Partial<SaisieDose>) => setDose((d) => ({ ...d, ...x }));
  const unite = dose.unite.trim();
  // Le maximum se dit en unités dès qu'une prise peut en compter plusieurs, sinon en prises.
  const uniteCompte = unite && (dose.varie || dose.de > 1) ? unite : "";
  /** Dans les compteurs : « 2 gélules » une fois l'unité écrite, sinon le nombre seul. */
  const enNombre = (n: number) => (unite ? enUnites(n, unite) : String(n));
  const nomDe = (id: string) => substances.find((s) => s.id === id)?.nom ?? id;
  const [lignes, setLignes] = useState<LigneSubstance[]>(() =>
    fiche ? lignesDepuis(fiche) : (initial?.substances ?? []).map((s) => ({ nom: nomDe(s.substanceId), mg: s.quantiteMgParPrise?.toString() ?? "" })),
  );
  const [intervalle, setIntervalle] = useState(initial ? String(initial.intervalleMinH) : "");
  const [max, setMax] = useState(initial ? String(initial.maxPar24h) : "");
  const [verifie, setVerifie] = useState(!!initial);
  const [erreur, setErreur] = useState("");
  const aujourdhui = useAujourdhui();
  const [periode, setPeriode] = useState(() => periodeDepuisFiche(initial, aujourdhui, true));
  const [heures, setHeures] = useState<string[]>(initial?.heuresFixes ?? []);
  const [plaquette, setPlaquette] = useState(() => saisiePlaquette(initial?.plaquette));
  const [ecarts, setEcarts] = useState(() => saisieEcarts(initial?.espacerDe));
  /** Ordonnance au-delà d'un repère public : une seule question, « a-t-on bien lu ? », puis elle prime. */
  const [auDela, setAuDela] = useState<ReturnType<typeof ordonnanceAuDelaDuRepere> | null>(null);
  const { v, perso } = useTon();
  const parcours = useAjoutGuide(ETAPES, !initial && pasAPas, () => setErreur(""));
  const { etape, guide, aller, basculer } = parcours;

  const maj = (x: Partial<MedicamentLocal>) => setM((v) => ({ ...v, ...x }));

  function depuisBase(r: ResultatBase) {
    setFiche(r);
    maj(remplirDepuis(r));
    if (!unite) majDose({ unite: r.forme });
    setLignes(lignesDepuis(r));
  }

  /** « Changer » : on revient au choix, sans rien de ce que la base avait rempli. */
  function oublierFiche() {
    if (fiche && unite === fiche.forme) majDose({ unite: "" });
    maj({ nom: "", cis: null });
    setFiche(null);
    setLignes([]);
  }

  /** Ce qui manque ou ne va pas à une étape, sinon une chaîne vide. */
  function erreurDe(e: EtapeAjout): string {
    const intervalleMinH = Number(intervalle.replace(",", "."));
    const maxPar24h = Number(max);
    switch (e) {
      case "medicament":
        return m.nom.trim() ? "" : v("Indique le nom du médicament.", "Indiquez le nom du médicament.");
      case "dose":
        if (!unite) return autreUnite ? v("Écris ce que tu prends : « cuillère à café »…", "Écrivez ce que vous prenez : « cuillère à café »…") : v("Choisis ce que tu prends : gélules, comprimés…", "Choisissez ce que vous prenez : gélules, comprimés…");
        return /\d/.test(unite)
          ? v("Écris seulement ce que tu prends, sans le nombre : le nombre se règle avec − et +.", "Écrivez seulement ce que vous prenez, sans le nombre : le nombre se règle avec − et +.")
          : "";
      case "max":
        return max === "" || !Number.isInteger(maxPar24h) || maxPar24h < 0 || maxPar24h > 48
          ? v(`Indique le nombre maximum de ${uniteCompte ? auPluriel(uniteCompte) : "prises"} par jour (0 s’il n’y en a pas).`, `Indiquez le nombre maximum de ${uniteCompte ? auPluriel(uniteCompte) : "prises"} par jour (0 s’il n’y en a pas).`)
          : "";
      case "intervalle":
        return intervalle === "" || !Number.isFinite(intervalleMinH) || intervalleMinH < 0 || intervalleMinH > 72
          ? v("Indique l’intervalle minimum en heures, tel qu’écrit sur l’ordonnance (0 s’il n’y en a pas).", "Indiquez l’intervalle minimum en heures, tel qu’écrit sur l’ordonnance (0 s’il n’y en a pas).")
          : "";
      case "duree":
        return erreurPeriode(periode, true, v);
      case "rappel": {
        if (m.modeNotification !== "heure_fixe") return "";
        if (!heures.length) return heureManquante(v);
        const lp = lireSaisiePlaquette(plaquette, periode.debut, v);
        return "erreur" in lp ? lp.erreur : "";
      }
      default:
        return "";
    }
  }

  /** Un second appui pendant l'enregistrement ne relance rien : la fiche ne s'écrit qu'une fois. */
  const enCours = useRef(false);
  async function enregistrer(ordonnanceConfirmee = false) {
    if (enCours.current) return;
    enCours.current = true;
    try {
      await enregistrerUneFois(ordonnanceConfirmee);
    } finally {
      enCours.current = false;
    }
  }

  async function enregistrerUneFois(ordonnanceConfirmee: boolean) {
    const intervalleMinH = Number(intervalle.replace(",", "."));
    const maxPar24h = Number(max);
    // Les contrôles de chaque étape, dans l'ordre du parcours : le premier qui échoue est dit.
    for (const e of ETAPES) {
      const probleme = erreurDe(e);
      if (probleme) {
        if (guide && e !== "recap") aller(e);
        return setErreur(probleme);
      }
    }
    const heuresFixes = m.modeNotification === "heure_fixe" ? heures : [];
    // La dose : une unité et son nombre par prise ; sans unité écrite, la dose reste « non indiquée ».
    const parPrise = unite ? { de: dose.de, a: dose.varie ? Math.max(dose.a, dose.de + 1) : dose.de } : undefined;
    const nombreAHeure =
      parPrise && parPrise.de < parPrise.a && heuresFixes.length
        ? Object.fromEntries(heuresFixes.map((h) => [h, Math.min(Math.max(dose.parHeure[h] ?? parPrise.de, parPrise.de), parPrise.a)]))
        : undefined;
    const champsDose = { unite: unite || undefined, parPrise, nombreAHeure, modeNotification: m.modeNotification, heuresFixes };
    const formeDose = unite ? doseEnTexte({ ...champsDose, formeDose: "" }) : "";
    const lp = m.modeNotification === "heure_fixe" ? lireSaisiePlaquette(plaquette, periode.debut, v) : { plaquette: null };
    if ("erreur" in lp) return setErreur(lp.erreur);
    const le = lireSaisieEcarts(ecarts, v);
    if ("erreur" in le) return setErreur(le.erreur);
    if (!verifie) return setErreur(v("Coche la case pour confirmer que ces valeurs viennent de l’ordonnance.", "Cochez la case pour confirmer que ces valeurs viennent de l’ordonnance."));
    const subs = [];
    for (const l of lignes.filter((x) => x.nom.trim())) {
      const id = idSubstance(l.nom);
      const q = l.mg.trim() === "" ? null : Number(l.mg.replace(",", "."));
      if (q !== null && (!Number.isFinite(q) || q <= 0)) return setErreur(`Quantité invalide pour ${l.nom}.`);
      await db.substances.put({ id, nom: l.nom.trim() });
      subs.push({ substanceId: id, quantiteMgParPrise: q });
    }
    const r = await lireReglages();
    const profilId = profilDeLaFiche(m, r);
    const liste = ordonnanceAuDelaDuRepere({ maxPar24h, substances: subs }, plafondsDe(r, profilId));
    if (liste.length && !ordonnanceConfirmee) return setAuDela(liste);
    // L'ordonnance prime : son total sur 24 h devient le plafond de la personne, et l'alerte ne revient plus.
    for (const x of liste) await reglerPlafond(profilId, { substanceId: x.substanceId, plafondMg24h: x.maxOrdonnanceMg }, true);
    await enregistrerMedicament({
      ...m,
      profilId,
      nom: m.nom.trim(),
      ...champsDose,
      formeDose,
      intervalleMinH,
      maxPar24h,
      substances: subs,
      heuresFixes,
      plaquette: lp.plaquette,
      espacerDe: le.espacerDe,
      dateDebut: periode.debut,
      dateFin: periode.sansFin ? null : periode.fin,
    });
    onFini();
    afficherToast({ texte: `${m.nom.trim()} ${initial ? "modifié" : "ajouté"}.` });
  }

  /** Les champs, écrits une fois : le formulaire complet et le parcours pas à pas les reprennent tels quels. */
  const champs = {
    nom: (
      <label>
        Nom du médicament
        <input value={m.nom} onChange={(e) => maj({ nom: e.target.value })} autoComplete="off" />
      </label>
    ),
    notice: personne && consigneNotice(personne, perso.vous) && (
      <p className="app-bandeau app-attention">{consigneNotice(personne, perso.vous)}</p>
    ),
    dose: (
      <fieldset>
        <legend>Combien par prise ?</legend>
        <span className="text-[0.95rem] font-bold">Quoi ?</span>
        <BoutonsChoix<string>
          colonnes={2}
          estChoisi={(x) => (x === "autre" ? autreUnite : !autreUnite && unite === x)}
          options={[...UNITES_COURANTES.map((u) => ({ valeur: u, libelle: auPluriel(u).charAt(0).toUpperCase() + auPluriel(u).slice(1) })), { valeur: "autre", libelle: "Autre" }]}
          choisir={(x) => {
            setAutreUnite(x === "autre");
            majDose({ unite: x === "autre" ? "" : x });
          }}
        />
        {autreUnite && (
          <label>
            Quoi, au singulier
            <span className="app-aide">Comme sur l’ordonnance, sans le nombre\u00a0: «\u00a0cuillère à café\u00a0», «\u00a0pulvérisation\u00a0».</span>
            <input value={dose.unite} autoComplete="off" onChange={(e) => majDose({ unite: e.target.value })} />
          </label>
        )}
        <span className="text-[0.95rem] font-bold">Combien ?</span>
        <BoutonsChoix<"pareil" | "varie">
          estChoisi={(x) => (x === "varie") === dose.varie}
          options={[
            { valeur: "pareil", libelle: "Toujours pareil" },
            { valeur: "varie", libelle: "Ça dépend (« 1 à 2 gélules »)" },
          ]}
          choisir={(x) => majDose({ varie: x === "varie", a: x === "varie" ? Math.max(dose.a, dose.de + 1) : dose.de })}
        />

        {dose.varie ? (
          <div className="app-de-a">
            <div className="app-ligne-nombre">
              <span>Au moins</span>
              <Compteur libelle="Au moins" valeur={dose.de} min={1} max={NOMBRE_MAX_PAR_PRISE - 1} texte={enNombre(dose.de)} onChange={(de) => majDose({ de, a: Math.max(dose.a, de + 1) })} />
            </div>
            <div className="app-ligne-nombre">
              <span>Au plus</span>
              <Compteur libelle="Au plus" valeur={dose.a} min={dose.de + 1} max={NOMBRE_MAX_PAR_PRISE} texte={enNombre(dose.a)} onChange={(a) => majDose({ a })} />
            </div>
          </div>
        ) : (
          <div className="app-ligne-nombre">
            <span>Par prise</span>
            <Compteur libelle="Nombre par prise" valeur={dose.de} min={1} max={NOMBRE_MAX_PAR_PRISE} texte={enNombre(dose.de)} onChange={(de) => majDose({ de, a: de })} />
          </div>
        )}
      </fieldset>
    ),
    intervalle: (
      <label>
        Intervalle minimum (heures)
        <span className="app-aide">
          0 = pas d’intervalle.
          {dose.varie && unite && ` ${v("Le même, que tu en prennes", "Le même, que vous en preniez")} ${dose.de} ou ${dose.a}, ${v("si c’est ce que disent ta notice ou ton ordonnance", "si c’est ce que disent votre notice ou votre ordonnance")}.`}
        </span>
        <input inputMode="decimal" value={intervalle} onChange={(e) => setIntervalle(e.target.value)} />
      </label>
    ),
    max: (
      <label>
        Maximum par jour
        <span className="app-aide">{uniteCompte ? `En ${auPluriel(uniteCompte)}, sur une journée (Réglages, Début de la journée). 0 = pas de maximum` : "0 = pas de maximum"}</span>
        <input inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} />
      </label>
    ),
    substances: (
      <fieldset>
        <legend>Substances actives</legend>
        <p className="app-note">
          {v(
            "Elles servent à additionner une même substance (le paracétamol, par exemple) sur tous les médicaments. Laisse la quantité vide si tu ne la connais pas.",
            "Elles servent à additionner une même substance (le paracétamol, par exemple) sur tous les médicaments. Laissez la quantité vide si vous ne la connaissez pas.",
          )}
        </p>
        {lignes.map((l, i) => (
          <div className="app-deux-colonnes" key={i}>
            <label>
              Substance
              <input
                value={l.nom}
                onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, nom: e.target.value } : x)))}
              />
            </label>
            <label>
              {unite ? `mg par ${unite}` : "mg par prise"}
              <input
                inputMode="decimal"
                value={l.mg}
                onChange={(e) => setLignes(lignes.map((x, j) => (j === i ? { ...x, mg: e.target.value } : x)))}
              />
            </label>
          </div>
        ))}
        <div className="app-actions">
          <button type="button" onClick={() => setLignes([...lignes, { nom: "", mg: "" }])}>Ajouter une substance</button>
          {lignes.length > 0 && (
            <button type="button" className="app-discret" onClick={() => setLignes(lignes.slice(0, -1))}>Retirer la dernière</button>
          )}
        </div>
      </fieldset>
    ),
    consignes: (
      <label>
        Consignes
        <span className="app-aide">« Pendant un repas », « ne pas s’allonger 2 h après »…</span>
        <textarea rows={2} value={m.consignes} onChange={(e) => maj({ consignes: e.target.value })} />
      </label>
    ),
    periode: (
      <ChoixPeriode valeur={periode} onChange={setPeriode} aujourdhui={aujourdhui} objet="traitement" titreMasque={guide} />
    ),
    notifications: (
      <fieldset>
        <legend>Notifications</legend>
        <label>
          Me prévenir
          <select
            value={m.modeNotification}
            onChange={(e) => maj({ modeNotification: e.target.value as MedicamentLocal["modeNotification"] })}
          >
            <option value="quand_possible">Prise possible selon les réglages</option>
            <option value="heure_fixe">À heure fixe</option>
            <option value="aucun">Jamais</option>
          </select>
        </label>
        {m.modeNotification === "heure_fixe" && (
          <>
            <ChampHeuresFixes
              heures={heures}
              onChange={setHeures}
              nombres={dose.varie && unite ? { de: dose.de, a: dose.a, unite, valeurs: dose.parHeure, onChange: (parHeure) => majDose({ parHeure }) } : undefined}
            />
            <ChampPlaquette valeur={plaquette} onChange={setPlaquette} />
          </>
        )}
        {m.modeNotification === "quand_possible" && (
          <CaseRelance valeur={m.relance} onChange={(relance) => maj({ relance })} />
        )}
        {initial && m.modeNotification !== "aucun" && <CasePause statut={m.statut} onChange={(statut) => maj({ statut })} />}
      </fieldset>
    ),
    verifie: (
      <label className="app-case">
        <input type="checkbox" checked={verifie} onChange={(e) => setVerifie(e.target.checked)} />
        Ces valeurs viennent de l’ordonnance, de la notice ou du pharmacien.
      </label>
    ),
    erreur: (
      <>
        {erreur && <p className="app-bandeau app-arret" role="alert">{erreur}</p>}

        {auDela && (
          <div className="app-bandeau app-arret" role="alert">
            <strong>{v("On a bien lu ton ordonnance ?", "A-t-on bien lu votre ordonnance ?")}</strong>
            {auDela.map((x) => (
              <p key={x.substanceId} className="m-0">
                Avec ces valeurs, ça peut faire jusqu’à {x.maxOrdonnanceMg.toLocaleString("fr-FR")} mg de {PLAFONDS_REFERENCE[x.substanceId]?.nom.toLowerCase()} sur 24 h,
                plus que le repère courant de {x.repereMg.toLocaleString("fr-FR")} mg ({PLAFONDS_REFERENCE[x.substanceId]?.source}).
              </p>
            ))}
            <p className="m-0">
              {v(
                "Si c’est bien ce que dit l’ordonnance, c’est elle qui compte : je ne te le redemanderai plus.",
                "Si c’est bien ce que dit l’ordonnance, c’est elle qui compte : je ne vous le redemanderai plus.",
              )}
            </p>
            <div className="app-actions">
              <button type="button" className="app-principal" onClick={() => { setAuDela(null); void enregistrer(true); }}>
                Oui, c’est bien l’ordonnance
              </button>
              <button type="button" onClick={() => setAuDela(null)}>Corriger</button>
            </div>
          </div>
        )}
      </>
    ),
  };

  const question = (titre: string, mot?: string) => <Question titre={titre} mot={mot} sobre={sobre} titreRef={parcours.titreRef} />;
  const suivantSi = (e: EtapeAjout) => () => {
    const probleme = erreurDe(e);
    if (probleme) return setErreur(probleme);
    aller(parcours.suivante ?? "recap");
  };
  const suggestion = intervalleSuggere({ intervalleH: null, max24h: lireMax(max), repere: null });
  const modeTexte = { quand_possible: "Quand une prise est possible selon les réglages", heure_fixe: `À heure fixe${heures.length ? ` : ${heures.join(", ")}` : ""}`, aucun: "Jamais" }[m.modeNotification];
  const resume: { etape: EtapeAjout; libelle: string; valeur: string }[] = [
    { etape: "medicament", libelle: "Médicament", valeur: m.nom.trim() },
    { etape: "dose", libelle: "Dose par prise", valeur: unite ? (dose.varie ? `${dose.de} à ${dose.a}\u00a0${auPluriel(unite)}` : enUnites(dose.de, unite)) : "Non indiquée" },
    { etape: "max", libelle: "Maximum par jour", valeur: max === "0" ? "Pas de maximum" : enUnites(Number(max), uniteCompte || undefined) },
    { etape: "intervalle", libelle: "Intervalle minimum", valeur: intervalle === "0" ? "Pas d’intervalle" : `${intervalle.replace(".", ",")}\u00a0h` },
    { etape: "duree", libelle: "Période", valeur: periode.sansFin ? "Sans date de fin" : periodeEnTexte(periode.debut, periode.fin) },
    { etape: "rappel", libelle: "Me prévenir", valeur: modeTexte },
  ];

  const etapes: Record<EtapeAjout, React.ReactNode> = {
    medicament: (
      <>
        {question("Quel médicament ?", fiche
          ? `J’ai trouvé ${fiche.nom}. Si ce n’est pas le bon, ${v("touche «\u00a0Changer\u00a0»", "touchez «\u00a0Changer\u00a0»")}.`
          : v("Scanne la boîte, ou tape le nom du médicament.", "Scannez la boîte, ou tapez le nom du médicament."))}
        <ChoixMedicament nom={m.nom} fiche={fiche} onNom={(nom) => maj({ nom })} onChoix={depuisBase} onChanger={oublierFiche} />
        {champs.notice}
      </>
    ),
    dose: (
      <>
        {question("Quelle dose à chaque prise ?", v("Recopie ce qu’écrit l’ordonnance.", "Recopiez ce qu’écrit l’ordonnance."))}
        {champs.dose}
      </>
    ),
    max: (
      <>
        {question(`Combien de ${uniteCompte ? auPluriel(uniteCompte) : "prises"} au plus par jour ?`, v("C’est souvent le chiffre après le « X » sur l’ordonnance : « 1 X 3 » veut dire 3.", "C’est souvent le chiffre après le « X » sur l’ordonnance : « 1 X 3 » veut dire 3."))}
        {champs.max}
      </>
    ),
    intervalle: (
      <>
        {question("Combien d’heures au moins entre deux prises ?", v("Regarde l’ordonnance ou la notice.", "Regardez l’ordonnance ou la notice."))}
        {champs.intervalle}
        {intervalle === "" && suggestion && <RepereIntervalle suggestion={suggestion} reprendre={() => setIntervalle(String(suggestion.heures))} />}
      </>
    ),
    duree: (
      <>
        {question("Pendant combien de temps ?", v("La durée est souvent écrite sur l’ordonnance : « pendant 7 jours ».", "La durée est souvent écrite sur l’ordonnance : « pendant 7 jours »."))}
        {champs.periode}
      </>
    ),
    rappel: (
      <>
        {question(v("Quand veux-tu que je te prévienne ?", "Quand voulez-vous que je vous prévienne ?"))}
        {champs.notifications}
      </>
    ),
    recap: (
      <>
        {question(v("On vérifie ensemble ?", "On vérifie ensemble ?"), v("Compare avec l’ordonnance avant d’enregistrer.", "Comparez avec l’ordonnance avant d’enregistrer."))}
        <Recapitulatif libelle={v("Ce que tu as saisi", "Ce que vous avez saisi")} lignes={resume} modifier={aller} />
        {champs.substances}
        {champs.consignes}
        {champs.verifie}
      </>
    ),
  };

  if (guide)
    return (
      <FormulaireGuide
        objet="médicament"
        parcours={parcours}
        erreur={champs.erreur}
        onSuivant={suivantSi(etape)}
        onEnregistrer={() => {
          setErreur("");
          void enregistrer();
        }}
        onAnnuler={onFini}
      >
        {etapes[etape]}
      </FormulaireGuide>
    );

  return (
    <>
      <h1>{initial ? `Modifier ${initial.nom}` : "Ajouter un médicament"}</h1>
      <form
      className="app-carte"
      onSubmit={(e) => {
        e.preventDefault();
        setErreur("");
        void enregistrer();
      }}
    >
      {champs.nom}
      {champs.notice}
      {champs.dose}
      {champs.intervalle}
      {champs.max}
      {champs.substances}
      {champs.consignes}
      {champs.periode}
      <ChampStatut valeur={m.statut} onChange={(statut) => maj({ statut })} />
      {champs.notifications}
      <ChampEcarts medicamentId={m.id} profilId={m.profilId ?? personne?.id} valeur={ecarts} onChange={setEcarts} />
      {initial && <PrevenirQuandFait fiche={initial} />}
      {champs.verifie}
      {champs.erreur}
      <div className="app-actions">
        <button type="submit" className="app-principal flex-1">Enregistrer</button>
        <button type="button" onClick={onFini}>Annuler</button>
      </div>
      {!initial && <LienPasAPas onClick={() => basculer(true)} />}
      {initial && (
        <ConfirmerSuppression
          nom={initial.nom}
          consequence="Ses rappels s’arrêtent et sa fiche disparaît de la liste. Les prises déjà notées restent dans le calendrier."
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
