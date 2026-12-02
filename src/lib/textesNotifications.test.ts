import { describe, expect, it } from "vitest";
import { confirmationPrise, nomsEnListe, notificationPour, texteFait, texteGenerique, texteNotification, texteRappelCycle, texteReveil, type TonNotifications } from "./textesNotifications";

describe("textes des notifications", () => {
  const tons: TonNotifications[] = ["mamie", "mamie-vous", "sobre"];
  const types = ["possible", "relance", "heure_fixe", "plus_tard"] as const;
  it("existe pour chaque ton et chaque type, avec le nom du médicament en titre", () => {
    for (const ton of tons) for (const type of types) {
      const t = texteNotification(ton, type, "Lamaline");
      expect(t.title).toBe("Lamaline");
      expect(t.body.length).toBeGreaterThan(5);
    }
  });
  it("n’incite jamais à prendre et ne parle pas de dose", () => {
    for (const ton of tons) for (const type of types) {
      const b = texteNotification(ton, type, "X").body.toLowerCase();
      expect(b).not.toMatch(/\bprends\b|\bprenez\b|\bmg\b|double|davantage|plus fort/);
    }
  });
  it("une prise possible se rapporte toujours aux réglages saisis, jamais à une permission", () => {
    for (const ton of tons) for (const type of ["possible", "plus_tard"] as const) {
      for (const proche of ["", "Jeanne"]) {
        const b = texteNotification(ton, type, "X", "", proche).body;
        expect(b).toMatch(/réglages/);
        expect(b).not.toMatch(/peux en reprendre|pouvez en reprendre|peut en reprendre/);
      }
    }
  });
  it("le vouvoiement ne tutoie pas", () => {
    for (const type of types) expect(texteNotification("mamie-vous", type, "X").body).not.toMatch(/\btu\b|\bton\b|\bta\b/i);
  });
  it("ajoute le prénom choisi, sauf en ton sobre", () => {
    expect(texteNotification("mamie", "possible", "X", "Sam").body).toBe("Coucou Sam, c’est Mémé ! D’après tes réglages, une nouvelle prise est possible si tu en as besoin.");
    expect(texteNotification("mamie", "heure_fixe", "X", "Sam").body).toBe("C’est l’heure que tu m’as demandée, Sam.");
    expect(texteNotification("mamie-vous", "possible", "X", "Sam").body).toMatch(/^Bonjour Sam, c’est Mémé/);
    expect(texteNotification("sobre", "possible", "X", "Sam").body).toBe("Nouvelle prise possible selon tes réglages.");
  });
  it("mode proche : parle du proche, sans pronom genré", () => {
    expect(texteNotification("mamie", "possible", "X", "Sam", "Jeanne").body).toBe("Coucou Sam, c’est Mémé ! D’après les réglages, une nouvelle prise est possible pour Jeanne en cas de besoin.");
    expect(texteNotification("mamie-vous", "relance", "X", "", "Jeanne").body).toBe("Je repasse vous voir : si Jeanne a pris quelque chose, pensez à le noter.");
    for (const ton of tons) for (const type of types) expect(texteNotification(ton, type, "X", "", "Jeanne").body).toContain("Jeanne");
  });
  it("rappel libre : rappelle le réglage, sans parler de prise ni de dose", () => {
    for (const ton of tons) for (const type of types) {
      for (const proche of ["", "Jeanne"]) {
        const b = texteNotification(ton, type, "Lotion", "", proche, true).body;
        expect(b).not.toMatch(/prise|reprendre|\bmg\b|besoin/i);
        if (proche) expect(b).toContain("Jeanne");
        if (ton === "mamie-vous") expect(b).not.toMatch(/\btu\b|\bton\b|\bta\b/i);
      }
    }
    expect(texteNotification("mamie", "possible", "Lotion", "Sam", "", true).body).toBe(
      "Coucou Sam, c’est Mémé ! C’est l’heure que tu as réglée pour ce rappel.",
    );
  });
});

describe("rappel de cycle", () => {
  it("ne parle jamais de règles ni de cycle, dans aucun ton", () => {
    for (const ton of ["mamie", "mamie-vous", "sobre"] as const) {
      const { title, body } = texteRappelCycle(ton, "Lou");
      expect(title).toMatch(/calendrier/i);
      expect(`${title} ${body}`).not.toMatch(/règle|cycle|menstru|ovul/i);
    }
    expect(texteRappelCycle("mamie", "Lou").body).toMatch(/^Coucou Lou, c’est Mémé/);
  });
});

