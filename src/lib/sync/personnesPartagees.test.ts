import { describe, expect, it } from "vitest";
import type { MedicamentLocal, PriseLocale, Profil } from "../modele";
import type { Paquet } from "./appliquer";
import { filtrerPaquet, fusionnerProfils, normaliserPaquet, apresEchange, partageDuLien, personnesAEnvoyer } from "./personnesPartagees";

const profil = (id: string, modifieLe = 1, extra: Partial<Profil> = {}): Profil => ({
  id, prenom: id, estMoi: false, age: null, poidsKg: null, poidsNoteLe: null, creeLe: 1, modifieLe, modifiePar: "a", supprimeLe: null, ...extra,
});
const med = (id: string, profilId?: string) => ({ id, nom: id, profilId }) as MedicamentLocal;
const prise = (id: string, medicamentId: string) => ({ id, medicamentId, prisA: 1 }) as PriseLocale;

const paquet: Paquet = {
  medicaments: [med("doli-maman", "maman"), med("doli-leo", "leo"), med("ancien")],
  prises: [prise("p1", "doli-maman"), prise("p2", "doli-leo"), prise("p3", "ancien")],
  substances: [],
  personnes: [],
  plafonds: [{ substanceId: "paracetamol", plafondMg24h: 1500, profilId: "leo" }],
  plafondsModifiesLe: 1,
  patientId: "maman",
  profils: [profil("maman"), profil("leo")],
};

describe("synchro personne par personne", () => {
  it("n’envoie que les personnes partagées : ni les fiches, ni les prises, ni les plafonds des autres", () => {
    const f = filtrerPaquet(paquet, new Set(["maman"]));
    expect(f.medicaments.map((m) => m.id)).toEqual(["doli-maman", "ancien"]);
    expect(f.prises.map((p) => p.id)).toEqual(["p1", "p3"]);
    expect(f.plafonds).toEqual([]);
    expect(f.profils?.map((p) => p.id)).toEqual(["maman"]);
  });

  it("une fiche sans personne (ancienne version) revient au patient", () => {
    expect(normaliserPaquet(paquet).medicaments.find((m) => m.id === "ancien")?.profilId).toBe("maman");
  });

  it("la personne modifiée le plus récemment gagne, mais « moi » reste propre au téléphone", () => {
    const local = [profil("maman", 5, { estMoi: true, prenom: "Moi" })];
    const r = fusionnerProfils(local, [profil("maman", 9, { estMoi: true, prenom: "Jeanne", poidsKg: 60 })]);
    expect(r).toEqual([{ ...profil("maman", 9, { prenom: "Jeanne", poidsKg: 60 }), estMoi: true }]);
    const nouveau = fusionnerProfils([], [profil("leo", 1, { estMoi: true })]);
    expect(nouveau[0]!.estMoi).toBe(false);
  });

  it("une sauvegarde restaurée garde sa personne « moi »", () => {
    expect(fusionnerProfils([], [profil("sam", 1, { estMoi: true })], { sauvegarde: true })[0]!.estMoi).toBe(true);
  });

  it("une personne supprimée ici le reste", () => {
    const r = fusionnerProfils([profil("leo", 5, { supprimeLe: 6 })], [profil("leo", 9)]);
    expect(r[0]!.supprimeLe).toBe(6);
  });

  it("un nouveau lien n’envoie rien tant qu’on ne choisit personne", () => {
    expect(partageDuLien(undefined, "moi")).toEqual({ envoyes: [], recus: [] });
    expect(personnesAEnvoyer(partageDuLien(undefined, "moi"))).toEqual([]);
  });

  it("un ancien lien garde ce qu’il partageait", () => {
    expect(partageDuLien({}, "maman").envoyes).toEqual(["maman"]);
    expect(partageDuLien({ profilsPartages: ["maman", "leo"] }, "maman").envoyes).toEqual(["maman", "leo"]);
  });

  it("renvoie les personnes reçues, et ne compte pas comme reçues celles qu’il envoie", () => {
    const apres = apresEchange({ envoyes: ["moi"], recus: [] }, ["moi", "papa"]);
    expect(apres).toEqual({ envoyes: ["moi"], recus: ["papa"] });
    expect(personnesAEnvoyer(apres)).toEqual(["moi", "papa"]);
  });
});
