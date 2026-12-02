import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { BaseMedicaments } from "./construire";
import { chercherMedicaments, courrielErreur, ficheOfficielle, indexer, libelleSubstance, medicamentDuMot } from "./recherche";

const petite: BaseMedicaments = {
  source: "test",
  url: "",
  miseAJour: "2026-11-29",
  medicaments: [
    { c: "60234100", n: "DOLIPRANE 1000 mg, comprimé", f: "comprimé", s: [["Paracétamol", 1000]] },
    { c: "61234567", n: "LAMALINE, gélule", f: "gélule", s: [["Paracétamol", 300], ["Opium", 10], ["Caféine", 30]] },
    { c: "62345678", n: "SPASFON, comprimé enrobé", f: "comprimé enrobé", s: [["Phloroglucinol", 80]] },
    { c: "63456789", n: "SIROP X, sirop", f: "sirop", s: [["Carbocistéine", null]] },
  ],
  cip13: { "3400930000001": "60234100", "3400930000002": "60234100", "3400930000003": "61234567" },
};

const noms = (texte: string, base = petite) => chercherMedicaments(indexer(base), texte).map((r) => r.fiche.nom);

describe("recherche dans la base des médicaments", () => {
  it("trouve par le début du nom, sans accent ni majuscule", () => {
    expect(noms("lamal")).toEqual(["LAMALINE, gélule"]);
    expect(noms("Doli 1000")).toEqual(["DOLIPRANE 1000 mg, comprimé"]);
  });

  it("trouve par substance active, et le nom compte plus que la substance", () => {
    expect(noms("paracetamol")).toEqual(expect.arrayContaining(["DOLIPRANE 1000 mg, comprimé", "LAMALINE, gélule"]));
    expect(noms("cafeine")).toEqual(["LAMALINE, gélule"]);
  });

  it("pardonne une faute dans un mot assez long", () => {
    expect(noms("dolipane")).toEqual(["DOLIPRANE 1000 mg, comprimé"]);
    expect(noms("spasfon zzzz")).toEqual([]);
  });

  it("trouve par code-barres et par code CIS, et donne les codes-barres de chaque fiche", () => {
    const [r] = chercherMedicaments(indexer(petite), "3400930000002");
    expect(r?.fiche.cis).toBe("60234100");
    expect(r?.fiche.codesBarres).toEqual(["3400930000001", "3400930000002"]);
    expect(noms("62345678")).toEqual(["SPASFON, comprimé enrobé"]);
    expect(noms("3400939999999")).toEqual([]);
  });

  it("ne cherche rien sous deux lettres", () => {
    expect(noms("d")).toEqual([]);
  });

  it("met le bon médicament en tête dans la vraie base", () => {
    const vraie = JSON.parse(readFileSync("public/bdpm/medicaments.json", "utf8")) as BaseMedicaments;
    const index = indexer(vraie);
    expect(chercherMedicaments(index, "doliprane")[0]?.fiche.nom).toMatch(/^DOLIPRANE/);
    expect(chercherMedicaments(index, "lamaline")[0]?.fiche.nom).toMatch(/^LAMALINE/);
    expect(chercherMedicaments(index, "paracetamol").some((r) => /^DOLIPRANE/.test(r.fiche.nom))).toBe(true);
  });
});

describe("affichage et signalement", () => {
  const f = indexer(petite).fiche("63456789")!;

  it("écrit la quantité par unité seulement quand la base la donne", () => {
    expect(libelleSubstance({ nom: "Paracétamol", mg: 1000 })).toBe("Paracétamol, 1\u202f000\u00a0mg par unité");
    expect(libelleSubstance(f.substances[0]!)).toBe("Carbocistéine");
  });

  it("pointe vers la fiche officielle et préremplit l'e-mail sans rien d'autre que la fiche", () => {
    expect(ficheOfficielle("60234100")).toBe("https://base-donnees-publique.medicaments.gouv.fr/medicament/60234100/extrait");
    const lien = courrielErreur("contact@example.org", f, "2026-11-29");
    expect(lien.startsWith("mailto:contact@example.org?subject=")).toBe(true);
    const corps = decodeURIComponent(lien.split("&body=")[1]!);
    expect(corps).toContain("Code CIS : 63456789");
    expect(corps).toContain("- Substance : Carbocistéine");
    expect(corps).toContain("Ce qui est faux :");
  });
});

describe("un mot lu sur une ordonnance", () => {
  const index = indexer(petite);
  it("donne le médicament dont le nom commence par ce mot, à une lettre près", () => {
    expect(medicamentDuMot(index, "DOLIPRANE")?.nom).toBe("DOLIPRANE 1000 mg, comprimé");
    expect(medicamentDuMot(index, "Dolipranne")?.nom).toBe("DOLIPRANE 1000 mg, comprimé");
    expect(medicamentDuMot(index, "Spasfon")?.nom).toBe("SPASFON, comprimé enrobé");
  });
  it("ne prend ni une substance, ni un début de mot, ni un mot court", () => {
    expect(medicamentDuMot(index, "Paracétamol")).toBeNull();
    expect(medicamentDuMot(index, "Dolip")).toBeNull();
    expect(medicamentDuMot(index, "Opi")).toBeNull();
  });
});
