"use client";

import { CARTE_CYCLE } from "@/lib/navigation";
import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import {
  aUneNote,
  cyclesTermines,
  estimerProchaines,
  FLUX,
  joursEntre,
  jourVide,
  reglesDepuisJours,
  reglesEnCours,
  SYMPTOMES,
  type Estimation,
  type Flux,
  type JourNote,
  type Symptome,
} from "@/lib/cycles";
import { joursDuProfil, noterJour } from "@/lib/joursCycle";
import { ajouterJours, dureeEnJours, versDate, type CleJour } from "@/lib/periode";
import { FileText } from "lucide-react";
import { partagerOuTelecharger } from "@/lib/partage";
import { tableauPdf } from "@/lib/pdf";
import { Calendrier } from "./Calendrier";
import { CaseReglage } from "./CaseReglage";
import { useAujourdhui } from "./ChoixPeriode";
import { annoncerSuppression, ConfirmerSuppression } from "./Suppression";
import { afficherToast } from "./Toast";
import { useTon } from "./Ton";

/**
 * Suivi des cycles : la carte de l'écran du jour, le sous-onglet de « Mes rappels » et la feuille
 * d'un jour. Les calculs vivent dans lib/cycles ; ici, seulement l'affichage et la saisie.
 */

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const jourEnMots = (c: CleJour, annee = false) =>
  versDate(c).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", ...(annee ? { year: "numeric" } : {}) });
const jourCourt = (c: CleJour) => versDate(c).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });

/** Tous les jours notés, et ce qu'on en tire. */
function useCycles() {
  const jours = useLiveQuery(() => joursDuProfil(), []) ?? [];
  const regles = reglesDepuisJours(jours);
  return { jours, regles, estimation: estimerProchaines(regles), parJour: new Map(jours.map((j) => [j.jour, j])) };
}

/** « tes règles », « vos règles » ou « les règles de Jeanne ». */
function useSesRegles() {
  const { v, proche } = useTon();
  return proche ? `les règles de ${proche}` : v("tes règles", "vos règles");
}

/** La fourchette en une phrase, ou ce qui manque pour l'avoir. */
function TexteEstimation({ e, aujourdhui }: { e: Estimation; aujourdhui: CleJour }) {
  const { v } = useTon();
  const ses = useSesRegles();
  if (!e.ok)
    return (
      <p className="m-0">
        {v(
          `Note ${ses} pendant deux cycles : je pourrai alors te montrer quand les prochaines pourraient arriver.`,
          `Notez ${ses} pendant deux cycles : je pourrai alors vous montrer quand les prochaines pourraient arriver.`,
        )}
      </p>
    );
  const passee = e.fin < aujourdhui;
  return (
    <p className="m-0">
      {passee
        ? `D’après les derniers cycles, les prochaines règles étaient attendues entre le ${jourCourt(e.debut)} et le ${jourCourt(e.fin)}.`
        : `D’après les ${e.cycles} derniers cycles (de ${e.plusCourt} à ${e.plusLong} jours), les prochaines règles pourraient arriver entre le ${jourCourt(e.debut)} et le ${jourCourt(e.fin)}.`}
    </p>
  );
}

/**
 * Un jour noté, sur la page même (pas de fenêtre par-dessus) : règles, flux, symptômes, note, et
 * « cycle inhabituel » sur un premier jour. Il prend la place de la carte ou du calendrier.
 */
function PageJour({ jour, initial, premierJour, onFermer }: { jour: CleJour; initial: JourNote | undefined; premierJour: boolean; onFermer: () => void }) {
  return (
    <section className="app-carte" aria-labelledby="titre-jour">
      <h2 id="titre-jour" className="app-titre-editeur mt-0 first-letter:uppercase">{jourEnMots(jour)}</h2>
      <EditeurJour key={jour} jour={jour} initial={initial} premierJour={premierJour} onFini={onFermer} />
    </section>
  );
}

