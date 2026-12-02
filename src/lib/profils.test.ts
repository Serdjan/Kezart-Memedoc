import { describe, expect, it } from "vitest";
import type { MedicamentLocal, Profil } from "./modele";
import { adulteDuTelephone, telephoneDeMineur, consigneNotice, initiale, libellePersonne, nomPersonne, plafondsDe, profilDeLaFiche, refusAjout, lirePoids, migrerVersProfils, nomDansLesTextes, nouveauProfil, profilActif, profilsVisibles, rappelValeurAdulte } from "./profils";

const T = Date.UTC(2026, 10, 29, 8);

describe("poids", () => {
  it("lit un poids saisi avec virgule, point ou unité", () => {
    expect(lirePoids("12,5")).toEqual({ ok: true, kg: 12.5 });
    expect(lirePoids(" 70 kg ")).toEqual({ ok: true, kg: 70 });
    expect(lirePoids("3.46")).toEqual({ ok: true, kg: 3.5 });
  });
  it("vide veut dire pas de poids", () => {
    expect(lirePoids("")).toEqual({ ok: true, kg: null });
  });
  it("refuse ce qui n’est pas un poids", () => {
    expect(lirePoids("abc").ok).toBe(false);
    expect(lirePoids("0").ok).toBe(false);
    expect(lirePoids("900").ok).toBe(false);
    expect(lirePoids("-3").ok).toBe(false);
  });
});

describe("phrases de la personne", () => {
  const leo = nouveauProfil({ id: "leo", prenom: " Léo ", age: "moins-18", poidsKg: 18 }, "app", T);
  const moi = nouveauProfil({ id: "moi", prenom: "Sam", estMoi: true }, "app", T);

  it("le rappel « valeur adulte » vient de l’âge ou d’un poids sous 50 kg, jamais d’un calcul", () => {
    expect(rappelValeurAdulte(leo)).toBe(true);
    expect(rappelValeurAdulte({ age: "40-59", poidsKg: 45 })).toBe(true);
    expect(rappelValeurAdulte({ age: "40-59", poidsKg: 50 })).toBe(false);
    expect(rappelValeurAdulte(moi)).toBe(false);
  });
  it("on parle de soi sans prénom, et d’un proche par son prénom", () => {
    expect(nomDansLesTextes(moi)).toBe("");
    expect(nomDansLesTextes(leo)).toBe("Léo");
    expect(initiale(leo)).toBe("L");
  });
  it("garde la date où le poids a été noté", () => {
    expect(leo.poidsNoteLe).toBe(T);
    expect(moi.poidsNoteLe).toBeNull();
  });
});

describe("liste et personne affichée", () => {
  const moi = nouveauProfil({ id: "moi", prenom: "Sam", estMoi: true }, "app", T + 5);
  const maman = nouveauProfil({ id: "maman", prenom: "Maman" }, "app", T);
  const leo = { ...nouveauProfil({ id: "leo", prenom: "Léo" }, "app", T + 1), supprimeLe: T + 2 };
  const tous: Profil[] = [maman, leo, moi];

  it("met soi-même en premier et cache les personnes supprimées", () => {
    expect(profilsVisibles(tous).map((p) => p.id)).toEqual(["moi", "maman"]);
  });
  it("revient à la première personne si celle choisie n’existe plus", () => {
    expect(profilActif(tous, "maman")?.id).toBe("maman");
    expect(profilActif(tous, "leo")?.id).toBe("moi");
    expect(profilActif(tous, null)?.id).toBe("moi");
  });
});

describe("passage à plusieurs personnes", () => {
  const med = { id: "m1", nom: "Doliprane" } as MedicamentLocal;
  const base = { patientId: "pat", moi: { id: "moi", nom: "Sam" }, procheNom: "", age: null, appareilId: "app", plafonds: [{ substanceId: "paracetamol", plafondMg24h: 2000 }] };

  it("sur le téléphone du patient, la première personne est soi-même", () => {
    const r = migrerVersProfils(base, [med], T);
    expect(r.profil).toMatchObject({ id: "pat", prenom: "Sam", estMoi: true });
    expect(r.medicaments).toEqual([{ ...med, profilId: "pat" }]);
    expect(r.plafonds).toEqual([{ substanceId: "paracetamol", plafondMg24h: 2000, profilId: "pat" }]);
  });
  it("en mode « pour un proche », la première personne est le proche, avec son âge", () => {
    const r = migrerVersProfils({ ...base, procheNom: "Jeanne", age: "75-plus" }, [med], T);
    expect(r.profil).toMatchObject({ id: "pat", prenom: "Jeanne", estMoi: false, age: "75-plus" });
  });
  it("ne touche pas à un médicament qui a déjà sa personne", () => {
    const r = migrerVersProfils(base, [{ ...med, profilId: "leo" }], T);
    expect(r.medicaments).toEqual([]);
  });
});

