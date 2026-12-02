import { ajouterHeures, ajouterMedicament, alerte, etapesMedicament, expect, onglet, premierLancement, surveillerErreurs, test, toast, type Page } from "./aide";

/* Valeurs de test (intervalles, écart, maximum) : ce ne sont pas des recommandations. */

const carte = (page: Page, nom: string) => page.locator("section.app-carte").filter({ has: page.getByRole("heading", { name: nom, exact: true }) });

test("S43 Espacer deux médicaments : l’écart vaut dans les deux sens et se confirme", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await ajouterMedicament(page, "Acupan", "4", "6");
  await ajouterMedicament(page, "Lamaline", "4", "3");

  // Réglé sur la fiche de Lamaline, sans aucune valeur proposée.
  await page.getByRole("button", { name: /Lamaline/ }).click();
  await page.getByRole("button", { name: "Espacer d’un autre médicament" }).click();
  await expect(page.getByLabel(/Au moins \(heures\)/)).toHaveValue("");
  await page.getByLabel("Espacer de").selectOption({ label: "Acupan" });
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(alerte(page)).toContainText("Indique l’écart en heures");
  await page.getByLabel(/Au moins \(heures\)/).fill("2");
  await page.getByRole("button", { name: "Enregistrer" }).click();

  // La fiche d'Acupan le montre aussi.
  await page.getByRole("button", { name: /Acupan/ }).click();
  await expect(page.getByText("Déjà réglé sur la fiche de Lamaline : au moins 2 h d’écart.")).toBeVisible();
  await page.getByRole("button", { name: "Annuler" }).click();

  await onglet(page, "Aujourd’hui");
  await carte(page, "Acupan").getByRole("button", { name: "J’ai pris maintenant" }).click();
  const lamaline = carte(page, "Lamaline");
  await expect(lamaline).toContainText("(2 h après Acupan)");
  await lamaline.getByRole("button", { name: /^Prochaine prise d.après/ }).click();
  await lamaline.getByRole("button", { name: /Appuie encore/ }).click();
  await expect(lamaline.getByRole("alert")).toContainText("Moins de 2 h avant ou après une prise d’Acupan");
  await lamaline.getByRole("button", { name: /Je l.ai déjà prise/ }).click();
  await expect(lamaline.getByText("1 / 3")).toBeVisible();
  await onglet(page, "Calendrier");
  await expect(page.getByText(/notée hors réglages \(écart\)/)).toBeVisible();
  expect(erreurs).toEqual([]);
});

test("S43b Plusieurs médicaments à la même heure : « J’ai tout pris »", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  // L'heure fixe est celle du moment du test, pour que le moment s'affiche aujourd'hui.
  const maintenant = await page.evaluate(() => new Date().toTimeString().slice(0, 5));
  for (const nom of ["Kardegic", "Levothyrox"]) {
    await onglet(page, "Mes rappels");
    await page.getByRole("tab", { name: "Médicaments" }).click();
    await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
    await etapesMedicament(page, {
      nom,
      max: "1",
      intervalle: "0",
      jours: "30",
      rappel: async () => {
        await page.getByLabel(/Me prévenir/).selectOption("heure_fixe");
        await ajouterHeures(page, maintenant);
      },
    });
    await page.getByRole("checkbox", { name: /viennent de l.ordonnance/ }).check();
    await page.getByRole("button", { name: "Enregistrer" }).click();
    // L'enregistrement fini, la fiche se ferme sur la liste : on n'en part pas avant.
    await expect(page.getByRole("button", { name: new RegExp(nom) })).toBeVisible();
  }
  await onglet(page, "Aujourd’hui");
  const moment = carte(page, "Kardegic et Levothyrox");
  await expect(moment).toContainText(`Ensemble à ${maintenant}`);
  await moment.getByRole("button", { name: "J’ai tout pris" }).click();
  await expect(toast(page, "Kardegic et Levothyrox")).toBeVisible();
  await expect(moment).toHaveCount(0);
  await expect(carte(page, "Kardegic").getByText("1 / 1")).toBeVisible();
  await expect(carte(page, "Levothyrox").getByText("1 / 1")).toBeVisible();
  // « Annuler » retire les deux prises, et le moment revient.
  await toast(page, "Kardegic et Levothyrox").getByRole("button", { name: /Annuler/ }).click();
  await expect(moment).toBeVisible();
  expect(erreurs).toEqual([]);
});
