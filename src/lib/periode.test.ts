import { describe, expect, it } from "vitest";
import { ajouterJours, choisirJour, dansPeriode, dureeEnJours, estCleJour, finDepuisDuree, periodeEnTexte } from "./periode";

describe("période d’un traitement", () => {
  it("compte le premier et le dernier jour", () => {
    expect(finDepuisDuree("2026-12-01", 7)).toBe("2026-12-07");
    expect(dureeEnJours("2026-12-01", "2026-12-07")).toBe(7);
    expect(finDepuisDuree("2026-12-01", 1)).toBe("2026-12-01");
  });
  it("traverse les mois, les années et le changement d’heure", () => {
    expect(finDepuisDuree("2026-12-25", 10)).toBe("2027-01-03");
    expect(ajouterJours("2027-03-27", 2)).toBe("2027-03-29");
    expect(dureeEnJours("2027-02-27", "2027-03-02")).toBe(4);
  });
  it("teste l’appartenance, bornes absentes comprises", () => {
    expect(dansPeriode("2026-12-05", "2026-12-01", "2026-12-07")).toBe(true);
    expect(dansPeriode("2026-11-30", "2026-12-01", "2026-12-07")).toBe(false);
    expect(dansPeriode("2026-12-08", null, "2026-12-07")).toBe(false);
    expect(dansPeriode("2030-01-01", null, null)).toBe(true);
  });
  it("valide les jours", () => {
    expect(estCleJour("2026-02-30")).toBe(false);
    expect(estCleJour("2028-02-29")).toBe(true);
    expect(estCleJour("29/02/2028")).toBe(false);
  });
  it("dit la période en mots", () => {
    expect(periodeEnTexte("2026-12-01", "2026-12-07")).toBe("du 1 décembre au 7 décembre (7 jours)");
    expect(periodeEnTexte(null, "2026-12-07")).toBe("jusqu’au 7 décembre");
    expect(periodeEnTexte(null, null)).toBe("");
  });
  it("choisit le début puis la fin, ou la fin depuis la durée", () => {
    const vide = { debut: null, fin: null };
    expect(choisirJour(vide, "2026-12-01", null)).toEqual({ debut: "2026-12-01", fin: null });
    expect(choisirJour({ debut: "2026-12-01", fin: null }, "2026-12-10", null)).toEqual({ debut: "2026-12-01", fin: "2026-12-10" });
    expect(choisirJour({ debut: "2026-12-05", fin: null }, "2026-12-02", null)).toEqual({ debut: "2026-12-02", fin: null });
    expect(choisirJour(vide, "2026-12-01", 7)).toEqual({ debut: "2026-12-01", fin: "2026-12-07" });
    expect(choisirJour({ debut: "2026-12-01", fin: "2026-12-07" }, "2026-12-20", null)).toEqual({ debut: "2026-12-20", fin: null });
    expect(choisirJour({ debut: "2026-12-01", fin: null }, "2026-12-09", null, true)).toEqual({ debut: "2026-12-09", fin: null });
  });
});
