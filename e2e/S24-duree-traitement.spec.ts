import { choisirUnite, alerte, expect, onglet, premierLancement, suivant, surveillerErreurs, test } from "./aide";

/** Ouvre l'ajout pas à pas et va jusqu'à l'étape de la durée. */
const nouveauMedicament = async (page: import("./aide").Page) => {
  await onglet(page, "Mes rappels");
  await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
  await page.getByLabel("Nom du médicament").fill("Amoxicilline");
  await suivant(page);
  await choisirUnite(page, "gélule");
  await suivant(page);
  await page.getByLabel("Maximum par jour").fill("3");
  await suivant(page);
  await page.getByLabel(/Intervalle minimum/).fill("8");
  await suivant(page);
};

test("S24 La durée du traitement est demandée, puis placée sur le calendrier", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await nouveauMedicament(page);
  await suivant(page);
  await expect(alerte(page)).toContainText("combien de jours dure le traitement");
  await page.getByLabel("Nombre de jours").fill("7");
  await expect(page.locator(".app-periode-resume")).toContainText("(7 jours)");
  await expect(page.locator(".app-calendrier .rdp-range_start")).toHaveCount(1);
  await suivant(page);
  await suivant(page);
  await page.getByRole("checkbox", { name: /viennent de l.ordonnance/ }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("button", { name: /Amoxicilline.*\(7\sjours\)/ })).toBeVisible();
  expect(erreurs).toEqual([]);
});

test("S24b Deux appuis sur le calendrier choisissent le premier et le dernier jour", async ({ page }) => {
  await premierLancement(page);
  await nouveauMedicament(page);
  // Le premier jour proposé est aujourd'hui : un jour touché après lui en ferait la fin. Le mois d'avant,
  // tout entier avant aujourd'hui, rend le scénario indépendant de la date du jour (il échouait un 1er du mois).
  await page.locator(".app-calendrier .rdp-button_previous").click();
  const jours = page.locator(".app-calendrier .rdp-day:not(.rdp-outside) button");
  await jours.nth(9).click();
  await jours.nth(13).click();
  await expect(page.locator(".app-periode-resume")).toContainText("(5 jours)");
  await expect(page.getByLabel("Nombre de jours")).toHaveValue("5");
});
