import { describe, expect, it } from "vitest";
import { fusionner, fusionnerPrises, type Copie, type MedicamentSync, type PriseSync } from "./fusion";

const med = (modifieLe: number, modifiePar: string, maxPar24h: number): MedicamentSync => ({
  id: "lamaline", nom: "Lamaline", intervalleMinH: 6, maxPar24h, statut: "actif", substances: [], modifieLe, modifiePar,
});
const prise = (id: string, prisA: number, noteePar = "patient", supprimeeA: number | null = null): PriseSync => ({
  id, medicamentId: "lamaline", prisA, noteePar, supprimeeA,
});

describe("fusion pair-à-pair", () => {
  it("réunit les prises des deux téléphones sans doublon", () => {
    const a: Copie = { medicaments: [], prises: [prise("p1", 1), prise("p2", 2)] };
    const b: Copie = { medicaments: [], prises: [prise("p2", 2), prise("p3", 3, "proche")] };
    const r = fusionner(a, b);
    expect(r.prises.map((p) => p.id)).toEqual(["p1", "p2", "p3"]);
    expect(r.prises.find((p) => p.id === "p3")!.noteePar).toBe("proche");
    expect(r.nouveautes).toEqual({ pourA: 1, pourB: 1 });
  });

  it("est symétrique et idempotente (resynchroniser ne change rien)", () => {
    const a: Copie = { medicaments: [med(10, "A", 3)], prises: [prise("p1", 1)] };
    const b: Copie = { medicaments: [med(20, "B", 2)], prises: [prise("p2", 2, "proche", 5)] };
    const ab = fusionner(a, b);
    const ba = fusionner(b, a);
    expect(ab.prises).toEqual(ba.prises);
    expect(ab.medicaments).toEqual(ba.medicaments);
    const encore = fusionner(ab, ab);
    expect(encore.nouveautes).toEqual({ pourA: 0, pourB: 0 });
  });

  it("une suppression faite d’un côté se propage et gagne", () => {
    const r = fusionnerPrises([prise("p1", 1, "patient", 50)], [prise("p1", 1)]);
    expect(r.prises[0]!.supprimeeA).toBe(50);
    const r2 = fusionnerPrises([prise("p1", 1, "patient", 50)], [prise("p1", 1, "patient", 40)]);
    expect(r2.prises[0]!.supprimeeA).toBe(40);
  });

  it("le réglage de médicament modifié le plus récemment gagne", () => {
    const r = fusionner({ medicaments: [med(10, "A", 3)], prises: [] }, { medicaments: [med(20, "B", 2)], prises: [] });
    expect(r.medicaments[0]!.maxPar24h).toBe(2);
  });

  it("deux modifications à la même milliseconde sont départagées toujours pareil", () => {
    const x = fusionner({ medicaments: [med(10, "A", 3)], prises: [] }, { medicaments: [med(10, "B", 2)], prises: [] });
    const y = fusionner({ medicaments: [med(10, "B", 2)], prises: [] }, { medicaments: [med(10, "A", 3)], prises: [] });
    expect(x.medicaments).toEqual(y.medicaments);
  });

  it("signale une prise au même identifiant mais au contenu différent", () => {
    const r = fusionnerPrises([prise("p1", 1)], [prise("p1", 999)]);
    expect(r.conflits).toEqual(["p1"]);
  });
});

describe("changer l’heure d’une prise", () => {
  it("l’ancienne prise supprimée et la nouvelle se propagent sans conflit", () => {
    const ancienne = { id: "p1", medicamentId: "m1", prisA: 1_000, noteePar: "moi", supprimeeA: null };
    // Téléphone A : l'heure a été changée (ancienne supprimée, nouvelle notée). Téléphone B : rien de neuf.
    const a = [{ ...ancienne, supprimeeA: 5_000 }, { ...ancienne, id: "p2", prisA: 2_000 }];
    const b = [ancienne];
    const r = fusionnerPrises(a, b);
    expect(r.conflits).toEqual([]);
    expect(r.prises.filter((p) => !p.supprimeeA).map((p) => [p.id, p.prisA])).toEqual([["p2", 2_000]]);
  });
});
