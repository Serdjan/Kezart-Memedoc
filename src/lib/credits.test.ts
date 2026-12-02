import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import credits from "./credits.json";

const lire = (chemin: string) => JSON.parse(readFileSync(new URL(chemin, import.meta.url), "utf8")) as Record<string, Record<string, string>>;

/** Les librairies déclarées, avec leur version figée (« npm:typescript@7.0.2 » → « 7.0.2 »). */
function declarees(): [string, string][] {
  const app = lire("../../package.json");
  const relais = lire("../../relais/package.json");
  return [app.dependencies!, app.devDependencies!, relais.dependencies!].flatMap((d) =>
    Object.entries(d).map(([paquet, v]) => [paquet, v.replace(/^npm:.*@/, "")] as [string, string]),
  );
}

describe("les crédits", () => {
  it("citent chaque librairie déclarée, à sa version (sinon : pnpm credits)", () => {
    const cites = new Map(credits.map((c) => [c.paquet, c.version]));
    for (const [paquet, version] of declarees()) expect(cites.get(paquet), paquet).toBe(version);
    expect(credits.length).toBe(declarees().length);
  });

  it("donnent une licence et un site pour chacune", () => {
    for (const c of credits) {
      expect(c.licence, c.paquet).not.toBe("");
      expect(c.lien, c.paquet).toMatch(/^https?:\/\//);
    }
  });
});
