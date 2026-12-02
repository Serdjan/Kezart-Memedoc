import { describe, expect, it } from "vitest";
import { derniersJours, serie, tuiles, versCsv, type Stats } from "./statistiques";

const stats: Stats = {
  appareilsAvecRappels: 7,
  compteurs: [
    { jour: "2026-10-01", nom: "installation", valeur: 4 },
    { jour: "2026-11-23", nom: "actif_semaine", valeur: 9 }, // lundi
    { jour: "2026-11-22", nom: "actif_semaine", valeur: 5 }, // semaine précédente
    { jour: "2026-11-28", nom: "installation", valeur: 2 },
    { jour: "2026-11-28", nom: "actif_mois", valeur: 3 },
    { jour: "2026-11-01", nom: "actif_mois", valeur: 10 },
    { jour: "2026-11-29", nom: "actif_jour", valeur: 12 },
    { jour: "2026-11-29", nom: "desinscription", valeur: 1 },
  ],
};
const dimanche29 = new Date(2026, 10, 29, 10);

describe("statistiques", () => {
  it("calcule les tuiles", () => {
    expect(tuiles(stats, dimanche29)).toEqual({
      installations: 6,
      installations30j: 2,
      actifsAujourdhui: 12,
      actifsSemaine: 9,
      actifsMois: 13,
      appareilsAvecRappels: 7,
      desinscriptions30j: 1,
    });
  });

  it("donne une valeur par jour, 0 les jours vides", () => {
    const jours = derniersJours(dimanche29, 3);
    expect(jours).toEqual(["2026-11-27", "2026-11-28", "2026-11-29"]);
    expect(serie(stats, "installation", jours)).toEqual([0, 2, 0]);
  });

  it("exporte un CSV jour par jour", () => {
    const csv = versCsv(stats).trim().split("\n");
    expect(csv[0]).toBe("Jour;Installations;Ouvertures (appareils du jour);Premières ouvertures de la semaine;Premières ouvertures du mois;Appareils avec des rappels (maximum du jour);Désinstallations probables");
    expect(csv.at(-1)).toBe("2026-11-29;0;12;0;0;0;1");
    expect(csv).toHaveLength(1 + 6);
  });
});
