import { describe, expect, it } from "vitest";
import { analyserOrdonnance, lireDose, lireIntervalle, lireJours, lirePrisesParJour, type Chercher } from "./lecture-locale";

// Une base réduite : seuls ces noms existent. Valeurs de test, pas des recommandations.
const BASE: Record<string, { nom: string; substances: { nom: string; mg: number | null }[] }> = {
  doliprane: { nom: "DOLIPRANE 1000 mg, comprimé", substances: [{ nom: "Paracétamol", mg: 1000 }] },
  amoxicilline: { nom: "AMOXICILLINE 1 g, comprimé", substances: [{ nom: "Amoxicilline", mg: 1000 }] },
  spasfon: { nom: "SPASFON, comprimé", substances: [{ nom: "Phloroglucinol", mg: 80 }] },
};
const chercher: Chercher = (mot) => BASE[mot.toLowerCase()] ?? null;

describe("lecture d'une ordonnance sans IA", () => {
  it("retrouve chaque médicament et ce qui est écrit dessous", () => {
    const lu = analyserOrdonnance(
      ["Dr Martin, médecin généraliste", "Le 28/11/2026", "DOLIPRANE 1000mg", "1 comprimé toutes les 6 heures si douleur, 4 fois par jour maximum", "AMOXICILLINE 1 g", "1 comprimé matin et soir pendant 7 jours"].join("\n"),
      chercher,
    );
    expect(lu).toHaveLength(2);
    expect(lu[0]).toMatchObject({ nom: "Doliprane 1000 mg", dose: "1 comprimé", intervalleH: 6, max24h: 4, consignes: "si douleur", jours: null });
    expect(lu[0]!.substances).toEqual([{ nom: "Paracétamol", mg: 1000 }]);
    expect(lu[0]!.lu).toContain("toutes les 6 heures");
    expect(lu[1]).toMatchObject({ nom: "Amoxicilline 1 g", dose: "1 comprimé", intervalleH: null, max24h: 2, jours: 7 });
  });

  it("ne remplit rien que le texte ne dit pas", () => {
    const [spasfon] = analyserOrdonnance("Spasfon\nen cas de crampes", chercher);
    expect(spasfon).toMatchObject({ nom: "Spasfon", dose: "", intervalleH: null, max24h: null, jours: null, repere: null });
  });

  it("ignore un texte sans médicament de la base", () => {
    expect(analyserOrdonnance("Docteur Durand\nOrdonnance\nRenouveler 2 fois", chercher)).toEqual([]);
  });

  it("lit les formes courantes", () => {
    expect(lireDose("prendre 2 gélules le matin")).toBe("2 gélules");
    expect(lireDose("1/2 comprimé")).toBe("1/2 comprimé");
    expect(lirePrisesParJour("3 fois par jour")).toBe(3);
    expect(lirePrisesParJour("2 x/j")).toBe(2);
    expect(lirePrisesParJour("matin, midi et soir")).toBe(3);
    expect(lirePrisesParJour("le matin")).toBeNull();
    expect(lireIntervalle("espacer de 4 h")).toBe(4);
    expect(lireIntervalle("toutes les 8h")).toBe(8);
    expect(lireJours("pendant 2 semaines")).toBe(14);
    expect(lireJours("durant 1 mois")).toBe(30);
    expect(lireJours("10 j")).toBe(10);
  });
});
