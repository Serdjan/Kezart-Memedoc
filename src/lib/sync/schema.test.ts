import { describe, expect, it } from "vitest";
import { lireMessageSync } from "./schema";

const paquet = {
  medicaments: [
    { id: "m1", nom: "Doliprane", intervalleMinH: 6, maxPar24h: 3, substances: [{ substanceId: "paracetamol", quantiteMgParPrise: 1000 }], statut: "actif", profilId: "moi", modifieLe: 1, modifiePar: "a", supprimeLe: null, formeDose: "1 comprimé" },
  ],
  prises: [{ id: "p1", medicamentId: "m1", prisA: 2, supprimeeA: null, noteePar: "moi", noteeLe: 2, origine: "app", horsRegle: [] }],
  substances: [{ id: "paracetamol", nom: "Paracétamol" }],
  personnes: [{ id: "moi", nom: "Moi" }],
  plafonds: [{ substanceId: "paracetamol", plafondMg24h: 3000 }],
  plafondsModifiesLe: 0,
  patientId: "moi",
  profils: [{ id: "moi", prenom: "Moi", estMoi: true, age: null, poidsKg: null, poidsNoteLe: null, creeLe: 1, modifieLe: 1, modifiePar: "a", supprimeLe: null }],
  jours: [{ profilId: "moi", jour: "2026-11-29", regles: true, flux: null, symptomes: [] }],
};

describe("message reçu d’un autre téléphone", () => {
  it("accepte un paquet bien formé, champs propres à chaque type compris", () => {
    const r = lireMessageSync(JSON.stringify({ paquet, nom: "Téléphone de Paul", reveil: "abc" }));
    expect(r?.paquet.medicaments[0]).toMatchObject({ id: "m1", formeDose: "1 comprimé" });
    expect(r?.nom).toBe("Téléphone de Paul");
  });

  it("refuse un texte qui n’est pas du JSON, un paquet incomplet ou des valeurs absurdes", () => {
    expect(lireMessageSync("pas du json")).toBeNull();
    expect(lireMessageSync(JSON.stringify({ paquet: { ...paquet, prises: undefined }, nom: "x" }))).toBeNull();
    expect(lireMessageSync(JSON.stringify({ paquet: { ...paquet, prises: [{ ...paquet.prises[0], prisA: "hier" }] }, nom: "x" }))).toBeNull();
    expect(lireMessageSync(JSON.stringify({ paquet: { ...paquet, medicaments: [{ ...paquet.medicaments[0], id: "x".repeat(500) }] }, nom: "x" }))).toBeNull();
  });
});
