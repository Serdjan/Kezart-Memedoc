import { describe, expect, it } from "vitest";
import { instantDepuisMurale } from "./calcul/temps";
import { auPluriel, doseEnTexte, enUnites, lireDose, nombrePrevu, nombresPossibles, uniteDuCompte } from "./dose";
import type { MedicamentLocal } from "./modele";

const FUSEAU = "Europe/Paris";
const fiche = (x: Partial<MedicamentLocal>) =>
  ({ formeDose: "", modeNotification: "quand_possible", heuresFixes: [], ...x }) as Pick<
    MedicamentLocal,
    "formeDose" | "unite" | "parPrise" | "nombreAHeure" | "modeNotification" | "heuresFixes"
  >;
const a = (h: number, m = 0) => instantDepuisMurale({ annee: 2026, mois: 12, jour: 1, heure: h, minute: m }, FUSEAU);

describe("dose écrite", () => {
  it("lit les doses courantes", () => {
    expect(lireDose("1 gélule")).toEqual({ de: 1, a: 1, unite: "gélule" });
    expect(lireDose("1 à 2 gélules")).toEqual({ de: 1, a: 2, unite: "gélule" });
    expect(lireDose("2 comprimés pelliculés")).toEqual({ de: 2, a: 2, unite: "comprimé pelliculé" });
    expect(lireDose("Une ampoule sur un sucre")).toEqual({ de: 1, a: 1, unite: "ampoule sur un sucre" });
    expect(lireDose("1-2 sachets")).toEqual({ de: 1, a: 2, unite: "sachet" });
    expect(lireDose("2 cuillères à café")).toEqual({ de: 2, a: 2, unite: "cuillère à café" });
  });

  it("ne lit rien sans nombre entier", () => {
    expect(lireDose("½ comprimé")).toBeNull();
    expect(lireDose("selon la douleur")).toBeNull();
    expect(lireDose("")).toBeNull();
    expect(lireDose("2 à 1 gélules")).toBeNull();
  });

  it("accorde l’unité jusqu’au premier « à », « de », « sur »", () => {
    expect(auPluriel("gélule")).toBe("gélules");
    expect(auPluriel("cuillère à soupe")).toBe("cuillères à soupe");
    expect(auPluriel("ml de sirop")).toBe("ml de sirop");
    expect(enUnites(1, "gélule")).toBe("1 gélule");
    expect(enUnites(3, undefined)).toBe("3 prises");
  });
});

describe("dose d’une fiche", () => {
  it("sans unité, la dose écrite reste telle quelle", () => {
    expect(doseEnTexte(fiche({ formeDose: "1 ampoule sur un sucre" }))).toBe("1 ampoule sur un sucre");
    expect(nombrePrevu(fiche({ formeDose: "2 gélules" }), a(8), FUSEAU)).toBe(1);
  });

  it("fixe ou variable", () => {
    expect(doseEnTexte(fiche({ unite: "gélule", parPrise: { de: 1, a: 1 } }))).toBe("1 gélule");
    expect(doseEnTexte(fiche({ unite: "gélule", parPrise: { de: 1, a: 2 } }))).toBe("1 à 2 gélules");
    expect(nombresPossibles({ unite: "gélule", parPrise: { de: 1, a: 2 } })).toEqual([1, 2]);
    expect(nombrePrevu(fiche({ unite: "gélule", parPrise: { de: 1, a: 2 } }), a(8), FUSEAU)).toBeNull();
  });

  it("un nombre par heure fixe : celui de l’heure la plus proche", () => {
    const f = fiche({
      unite: "gélule",
      parPrise: { de: 1, a: 2 },
      modeNotification: "heure_fixe",
      heuresFixes: ["08:00", "13:00", "20:00"],
      nombreAHeure: { "20:00": 2 },
    });
    expect(doseEnTexte(f)).toBe("1 gélule à 08:00 et 13:00\u00a0· 2 gélules à 20:00");
    expect(nombrePrevu(f, a(20, 5), FUSEAU)).toBe(2);
    expect(nombrePrevu(f, a(13, 30), FUSEAU)).toBe(1);
    // Minuit passé : 00:30 est plus près de 20:00 que de 08:00.
    expect(nombrePrevu(f, a(0, 30), FUSEAU)).toBe(2);
  });

  it("une unité qui n'est qu'un nombre ne s'affiche jamais : « 1 à 2 prises », pas « 1 à 2 1 »", () => {
    const f = { formeDose: "1 à 2 1", unite: "1", parPrise: { de: 1, a: 2 }, modeNotification: "quand_possible", heuresFixes: [] } as Parameters<typeof doseEnTexte>[0];
    expect(doseEnTexte(f)).toBe("1 à 2\u00a0prises");
    expect(uniteDuCompte(f)).toBe("prise");
    expect(enUnites(2, "1A")).toBe("2\u00a0prises");
  });
});
