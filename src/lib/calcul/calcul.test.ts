import { describe, expect, it } from "vitest";
import {
  HEURE,
  cleJourLocal,
  cumulSubstances24h,
  debutDuJour,
  debutDuLendemain,
  depassementsActuels,
  ecartsDe,
  memePersonne,
  etatMedicament,
  heureLocale,
  horsSilence,
  instantDepuisJourEtHeure,
  instantDepuisMurale,
  estUnRepere,
  ordonnanceAuDelaDuRepere,
  PLAFONDS_REFERENCE,
  plafondsEffectifs,
  trierParProchaine,
  validerPlafond,
  verifierPrise,
  type Medicament,
  type Prise,
} from "./index";

/*
 * Les médicaments ci-dessous sont des JEUX DE TEST : les valeurs
 * (intervalles, maximums, quantités) ne sont pas des recommandations.
 */
const FUSEAU = "Europe/Paris";
const JOURNEE = { fuseau: FUSEAU, debutHeure: 0 };

/** Instant à partir d'une heure locale de Paris, ex. t("2026-11-28 08:00"). */
function t(s: string): number {
  const [date, heure] = s.split(" ");
  const [annee, mois, jour] = date!.split("-").map(Number);
  const [h, m] = heure!.split(":").map(Number);
  return instantDepuisMurale({ annee: annee!, mois: mois!, jour: jour!, heure: h!, minute: m! }, FUSEAU);
}

const lamaline: Medicament = {
  id: "lamaline",
  nom: "Lamaline",
  intervalleMinH: 6,
  maxPar24h: 3,
  statut: "actif",
  substances: [
    { substanceId: "paracetamol", quantiteMgParPrise: 300 },
    { substanceId: "opium", quantiteMgParPrise: null },
    { substanceId: "cafeine", quantiteMgParPrise: null },
  ],
};
const acupan: Medicament = {
  id: "acupan",
  nom: "Acupan",
  intervalleMinH: 6,
  maxPar24h: 6,
  statut: "actif",
  substances: [{ substanceId: "nefopam", quantiteMgParPrise: 20 }],
};
const lansoyl: Medicament = { id: "lansoyl", nom: "Lansoÿl", intervalleMinH: 0, maxPar24h: 3, statut: "actif", substances: [] };
const doliprane: Medicament = {
  id: "doliprane",
  nom: "Doliprane",
  intervalleMinH: 4,
  maxPar24h: 4,
  statut: "actif",
  substances: [{ substanceId: "paracetamol", quantiteMgParPrise: 1000 }],
};

let n = 0;
const prise = (medicamentId: string, quand: string, extra: Partial<Prise> = {}): Prise => ({
  id: `p${++n}`,
  medicamentId,
  prisA: t(quand),
  ...extra,
});

describe("première prise", () => {
  it("est possible immédiatement quand il n’y a encore aucune prise", () => {
    const e = etatMedicament(lamaline, [], t("2026-11-28 08:00"), { journee: JOURNEE });
    expect(e).toMatchObject({ derniere: null, nbAujourdhui: 0, possibleMaintenant: true, maxAtteint: false, raison: null });
    expect(e.prochaine).toBe(t("2026-11-28 08:00"));
  });

  it("ignore les prises des autres médicaments", () => {
    const e = etatMedicament(lamaline, [prise("acupan", "2026-11-28 07:00")], t("2026-11-28 08:00"), { journee: JOURNEE });
    expect(e.possibleMaintenant).toBe(true);
  });
});

describe("intervalle et prise en retard", () => {
  const prises = [prise("lamaline", "2026-11-28 08:00")];

  it("fait attendre dernière prise + intervalle", () => {
    const e = etatMedicament(lamaline, prises, t("2026-11-28 13:00"), { journee: JOURNEE });
    expect(e).toMatchObject({ possibleMaintenant: false, raison: "intervalle", nbAujourdhui: 1, maxAtteint: false });
    expect(e.prochaine).toBe(t("2026-11-28 14:00"));
  });

  it("est possible pile à l’heure", () => {
    expect(etatMedicament(lamaline, prises, t("2026-11-28 14:00"), { journee: JOURNEE }).possibleMaintenant).toBe(true);
  });

  it("reste possible quand on est en retard sur l’heure", () => {
    const e = etatMedicament(lamaline, prises, t("2026-11-28 17:30"), { journee: JOURNEE });
    expect(e.possibleMaintenant).toBe(true);
    expect(e.prochaine).toBe(t("2026-11-28 17:30"));
  });

  it("une prise en retard décale la suivante à partir de l’heure réelle", () => {
    const e = etatMedicament(lamaline, [...prises, prise("lamaline", "2026-11-28 17:30")], t("2026-11-28 18:00"), { journee: JOURNEE });
    expect(e.prochaine).toBe(t("2026-11-28 23:30"));
  });

  it("intervalle 0 : pas d’attente entre deux prises", () => {
    const e = etatMedicament(lansoyl, [prise("lansoyl", "2026-11-28 08:00")], t("2026-11-28 08:01"), { journee: JOURNEE });
    expect(e.possibleMaintenant).toBe(true);
  });
});

