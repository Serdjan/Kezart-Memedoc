import { describe, expect, it } from "vitest";
import { ETAT_COMPTEURS_VIDE, periodes, signauxDus } from "./compteurs";

describe("compteurs anonymes", () => {
  it("donne le jour, la semaine ISO et le mois", () => {
    expect(periodes(new Date(2026, 10, 29, 12))).toEqual({ jour: "2026-11-29", semaine: "2026-S48", mois: "2026-11" });
    // Le 1er janvier 2027 est un vendredi : il appartient à la dernière semaine de 2026.
    expect(periodes(new Date(2027, 0, 1, 9)).semaine).toBe("2026-S53");
    expect(periodes(new Date(2027, 0, 4, 9)).semaine).toBe("2027-S01");
  });

  it("signale tout à la première ouverture, puis plus rien le même jour", () => {
    const a = signauxDus(ETAT_COMPTEURS_VIDE, new Date(2026, 10, 29, 8));
    expect(a.signal).toEqual({ jour: true, semaine: true, mois: true });
    expect(signauxDus(a.etat, new Date(2026, 10, 29, 22)).signal).toEqual({});
  });

  it("le lendemain dans la même semaine, signale seulement le jour", () => {
    const a = signauxDus(ETAT_COMPTEURS_VIDE, new Date(2026, 10, 24, 8)).etat;
    expect(signauxDus(a, new Date(2026, 10, 25, 8)).signal).toEqual({ jour: true });
  });

  it("un nouveau mois ou une nouvelle semaine se signalent", () => {
    const a = signauxDus(ETAT_COMPTEURS_VIDE, new Date(2026, 10, 29, 8)).etat;
    expect(signauxDus(a, new Date(2026, 10, 30, 8)).signal).toEqual({ jour: true, semaine: true });
    expect(signauxDus(a, new Date(2026, 11, 1, 8)).signal).toEqual({ jour: true, semaine: true, mois: true });
  });

  it("l'installation ne se compte qu'une fois", () => {
    const a = signauxDus(ETAT_COMPTEURS_VIDE, new Date(2026, 10, 29, 8), true);
    expect(a.signal.installation).toBe(true);
    expect(signauxDus(a.etat, new Date(2026, 10, 29, 9), true).signal).toEqual({});
  });

  it("le signal ne contient jamais autre chose que des « vrai »", () => {
    const { signal } = signauxDus(ETAT_COMPTEURS_VIDE, new Date(), true);
    expect(Object.values(signal).every((v) => v === true)).toBe(true);
    expect(Object.keys(signal).sort()).toEqual(["installation", "jour", "mois", "semaine"]);
  });
});
