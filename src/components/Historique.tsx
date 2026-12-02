"use client";

import { useEffect, useRef, useState } from "react";
import { doseVariable, enUnites, uniteDe } from "@/lib/dose";
import { cleJourLocal, instantDepuisJourEtHeure } from "@/lib/calcul/temps";
import { ChoixJourHeure, jourHeureDe } from "./ChampsFiche";
import type { Probleme } from "@/lib/calcul/types";
import { heure, libelleJour } from "@/lib/format";
import { f } from "@/lib/i18n/fr";
import { useTon } from "./Ton";
import { BandeauProblemes } from "./BandeauProblemes";
import type { MedicamentLocal, Personne, PriseLocale, Substance } from "@/lib/modele";
import { PLAFONDS_REFERENCE } from "@/lib/calcul/substances";
import { annulerChangementHeure, changerHeurePrise, restaurerPrise, supprimerPrise, verifier } from "@/lib/actions";
import { annoncerSuppression } from "./Suppression";
import { MenuActions } from "./MenuActions";
import { partagerOuTelecharger } from "@/lib/partage";
import { tableauPdf } from "@/lib/pdf";
import { Clock, Download, FileSpreadsheet, FileText, Trash2 } from "lucide-react";
import { versDate, type CleJour } from "@/lib/periode";
import { Calendrier } from "./Calendrier";
import { afficherToast } from "./Toast";
import { SousOnglets } from "./SousOnglets";
import { CATEGORIES, categoriesDisponibles, dansCategorie, prisesDeCategorie, versCsv, type CategorieHistorique } from "@/lib/historique";

interface Props {
  /** Jours de règles à marquer (suivi des cycles), vide sinon. */
  joursDeRegles: CleJour[];
  prises: PriseLocale[];
  medicaments: MedicamentLocal[];
  personnes: Personne[];
  substances: Substance[];
  moiId: string;
  maintenant: number;
  fuseau: string;
  /** L'écran vide propose d'aller noter une prise. */
  allerAujourdhui: () => void;
  /** Fiche sur laquelle le Calendrier s'ouvre filtré (le récap d'une carte du jour), vide sinon. */
  filtreDepart?: string;
}

/**
 * Onglet Calendrier : le mois, avec un point les jours où une prise est notée (et les règles),
 * puis l'historique des prises, de tous les jours ou du jour touché. Les médicaments et les
 * rappels du quotidien ont chacun leur sous-onglet ; l'export suit l'onglet ouvert, médicaments d'abord.
 */
