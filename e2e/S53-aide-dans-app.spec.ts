import { expect, onglet, premierLancement, reglage, surveillerErreurs, test, type Page } from "./aide";

/** Une page d'aide ouverte dans l'app : le retour « Réglages » en haut, la barre du bas, et rien du site. */
async function dansLApp(page: Page) {
  await expect(page.getByRole("navigation", { name: "Navigation" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Réglages", exact: true }).first()).toBeVisible();
  await expect(page.getByText("Revenir à l’app")).toHaveCount(0);
  await expect(page.locator(".lp-page")).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe("/");
}

test("S53 Les pages d’aide s’ouvrent dans l’app, comme les autres pages des Réglages", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);

  // Questions fréquentes : la recherche et les réponses du site, dans l'app.
  await reglage(page, "Questions fréquentes");
  await dansLApp(page);
  await page.getByRole("searchbox", { name: "Chercher dans les questions" }).fill("oubli");
  await expect(page.locator("mark.lp-faq-trouve").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Lien vers cette question" })).toHaveCount(0);

  // Un lien d'une réponse vers une autre page d'aide reste dans l'app.
  await page.getByRole("searchbox", { name: "Chercher dans les questions" }).fill("où sont enregistrées mes données");
  await page.getByText("Où sont enregistrées mes données ?").first().click();
  await page.getByRole("link", { name: "page Confidentialité" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Confidentialité et mentions légales" })).toBeVisible();
  await dansLApp(page);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Questions fréquentes" })).toBeVisible();

  // Conseils de Mémé, base des médicaments, à propos : chacune sa page dans l'app.
  await reglage(page, "Conseils de Mémé");
  await dansLApp(page);
  await expect(page.getByRole("searchbox", { name: "Chercher dans les conseils" })).toBeVisible();
  await reglage(page, "Base des médicaments");
  await dansLApp(page);
  await page.getByRole("searchbox", { name: "Chercher un médicament" }).fill("doliprane");
  await expect(page.locator(".lp-question").first()).toBeVisible();
  await reglage(page, "À propos et crédits");
  await dansLApp(page);
  await expect(page.getByRole("heading", { level: 2, name: "Comment est née Mémédoc" })).toBeVisible();
  await page.getByRole("link", { name: "conseils de Mémé" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Conseils de Mémé" })).toBeVisible();
  await dansLApp(page);

  // Depuis les idées du quotidien aussi.
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Au quotidien" }).click();
  await page.getByRole("link", { name: "Conseils de Mémé, sans médicament" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Conseils de Mémé" })).toBeVisible();
  await dansLApp(page);
  expect(erreurs).toEqual([]);
});
