import { describe, expect, it } from "vitest";
import type { Profil } from "../modele";
import { dossiers, nomDuLien, nomsDe, parDossier } from "./liens";

const profil = (id: string, prenom: string, estMoi = false): Profil => ({
  id, prenom, estMoi, age: null, poidsKg: null, poidsNoteLe: null, creeLe: 1, modifieLe: 1, modifiePar: "a",
});

describe("liens entre téléphones", () => {
  const profils = [profil("moi", "Shoushou", true), profil("papa", "Moi")];

  it("nomme un lien par l’autre téléphone, sinon par les personnes reçues", () => {
    expect(nomDuLien({ nom: "Papa", recus: [] }, profils)).toBe("Papa");
    expect(nomDuLien({ nom: "", recus: ["papa"] }, profils)).toBe("Proche (autre téléphone)");
    expect(nomDuLien({ nom: "Proche", recus: [] }, profils)).toBe("Un proche");
  });

  it("dit qui part, ou « personne »", () => {
    expect(nomsDe(["moi"], profils)).toBe("Shoushou");
    expect(nomsDe([], profils)).toBe("personne");
  });

  it("range les liens par dossier, ceux sans dossier d’abord", () => {
    const r = parDossier([{ id: "a", dossier: "Famille 2" }, { id: "b" }, { id: "c", dossier: "Famille 1" }]);
    expect(r.map((g) => g.dossier)).toEqual(["", "Famille 1", "Famille 2"]);
    expect(dossiers([{ dossier: "Famille 2" }, { dossier: " Famille 1 " }, {}])).toEqual(["Famille 1", "Famille 2"]);
  });
});
