import { describe, expect, it } from "vitest";
import { phraseAccueil, rappelPlafondAdulte, salut, vouvoiementPropose } from "./personnalisation";

describe("personnalisation", () => {
  it("phrase d’accueil selon le tutoiement et le mot choisi", () => {
    expect(phraseAccueil({ vous: false, surnom: "", vocabulaire: "medocs", proche: "" })).toBe("Ici, je te rappelle tes médocs, tes gestes du quotidien, tes soins, ton cycle, et ceux de tes proches.");
    expect(phraseAccueil({ vous: true, surnom: "", vocabulaire: "pilules", proche: "" })).toBe("Ici, je vous rappelle vos pilules, vos gestes du quotidien, vos soins, votre cycle, et ceux de vos proches.");
  });
  it("mode proche : la phrase parle des médicaments du proche", () => {
    expect(phraseAccueil({ vous: false, surnom: "", vocabulaire: "medocs", proche: "Jeanne" })).toBe("Ici, je te rappelle les médocs de Jeanne, ses gestes du quotidien et ses soins.");
    expect(phraseAccueil({ vous: true, surnom: "", vocabulaire: "cachets", proche: " Jeanne " })).toBe("Ici, je vous rappelle les cachets de Jeanne, ses gestes du quotidien et ses soins.");
  });
  it("salut avec ou sans prénom", () => {
    expect(salut({ vous: false, surnom: " Sam ", vocabulaire: "medocs", proche: "" })).toBe("Coucou Sam !");
    expect(salut({ vous: true, surnom: "", vocabulaire: "medocs", proche: "" })).toBe("Bonjour !");
  });
  it("l’âge ne sert qu’à proposer le vouvoiement et à rappeler que le plafond de référence est adulte", () => {
    expect(vouvoiementPropose("75-plus")).toBe(true);
    expect(vouvoiementPropose("40-59")).toBe(false);
    expect(vouvoiementPropose(null)).toBe(false);
    expect(rappelPlafondAdulte("moins-18")).toBe(true);
    expect(rappelPlafondAdulte("18-39")).toBe(false);
  });
});
