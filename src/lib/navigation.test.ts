import { describe, expect, it } from "vitest";
import { ACCUEIL, ADRESSE_SYNCHRO, adresseCarte, CARTE_CYCLE, ecrireAdresse, lireAdresse, lireCarte } from "./navigation";

describe("adresse de chaque écran", () => {
  it("relit ce qu’elle écrit, pour chaque écran", () => {
    for (const a of [
      ACCUEIL,
      { ...ACCUEIL, onglet: "historique" as const },
      { ...ACCUEIL, onglet: "rappels" as const, liste: "cycles" as const },
      { ...ACCUEIL, onglet: "rappels" as const, liste: "medicaments" as const, fiche: "abc-123" },
      { ...ACCUEIL, onglet: "reglages" as const, personne: "ajouter" },
      { ...ACCUEIL, fiche: "abc-123" },
      { ...ACCUEIL, onglet: "rappels" as const, liste: "rappels" as const, fiche: "nouveau-rappel", idee: "eau" },
    ])
      expect(lireAdresse(ecrireAdresse(a).slice(1))).toEqual(a);
  });

  it("garde Aujourd’hui à « / » et des mots lisibles", () => {
    expect(ecrireAdresse(ACCUEIL)).toBe("/");
    expect(ecrireAdresse({ ...ACCUEIL, onglet: "historique" })).toBe("/?ecran=calendrier");
  });

  it("ignore une adresse inconnue ou abîmée, sans planter", () => {
    expect(lireAdresse("?ecran=pirate&fiche=<script>")).toEqual(ACCUEIL);
    expect(lireAdresse("?ecran=calendrier&fiche=abc").fiche).toBeNull();
    // Sur Aujourd'hui, seule la fiche d'une carte s'ouvre : pas un ajout.
    expect(lireAdresse("?fiche=nouveau").fiche).toBeNull();
    expect(lireAdresse("?app")).toEqual(ACCUEIL);
  });

  it("ouvre une page des Réglages par l’adresse, et seulement une page connue", () => {
    const a = { ...ACCUEIL, onglet: "reglages" as const, rubrique: "notifications" as const };
    expect(ecrireAdresse(a)).toBe("/?ecran=reglages&rubrique=notifications");
    expect(lireAdresse("?ecran=reglages&rubrique=notifications")).toEqual(a);
    expect(lireAdresse("?ecran=reglages&rubrique=pirate").rubrique).toBeUndefined();
    expect(lireAdresse("?ecran=rappels&rubrique=notifications").rubrique).toBeUndefined();
  });
});

describe("adresse d'une notification", () => {
  it("vise une carte de l'écran du jour, et refuse le reste", () => {
    expect(lireCarte(new URL(adresseCarte("abc-123"), "https://x").search)).toBe("abc-123");
    expect(lireCarte(new URL(adresseCarte(CARTE_CYCLE), "https://x").search)).toBe("cycle");
    expect(lireCarte("?carte=<script>")).toBeNull();
    expect(lireCarte("?ecran=reglages")).toBeNull();
  });

  it("la synchro ouvre sa page des Réglages", () => {
    expect(lireAdresse(new URL(ADRESSE_SYNCHRO, "https://x").search)).toMatchObject({ onglet: "reglages", rubrique: "synchro" });
  });
});
