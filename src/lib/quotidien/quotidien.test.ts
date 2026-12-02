import { describe, expect, it } from "vitest";
import { AVIS_MEDECIN, CONSEILS, RUBRIQUES_CONSEILS } from "./conseils";
import { champsDepuisIdee, IDEES, trouverIdee } from "./idees";
import { SITES_AUTORISES, SOURCES } from "./sources";

/** Mots que l'app ne doit jamais afficher (règle du projet, décision 37). */
const INTERDITS = /\b(État|Etat|gouvernement|ministère|beta\.gouv|gouv\.fr)\b/i;
/** Ni médicament, ni dose, ni obligation. */
const MEDICAL = /(\d+\s*(mg|g|ml|comprimé|gélule)\b|paracétamol|ibuprofène|anti-inflammatoire|médicament à prendre|vous devez|tu dois|il faut prendre)/i;

const textes = [
  ...IDEES.flatMap((i) => [i.nom, i.pourquoi, i.prudence ?? ""]),
  ...CONSEILS.flatMap((c) => [c.q, ...c.r]),
  ...Object.values(SOURCES).flatMap((s) => [s.organisme, s.titre]),
];

describe("sources des idées et des conseils", () => {
  it("chaque source est une page https d'un site autorisé, relue à une date donnée", () => {
    for (const s of Object.values(SOURCES)) {
      const url = new URL(s.url);
      expect(url.protocol).toBe("https:");
      expect(SITES_AUTORISES).toContain(url.hostname);
      expect(s.verifieLe).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it("aucun texte ne parle de l'État, d'un médicament, d'une dose ou d'une obligation", () => {
    for (const t of textes) {
      expect(t).not.toMatch(INTERDITS);
      expect(t).not.toMatch(MEDICAL);
    }
  });
});

describe("idées de rappels", () => {
  it("ont des identifiants uniques et des réglages valides", () => {
    expect(new Set(IDEES.map((i) => i.id)).size).toBe(IDEES.length);
    for (const i of IDEES) {
      if (i.reglage.mode === "heure_fixe") {
        expect(i.reglage.heures).toEqual([...new Set(i.reglage.heures)].sort());
        for (const h of i.reglage.heures) expect(h).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
      } else expect(i.reglage.toutesLesH).toBeGreaterThan(0);
    }
  });

  it("l'eau ne donne aucune quantité, et le médecin passe avant", () => {
    const eau = trouverIdee("eau")!;
    expect(`${eau.nom} ${eau.pourquoi}`).not.toMatch(/litre|\d/i);
    expect(eau.prudence).toMatch(/médecin/);
  });

  it("remplit un rappel libre sans rien d'autre que le nom, le rythme et l'idée d'origine", () => {
    expect(champsDepuisIdee(trouverIdee("se-lever")!)).toEqual({
      nom: "Me lever et marcher un peu",
      ideeId: "se-lever",
      modeNotification: "quand_possible",
      heuresFixes: [],
      intervalleMinH: 2,
    });
    const eau = champsDepuisIdee(trouverIdee("eau")!);
    expect(eau.modeNotification).toBe("heure_fixe");
    expect(eau.heuresFixes).toEqual(["10:00", "12:00", "15:00", "17:00"]);
    eau.heuresFixes.push("20:00");
    expect(trouverIdee("eau")!.reglage).toEqual({ mode: "heure_fixe", heures: ["10:00", "12:00", "15:00", "17:00"] });
  });

  it("une idée inconnue (venue d'un autre téléphone plus récent) ne trouve rien", () => {
    expect(trouverIdee("inconnue")).toBeUndefined();
    expect(trouverIdee(undefined)).toBeUndefined();
  });
});

describe("conseils de Mémé", () => {
  it("chaque conseil est rangé, dit quand consulter, cite sa source en lien et finit par l'avis du médecin", () => {
    const rubriques = RUBRIQUES_CONSEILS.map((r) => r.id as string);
    expect(new Set(CONSEILS.map((c) => c.id)).size).toBe(CONSEILS.length);
    for (const c of CONSEILS) {
      expect(rubriques).toContain(c.rubrique);
      expect(c.r.join(" ")).toMatch(/consult|urgen|15/i);
      expect(c.r.at(-1)).toBe(AVIS_MEDECIN);
      expect(c.r.some((p) => p.includes(c.liens[0]!.texte))).toBe(true);
      expect(c.liens[0]!.href).toBe(c.source.url);
    }
  });
});
