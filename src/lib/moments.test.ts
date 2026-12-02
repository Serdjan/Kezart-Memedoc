import { describe, expect, it } from "vitest";
import { instantDepuisMurale } from "./calcul/temps";
import type { MedicamentLocal, PriseLocale } from "./modele";
import { momentsAMontrer } from "./moments";

const F = "Europe/Paris";
const t = (h: string) => {
  const [hh, mm] = h.split(":").map(Number);
  return instantDepuisMurale({ annee: 2026, mois: 11, jour: 28, heure: hh!, minute: mm! }, F);
};
const fixe = (id: string, heures: string[], x: Partial<MedicamentLocal> = {}): MedicamentLocal => ({
  id, nom: id, intervalleMinH: 0, maxPar24h: 0, statut: "actif", substances: [], modifieLe: 0, modifiePar: "a",
  formeDose: "1", consignes: "", dateFin: null, modeNotification: "heure_fixe", heuresFixes: heures, relance: false, ...x,
});
const prise = (medicamentId: string, h: string): PriseLocale => ({ id: `${medicamentId}${h}`, medicamentId, prisA: t(h), noteePar: "p", noteeLe: t(h), origine: "app", horsRegle: [] });

describe("moments partagés (plusieurs médicaments à la même heure)", () => {
  const meds = [fixe("Kardegic", ["08:00"]), fixe("Levothyrox", ["08:00", "20:00"]), fixe("Seul", ["20:00"], { modeNotification: "quand_possible" })];

  it("montre le moment autour de son heure, médicaments par ordre alphabétique", () => {
    expect(momentsAMontrer(meds, [], t("08:10"), F)).toEqual([{ heure: "08:00", a: t("08:00"), medicaments: [meds[0], meds[1]] }]);
    expect(momentsAMontrer(meds, [], t("07:00"), F)).toHaveLength(1);
  });

  it("rien hors de la fenêtre, ni pour une heure à un seul médicament", () => {
    expect(momentsAMontrer(meds, [], t("06:59"), F)).toEqual([]);
    expect(momentsAMontrer(meds, [], t("11:01"), F)).toEqual([]);
    expect(momentsAMontrer(meds, [], t("20:00"), F)).toEqual([]);
  });

  it("disparaît quand tout est noté, reste tant qu'il en manque un", () => {
    expect(momentsAMontrer(meds, [prise("Kardegic", "08:05")], t("08:10"), F)).toHaveLength(1);
    expect(momentsAMontrer(meds, [prise("Kardegic", "08:05"), prise("Levothyrox", "07:30")], t("08:10"), F)).toEqual([]);
  });

  it("ne mélange pas deux personnes ni un rappel libre", () => {
    expect(momentsAMontrer([fixe("A", ["08:00"]), fixe("B", ["08:00"], { profilId: "leo" })], [], t("08:00"), F)).toEqual([]);
    expect(momentsAMontrer([fixe("A", ["08:00"]), fixe("Eau", ["08:00"], { genre: "libre" })], [], t("08:00"), F)).toEqual([]);
  });
});