export function Historique({ joursDeRegles, prises, medicaments, personnes, substances, moiId, maintenant, fuseau, allerAujourdhui, filtreDepart = "" }: Props) {
  const [filtre, setFiltre] = useState(filtreDepart);
  const categories = categoriesDisponibles(medicaments);
  // Ouvert filtré sur une fiche : le sous-onglet qui la contient.
  const [choix, setChoix] = useState<CategorieHistorique>(() =>
    dansCategorie(medicaments.find((m) => m.id === filtreDepart), "rappels") && filtreDepart ? "rappels" : "medicaments",
  );
  const categorie = categories.includes(choix) ? choix : categories[0]!;
  const textes = CATEGORIES[categorie];
  const [jourChoisi, setJourChoisi] = useState<CleJour | null>(null);
  const [edition, setEdition] = useState<{ id: string; jour: string; heure: string; problemes: Probleme[] | null; erreur?: string } | null>(null);
  // Le bouton cliqué disparaît pendant la modification : le focus va au formulaire, puis revient.
  const retourFocus = useRef<string | null>(null);
  const editionRef = useRef<HTMLFormElement>(null);
  const idEdition = edition?.id;
  useEffect(() => { if (idEdition) editionRef.current?.focus(); }, [idEdition]);
  useEffect(() => {
    const id = retourFocus.current;
    if (!id) return;
    retourFocus.current = null;
    document.querySelector<HTMLElement>(`[data-menu-de="${id}"]`)?.focus();
  });
  const { t, v } = useTon();
  const nomSubstance = (id: string) => substances.find((x) => x.id === id)?.nom ?? PLAFONDS_REFERENCE[id]?.nom ?? id;

  async function enregistrerHeure(p: PriseLocale, forcer = false) {
    if (!edition) return;
    const a = instantDepuisJourEtHeure(edition.jour, edition.heure, fuseau);
    if (a === null) return setEdition({ ...edition, erreur: v("Choisis un jour et une heure.", "Choisissez un jour et une heure.") });
    const problemes = await verifier(p.medicamentId, a, p.id, p.nombre);
    if (problemes.some((x) => x.type === "futur") || (problemes.length && !forcer)) return setEdition({ ...edition, problemes });
    const horsRegle = [...new Set(problemes.map((x) => x.type).filter((x) => x !== "futur"))] as PriseLocale["horsRegle"];
    const nouvelle = await changerHeurePrise(p.id, a, horsRegle);
    setEdition(null);
    if (!nouvelle) return;
    retourFocus.current = nouvelle.id;
    const texte = `${t.historique.heureModifiee} : ${nomMed(p.medicamentId)}, ${heure(a, fuseau)}.`;
    afficherToast({
      texte,
      annuler: {
        libelle: "Annuler",
        libelleAccessible: `Annuler : ${texte}`,
        action: async () => {
          await annulerChangementHeure(p.id, nouvelle.id);
          afficherToast({ texte: "C’est rétabli." });
        },
      },
    });
  }
  const nomMed = (id: string) => medicaments.find((m) => m.id === id)?.nom ?? "Médicament supprimé";
  const nomPersonne = (id: string) => (id === moiId ? "moi" : (personnes.find((p) => p.id === id)?.nom || "un proche"));

  const notees = prisesDeCategorie(prises, medicaments, categorie).filter((p) => !filtre || p.medicamentId === filtre);
  const joursDePrise = [...new Set(notees.map((p) => cleJourLocal(p.prisA, fuseau)))];
  const visibles = notees.filter((p) => !jourChoisi || cleJourLocal(p.prisA, fuseau) === jourChoisi).sort((a, b) => b.prisA - a.prisA);
  const parJour = new Map<string, PriseLocale[]>();
  for (const p of visibles) {
    const k = cleJourLocal(p.prisA, fuseau);
    parJour.set(k, [...(parJour.get(k) ?? []), p]);
  }

  /** Le tableau exporté, le même en CSV et en PDF : les prises visibles, de la plus ancienne à la plus récente. */
  function tableau() {
    return [
      ["Date", "Heure", textes.colonne, "Dose", "Notée par", "Notée le", "Hors réglages"],
      ...[...visibles].reverse().map((p) => {
        const m = medicaments.find((x) => x.id === p.medicamentId);
        return [
          cleJourLocal(p.prisA, fuseau),
          heure(p.prisA, fuseau),
          m?.nom ?? "",
          m && uniteDe(m) ? enUnites(p.nombre ?? 1, uniteDe(m)) : (m?.formeDose ?? ""),
          nomPersonne(p.noteePar),
          new Date(p.noteeLe).toLocaleString("fr-FR", { timeZone: fuseau }),
          p.horsRegle.map((r) => t.historique.regles[r]).join(", "),
        ];
      }),
    ];
  }
  const nomFichier = (ext: string) => `memedoc-${textes.fichier}-${cleJourLocal(maintenant, fuseau)}.${ext}`;

  function exporterCsv() {
    // BOM pour qu'Excel lise correctement les accents.
    const blob = new Blob(["\ufeff" + versCsv(tableau())], { type: "text/csv;charset=utf-8" });
    void partagerOuTelecharger(blob, nomFichier("csv"), textes.titre);
  }

  async function exporterPdf() {
    const filtreNom = filtre ? nomMed(filtre) : textes.tous;
    const periode = jourChoisi ? versDate(jourChoisi).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : "tous les jours";
    const blob = await tableauPdf({
      titre: textes.titre,
      sousTitre: `${filtreNom}, ${periode}. Exporté le ${new Date(maintenant).toLocaleString("fr-FR", { timeZone: fuseau, dateStyle: "long", timeStyle: "short" })}.`,
      lignes: tableau(),
      pied: t.pasDispositif,
    });
    await partagerOuTelecharger(blob, nomFichier("pdf"), textes.titre);
  }

  const corps = (
    <>
      <div className="app-sans-impression grid gap-2.5">
        <Calendrier
          aujourdhui={cleJourLocal(maintenant, fuseau)}
          libelle="Calendrier des prises"
          periode={jourChoisi ? { debut: jourChoisi, fin: jourChoisi } : null}
          marques={{ prise: joursDePrise, regles: joursDeRegles }}
          onChoisir={(j) => setJourChoisi(j === jourChoisi ? null : j)}
        />
        {jourChoisi && (
          <p className="app-note m-0 flex flex-wrap items-center gap-x-3">
            {`Prises du ${versDate(jourChoisi).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}.`}
            <button type="button" className="app-discret" onClick={() => setJourChoisi(null)}>Voir tous les jours</button>
          </p>
        )}
        <div className="app-outils">
          <label>
            <span className="sr-only">{textes.filtre}</span>
            <select value={filtre} onChange={(e) => setFiltre(e.target.value)}>
              <option value="">{textes.tous}</option>
              {medicaments.filter((m) => !m.supprimeLe && dansCategorie(m, categorie)).map((m) => (
                <option key={m.id} value={m.id}>{m.nom}</option>
              ))}
            </select>
          </label>
          {/* Rien à exporter tant qu'aucune prise n'est notée : le bouton n'apparaît qu'avec elles. */}
          {visibles.length > 0 && (
            <MenuActions
              libelle={`${t.historique.exporter} ${visibles.length} prises`}
              declencheur={<><Download aria-hidden="true" size={20} /> {t.historique.exporter}</>}
              actions={[
                { libelle: t.historique.exportCsv, icone: <FileSpreadsheet aria-hidden="true" size={20} />, onChoisir: exporterCsv },
                { libelle: t.historique.exportPdf, icone: <FileText aria-hidden="true" size={20} />, onChoisir: () => void exporterPdf() },
              ]}
            />
          )}
        </div>
      </div>

      {!visibles.length && (
        <div className="app-vide grid justify-items-start gap-3">
          <p className="m-0">{jourChoisi ? "Aucune prise notée ce jour-là." : textes.vide}</p>
          {!jourChoisi && (
            <button type="button" className="app-principal" onClick={allerAujourdhui}>
              {t.onglets.aujourdhui} : noter une prise
            </button>
          )}
        </div>
      )}
      {[...parJour.entries()].map(([jour, liste]) => (
        <section key={jour} aria-label={libelleJour(liste[0]!.prisA, maintenant, fuseau)}>
          <h2 className="app-jour">{libelleJour(liste[0]!.prisA, maintenant, fuseau)}</h2>
          <ul className="app-journal">
            {liste.map((p) => (
              <li key={p.id}>
                <time dateTime={new Date(p.prisA).toISOString()}>{heure(p.prisA, fuseau)}</time>
                <div className="app-qui">
                  {nomMed(p.medicamentId)}
                  {(() => {
                    // Une dose qui varie : le nombre pris se lit sur la ligne (décision 83).
                    const m = medicaments.find((x) => x.id === p.medicamentId);
                    return m && doseVariable(m) ? `, ${enUnites(p.nombre ?? 1, uniteDe(m))}` : null;
                  })()}
                  <div className="app-meta">
                    {f(t.historique.notePar, { nom: nomPersonne(p.noteePar) })}
                    {p.noteeLe - p.prisA > 10 * 60_000 && ` à ${heure(p.noteeLe, fuseau)}`}
                  </div>
                  {p.horsRegle.length > 0 && <div className="app-drapeau">{t.historique.horsRegle} ({p.horsRegle.map((r) => t.historique.regles[r]).join(", ")})</div>}
                </div>
                {edition?.id !== p.id && (
                  <MenuActions
                    cible={p.id}
                    libelle={`Actions de la prise de ${nomMed(p.medicamentId)} à ${heure(p.prisA, fuseau)}`}
                    actions={[
                      {
                        libelle: t.historique.modifierHeure,
                        icone: <Clock aria-hidden="true" size={20} />,
                        onChoisir: () => setEdition({ id: p.id, ...jourHeureDe(p.prisA, fuseau), problemes: null }),
                      },
                      {
                        libelle: "Supprimer la prise",
                        icone: <Trash2 aria-hidden="true" size={20} />,
                        danger: true,
                        onChoisir: async () => {
                          await supprimerPrise(p.id);
                          annoncerSuppression(`Prise de ${nomMed(p.medicamentId)} à ${heure(p.prisA, fuseau)} supprimée.`, () => restaurerPrise(p.id));
                        },
                      },
                    ]}
                  />
                )}
                {edition?.id === p.id && (
                  <form
                    ref={editionRef}
                    tabIndex={-1}
                    aria-label={`${t.historique.modifierHeure} de la prise de ${nomMed(p.medicamentId)}`}
                    className="app-edition-heure grid basis-full gap-3"
                    noValidate
                    onSubmit={(e) => {
                      e.preventDefault();
                      const forcer = !!edition.problemes?.length && !edition.problemes.some((x) => x.type === "futur");
                      void enregistrerHeure(p, forcer);
                    }}
                  >
                    <ChoixJourHeure
                      valeur={edition}
                      onChange={(x) => setEdition({ ...edition, ...x, problemes: null, erreur: undefined })}
                      maintenant={maintenant}
                      fuseau={fuseau}
                    />
                    {edition.erreur && <p className="app-bandeau app-arret" role="alert">{edition.erreur}</p>}
                    {edition.problemes && edition.problemes.length > 0 && medicaments.some((m) => m.id === p.medicamentId) && (
                      <BandeauProblemes problemes={edition.problemes} med={medicaments.find((m) => m.id === p.medicamentId)!} nomSubstance={nomSubstance} />
                    )}
                    <div className="app-actions">
                      {edition.problemes?.length && !edition.problemes.some((x) => x.type === "futur") ? (
                        <button type="submit" className="app-danger">Enregistrer quand même</button>
                      ) : (
                        <button type="submit" className="app-principal">{t.historique.enregistrerHeure}</button>
                      )}
                      <button type="button" onClick={() => { setEdition(null); retourFocus.current = p.id; }}>Annuler</button>
                    </div>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );

  return (
    <>
      <h1>{t.historique.titre}</h1>
      <SousOnglets
        libelle="Ce qui est montré et exporté"
        valeur={categorie}
        onChange={(c) => { setChoix(c); setFiltre(""); }}
        onglets={categories.map((c) => ({ valeur: c, libelle: CATEGORIES[c].onglet, contenu: corps }))}
      />
    </>
  );
}
