import { describe, expect, it } from "vitest";
import { texteVersion } from "./miseAJour";

describe("texteVersion", () => {
  it("donne la date de construction en toutes lettres", () => {
    expect(texteVersion("2026-11-29T15:05:00.000Z")).toMatch(/^29 novembre 2026 à \d{2}:05$/);
  });
  it("dit qu'il n'y a pas de version hors d'une construction", () => {
    expect(texteVersion("")).toBe("version de développement");
    expect(texteVersion("n'importe quoi")).toBe("version de développement");
  });
});
