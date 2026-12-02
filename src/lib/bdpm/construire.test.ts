import { describe, expect, it } from "vitest";
import { MINIMUM_SPECIALITES, basePlausible, construireBase, enMg, lignes, nomPropre } from "./construire";

const t = (...champs: string[]) => champs.join("\t");

const fichiers = {
  "CIS_bdpm.txt": [
    t("60000001", "DOLIPRANE 500 mg, gélule", "gélule", "orale", "Autorisation active", "Procédure nationale", "Commercialisée"),
    t("60000002", "ANCIEN 10 mg, comprimé", "comprimé", "orale", "Autorisation abrogée", "Procédure nationale", "Non commercialisée"),
  ].join("\r\n"),
  "CIS_COMPO_bdpm.txt": [
    t("60000001", "gélule", "02202", "PARACÉTAMOL", "500 mg", "une gélule", "SA", "1"),
    t("60000001", "gélule", "99999", "PARACÉTAMOL (FORME BASE)", "500 mg", "une gélule", "FT", "1"),
    t("60000002", "comprimé", "11111", "AUTRE", "10 mg", "un comprimé", "SA", "1"),
  ].join("\n"),
  "CIS_CIP_bdpm.txt": [
    t("60000001", "3000001", "plaquette de 16 gélules", "Présentation active", "Déclaration de commercialisation", "01/01/2020", "3400930000001"),
    t("60000002", "3000002", "plaquette", "Présentation abrogée", "Arrêt", "01/01/2010", "3400930000002"),
  ].join("\n"),
};

describe("base des médicaments", () => {
  it("découpe les lignes et retire les retours chariot", () => {
    expect(lignes("a\tb\r\n\nc\td\n")).toEqual([["a", "b"], ["c", "d"]]);
  });

  it("met une majuscule seulement au début", () => {
    expect(nomPropre("  PARACÉTAMOL ")).toBe("Paracétamol");
  });

  it("convertit en mg seulement par unité de prise", () => {
    expect(enMg("500 mg", "une gélule")).toBe(500);
    expect(enMg("1 g", "un comprimé")).toBe(1000);
    expect(enMg("38,5 microgrammes", "un flacon")).toBe(0.039);
    expect(enMg("1 000 mg", "1 sachet")).toBe(1000);
    expect(enMg("2,4 g", "100 ml")).toBeNull();
    expect(enMg("5 %", "une ampoule")).toBeNull();
  });

  it("garde les spécialités commercialisées, leurs substances actives et leurs codes-barres", () => {
    const base = construireBase(fichiers, "2026-11-29");
    expect(base.miseAJour).toBe("2026-11-29");
    expect(base.medicaments).toEqual([
      { c: "60000001", n: "DOLIPRANE 500 mg, gélule", f: "gélule", s: [["Paracétamol", 500]] },
    ]);
    expect(base.cip13).toEqual({ "3400930000001": "60000001" });
  });

  it("refuse une base trop petite, signe d'un téléchargement incomplet", () => {
    const base = construireBase(fichiers, "2026-11-29");
    expect(basePlausible(base)).toBe(false);
    const grande = {
      ...base,
      medicaments: Array.from({ length: MINIMUM_SPECIALITES }, (_, i) => ({ c: String(i), n: "x", f: "y" })),
      cip13: Object.fromEntries(Array.from({ length: MINIMUM_SPECIALITES }, (_, i) => [String(i), String(i)])),
    };
    expect(basePlausible(grande)).toBe(true);
  });
});
