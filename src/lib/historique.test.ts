import { describe, expect, it } from "vitest";
import { categoriesDisponibles, dansCategorie, prisesDeCategorie, versCsv } from "./historique";
import type { MedicamentLocal, PriseLocale } from "./modele";

const med = { id: "lamaline", genre: "medicament" } as MedicamentLocal;
const ancien = { id: "acupan" } as MedicamentLocal;
const eau = { id: "eau", genre: "libre" } as MedicamentLocal;
const prise = (id: string, medicamentId: string, supprimeeA: number | null = null) => ({ id, medicamentId, supprimeeA }) as PriseLocale;

describe("historique", () => {
  it("range un rappel libre au quotidien, tout le reste en médicament", () => {
    expect(dansCategorie(med, "medicaments")).toBe(true);
    expect(dansCategorie(ancien, "medicaments")).toBe(true);
    expect(dansCategorie(undefined, "medicaments")).toBe(true);
    expect(dansCategorie(eau, "medicaments")).toBe(false);
    expect(dansCategorie(eau, "rappels")).toBe(true);
    expect(dansCategorie(med, "rappels")).toBe(false);
    expect(dansCategorie(eau, "tout")).toBe(true);
  });

  it("ne montre les onglets que si les deux genres existent", () => {
    expect(categoriesDisponibles([med, eau])).toEqual(["medicaments", "rappels", "tout"]);
    expect(categoriesDisponibles([med])).toEqual(["medicaments"]);
    expect(categoriesDisponibles([eau])).toEqual(["rappels"]);
    expect(categoriesDisponibles([])).toEqual(["medicaments"]);
  });

  it("garde les prises de la catégorie, sans les supprimées", () => {
    const prises = [prise("1", "lamaline"), prise("2", "eau"), prise("3", "lamaline", 5), prise("4", "disparu")];
    expect(prisesDeCategorie(prises, [med, eau], "medicaments").map((p) => p.id)).toEqual(["1", "4"]);
    expect(prisesDeCategorie(prises, [med, eau], "rappels").map((p) => p.id)).toEqual(["2"]);
    expect(prisesDeCategorie(prises, [med, eau], "tout").map((p) => p.id)).toEqual(["1", "2", "4"]);
  });

  it("écrit un CSV lisible par un tableur français", () => {
    expect(versCsv([["a", 'b "c"'], ["d;e", ""]])).toBe('"a";"b ""c"""\r\n"d;e";""');
  });
});
