import { describe, expect, it } from "vitest";
import { instantDepuisMurale } from "../calcul/temps";
import type { MedicamentLocal, PriseLocale } from "../modele";
import { estEnCours, planifierRappels, type ContextePlanification } from "./planifier";

const F = "Europe/Paris";
const t = (s: string) => {
  const [d, h] = s.split(" ");
  const [a, mo, j] = d!.split("-").map(Number);
  const [hh, mm] = h!.split(":").map(Number);
  return instantDepuisMurale({ annee: a!, mois: mo!, jour: j!, heure: hh!, minute: mm! }, F);
};
const med = (x: Partial<MedicamentLocal> = {}): MedicamentLocal => ({
  id: "m", nom: "Test", intervalleMinH: 6, maxPar24h: 3, statut: "actif", substances: [], modifieLe: 0, modifiePar: "a",
  formeDose: "1 gélule", consignes: "", dateFin: null, modeNotification: "quand_possible", heuresFixes: [], relance: true, ...x,
});
const prise = (q: string): PriseLocale => ({ id: q, medicamentId: "m", prisA: t(q), noteePar: "p", noteeLe: t(q), origine: "app", horsRegle: [] });
const ctx = (x: Partial<ContextePlanification>): ContextePlanification => ({
  medicaments: [med()], prises: [], plafonds: [], silence: { actif: true, debut: "22:00", fin: "07:00" },
  relanceMinutes: 30, reports: [], fuseau: F, debutJournee: 0, maintenant: t("2026-11-28 10:00"), ...x,
});

