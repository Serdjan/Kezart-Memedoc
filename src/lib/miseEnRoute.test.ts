import { describe, expect, it } from "vitest";
import { avancement, etapesMiseEnRoute, type EtatMiseEnRoute } from "./miseEnRoute";

const vide: EtatMiseEnRoute = { installee: false, nbFiches: 0, notificationsPossibles: true, notificationsActives: false };

describe("mise en route", () => {
  it("propose les trois étapes, sans la sauvegarde (restée dans Réglages), aucune faite au départ", () => {
    const e = etapesMiseEnRoute(vide);
    expect(e.map((x) => x.cle)).toEqual(["installer", "rappel", "notifications"]);
    expect(avancement(e)).toEqual({ faites: 0, total: 3, fini: false });
  });

  it("ne propose pas les notifications sans serveur de rappels", () => {
    const e = etapesMiseEnRoute({ ...vide, notificationsPossibles: false });
    expect(e.map((x) => x.cle)).toEqual(["installer", "rappel"]);
  });

  it("coche chaque étape d'après l'état de l'app", () => {
    const e = etapesMiseEnRoute({ installee: true, nbFiches: 2, notificationsPossibles: true, notificationsActives: true });
    expect(e.every((x) => x.fait)).toBe(true);
    expect(avancement(e)).toEqual({ faites: 3, total: 3, fini: true });
  });

  it("ne dépend d'aucune prise : les noter ou non ne change rien", () => {
    const e = etapesMiseEnRoute({ ...vide, nbFiches: 1 });
    expect(avancement(e).faites).toBe(1);
  });

  it("un mineur relie aussi son téléphone à celui d'un parent, et ajoute ses propres rappels", () => {
    expect(etapesMiseEnRoute({ ...vide, parentRelie: false }).map((x) => x.cle)).toEqual(["installer", "parent", "rappel", "notifications"]);
    expect(etapesMiseEnRoute({ ...vide, parentRelie: true }).find((x) => x.cle === "parent")?.fait).toBe(true);
  });
});
