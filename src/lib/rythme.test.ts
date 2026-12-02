import { describe, expect, it } from "vitest";
import { estJourDePrise, lirePlaquette, plaquetteDuJour, rythmeDepuisHeures, rythmeEnHeures, rythmeEnTexte } from "./rythme";
import { problemesSelonGenre } from "./actions";
import type { MedicamentLocal } from "./modele";
import type { Probleme } from "./calcul/types";

describe("rappels libres", () => {
  it("convertit le rythme saisi en heures, dans les deux sens", () => {
    expect(rythmeEnHeures("8", "heures")).toBe(8);
    expect(rythmeEnHeures("1,5", "heures")).toBe(1.5);
    expect(rythmeEnHeures("2", "jours")).toBe(48);
    expect(rythmeDepuisHeures(48)).toEqual({ nombre: "2", unite: "jours" });
    expect(rythmeDepuisHeures(36)).toEqual({ nombre: "36", unite: "heures" });
    expect(rythmeDepuisHeures(1.5)).toEqual({ nombre: "1,5", unite: "heures" });
    expect(rythmeDepuisHeures(0)).toEqual({ nombre: "", unite: "heures" });
  });
  it("refuse un rythme vide, nul, négatif ou au-delà de 90 jours", () => {
    for (const x of ["", "0", "-2", "abc"]) expect(rythmeEnHeures(x, "heures")).toBeNull();
    expect(rythmeEnHeures("91", "jours")).toBeNull();
    expect(rythmeEnHeures("90", "jours")).toBe(2160);
  });
  it("dit le rythme en mots", () => {
    const base = { heuresFixes: [] as string[], modeNotification: "quand_possible" as const };
    expect(rythmeEnTexte({ ...base, intervalleMinH: 8 })).toBe("Toutes les 8 h");
    expect(rythmeEnTexte({ ...base, intervalleMinH: 24 })).toBe("Tous les jours, 24 h après la dernière fois");
    expect(rythmeEnTexte({ ...base, intervalleMinH: 72 })).toBe("Tous les 3 jours");
    expect(rythmeEnTexte({ intervalleMinH: 0, modeNotification: "heure_fixe", heuresFixes: ["08:00", "13:00", "20:00"] })).toBe(
      "Chaque jour à 08:00, 13:00 et 20:00",
    );
    expect(rythmeEnTexte({ intervalleMinH: 8, modeNotification: "aucun", heuresFixes: [] })).toBe("Sans rappel");
  });
  it("ne retient jamais un geste fait plus tôt, mais refuse une heure future", () => {
    const liste: Probleme[] = [{ type: "intervalle", avecPriseId: "p", ecartMs: 1 }, { type: "futur" }];
    const libre = { genre: "libre" } as MedicamentLocal;
    expect(problemesSelonGenre(libre, liste)).toEqual([{ type: "futur" }]);
    expect(problemesSelonGenre({} as MedicamentLocal, liste)).toEqual(liste);
  });
});

describe("plaquette", () => {
  const pilule = { dateDebut: "2026-11-01", plaquette: { prise: 21, arret: 7 } };
  it("lit deux entiers de 1 à 365, rien d’autre", () => {
    expect(lirePlaquette("21", " 7 ")).toEqual({ prise: 21, arret: 7 });
    for (const [p, a] of [["", "7"], ["21", "0"], ["21,5", "7"], ["366", "7"], ["-1", "7"]]) expect(lirePlaquette(p!, a!)).toBeNull();
  });
  it("compte les jours de prise et d’arrêt en boucle depuis le premier jour", () => {
    expect(estJourDePrise(pilule, "2026-11-01")).toBe(true);
    expect(estJourDePrise(pilule, "2026-11-21")).toBe(true);
    expect(estJourDePrise(pilule, "2026-11-22")).toBe(false);
    expect(estJourDePrise(pilule, "2026-11-28")).toBe(false);
    expect(estJourDePrise(pilule, "2026-11-29")).toBe(true);
    expect(estJourDePrise({ dateDebut: null, plaquette: pilule.plaquette }, "2026-11-22")).toBe(true);
    expect(plaquetteDuJour(pilule, "2026-11-05")).toBe("Jour 5 de prise sur 21");
    expect(plaquetteDuJour(pilule, "2026-11-23")).toBe("Jour 2 d’arrêt sur 7");
    expect(plaquetteDuJour({ dateDebut: "2026-11-01" }, "2026-11-23")).toBeNull();
  });
  it("dit le rythme en mots", () => {
    expect(rythmeEnTexte({ intervalleMinH: 0, modeNotification: "heure_fixe", heuresFixes: ["08:00"], plaquette: pilule.plaquette })).toBe(
      "À 08:00, 21 jours de prise, 7 jours d’arrêt",
    );
  });
});