describe("maximum par jour, de minuit à minuit", () => {
  it("maximum atteint : on attend minuit, le jour suivant repart à zéro", () => {
    const prises = [prise("lamaline", "2026-11-28 00:00"), prise("lamaline", "2026-11-28 06:00"), prise("lamaline", "2026-11-28 12:00")];
    const e = etatMedicament(lamaline, prises, t("2026-11-28 18:30"), { journee: JOURNEE });
    expect(e).toMatchObject({ nbAujourdhui: 3, maxAtteint: true, possibleMaintenant: false, raison: "maximum" });
    expect(e.prochaine).toBe(t("2026-11-29 00:00"));
  });

  it("sans intervalle, le maximum seul bloque jusqu’à minuit", () => {
    const prises = ["08:00", "09:00", "10:00"].map((h) => prise("lansoyl", `2026-11-28 ${h}`));
    const e = etatMedicament(lansoyl, prises, t("2026-11-28 11:00"), { journee: JOURNEE });
    expect(e).toMatchObject({ maxAtteint: true, raison: "maximum" });
    expect(e.prochaine).toBe(t("2026-11-29 00:00"));
  });

  it("au-delà du maximum (prise forcée) : toujours minuit", () => {
    const prises = ["08:00", "09:00", "10:00", "11:00"].map((h) => prise("lansoyl", `2026-11-28 ${h}`));
    const e = etatMedicament(lansoyl, prises, t("2026-11-28 12:00"), { journee: JOURNEE });
    expect(e.nbAujourdhui).toBe(4);
    expect(e.prochaine).toBe(t("2026-11-29 00:00"));
  });

  it("une prise d’hier soir ne compte pas aujourd’hui (le cas de Serdjan : hier 22:18, ce soir 21:16)", () => {
    const prises = [prise("lamaline", "2026-11-29 17:35"), prise("lamaline", "2026-11-29 22:18"), prise("lamaline", "2026-11-30 21:16")];
    const e = etatMedicament(lamaline, prises, t("2026-11-30 22:17"), { journee: JOURNEE });
    expect(e).toMatchObject({ nbAujourdhui: 1, maxAtteint: false });
  });

  it("l’intervalle compte d’un jour à l’autre, minuit ne l’efface pas", () => {
    const e = etatMedicament(lamaline, [prise("lamaline", "2026-11-28 23:30")], t("2026-11-29 00:30"), { journee: JOURNEE });
    expect(e).toMatchObject({ nbAujourdhui: 0, possibleMaintenant: false, raison: "intervalle" });
    expect(e.prochaine).toBe(t("2026-11-29 05:30"));
  });

  it("l’intervalle peut être plus contraignant que le maximum (Acupan : 6 h, max 6)", () => {
    const prises = ["00:00", "06:00", "12:00", "18:00"].map((h) => prise("acupan", `2026-11-28 ${h}`));
    const e = etatMedicament(acupan, prises, t("2026-11-28 19:00"), { journee: JOURNEE });
    expect(e).toMatchObject({ nbAujourdhui: 4, maxAtteint: false, raison: "intervalle" });
    expect(e.prochaine).toBe(t("2026-11-29 00:00"));
  });

  it("vérification : une 4ᵉ prise dans la journée dépasse le maximum", () => {
    const prises = ["00:00", "06:00", "12:00"].map((h) => prise("lamaline", `2026-11-28 ${h}`));
    const p = verifierPrise({ medicamentId: "lamaline", a: t("2026-11-28 18:30") }, [lamaline], prises, [], t("2026-11-28 18:30"), JOURNEE);
    expect(p).toEqual([{ type: "maximum", nbDansLaJournee: 4, max: 3 }]);
  });
});

describe("prise notée a posteriori", () => {
  it("une prise oubliée plus ancienne ne change pas la dernière prise", () => {
    const prises = [prise("lamaline", "2026-11-28 10:00"), prise("lamaline", "2026-11-28 02:00")];
    const e = etatMedicament(lamaline, prises, t("2026-11-28 11:00"), { journee: JOURNEE });
    expect(e.derniere).toBe(t("2026-11-28 10:00"));
    expect(e.nbAujourdhui).toBe(2);
    expect(e.prochaine).toBe(t("2026-11-28 16:00"));
  });

  it("une prise oubliée trop proche d’une prise plus récente est signalée", () => {
    const prises = [prise("lamaline", "2026-11-28 10:00", { id: "recente" })];
    const p = verifierPrise({ medicamentId: "lamaline", a: t("2026-11-28 07:00") }, [lamaline], prises, [], t("2026-11-28 11:00"), JOURNEE);
    expect(p).toEqual([{ type: "intervalle", avecPriseId: "recente", ecartMs: 3 * HEURE }]);
  });

  it("une prise oubliée compatible ne soulève aucun problème", () => {
    const prises = [prise("lamaline", "2026-11-28 10:00")];
    expect(verifierPrise({ medicamentId: "lamaline", a: t("2026-11-28 04:00") }, [lamaline], prises, [], t("2026-11-28 11:00"), JOURNEE)).toEqual([]);
  });

  it("une prise oubliée compte avec les prises plus récentes de son jour", () => {
    // 3 prises le 28 à partir de 09:00 ; une prise oubliée à 02:00 le même jour en ferait 4.
    const prises = ["09:00", "15:00", "21:00"].map((h) => prise("lamaline", `2026-11-28 ${h}`));
    const p = verifierPrise({ medicamentId: "lamaline", a: t("2026-11-28 02:00") }, [lamaline], prises, [], t("2026-11-28 22:00"), JOURNEE);
    expect(p).toContainEqual({ type: "maximum", nbDansLaJournee: 4, max: 3 });
  });

  it("une prise oubliée la veille ne compte que dans la veille", () => {
    const prises = ["03:00", "09:00", "15:00"].map((h) => prise("lamaline", `2026-11-28 ${h}`));
    const p = verifierPrise({ medicamentId: "lamaline", a: t("2026-11-27 21:00") }, [lamaline], prises, [], t("2026-11-28 20:00"), JOURNEE);
    expect(p).toEqual([]);
  });

  it("une prise dans le futur est signalée", () => {
    const p = verifierPrise({ medicamentId: "lansoyl", a: t("2026-11-28 12:00") }, [lansoyl], [], [], t("2026-11-28 11:00"), JOURNEE);
    expect(p).toEqual([{ type: "futur" }]);
  });
});