function EditeurJour({ jour, initial, premierJour, onFini }: { jour: CleJour; initial: JourNote | undefined; premierJour: boolean; onFini: () => void }) {
  const [j, setJ] = useState<JourNote>(initial ?? { ...jourVide(jour), regles: true });
  const maj = (x: Partial<JourNote>) => setJ((a) => ({ ...a, ...x }));
  const basculer = (s: Symptome) => maj({ symptomes: j.symptomes.includes(s) ? j.symptomes.filter((x) => x !== s) : [...j.symptomes, s] });
  return (
    <form
      className="grid gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        await noterJour(j.regles ? j : { ...j, flux: null, cycleInhabituel: false });
        onFini();
        afficherToast({ texte: `${majuscule(jourEnMots(jour))} : c’est noté.` });
      }}
    >
      <label className="app-case">
        <input type="checkbox" checked={j.regles} onChange={(e) => maj({ regles: e.target.checked })} />
        Règles ce jour-là
      </label>
      {j.regles && (
        <label>
          Flux
          <select value={j.flux ?? ""} onChange={(e) => maj({ flux: (e.target.value || null) as Flux | null })}>
            <option value="">Je ne précise pas</option>
            {FLUX.map((f) => <option key={f.valeur} value={f.valeur}>{f.libelle}</option>)}
          </select>
        </label>
      )}
      <fieldset>
        <legend>Symptômes</legend>
        {SYMPTOMES.map((s) => (
          <label key={s.valeur} className="app-case">
            <input type="checkbox" checked={j.symptomes.includes(s.valeur)} onChange={() => basculer(s.valeur)} />
            {s.libelle}
          </label>
        ))}
      </fieldset>
      <label>
        Note
        <span className="app-aide">Facultatif. Elle reste sur ce téléphone.</span>
        <textarea rows={2} value={j.note} onChange={(e) => maj({ note: e.target.value })} />
      </label>
      {j.regles && premierJour && (
        <label className="app-case">
          <input type="checkbox" checked={j.cycleInhabituel} onChange={(e) => maj({ cycleInhabituel: e.target.checked })} />
          Cycle inhabituel (maladie, voyage, arrêt de pilule…) : ne pas le compter dans la fourchette
        </label>
      )}
      <div className="app-actions">
        <button type="submit" className="app-principal flex-1">Enregistrer</button>
        <button type="button" onClick={onFini}>Annuler</button>
      </div>
      {initial && (initial.regles || aUneNote(initial)) && (
        <ConfirmerSuppression
          nom={`les notes du ${jourEnMots(jour)}`}
          consequence="Règles, symptômes et note de ce jour seront supprimés, et la fourchette des prochaines règles recalculée."
          onConfirme={async () => {
            await noterJour({ ...jourVide(jour), profilId: initial.profilId });
            onFini();
            annoncerSuppression(`Notes du ${jourEnMots(jour)} supprimées.`, () => noterJour(initial));
          }}
        />
      )}
    </form>
  );
}

/** Ouvre la page d'un jour, en sachant si c'est le premier jour de règles. `page` est nul tant qu'aucun jour n'est ouvert. */
function usePageJour(c: ReturnType<typeof useCycles>) {
  const [jour, setJour] = useState<CleJour | null>(null);
  const premierJour = jour !== null && (c.regles.some((r) => r.debut === jour) || !c.parJour.get(ajouterJours(jour, -1))?.regles);
  const page = jour ? <PageJour jour={jour} initial={c.parJour.get(jour)} premierJour={premierJour} onFermer={() => setJour(null)} /> : null;
  return { ouvrir: setJour, page };
}

/** Carte de l'écran du jour. `retirer` (absent si le cycle est le seul suivi) arrête le suivi d'un geste. */
export function CarteCycle({ allerAuSuivi, retirer }: { allerAuSuivi: () => void; retirer?: () => void }) {
  const ses = useSesRegles();
  const aujourdhui = useAujourdhui();
  const c = useCycles();
  const { ouvrir, page } = usePageJour(c);
  const enCours = c.parJour.get(aujourdhui)?.finDesRegles ? null : reglesEnCours(c.regles, aujourdhui);
  const noteAujourdhui = c.parJour.get(aujourdhui)?.regles;
  if (page) return page;

  return (
    <section id={`carte-${CARTE_CYCLE}`} className="app-carte scroll-mt-24" aria-label="Cycle">
      <h2 className="m-0 text-[1.1rem]">Cycle</h2>
      {noteAujourdhui && enCours ? (
        <>
          <p className="m-0">{`Jour ${dureeEnJours(enCours.debut, aujourdhui)} des règles.`}</p>
          <div className="app-actions">
            <button type="button" onClick={() => ouvrir(aujourdhui)}>Noter le flux ou un symptôme</button>
          </div>
        </>
      ) : enCours ? (
        <>
          <p className="m-0">{`${majuscule(ses)} continuent aujourd’hui ?`}</p>
          <div className="app-actions">
            <button type="button" className="app-principal" onClick={() => void noterJour({ ...jourVide(aujourdhui), regles: true })}>Oui</button>
            <button type="button" onClick={() => void noterJour({ ...(c.parJour.get(aujourdhui) ?? jourVide(aujourdhui)), regles: false, flux: null, finDesRegles: true })}>
              Non, elles sont finies
            </button>
          </div>
        </>
      ) : (
        <>
          <TexteEstimation e={c.estimation} aujourdhui={aujourdhui} />
          <div className="app-actions">
            <button type="button" className="app-principal" onClick={() => void noterJour({ ...(c.parJour.get(aujourdhui) ?? jourVide(aujourdhui)), regles: true })}>
              {`${majuscule(ses)} ont commencé aujourd’hui`}
            </button>
            <button type="button" onClick={allerAuSuivi}>Noter un autre jour</button>
          </div>
        </>
      )}
      {retirer && <button type="button" className="app-lien-bouton" onClick={retirer}>Ne plus suivre le cycle</button>}
    </section>
  );
}

