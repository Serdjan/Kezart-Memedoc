import { describe, expect, it } from "vitest";
import { cyclesTermines, estimerProchaines, jourVide, reglesDepuisJours, reglesEnCours, type JourNote } from "./cycles";
import { ajouterJours } from "./periode";

/** Règles de `duree` jours à partir de chaque début donné. */
function jours(debuts: string[], duree = 5, inhabituel: string[] = []): JourNote[] {
  return debuts.flatMap((d) =>
    Array.from({ length: duree }, (_, i) => ({ ...jourVide(ajouterJours(d, i)), regles: true, cycleInhabituel: i === 0 && inhabituel.includes(d) })),
  );
}

describe("cycles", () => {
  it("regroupe les jours de règles, un jour sans règles au milieu compris", () => {
    const j = [...jours(["2026-01-01"], 2), { ...jourVide("2026-01-04"), regles: true }, { ...jourVide("2026-01-10"), regles: true }];
    const r = reglesDepuisJours(j);
    expect(r.map((x) => [x.debut, x.fin, x.duree])).toEqual([
      ["2026-01-01", "2026-01-04", 4],
      ["2026-01-10", "2026-01-10", 1],
    ]);
  });

  it("compte la longueur d’un cycle d’un début de règles au suivant", () => {
    const r = reglesDepuisJours(jours(["2026-01-01", "2026-01-29", "2026-02-28"]));
    expect(cyclesTermines(r).map((c) => c.longueur)).toEqual([28, 30]);
  });

  it("ne propose rien avant deux cycles notés", () => {
    expect(estimerProchaines(reglesDepuisJours(jours(["2026-01-01", "2026-01-29"])))).toEqual({ ok: false, cyclesNotes: 1 });
    expect(estimerProchaines([])).toEqual({ ok: false, cyclesNotes: 0 });
  });

  it("donne une fourchette du plus court au plus long cycle, qui s’élargit quand les cycles varient", () => {
    const reguliers = estimerProchaines(reglesDepuisJours(jours(["2026-01-01", "2026-01-29", "2026-02-27", "2026-03-27"])));
    expect(reguliers).toMatchObject({ ok: true, debut: "2026-04-24", fin: "2026-04-25", plusCourt: 28, plusLong: 29 });
    const irreguliers = estimerProchaines(reglesDepuisJours(jours(["2026-01-01", "2026-01-23", "2026-02-27", "2026-03-24"])));
    expect(irreguliers).toMatchObject({ ok: true, debut: "2026-04-15", fin: "2026-04-28", plusCourt: 22, plusLong: 35 });
  });

  it("élargit d’un jour de chaque côté quand tous les cycles ont la même longueur", () => {
    const e = estimerProchaines(reglesDepuisJours(jours(["2026-01-01", "2026-01-29", "2026-02-26"])));
    expect(e).toMatchObject({ ok: true, debut: "2026-03-25", fin: "2026-03-27" });
  });

  it("laisse de côté un cycle marqué inhabituel", () => {
    const e = estimerProchaines(reglesDepuisJours(jours(["2026-01-01", "2026-01-29", "2026-03-20", "2026-04-17", "2026-05-15"], 5, ["2026-01-29"])));
    expect(e).toMatchObject({ ok: true, plusCourt: 28, plusLong: 28, cycles: 3 });
  });

  it("ne garde que les six derniers cycles", () => {
    const debuts = ["2026-01-01"];
    for (let i = 0; i < 8; i++) debuts.push(ajouterJours(debuts.at(-1)!, i === 0 ? 40 : 28));
    expect(estimerProchaines(reglesDepuisJours(jours(debuts)))).toMatchObject({ ok: true, plusLong: 28, cycles: 6 });
  });

  it("dit si les règles sont en cours", () => {
    const r = reglesDepuisJours(jours(["2026-01-01"], 3));
    expect(reglesEnCours(r, "2026-01-04")?.debut).toBe("2026-01-01");
    expect(reglesEnCours(r, "2026-01-05")).toBeNull();
  });
});