describe("planification des rappels", () => {
  it("rappel « possible » à la prochaine prise, puis relance", () => {
    const r = planifierRappels(ctx({ prises: [prise("2026-11-28 08:00")] }));
    expect(r).toEqual([
      { medicamentId: "m", type: "possible", envoyerA: t("2026-11-28 14:00") },
      { medicamentId: "m", type: "relance", envoyerA: t("2026-11-28 14:30") },
    ]);
  });

  it("aucun rappel sans prise, ni pour un médicament en pause ou terminé", () => {
    expect(planifierRappels(ctx({}))).toEqual([]);
    expect(planifierRappels(ctx({ prises: [prise("2026-11-28 08:00")], medicaments: [med({ statut: "pause" })] }))).toEqual([]);
    expect(planifierRappels(ctx({ medicaments: [med({ statut: "pause", modeNotification: "heure_fixe", heuresFixes: ["20:00"] })] }))).toEqual([]);
    expect(planifierRappels(ctx({ prises: [prise("2026-11-28 08:00")], medicaments: [med({ dateFin: "2026-11-27" })] }))).toEqual([]);
  });

  it("notifications en pause : la fiche reste en cours (sa carte reste), terminée elle ne l’est plus", () => {
    expect(estEnCours(med({ statut: "pause" }), t("2026-11-28 10:00"), F)).toBe(true);
    expect(estEnCours(med({ statut: "termine" }), t("2026-11-28 10:00"), F)).toBe(false);
  });

  it("décale un rappel de nuit à la fin des heures de silence", () => {
    const r = planifierRappels(ctx({ prises: [prise("2026-11-28 20:00")], maintenant: t("2026-11-28 21:00") }));
    expect(r[0]).toEqual({ medicamentId: "m", type: "possible", envoyerA: t("2026-11-29 07:00") });
  });

  it("relance seule si la prise est déjà possible et la relance pas encore passée", () => {
    const r = planifierRappels(ctx({ prises: [prise("2026-11-28 04:00")], maintenant: t("2026-11-28 10:10") }));
    expect(r).toEqual([{ medicamentId: "m", type: "relance", envoyerA: t("2026-11-28 10:30") }]);
  });

  it("pas de relance quand elle est désactivée", () => {
    const r = planifierRappels(ctx({ prises: [prise("2026-11-28 08:00")], relanceMinutes: null }));
    expect(r.map((x) => x.type)).toEqual(["possible"]);
  });

  it("heures fixes : prochaine occurrence aujourd’hui ou demain", () => {
    const r = planifierRappels(ctx({ medicaments: [med({ modeNotification: "heure_fixe", heuresFixes: ["08:00", "20:00"] })] }));
    expect(r.map((x) => x.envoyerA)).toEqual([t("2026-11-28 20:00"), t("2026-11-29 08:00")]);
  });

  it("plaquette 21 + 7 : pas de rappel les jours d’arrêt, reprise après", () => {
    // Plaquette commencée le 1er novembre : prise du 1er au 21, arrêt du 22 au 28, reprise le 29.
    const pilule = med({ modeNotification: "heure_fixe", heuresFixes: ["08:00"], dateDebut: "2026-11-01", plaquette: { prise: 21, arret: 7 } });
    expect(planifierRappels(ctx({ medicaments: [pilule], maintenant: t("2026-11-20 10:00") })).map((x) => x.envoyerA)).toEqual([t("2026-11-21 08:00")]);
    expect(planifierRappels(ctx({ medicaments: [pilule], maintenant: t("2026-11-21 10:00") })).map((x) => x.envoyerA)).toEqual([t("2026-11-29 08:00")]);
    expect(planifierRappels(ctx({ medicaments: [pilule], maintenant: t("2026-11-25 10:00") })).map((x) => x.envoyerA)).toEqual([t("2026-11-29 08:00")]);
  });

  it("heures fixes : rien après le dernier jour du traitement", () => {
    const r = planifierRappels(ctx({ medicaments: [med({ modeNotification: "heure_fixe", heuresFixes: ["08:00"], dateFin: "2026-11-28" })] }));
    expect(r).toEqual([]);
  });

  it("cycle : un rappel la veille de la fourchette à 9 h, rien une fois la veille passée", () => {
    const r = planifierRappels(ctx({ medicaments: [], prochainesRegles: "2026-12-05" }));
    expect(r).toEqual([{ medicamentId: "", type: "cycle", envoyerA: t("2026-12-04 09:00") }]);
    expect(planifierRappels(ctx({ medicaments: [], prochainesRegles: "2026-11-28" }))).toEqual([]);
    expect(planifierRappels(ctx({ medicaments: [], prochainesRegles: null }))).toEqual([]);
  });

  it("« Plus tard » tient tant qu’aucune prise n’est notée", () => {
    const report = { medicamentId: "m", a: t("2026-11-28 10:30"), creeLe: t("2026-11-28 10:00") };
    const sans = planifierRappels(ctx({ prises: [prise("2026-11-28 02:00")], reports: [report] }));
    expect(sans.some((x) => x.type === "plus_tard")).toBe(true);
    const avec = planifierRappels(ctx({ prises: [prise("2026-11-28 10:05")], reports: [report], maintenant: t("2026-11-28 10:06") }));
    expect(avec.some((x) => x.type === "plus_tard")).toBe(false);
  });
  it("ne rappelle rien avant le premier jour ni après le dernier jour du traitement", () => {
    const p = [prise("2026-11-28 08:00")];
    expect(planifierRappels(ctx({ prises: p, medicaments: [med({ dateDebut: "2026-11-29" })] }))).toEqual([]);
    expect(planifierRappels(ctx({ prises: p, medicaments: [med({ dateFin: "2026-11-27" })] }))).toEqual([]);
    expect(planifierRappels(ctx({ prises: p, medicaments: [med({ dateDebut: "2026-11-28", dateFin: "2026-11-28" })] }))).toHaveLength(2);
  });

  it("heures fixes : les médicaments d'une personne à la même heure partent ensemble", () => {
    const fixe = (id: string, x: Partial<MedicamentLocal> = {}) => med({ id, nom: id, modeNotification: "heure_fixe", heuresFixes: ["12:00"], ...x });
    const r = planifierRappels(ctx({
      medicaments: [fixe("a"), fixe("b"), fixe("c", { profilId: "leo" }), fixe("eau", { genre: "libre" }), fixe("d", { heuresFixes: ["13:00"] })],
    }));
    expect(r).toEqual([
      { medicamentId: "a", type: "heure_fixe", envoyerA: t("2026-11-28 12:00"), groupe: ["a", "b"] },
      { medicamentId: "c", type: "heure_fixe", envoyerA: t("2026-11-28 12:00") },
      { medicamentId: "eau", type: "heure_fixe", envoyerA: t("2026-11-28 12:00") },
      { medicamentId: "d", type: "heure_fixe", envoyerA: t("2026-11-28 13:00") },
    ]);
  });

  it("écart avec un autre médicament : le rappel « possible » attend la fin de l'écart", () => {
    const autre = med({ id: "autre", nom: "Autre", espacerDe: [{ medicamentId: "m", heures: 2 }] });
    const prises = [prise("2026-11-28 08:00"), { ...prise("2026-11-28 13:00"), id: "x", medicamentId: "autre" }];
    const r = planifierRappels(ctx({ medicaments: [med(), autre], prises, relanceMinutes: null, maintenant: t("2026-11-28 13:30") }));
    expect(r.find((x) => x.medicamentId === "m")).toEqual({ medicamentId: "m", type: "possible", envoyerA: t("2026-11-28 15:00") });
  });
});