/** Sous-onglet « Cycles » de « Mes rappels ». */
export function SuiviCycles() {
  const { v, t } = useTon();
  const aujourdhui = useAujourdhui();
  const c = useCycles();
  const { ouvrir, page } = usePageJour(c);
  const cycles = cyclesTermines(c.regles).reverse();
  const symptomesDu = (debut: CleJour, fin: CleJour) => {
    const vus = new Set(c.jours.filter((j) => j.jour >= debut && j.jour <= fin).flatMap((j) => j.symptomes));
    return SYMPTOMES.filter((s) => vus.has(s.valeur)).map((s) => s.libelle.toLowerCase());
  };
  async function exporterCycles() {
    const lignes = [
      ["Début des règles", "Durée du cycle", "Durée des règles", "Symptômes", "Remarque"],
      ...cycles.map((cy) => [
        versDate(cy.debut).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }),
        `${cy.longueur} jours`,
        `${cy.dureeRegles} jour${cy.dureeRegles > 1 ? "s" : ""}`,
        symptomesDu(cy.debut, ajouterJours(cy.debut, cy.longueur - 1)).join(", "),
        cy.inhabituel ? "inhabituel, non compté" : "",
      ]),
    ];
    const blob = await tableauPdf({
      titre: "Mes derniers cycles",
      sousTitre: `Exporté le ${new Date().toLocaleDateString("fr-FR", { dateStyle: "long" })}.`,
      lignes,
      pied: t.pasDispositif,
    });
    await partagerOuTelecharger(blob, `memedoc-cycles-${aujourdhui}.pdf`, "Mes derniers cycles");
  }
  if (page) return page;

  return (
    <>
      <div className="app-carte">
        <h2 className="m-0 text-[1.1rem]">Prochaines règles</h2>
        <TexteEstimation e={c.estimation} aujourdhui={aujourdhui} />
        <CaseReglage
          cle="rappelCycle"
          libelle="Me prévenir la veille"
          note={v(
            "La notification dit seulement « Un petit mot de ton calendrier » : rien sur les règles, même sur l’écran verrouillé.",
            "La notification dit seulement « Un petit mot de votre calendrier » : rien sur les règles, même sur l’écran verrouillé.",
          )}
        />
      </div>
      <button type="button" className="app-principal" onClick={() => ouvrir(aujourdhui)}>Noter aujourd’hui</button>
      <p className="app-note m-0">{v("Touche un jour pour noter tes règles, le flux ou un symptôme.", "Touchez un jour pour noter vos règles, le flux ou un symptôme.")}</p>
      <Calendrier
        aujourdhui={aujourdhui}
        libelle="Calendrier du cycle"
        marques={{
          regles: c.jours.filter((j) => j.regles).map((j) => j.jour),
          estime: c.estimation.ok ? joursEntre(c.estimation.debut, c.estimation.fin) : [],
          note: c.jours.filter(aUneNote).map((j) => j.jour),
        }}
        onChoisir={ouvrir}
      />

      <h2 className="mb-0 text-[1.1rem]">Mes derniers cycles</h2>
      {cycles.length === 0 ? (
        <p className="app-vide">Il faut deux débuts de règles notés pour voir un premier cycle.</p>
      ) : (
        <ul className="app-journal">
          {cycles.map((cy) => {
            const symptomes = symptomesDu(cy.debut, ajouterJours(cy.debut, cy.longueur - 1));
            return (
              <li key={cy.debut} className="grid gap-0.5">
                <strong>{`Commencé le ${jourCourt(cy.debut)}`}</strong>
                <span className="app-meta">
                  {`Cycle de ${cy.longueur} jours, règles ${cy.dureeRegles} jour${cy.dureeRegles > 1 ? "s" : ""}`}
                  {cy.inhabituel && " · inhabituel, non compté"}
                  {symptomes.length > 0 && ` · ${symptomes.join(", ")}`}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {cycles.length > 0 && (
        <button type="button" className="app-sans-impression justify-self-start" onClick={() => void exporterCycles()}>
          <FileText aria-hidden="true" size={20} /> {v("PDF pour ton médecin", "PDF pour votre médecin")}
        </button>
      )}
    </>
  );
}

/** Jours de règles notés, pour les marquer sur un autre calendrier (onglet Calendrier). */
export function useJoursDeRegles(actif: boolean): CleJour[] {
  return useLiveQuery(async () => (actif ? (await joursDuProfil()).filter((j) => j.regles).map((j) => j.jour) : []), [actif]) ?? [];
}
