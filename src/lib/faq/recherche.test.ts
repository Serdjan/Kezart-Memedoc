import { describe, expect, it } from "vitest";
import { QUESTIONS, RUBRIQUES } from "./questions";
import { chercher, creerIndex, extrait, normaliser, surligner } from "./recherche";

const index = creerIndex(QUESTIONS);
const premiers = (texte: string, n = 3, rubrique?: string) => chercher(index, texte, rubrique).slice(0, n).map((r) => r.id);

describe("les questions", () => {
  it("ont un identifiant unique, utilisable dans une adresse", () => {
    const ids = QUESTIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it("appartiennent toutes à une rubrique, et chaque rubrique a des questions", () => {
    for (const r of RUBRIQUES) expect(QUESTIONS.some((q) => q.rubrique === r.id)).toBe(true);
  });

  it("ont un lien dont le texte figure dans la réponse", () => {
    for (const q of QUESTIONS) for (const l of q.liens ?? []) expect(q.r.join(" ")).toContain(l.texte);
  });

  it("ne donnent jamais une permission de prise", () => {
    const texte = normaliser(QUESTIONS.flatMap((q) => [q.q, ...q.r]).join(" "));
    for (const interdit of ["tu peux en reprendre", "vous pouvez en reprendre", "vous pouvez reprendre", "sans risque"]) {
      expect(texte).not.toContain(interdit);
    }
  });
});

describe("chercher", () => {
  it("ne renvoie rien pour une recherche vide", () => {
    expect(chercher(index, "   ")).toEqual([]);
  });

  it("trouve sans les accents", () => {
    expect(premiers("medicament pas dans la liste")).toContain("medicament-introuvable");
  });

  it("pardonne une faute de frappe", () => {
    expect(premiers("notifcation")).toContain("notifications-obligatoires");
  });

  it("trouve par le début d'un mot", () => {
    expect(premiers("synchro")).toContain("synchroniser");
  });

  it("comprend les mots de tous les jours", () => {
    expect(premiers("doliprane")).toContain("repere-paracetamol");
    expect(premiers("notif nuit")).toContain("heures-silence");
    expect(premiers("oublié mon médoc")).toContain("prise-oubliee");
  });

  it("place en tête la question dont le titre répond", () => {
    expect(premiers("installer iphone", 1)).toEqual(["installer-iphone"]);
    expect(premiers("cookies", 1)).toEqual(["cookies"]);
  });

  it("se contente d'un mot si tous ne se trouvent pas ensemble", () => {
    expect(chercher(index, "paracétamol zzzzqqq").length).toBeGreaterThan(0);
  });

  it("filtre par rubrique", () => {
    const ids = chercher(index, "téléphone", "donnees").map((r) => r.id);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(QUESTIONS.find((q) => q.id === id)?.rubrique).toBe("donnees");
  });

  it("ignore les petits mots", () => {
    expect(chercher(index, "le la de")).toEqual([]);
  });
});

describe("surligner", () => {
  it("marque les mots trouvés en gardant le texte intact", () => {
    const [r] = chercher(index, "paracetamol");
    const texte = "Le paracétamol, et encore du Paracétamol.";
    const morceaux = surligner(texte, r!.termes);
    expect(morceaux.map((m) => m.texte).join("")).toBe(texte);
    expect(morceaux.filter((m) => m.trouve).map((m) => m.texte)).toEqual(["paracétamol", "Paracétamol"]);
  });

  it("marque un mot trouvé par son début", () => {
    const morceaux = surligner("Synchroniser deux téléphones", ["synchro"]);
    expect(morceaux[0]).toEqual({ texte: "Synchroniser", trouve: true });
  });

  it("ne touche à rien sans terme", () => {
    expect(surligner("Bonjour", [])).toEqual([{ texte: "Bonjour", trouve: false }]);
  });
});

describe("extrait", () => {
  it("donne la phrase qui contient un mot trouvé", () => {
    expect(extrait(["Une phrase. Le Doliprane ici. Une autre."], ["doliprane"])).toBe("Le Doliprane ici.");
    expect(extrait(["Rien."], ["doliprane"])).toBeNull();
  });
});
