import { describe, expect, it } from "vitest";
import { basculerSuivi, SUIVIS_PAR_DEFAUT, suivisActifs } from "./suivis";

describe("suivis", () => {
  it("garde l’ordre médicaments, cycles, autres rappels", () => {
    expect(suivisActifs({ medicaments: true, cycles: true, rappels: true })).toEqual(["medicaments", "cycles", "rappels"]);
    expect(suivisActifs(SUIVIS_PAR_DEFAUT)).toEqual(["medicaments", "rappels"]);
  });
  it("garde toujours au moins un suivi", () => {
    const seul = { medicaments: false, cycles: true, rappels: false };
    expect(basculerSuivi(seul, "cycles")).toEqual(seul);
    expect(basculerSuivi(seul, "rappels")).toEqual({ ...seul, rappels: true });
  });
});
