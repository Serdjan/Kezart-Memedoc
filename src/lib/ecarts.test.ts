import { describe, expect, it } from "vitest";
import { lireSaisieEcarts, saisieEcarts } from "./ecarts";

describe("saisie des écarts entre médicaments", () => {
  it("lit les heures tapées, virgule comprise", () => {
    expect(lireSaisieEcarts([{ medicamentId: "a", heures: "2" }, { medicamentId: "b", heures: "1,5" }])).toEqual({
      espacerDe: [{ medicamentId: "a", heures: 2 }, { medicamentId: "b", heures: 1.5 }],
    });
  });

  it("ignore une ligne sans médicament et garde la dernière pour un même médicament", () => {
    expect(lireSaisieEcarts([{ medicamentId: "", heures: "" }, { medicamentId: "a", heures: "2" }, { medicamentId: "a", heures: "3" }])).toEqual({
      espacerDe: [{ medicamentId: "a", heures: 3 }],
    });
  });

  it("refuse un écart vide, nul, illisible ou de plus de 72 h", () => {
    for (const heures of ["", "0", "deux", "73"]) expect(lireSaisieEcarts([{ medicamentId: "a", heures }])).toHaveProperty("erreur");
  });

  it("repart d'une fiche enregistrée", () => {
    expect(saisieEcarts([{ medicamentId: "a", heures: 1.5 }])).toEqual([{ medicamentId: "a", heures: "1,5" }]);
    expect(saisieEcarts(undefined)).toEqual([]);
  });
});