describe("un enfant se suit depuis le téléphone d’un adulte", () => {
  const adulte = nouveauProfil({ id: "moi", prenom: "Sam", estMoi: true, age: "40-59" }, "app", T);
  const sansAge = nouveauProfil({ id: "moi", prenom: "Sam", estMoi: true }, "app", T);
  const ado = nouveauProfil({ id: "moi", prenom: "Lou", estMoi: true, age: "moins-18" }, "app", T);
  const enfant = { prenom: "Léo", age: "moins-18" as const };

  it("un adulte déclaré sur le téléphone peut ajouter un enfant", () => {
    expect(adulteDuTelephone([adulte])?.id).toBe("moi");
    expect(refusAjout(enfant, [adulte])).toBeNull();
  });
  it("sans adulte déclaré (âge inconnu ou mineur), pas d’enfant", () => {
    expect(refusAjout(enfant, [])).toBe("adulte-requis");
    expect(refusAjout(enfant, [sansAge])).toBe("adulte-requis");
    expect(refusAjout(enfant, [ado])).toBe("adulte-requis");
  });
  it("un adolescent suit ses propres prises, mais l’adulte qui gère un enfant ne se déclare pas mineur", () => {
    expect(refusAjout({ prenom: "Lou", estMoi: true, age: "moins-18" }, [ado])).toBeNull();
    const leo = nouveauProfil({ id: "leo", prenom: "Léo", age: "moins-18" }, "app", T);
    expect(refusAjout({ prenom: "Sam", estMoi: true, age: "moins-18" }, [{ ...adulte, age: "moins-18" }, leo])).toBe("gere-des-enfants");
  });
  it("le téléphone d’un mineur est à lui seul (décision 77)", () => {
    expect(telephoneDeMineur([ado])).toBe(true);
    expect(telephoneDeMineur([adulte])).toBe(false);
    expect(telephoneDeMineur([sansAge])).toBe(false);
    expect(telephoneDeMineur([{ ...ado, supprimeLe: T }])).toBe(false);
  });
  it("un proche adulte s’ajoute sans condition, avec un prénom", () => {
    expect(refusAjout({ prenom: "Maman", age: "75-plus" }, [])).toBeNull();
    expect(refusAjout({ prenom: "  " }, [adulte])).toBe("prenom-vide");
  });
});

describe("plafonds et fiche d’une personne", () => {
  const r = {
    patientId: "pat",
    profilActifId: "leo",
    plafonds: [
      { substanceId: "paracetamol", plafondMg24h: 2000 },
      { substanceId: "paracetamol", plafondMg24h: 900, profilId: "leo" },
    ],
  };
  it("ne donne que les plafonds de la personne", () => {
    expect(plafondsDe(r, "leo")).toEqual([{ substanceId: "paracetamol", plafondMg24h: 900 }]);
    expect(plafondsDe(r, "pat")).toEqual([{ substanceId: "paracetamol", plafondMg24h: 2000 }]);
  });
  it("une nouvelle fiche va à la personne affichée", () => {
    expect(profilDeLaFiche({}, r)).toBe("leo");
    expect(profilDeLaFiche({ profilId: "pat" }, r)).toBe("pat");
    expect(profilDeLaFiche({}, { ...r, profilActifId: null })).toBe("pat");
  });
});

describe("consigne de la notice pour un enfant", () => {
  it("rappelle le poids et demande de recopier la ligne de la notice, sans aucune dose", () => {
    const c = consigneNotice({ prenom: "Léo", age: "moins-18", poidsKg: 18, estMoi: false })!;
    expect(c).toContain("Pour Léo (18 kg)");
    expect(c).toContain("notice");
    expect(c).toContain("ne calcule aucune dose");
    expect(c).not.toMatch(/\bmg\b|mg\/kg|\d+\s*mg/);
  });
  it("sans poids noté, renvoie à sa fiche", () => {
    expect(consigneNotice({ prenom: "Léo", age: "moins-18", poidsKg: null, estMoi: false })).toContain("noter dans sa fiche");
  });
  it("rien pour un adulte de 50 kg ou plus", () => {
    expect(consigneNotice({ prenom: "Sam", age: "40-59", poidsKg: 70, estMoi: true })).toBeNull();
  });
});

describe("nom affiché d’une personne", () => {
  it("garde le prénom saisi, et marque « (moi) » la personne du téléphone", () => {
    expect(nomPersonne({ prenom: " Shoushou ", estMoi: true })).toBe("Shoushou");
    expect(libellePersonne({ prenom: "Shoushou", estMoi: true })).toBe("Shoushou (moi)");
    expect(libellePersonne({ prenom: "Papa", estMoi: false })).toBe("Papa");
  });

  it("une personne reçue sans prénom n’est jamais « Moi » sur ce téléphone", () => {
    expect(nomPersonne({ prenom: "Moi", estMoi: false })).toBe("Proche (autre téléphone)");
    expect(nomPersonne({ prenom: "", estMoi: false })).toBe("Proche (autre téléphone)");
    expect(nomDansLesTextes({ prenom: "Moi", estMoi: false })).toBe("ton proche");
    expect(initiale({ prenom: "Moi", estMoi: false })).toBe("P");
  });

  it("la personne du téléphone sans prénom reste « Moi », sans doublon", () => {
    expect(libellePersonne({ prenom: "Moi", estMoi: true })).toBe("Moi");
    expect(libellePersonne({ prenom: "", estMoi: true })).toBe("Moi");
  });
});
