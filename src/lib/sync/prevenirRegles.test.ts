import { describe, expect, it } from "vitest";
import type { Pair } from "../modele";
import { ficheDuJeton, jetonsDuRelais, jetonsQuandFait, liensDeLaPersonne, MAX_JETONS_RELAIS } from "./prevenirRegles";

const lien = (x: Partial<Pair>): Pair => ({ id: "l1", nom: "Papa", code: "c", derniereSyncLe: null, ...x });

describe("prévenir le parent quand c’est fait (décision 79)", () => {
  it("le relais reçoit un jeton par lien, puis un par fiche suivie, jamais plus de 100", () => {
    expect(jetonsDuRelais([lien({ monReveil: "r1", prevenirMoi: { talon: "f1", eau: "f2" } }), lien({ id: "l2" })])).toEqual(["r1", "f1", "f2"]);
    const beaucoup = Object.fromEntries(Array.from({ length: 150 }, (_, i) => [`fiche${i}`, `jeton${i}`]));
    expect(jetonsDuRelais([lien({ monReveil: "r1", prevenirMoi: beaucoup })])).toHaveLength(MAX_JETONS_RELAIS);
    expect(jetonsDuRelais([lien({ monReveil: "r1", prevenirMoi: beaucoup })])[0]).toBe("r1");
  });

  it("un mineur prévient son parent dès que celui-ci l’a demandé", () => {
    const pairs = [lien({ prevenirAutre: { talon: "f1" } })];
    expect(jetonsQuandFait(pairs, "talon", true)).toEqual(["f1"]);
    expect(jetonsQuandFait(pairs, "eau", true)).toEqual([]);
  });

  it("un adulte suivi ne prévient que pour les fiches qu’il a acceptées", () => {
    const demande = lien({ prevenirAutre: { talon: "f1" } });
    expect(jetonsQuandFait([demande], "talon", false)).toEqual([]);
    expect(jetonsQuandFait([{ ...demande, prevenirAccepte: ["talon"] }], "talon", false)).toEqual(["f1"]);
    // Accepter sans demande ne fait rien partir.
    expect(jetonsQuandFait([lien({ prevenirAccepte: ["talon"] })], "talon", false)).toEqual([]);
  });

  it("chaque lien qui l’a demandé est prévenu", () => {
    const pairs = [lien({ prevenirAutre: { talon: "f1" } }), lien({ id: "l2", nom: "Maman", prevenirAutre: { talon: "f2" } })];
    expect(jetonsQuandFait(pairs, "talon", true)).toEqual(["f1", "f2"]);
  });

  it("le téléphone du parent retrouve la fiche d’un jeton reçu, et rien pour un jeton inconnu", () => {
    const pairs = [lien({ monReveil: "r1", prevenirMoi: { talon: "f1" } })];
    expect(ficheDuJeton(pairs, "f1")).toEqual({ pair: pairs[0], ficheId: "talon" });
    expect(ficheDuJeton(pairs, "r1")).toBeNull();
    expect(ficheDuJeton(pairs, "inconnu")).toBeNull();
  });

  it("on ne demande à être prévenu que pour une personne reçue de ce lien", () => {
    const pairs = [lien({ recus: ["lea"] }), lien({ id: "l2", recus: ["papi"] })];
    expect(liensDeLaPersonne(pairs, "lea").map((p) => p.id)).toEqual(["l1"]);
    expect(liensDeLaPersonne(pairs, undefined)).toEqual([]);
  });
});