describe("passage à minuit", () => {
  it("l’heure suivante tombe le lendemain", () => {
    const e = etatMedicament(lamaline, [prise("lamaline", "2026-11-28 21:00")], t("2026-11-28 23:00"), { journee: JOURNEE });
    expect(e.prochaine).toBe(t("2026-11-29 03:00"));
    expect(heureLocale(e.prochaine!, FUSEAU)).toBe("03:00");
    expect(cleJourLocal(e.prochaine!, FUSEAU)).toBe("2026-11-29");
  });

  it("les prises de la veille ne comptent pas dans le maximum du jour", () => {
    const prises = [prise("lansoyl", "2026-11-28 22:00"), prise("lansoyl", "2026-11-28 23:30"), prise("lansoyl", "2026-11-29 00:30")];
    const e = etatMedicament(lansoyl, prises, t("2026-11-29 01:00"), { journee: JOURNEE });
    expect(e).toMatchObject({ nbAujourdhui: 1, maxAtteint: false, possibleMaintenant: true });
  });

  it("l’historique se regroupe par jour local, pas par jour UTC", () => {
    // 00:30 à Paris en hiver = 23:30 UTC la veille.
    expect(cleJourLocal(t("2026-11-29 00:30"), FUSEAU)).toBe("2026-11-29");
    expect(cleJourLocal(t("2026-11-28 23:59"), FUSEAU)).toBe("2026-11-28");
  });
});

describe("changement d’heure", () => {
  it("passage à l’heure d’été : 6 h réelles après 23:00 = 06:00 (et non 05:00)", () => {
    const e = etatMedicament(lamaline, [prise("lamaline", "2027-03-27 23:00")], t("2027-03-28 01:00"), { journee: JOURNEE });
    expect(e.prochaine! - t("2027-03-27 23:00")).toBe(6 * HEURE);
    expect(heureLocale(e.prochaine!, FUSEAU)).toBe("06:00");
  });

  it("passage à l’heure d’hiver : 6 h réelles après 23:00 = 04:00", () => {
    const e = etatMedicament(lamaline, [prise("lamaline", "2027-10-30 23:00")], t("2027-10-31 00:30"), { journee: JOURNEE });
    expect(heureLocale(e.prochaine!, FUSEAU)).toBe("04:00");
  });

  it("le jour du changement d’heure (23 h), le maximum repart quand même à minuit", () => {
    const prises = ["01:00", "08:00", "20:00"].map((h) => prise("lansoyl", `2027-03-28 ${h}`));
    const e = etatMedicament(lansoyl, prises, t("2027-03-28 21:00"), { journee: JOURNEE });
    expect(e).toMatchObject({ nbAujourdhui: 3, maxAtteint: true, raison: "maximum" });
    expect(e.prochaine).toBe(t("2027-03-29 00:00"));
  });

  it("une heure saisie qui n’existe pas (02:30 au passage à l’heure d’été) est décalée à 03:30", () => {
    const a = instantDepuisJourEtHeure("2027-03-28", "02:30", FUSEAU)!;
    expect(heureLocale(a, FUSEAU)).toBe("03:30");
    expect(cleJourLocal(a, FUSEAU)).toBe("2027-03-28");
  });

  it("une heure saisie ambiguë (02:30 vue deux fois) prend la plus tardive, par prudence", () => {
    const a = instantDepuisJourEtHeure("2027-10-31", "02:30", FUSEAU)!;
    expect(heureLocale(a, FUSEAU)).toBe("02:30");
    expect(new Date(a).toISOString()).toBe("2027-10-31T01:30:00.000Z");
  });
});

