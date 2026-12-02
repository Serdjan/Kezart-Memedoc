import { describe, expect, it } from "vitest";
import { nombre } from "./format";

describe("nombre", () => {
  it("accorde le nom selon le nombre, avec une espace insécable", () => {
    expect(nombre(1, "médicament ajouté", "médicaments ajoutés")).toBe("1 médicament ajouté");
    expect(nombre(3, "médicament ajouté", "médicaments ajoutés")).toBe("3 médicaments ajoutés");
    expect(nombre(0, "nouveauté", "nouveautés")).toBe("0 nouveauté");
  });
});
