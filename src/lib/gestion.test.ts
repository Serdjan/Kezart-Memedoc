import { describe, expect, it } from "vitest";
import { droitsDuTelephone, gestionDeLaFiche, mentionFiche, peutAjouterMedicament, refusMineur } from "./gestion";
import type { Pair, Profil } from "./modele";
import { nouveauProfil } from "./profils";

const T = Date.UTC(2026, 10, 29, 9);
const lien = (p: Partial<Pair>): Pair => ({ id: "l", nom: "Sarah", code: "ABCD2345", derniereSyncLe: T, envoyes: [], recus: [], ...p });
const leo = nouveauProfil({ id: "leo", prenom: "Léo", estMoi: true, age: "moins-18" }, "app", T);
const jeanne = nouveauProfil({ id: "jeanne", prenom: "Jeanne", estMoi: true, age: "75-plus" }, "app", T);
const med = { profilId: "leo", genre: "medicament" as const };

describe("un mineur", () => {
  const seul = droitsDuTelephone([leo], [], "p-leo");
  const relie = droitsDuTelephone([leo], [lien({ envoyes: ["leo"], autrePersonneId: "p-sarah" })], "p-leo");

  it("n’ajoute aucun médicament pour lui-même, relié ou non", () => {
    expect(peutAjouterMedicament(seul, "leo")).toBe(false);
    expect(peutAjouterMedicament(relie, "leo")).toBe(false);
    expect(seul.lie).toBe(false);
    expect(relie.lie).toBe(true);
  });
  it("voit ses médicaments en lecture seule, réglés par son parent", () => {
    expect(gestionDeLaFiche(relie, { ...med, ajoutePar: "p-sarah" })).toEqual({ lectureSeule: true, par: "p-sarah" });
    expect(gestionDeLaFiche(seul, med)).toEqual({ lectureSeule: true, par: null });
  });
  it("garde la main sur ses propres rappels libres, pas sur ceux de son parent", () => {
    expect(gestionDeLaFiche(relie, { profilId: "leo", genre: "libre", ajoutePar: "p-leo" }).lectureSeule).toBe(false);
    expect(gestionDeLaFiche(relie, { profilId: "leo", genre: "libre", ajoutePar: "p-sarah" })).toEqual({ lectureSeule: true, par: "p-sarah" });
  });
});

describe("un adulte suivi par un proche", () => {
  const sansGestion = droitsDuTelephone([jeanne], [lien({ envoyes: ["jeanne"], autrePersonneId: "p-paul" })], "p-jeanne");
  const gere = droitsDuTelephone([jeanne], [lien({ envoyes: ["jeanne"], autrePersonneId: "p-paul", gere: true })], "p-jeanne");
  const fichePaul = { profilId: "jeanne", genre: "medicament" as const, ajoutePar: "p-paul" };

  it("modifie tout tant qu’il ne laisse pas son proche gérer", () => {
    expect(gestionDeLaFiche(sansGestion, fichePaul).lectureSeule).toBe(false);
  });
  it("voit en lecture seule les fiches de celui qui gère, et garde les siennes", () => {
    expect(gestionDeLaFiche(gere, fichePaul)).toEqual({ lectureSeule: true, par: "p-paul" });
    expect(gestionDeLaFiche(gere, { ...fichePaul, ajoutePar: "p-jeanne" }).lectureSeule).toBe(false);
    expect(peutAjouterMedicament(gere, "jeanne")).toBe(true);
  });
  it("ne restreint rien pour les autres personnes du téléphone", () => {
    expect(gestionDeLaFiche(gere, { ...fichePaul, profilId: "maman" }).lectureSeule).toBe(false);
  });
  it("un lien qui n’envoie pas « moi » ne gère rien", () => {
    const d = droitsDuTelephone([jeanne], [lien({ envoyes: [], autrePersonneId: "p-paul", gere: true })], "p-jeanne");
    expect(gestionDeLaFiche(d, fichePaul).lectureSeule).toBe(false);
  });
});

describe("seul le téléphone d’un adulte reçoit un mineur", () => {
  const base = { locauxIds: new Set<string>(), jeSuisAdulte: true, jEnvoieMoiMineur: false, autreAdulte: true, nouveauLien: true };
  const mineur: Pick<Profil, "id" | "age" | "supprimeLe"> = { id: "leo", age: "moins-18", supprimeLe: null };

  it("le parent sans âge renseigné refuse le nouveau mineur", () => {
    expect(refusMineur({ ...base, recus: [mineur], jeSuisAdulte: false })).toBe("adulte-requis");
    expect(refusMineur({ ...base, recus: [mineur] })).toBeNull();
  });
  it("le mineur refuse un nouveau téléphone qui n’est pas celui d’un adulte", () => {
    expect(refusMineur({ ...base, recus: [], jeSuisAdulte: false, jEnvoieMoiMineur: true, autreAdulte: false })).toBe("autre-pas-adulte");
    expect(refusMineur({ ...base, recus: [], jeSuisAdulte: false, jEnvoieMoiMineur: true })).toBeNull();
  });
  it("le mineur qui reçoit sa propre fiche en retour n’est pas bloqué", () => {
    expect(refusMineur({ ...base, recus: [mineur], locauxIds: new Set(["leo"]), jeSuisAdulte: false, jEnvoieMoiMineur: true, nouveauLien: false })).toBeNull();
  });
});

describe("ce que la liste dit d’une fiche", () => {
  const noms: Record<string, string> = { "p-sarah": "Sarah", "p-jeanne": "Jeanne" };
  const nomDe = (id: string) => noms[id];
  it("« Réglé par » chez le mineur, « Ajouté par » chez le parent", () => {
    const chezLeo = droitsDuTelephone([leo], [lien({ envoyes: ["leo"], autrePersonneId: "p-sarah" })], "p-leo");
    expect(mentionFiche(chezLeo, { ...med, ajoutePar: "p-sarah" }, nomDe)).toEqual({ lectureSeule: true, texte: "Réglé par Sarah" });
    const chezSarah = droitsDuTelephone([nouveauProfil({ id: "sarah", prenom: "Sarah", estMoi: true, age: "40-59" }, "app", T)], [], "p-sarah");
    expect(mentionFiche(chezSarah, { profilId: "jeanne", genre: "libre", ajoutePar: "p-jeanne" }, nomDe)).toEqual({ lectureSeule: false, texte: "Ajouté par Jeanne" });
    expect(mentionFiche(chezSarah, { profilId: "leo", genre: "medicament", ajoutePar: "p-sarah" }, nomDe)).toEqual({ lectureSeule: false, texte: null });
  });
});