describe("heure de début de la journée (décision 86)", () => {
  const CINQ_H = { fuseau: FUSEAU, debutHeure: 5 };

  it("avant 5 h, la journée est encore celle de la veille", () => {
    expect(debutDuJour(t("2026-11-29 00:03"), CINQ_H)).toBe(t("2026-11-28 05:00"));
    expect(debutDuLendemain(t("2026-11-29 00:03"), CINQ_H)).toBe(t("2026-11-29 05:00"));
  });

  it("à 5 h pile, une nouvelle journée commence", () => {
    expect(debutDuJour(t("2026-11-29 05:00"), CINQ_H)).toBe(t("2026-11-29 05:00"));
    expect(debutDuLendemain(t("2026-11-29 05:00"), CINQ_H)).toBe(t("2026-11-30 05:00"));
  });

  it("une prise de 23 h et une de 1 h comptent dans la même journée", () => {
    const prises = ["2026-11-28 17:00", "2026-11-28 23:00", "2026-11-29 01:00"].map((a) => prise("lamaline", a));
    const e = etatMedicament(lamaline, prises, t("2026-11-29 01:30"), { journee: CINQ_H });
    expect(e).toMatchObject({ nbAujourdhui: 3, maxAtteint: true });
  });

  it("maximum atteint le soir : la prise suivante attend 5 h, pas minuit", () => {
    const prises = ["2026-11-28 11:00", "2026-11-28 17:00", "2026-11-28 22:30"].map((a) => prise("lamaline", a));
    const e = etatMedicament(lamaline, prises, t("2026-11-28 23:30"), { journee: CINQ_H });
    expect(e).toMatchObject({ nbAujourdhui: 3, raison: "maximum" });
    expect(e.prochaine).toBe(t("2026-11-29 05:00"));
  });

  it("à minuit par défaut, la prise de 1 h ouvre une nouvelle journée", () => {
    const prises = ["2026-11-28 17:00", "2026-11-28 23:00", "2026-11-29 01:00"].map((a) => prise("lamaline", a));
    const e = etatMedicament(lamaline, prises, t("2026-11-29 01:30"), { journee: JOURNEE });
    expect(e).toMatchObject({ nbAujourdhui: 1, maxAtteint: false });
  });

  it("le compte repart à zéro à 5 h, l’intervalle compte toujours", () => {
    const prises = ["2026-11-28 17:00", "2026-11-28 23:00", "2026-11-29 04:30"].map((a) => prise("lamaline", a));
    const e = etatMedicament(lamaline, prises, t("2026-11-29 06:00"), { journee: CINQ_H });
    expect(e).toMatchObject({ nbAujourdhui: 0, maxAtteint: false, raison: "intervalle" });
    expect(e.prochaine).toBe(t("2026-11-29 10:30"));
  });

  it("une prise oubliée notée après coup se vérifie sur la journée où elle a eu lieu", () => {
    const prises = ["2026-11-28 08:00", "2026-11-28 16:00"].map((a) => prise("lamaline", a));
    const p = verifierPrise({ medicamentId: "lamaline", a: t("2026-11-29 02:00") }, [lamaline], prises, [], t("2026-11-29 09:00"), CINQ_H);
    expect(p).toEqual([]);
    const plus = [...prises, prise("lamaline", "2026-11-28 22:00")];
    expect(verifierPrise({ medicamentId: "lamaline", a: t("2026-11-29 04:00") }, [lamaline], plus, [], t("2026-11-29 09:00"), CINQ_H)).toEqual([
      { type: "maximum", nbDansLaJournee: 4, max: 3 },
    ]);
  });

  it("une journée qui commence à 2 h, le jour où 2 h n’existe pas, commence à 3 h", () => {
    const DEUX_H = { fuseau: FUSEAU, debutHeure: 2 };
    expect(debutDuJour(t("2027-03-28 10:00"), DEUX_H)).toBe(t("2027-03-28 03:00"));
    expect(debutDuJour(t("2027-03-28 01:30"), DEUX_H)).toBe(t("2027-03-27 02:00"));
  });
});

describe("cumul des substances sur plusieurs médicaments", () => {
  const meds = [lamaline, doliprane, acupan];
  // Plafond saisi par l’utilisateur (valeur de test, pas une recommandation).
  const plafonds = plafondsEffectifs([{ substanceId: "paracetamol", plafondMg24h: 4000 }]);

  // 3 Lamaline (900 mg) + 2 Doliprane (2 000 mg) + 1 Doliprane (1 000 mg) = 3 900 mg.
  const prises = [
    prise("lamaline", "2026-11-28 00:00"),
    prise("doliprane", "2026-11-28 02:00"),
    prise("lamaline", "2026-11-28 06:00"),
    prise("doliprane", "2026-11-28 07:00"),
    prise("doliprane", "2026-11-28 11:00"),
    prise("lamaline", "2026-11-28 12:00"),
    prise("acupan", "2026-11-28 12:00"),
  ];
  const maintenant = t("2026-11-28 16:00");

  it("additionne le paracétamol de tous les médicaments, et ignore les quantités inconnues", () => {
    const c = cumulSubstances24h(meds, prises, maintenant);
    expect(c.get("paracetamol")).toBe(3900);
    expect(c.get("nefopam")).toBe(20);
    expect(c.has("opium")).toBe(false);
  });

  it("bloque une prise qui ferait dépasser le plafond", () => {
    const p = verifierPrise({ medicamentId: "doliprane", a: maintenant }, meds, prises, plafonds, maintenant, JOURNEE);
    expect(p).toEqual([{ type: "substance", substanceId: "paracetamol", totalMg: 4900, plafondMg: 4000 }]);
  });

  it("l’état du médicament indique la substance qui bloque et jusqu’à quand", () => {
    const e = etatMedicament(doliprane, prises, maintenant, { journee: JOURNEE, tousMedicaments: meds, plafonds });
    expect(e).toMatchObject({ possibleMaintenant: false, raison: "substance", substanceBloquante: "paracetamol" });
    // Il faut libérer au moins 900 mg : sortir Lamaline 00:00 (300), Doliprane 02:00 (1 000).
    expect(e.prochaine).toBe(t("2026-11-29 02:00"));
  });

  it("une prise qui reste sous le plafond est permise", () => {
    // À 00:30, la Lamaline de 00:00 est sortie de la fenêtre : 3 600 + 300 = 3 900 mg.
    const p = verifierPrise({ medicamentId: "lamaline", a: t("2026-11-29 00:30") }, meds, prises, plafonds, t("2026-11-29 00:30"), JOURNEE);
    expect(p).toEqual([]);
  });

  it("un plafond abaissé s’applique", () => {
    const bas = [{ substanceId: "paracetamol", plafondMg24h: 3000 }];
    const p = verifierPrise({ medicamentId: "lamaline", a: t("2026-11-29 00:30") }, meds, prises, bas, t("2026-11-29 00:30"), JOURNEE);
    expect(p.some((x) => x.type === "substance")).toBe(true);
  });

  it("dose par prise supérieure au plafond : jamais possible", () => {
    const e = etatMedicament(doliprane, [], maintenant, { journee: JOURNEE, tousMedicaments: meds, plafonds: [{ substanceId: "paracetamol", plafondMg24h: 500 }] });
    expect(e).toMatchObject({ prochaine: null, possibleMaintenant: false, raison: "substance" });
  });
});