describe("notification quand le téléphone suit plusieurs personnes", () => {
  const leo = { estMoi: false, prenom: "Léo" };
  const moi = { estMoi: true, prenom: "Sam" };
  const base = { ton: "mamie" as const, type: "possible" as const, nomMedicament: "Doliprane" };

  it("le titre commence par le prénom de la personne, et le texte parle d’elle", () => {
    const n = notificationPour({ ...base, profil: leo, plusieurs: true });
    expect(n.title).toBe("Léo · Doliprane");
    expect(n.body).toContain("pour Léo");
  });
  it("pour soi-même, le texte reste « tes réglages », le titre dit à qui", () => {
    const n = notificationPour({ ...base, profil: moi, plusieurs: true });
    expect(n.title).toBe("Sam · Doliprane");
    expect(n.body).toContain("tes réglages");
  });
  it("une seule personne : titre inchangé", () => {
    expect(notificationPour({ ...base, profil: moi, plusieurs: false }).title).toBe("Doliprane");
  });
  it("la confirmation dit pour qui la prise est notée", () => {
    expect(confirmationPrise(false, leo, true)).toBe("Prise notée pour Léo");
    expect(confirmationPrise(true, leo, true)).toBe("C’est noté pour Léo");
    expect(confirmationPrise(false, moi, true)).toBe("Prise notée");
    expect(confirmationPrise(false, leo, false)).toBe("Prise notée");
    expect(confirmationPrise(false, leo, true, 2)).toBe("Prises notées pour Léo");
  });
});

describe("plusieurs médicaments à la même heure", () => {
  it("les nomme dans le titre", () => {
    expect(nomsEnListe(["Levothyrox"])).toBe("Levothyrox");
    expect(nomsEnListe(["Levothyrox", "Kardegic"])).toBe("Levothyrox et Kardegic");
    expect(nomsEnListe(["A", "B", "C"])).toBe("A, B et C");
  });
});

describe("le parent est prévenu quand c’est fait (décision 79)", () => {
  it("dit seulement le fait : qui, quoi, sans bravo ni reproche", () => {
    expect(texteFait("Léa", "Exercices du talon", true)).toEqual({ title: "Léa · Exercices du talon", body: "Léa l’a fait." });
    expect(texteFait("Léa", "Doliprane", false)).toEqual({ title: "Léa · Doliprane", body: "Léa a noté une prise." });
    for (const libre of [true, false]) expect(Object.values(texteFait("Léa", "X", libre)).join(" ")).not.toMatch(/bravo|super|enfin|oubli|!/i);
  });
});

describe("le nom de l'app n'est jamais répété", () => {
  // iOS affiche déjà « Mémédoc » au-dessus du groupe et ajoute « from Mémédoc » sous le titre.
  it("aucun titre ni texte ne nomme Mémédoc, dans aucun ton", () => {
    for (const ton of ["mamie", "mamie-vous", "sobre"] as const) {
      const textes = [
        texteRappelCycle(ton, "Lou"),
        texteGenerique(ton, "Lou"),
        texteReveil(ton, "Papa"),
        texteFait("Léa", "Exercices du talon", true),
        texteFait("Léa", "Doliprane", false),
        ...(["possible", "relance", "heure_fixe", "plus_tard"] as const).flatMap((type) => [
          texteNotification(ton, type, "Acupan", "Lou"),
          texteNotification(ton, type, "Acupan", "Lou", "Léo"),
          texteNotification(ton, type, "Piqûre", "Lou", "", true),
        ]),
      ];
      for (const { title, body } of textes) expect(`${title} ${body}`).not.toMatch(/m[ée]m[ée]doc/i);
    }
  });

  it("le texte de secours suit le ton et le prénom", () => {
    expect(texteGenerique("mamie", "Shou")).toEqual({ title: "Tes rappels", body: "Coucou Shou, c’est Mémé ! Ouvre l’app pour voir tes prochains rappels." });
    expect(texteGenerique("mamie-vous").title).toBe("Vos rappels");
    expect(texteGenerique("sobre", "Shou").body).not.toMatch(/Shou|Mémé/);
  });
});
