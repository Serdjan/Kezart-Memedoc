import { describe, expect, it } from "vitest";
import { jetonDuRappel } from "./jetons";

describe("jetons des rappels", () => {
  const rappel = { medicamentId: "m1", type: "heure_fixe" as const, envoyerA: 1_800_000_000_000 };

  it("un même rappel garde le même jeton d'un recalcul à l'autre", async () => {
    expect(await jetonDuRappel("secret", rappel)).toBe(await jetonDuRappel("secret", { ...rappel }));
  });

  it("change dès que l'heure, la fiche, le type, le groupe ou le secret changent", async () => {
    const base = await jetonDuRappel("secret", rappel);
    for (const autre of [
      jetonDuRappel("secret", { ...rappel, envoyerA: rappel.envoyerA + 60_000 }),
      jetonDuRappel("secret", { ...rappel, medicamentId: "m2" }),
      jetonDuRappel("secret", { ...rappel, type: "relance" }),
      jetonDuRappel("secret", { ...rappel, groupe: ["m1", "m2"] }),
      jetonDuRappel("autre", rappel),
    ]) expect(await autre).not.toBe(base);
  });

  it("ne laisse rien lire : 22 caractères base64url, sans le nom de la fiche", async () => {
    const j = await jetonDuRappel("secret", rappel);
    expect(j).toMatch(/^[A-Za-z0-9_-]{22}$/);
    expect(j).not.toContain("m1");
  });
});