describe("suppression d’une prise", () => {
  it("une prise supprimée ne compte plus", () => {
    const prises = [prise("lamaline", "2026-11-28 08:00"), prise("lamaline", "2026-11-28 14:00", { supprimeeA: t("2026-11-28 14:01") })];
    const e = etatMedicament(lamaline, prises, t("2026-11-28 15:00"), { journee: JOURNEE });
    expect(e).toMatchObject({ derniere: t("2026-11-28 08:00"), nbAujourdhui: 1, possibleMaintenant: true });
  });

  it("supprimer une prise libère le maximum", () => {
    const base = ["00:00", "06:00", "12:00"].map((h) => prise("lamaline", `2026-11-28 ${h}`));
    expect(etatMedicament(lamaline, base, t("2026-11-28 18:30"), { journee: JOURNEE }).maxAtteint).toBe(true);
    const apres = base.map((p, i) => (i === 1 ? { ...p, supprimeeA: t("2026-11-28 18:30") } : p));
    const e = etatMedicament(lamaline, apres, t("2026-11-28 18:30"), { journee: JOURNEE });
    expect(e).toMatchObject({ nbAujourdhui: 2, maxAtteint: false, possibleMaintenant: true });
  });

  it("une prise supprimée ne compte plus dans le cumul de substance", () => {
    const prises = [prise("doliprane", "2026-11-28 08:00", { supprimeeA: t("2026-11-28 08:05") })];
    expect(cumulSubstances24h([doliprane], prises, t("2026-11-28 09:00")).get("paracetamol")).toBeUndefined();
  });
});

describe("plafonds de substances", () => {
  it("sans plafond saisi : le repère ANSM du paracétamol, 3 000 mg / 24 h sans ordonnance", () => {
    expect(plafondsEffectifs([])).toEqual([{ substanceId: "paracetamol", plafondMg24h: 3000 }]);
    expect(PLAFONDS_REFERENCE.paracetamol?.source).toMatch(/ANSM/);
  });

  it("un plafond est un repère tant que l’utilisateur n’en a pas saisi un", () => {
    expect(estUnRepere("paracetamol", [])).toBe(true);
    expect(estUnRepere("paracetamol", [{ substanceId: "paracetamol", plafondMg24h: 2000 }])).toBe(false);
    expect(estUnRepere("ibuprofene", [])).toBe(false);
  });

  it("une ordonnance au-delà du repère est signalée une seule fois, puis elle prime", () => {
    const med = { maxPar24h: 4, substances: [{ substanceId: "paracetamol", quantiteMgParPrise: 1000 }] };
    expect(ordonnanceAuDelaDuRepere(med, [])).toEqual([{ substanceId: "paracetamol", maxOrdonnanceMg: 4000, repereMg: 3000 }]);
    // Une fois confirmée, l’ordonnance devient le plafond de l’utilisateur : plus d’alerte.
    expect(ordonnanceAuDelaDuRepere(med, [{ substanceId: "paracetamol", plafondMg24h: 4000 }])).toEqual([]);
    expect(ordonnanceAuDelaDuRepere({ ...med, maxPar24h: 3 }, [])).toEqual([]);
    expect(ordonnanceAuDelaDuRepere({ ...med, maxPar24h: 0 }, [])).toEqual([]);
  });

  it("le réglage de l’utilisateur remplace la référence", () => {
    expect(plafondsEffectifs([{ substanceId: "paracetamol", plafondMg24h: 3000 }])).toEqual([{ substanceId: "paracetamol", plafondMg24h: 3000 }]);
  });

  it("abaisser est permis, monter au-dessus de la référence exige l’avertissement", () => {
    expect(validerPlafond("paracetamol", 3000).ok).toBe(true);
    expect(validerPlafond("paracetamol", 5000)).toEqual({ ok: false, raison: "au-dessus-reference", reference: 3000 });
    expect(validerPlafond("paracetamol", 5000, true).ok).toBe(true);
    expect(validerPlafond("paracetamol", 0)).toEqual({ ok: false, raison: "invalide" });
  });
});

