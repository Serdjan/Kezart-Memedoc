import { describe, expect, it } from "vitest";
import { cipDepuisCode } from "./codebarre";

describe("code-barres de boîte", () => {
  it("Data Matrix GS1 : (01) + GTIN-14, suivi d’autres champs (lot, péremption)", () => {
    expect(cipDepuisCode("0103400935955838172812311021A123B")).toBe("3400935955838");
    expect(cipDepuisCode("]d20103400935955838\x1d10LOT1")).toBe("3400935955838");
  });
  it("Data Matrix lu par zxing-wasm 3 (texte lisible avec parenthèses)", () => {
    expect(cipDepuisCode("(01)03400930000120(17)271231(10)LOT1")).toBe("3400930000120");
  });
  it("EAN-13 classique", () => {
    expect(cipDepuisCode("3400935955838")).toBe("3400935955838");
  });
  it("refuse un code qui n’est pas un médicament français", () => {
    expect(cipDepuisCode("4006381333931")).toBeNull();
    expect(cipDepuisCode("bonjour")).toBeNull();
  });
});