describe("tri de l’écran principal", () => {
  it("trie par prochaine prise possible, garde les notifications en pause et masque les terminés", () => {
    const enPause = { ...lansoyl, id: "pause", nom: "En pause", statut: "pause" as const };
    const termine = { ...lansoyl, id: "fini", nom: "Fini", statut: "termine" as const };
    const prises = [prise("lamaline", "2026-11-28 08:00"), prise("acupan", "2026-11-28 10:00")];
    const r = trierParProchaine([acupan, lamaline, lansoyl, enPause, termine], prises, [], t("2026-11-28 11:00"), JOURNEE);
    expect(r.map((x) => x.medicament.id)).toEqual(["pause", "lansoyl", "lamaline", "acupan"]);
  });
});

describe("heures de silence", () => {
  const silence = { actif: true, debut: "22:00", fin: "07:00" };

  it("décale une notification de nuit à la fin du silence", () => {
    expect(horsSilence(t("2026-11-28 23:15"), silence, FUSEAU)).toBe(t("2026-11-29 07:00"));
    expect(horsSilence(t("2026-11-29 03:00"), silence, FUSEAU)).toBe(t("2026-11-29 07:00"));
  });

  it("ne touche pas une notification de jour, ni si le silence est désactivé", () => {
    expect(horsSilence(t("2026-11-28 14:00"), silence, FUSEAU)).toBe(t("2026-11-28 14:00"));
    expect(horsSilence(t("2026-11-28 23:15"), { ...silence, actif: false }, FUSEAU)).toBe(t("2026-11-28 23:15"));
  });

  it("silence qui ne traverse pas minuit", () => {
    expect(horsSilence(t("2026-11-28 13:30"), { actif: true, debut: "13:00", fin: "15:00" }, FUSEAU)).toBe(t("2026-11-28 15:00"));
  });
});

describe("possible depuis (pour la relance)", () => {
  it("donne l’heure où la prise est redevenue possible", () => {
    const e = etatMedicament(lamaline, [prise("lamaline", "2026-11-28 08:00")], t("2026-11-28 15:00"), { journee: JOURNEE });
    expect(e.possibleDepuis).toBe(t("2026-11-28 14:00"));
  });
  it("vaut null sans aucune prise, ou tant que la prise n’est pas possible", () => {
    expect(etatMedicament(lamaline, [], t("2026-11-28 15:00"), { journee: JOURNEE }).possibleDepuis).toBeNull();
    expect(etatMedicament(lamaline, [prise("lamaline", "2026-11-28 08:00")], t("2026-11-28 10:00"), { journee: JOURNEE }).possibleDepuis).toBeNull();
  });
});

describe("changer l’heure d’une prise", () => {
  it("lit un jour et une heure locaux", () => {
    expect(instantDepuisJourEtHeure("2026-11-28", "08:30", FUSEAU)).toBe(Date.UTC(2026, 10, 28, 7, 30));
    expect(instantDepuisJourEtHeure("2026-07-01", "08:30", FUSEAU)).toBe(Date.UTC(2026, 6, 1, 6, 30));
  });
  it("refuse une saisie invalide", () => {
    expect(instantDepuisJourEtHeure("2026-11-28", "25:00", FUSEAU)).toBeNull();
    expect(instantDepuisJourEtHeure("28/11/2026", "08:30", FUSEAU)).toBeNull();
  });
});

describe("plusieurs personnes sur un téléphone", () => {
  // Même médicament pour deux personnes : la fiche de Maman est une copie à son nom.
  const dolipraneMaman: Medicament = { ...doliprane, id: "doliprane-maman", profilId: "maman" };
  const meds = [doliprane, dolipraneMaman];
  // Repère de 3 000 mg pour chacune des deux personnes.
  const plafonds = plafondsEffectifs([], [undefined, "maman"]);
  const maintenant = t("2026-11-28 20:00");
  // Maman a pris 3 000 mg aujourd’hui, moi rien.
  const prises = [
    prise("doliprane-maman", "2026-11-28 08:00"),
    prise("doliprane-maman", "2026-11-28 12:00"),
    prise("doliprane-maman", "2026-11-28 16:00"),
  ];

  it("reconnaît la personne d’un médicament, l’absence valant la première personne", () => {
    expect(memePersonne(doliprane, { profilId: undefined })).toBe(true);
    expect(memePersonne(doliprane, dolipraneMaman)).toBe(false);
  });

  it("le paracétamol de Maman ne bloque pas le mien", () => {
    expect(verifierPrise({ medicamentId: "doliprane", a: maintenant }, meds, prises, plafonds, maintenant, JOURNEE)).toEqual([]);
    const e = etatMedicament(doliprane, prises, maintenant, { journee: JOURNEE, tousMedicaments: meds, plafonds });
    expect(e.possibleMaintenant).toBe(true);
  });

  it("le paracétamol de Maman bloque toujours le sien", () => {
    const p = verifierPrise({ medicamentId: "doliprane-maman", a: maintenant }, meds, prises, plafonds, maintenant, JOURNEE);
    expect(p).toContainEqual({ type: "substance", substanceId: "paracetamol", totalMg: 4000, plafondMg: 3000 });
    const e = etatMedicament(dolipraneMaman, prises, maintenant, { journee: JOURNEE, tousMedicaments: meds, plafonds });
    expect(e).toMatchObject({ possibleMaintenant: false, raison: "substance" });
  });

  it("mes prises ne comptent pas dans le cumul de Maman, ni l’inverse", () => {
    const toutes = [...prises, prise("doliprane", "2026-11-28 18:00")];
    expect(cumulSubstances24h(meds, toutes, maintenant).get("paracetamol")).toBe(1000);
    expect(cumulSubstances24h(meds, toutes, maintenant, "maman").get("paracetamol")).toBe(3000);
  });

  it("le bandeau de dépassement nomme la personne concernée", () => {
    const trop = [...prises, prise("doliprane-maman", "2026-11-28 19:00"), prise("doliprane", "2026-11-28 19:00")];
    expect(depassementsActuels(meds, trop, plafonds, maintenant)).toEqual([
      { substanceId: "paracetamol", totalMg: 4000, plafondMg: 3000, profilId: "maman" },
    ]);
  });

  it("chaque personne a ses propres plafonds, et le repère complète ceux qu’elle n’a pas réglés", () => {
    // Plafond de l’ordonnance de l’enfant (valeur de test, pas une recommandation).
    const effectifs = plafondsEffectifs([{ substanceId: "paracetamol", plafondMg24h: 1500, profilId: "maman" }], [undefined, "maman", "leo"]);
    expect(effectifs).toEqual([
      { substanceId: "paracetamol", plafondMg24h: 3000 },
      { substanceId: "paracetamol", plafondMg24h: 1500, profilId: "maman" },
      { substanceId: "paracetamol", plafondMg24h: 3000, profilId: "leo" },
    ]);
    expect(estUnRepere("paracetamol", effectifs.slice(1, 2), "maman")).toBe(false);
    expect(estUnRepere("paracetamol", effectifs.slice(1, 2))).toBe(true);
  });

  it("le plafond de Maman ne s’applique qu’à elle", () => {
    const effectifs = plafondsEffectifs([{ substanceId: "paracetamol", plafondMg24h: 2000, profilId: "maman" }], [undefined, "maman"]);
    const deux = prises.slice(0, 2);
    // Maman : 2 000 mg déjà pris, son plafond est 2 000 mg.
    expect(verifierPrise({ medicamentId: "doliprane-maman", a: maintenant }, meds, deux, effectifs, maintenant, JOURNEE)).toContainEqual(
      { type: "substance", substanceId: "paracetamol", totalMg: 3000, plafondMg: 2000 },
    );
    // Moi : rien pris, mon repère reste 3 000 mg.
    expect(verifierPrise({ medicamentId: "doliprane", a: maintenant }, meds, deux, effectifs, maintenant, JOURNEE)).toEqual([]);
  });
});

describe("écart entre deux médicaments (réglé par la personne)", () => {
  // Jeu de test : l'écart de 2 h n'est pas une recommandation.
  const aEspacer: Medicament = { ...acupan, intervalleMinH: 4, espacerDe: [{ medicamentId: "lamaline", heures: 2 }] };
  const lam: Medicament = { ...lamaline, intervalleMinH: 4 };
  const meds = [aEspacer, lam];

  it("vaut dans les deux sens, même réglé sur une seule fiche", () => {
    expect(ecartsDe(aEspacer, meds).map((e) => [e.autre.id, e.heures])).toEqual([["lamaline", 2]]);
    expect(ecartsDe(lam, meds).map((e) => [e.autre.id, e.heures])).toEqual([["acupan", 2]]);
  });

  it("réglé des deux côtés, le plus long l'emporte", () => {
    const l = { ...lam, espacerDe: [{ medicamentId: "acupan", heures: 3 }] };
    expect(ecartsDe(aEspacer, [aEspacer, l])[0]!.heures).toBe(3);
  });

  it("ignore une autre personne, un médicament arrêté et un écart illisible", () => {
    expect(ecartsDe(aEspacer, [aEspacer, { ...lam, profilId: "maman" }])).toEqual([]);
    expect(ecartsDe(aEspacer, [aEspacer, { ...lam, statut: "termine" }])).toEqual([]);
    expect(ecartsDe({ ...aEspacer, espacerDe: [{ medicamentId: "lamaline", heures: Number.NaN }] }, meds)).toEqual([]);
  });

  it("fait attendre l'autre médicament, et dit lequel", () => {
    const prises = [prise("acupan", "2026-11-28 08:00")];
    const e = etatMedicament(lam, prises, t("2026-11-28 09:00"), { journee: JOURNEE, tousMedicaments: meds });
    expect(e).toMatchObject({ possibleMaintenant: false, prochaine: t("2026-11-28 10:00"), raison: "ecart" });
    expect(e.ecartAvec).toEqual({ medicamentId: "acupan", nom: "Acupan", heures: 2 });
    expect(etatMedicament(lam, prises, t("2026-11-28 10:00"), { journee: JOURNEE, tousMedicaments: meds }).possibleMaintenant).toBe(true);
  });

  it("donne l'alternance : Acupan 8 h, Lamaline 10 h, Acupan 12 h", () => {
    const prises = [prise("acupan", "2026-11-28 08:00"), prise("lamaline", "2026-11-28 10:00")];
    const e = etatMedicament(aEspacer, prises, t("2026-11-28 10:30"), { journee: JOURNEE, tousMedicaments: meds });
    // L'intervalle d'Acupan (12 h) et l'écart avec Lamaline (12 h) tombent à la même heure : l'intervalle est cité.
    expect(e).toMatchObject({ prochaine: t("2026-11-28 12:00"), raison: "intervalle", ecartAvec: null });
  });

  it("sans écart réglé, rien ne change", () => {
    const prises = [prise("acupan", "2026-11-28 08:00")];
    expect(etatMedicament(lamaline, prises, t("2026-11-28 08:30"), { journee: JOURNEE, tousMedicaments: [acupan, lamaline] }).possibleMaintenant).toBe(true);
  });

  it("une prise trop proche, avant ou après, se signale pour la double confirmation", () => {
    const prises = [prise("acupan", "2026-11-28 08:00")];
    const avant = verifierPrise({ medicamentId: "lamaline", a: t("2026-11-28 07:00") }, meds, prises, [], t("2026-11-28 09:00"), JOURNEE);
    expect(avant).toEqual([expect.objectContaining({ type: "ecart", avecMedicamentId: "acupan", nom: "Acupan", heures: 2, ecartMs: HEURE })]);
    expect(verifierPrise({ medicamentId: "lamaline", a: t("2026-11-28 10:00") }, meds, prises, [], t("2026-11-28 10:00"), JOURNEE)).toEqual([]);
  });
});

describe("nombre d’unités par prise (décision 83)", () => {
  // Fiche de test « 1 à 2 gélules, 4 h d’écart, max 10 gélules par jour » : des valeurs de test.
  const variable: Medicament = { ...lamaline, id: "variable", intervalleMinH: 4, maxPar24h: 10, parPrise: { de: 1, a: 2 } };
  const plafonds = plafondsEffectifs([]);

  it("le maximum du jour se compte en unités : une prise de 2 en compte 2", () => {
    const prises = [prise("variable", "2026-11-28 08:00", { nombre: 2 }), prise("variable", "2026-11-28 13:00")];
    const e = etatMedicament(variable, prises, t("2026-11-28 18:00"), { journee: JOURNEE });
    expect(e.nbAujourdhui).toBe(3);
    expect(e.maxAtteint).toBe(false);
  });

  it("l’écart entre deux prises ne dépend pas du nombre pris", () => {
    const prises = [prise("variable", "2026-11-28 08:00", { nombre: 2 })];
    const e = etatMedicament(variable, prises, t("2026-11-28 10:00"), { journee: JOURNEE });
    expect(e.prochaine).toBe(t("2026-11-28 12:00"));
  });

  it("maximum atteint quand même la plus petite prise le dépasserait", () => {
    const neuf = ["00:00", "04:00", "08:00", "12:00"].map((h) => prise("variable", `2026-11-28 ${h}`, { nombre: 2 }));
    const avecUne = [...neuf, prise("variable", "2026-11-28 16:00")];
    expect(etatMedicament(variable, avecUne, t("2026-11-28 21:00"), { journee: JOURNEE }).maxAtteint).toBe(false);
    expect(etatMedicament({ ...variable, parPrise: { de: 2, a: 2 } }, avecUne, t("2026-11-28 21:00"), { journee: JOURNEE }).maxAtteint).toBe(true);
    // 9 gélules notées : 2 de plus feraient 11, au-delà du maximum de 10.
    const p = verifierPrise({ medicamentId: "variable", a: t("2026-11-28 21:00"), nombre: 2 }, [variable], avecUne, [], t("2026-11-28 21:00"), JOURNEE);
    expect(p).toEqual([{ type: "maximum", nbDansLaJournee: 11, max: 10 }]);
    expect(verifierPrise({ medicamentId: "variable", a: t("2026-11-28 21:00"), nombre: 1 }, [variable], avecUne, [], t("2026-11-28 21:00"), JOURNEE)).toEqual([]);
  });

  it("les milligrammes se multiplient par le nombre pris", () => {
    const prises = [prise("variable", "2026-11-28 08:00", { nombre: 2 }), prise("variable", "2026-11-28 13:00")];
    expect(cumulSubstances24h([variable], prises, t("2026-11-28 18:00")).get("paracetamol")).toBe(900);
    // 3 000 mg de repère : 9 gélules (2 700 mg) + 2 = 3 300 mg, au-delà ; + 1 = 3 000 mg, juste dedans.
    const neuf = [...["00:00", "04:00", "08:00", "12:00"].map((h) => prise("variable", `2026-11-28 ${h}`, { nombre: 2 })), prise("variable", "2026-11-28 16:00")];
    const deux = verifierPrise({ medicamentId: "variable", a: t("2026-11-28 21:00"), nombre: 2 }, [{ ...variable, maxPar24h: 0 }], neuf, plafonds, t("2026-11-28 21:00"), JOURNEE);
    expect(deux).toEqual([{ type: "substance", substanceId: "paracetamol", totalMg: 3300, plafondMg: 3000 }]);
    expect(verifierPrise({ medicamentId: "variable", a: t("2026-11-28 21:00"), nombre: 1 }, [{ ...variable, maxPar24h: 0 }], neuf, plafonds, t("2026-11-28 21:00"), JOURNEE)).toEqual([]);
  });
});
