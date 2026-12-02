import { expect, surveillerErreurs, test } from "./aide";

test.use({ installee: false });

test("S00 Visiteur : la page d’accueil s’affiche, son pied mène aux questions, à la confidentialité et aux mentions", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: /vous rappelle quand c’est l’heure/ })).toBeVisible();
  await expect(page.getByText(/appelez votre médecin ou le 15/)).toBeVisible();
  const pied = page.getByRole("navigation", { name: "Pages d’information" });
  await pied.getByRole("link", { name: "Questions fréquentes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Questions fréquentes" })).toBeVisible();
  await page.getByText("Mémédoc me dit-elle quelle dose prendre ?").click();
  await expect(page.getByText(/Non, jamais/)).toBeVisible();
  await page.getByRole("navigation", { name: "Pages d’information" }).getByRole("link", { name: "Confidentialité" }).click();
  await expect(page.getByText(/sur les téléphones que (tu relies|vous reliez)/).first()).toBeVisible();
  await page.getByRole("navigation", { name: "Pages d’information" }).getByRole("link", { name: /Mentions légales/ }).click();
  await expect(page.getByText("Directeur de la publication")).toBeVisible();
  await expect(page.getByText(/Mémédoc est un pense-bête/).first()).toBeVisible();
  expect(erreurs).toEqual([]);
});

test("S00b Le bouton de la page d’accueil mène à l’installation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Installer Mémédoc sur mon téléphone" }).first().click();
  await expect(page.getByRole("heading", { name: /Installe Mémédoc pour commencer/ })).toBeVisible();
});

test("S00c Le bouton clair / sombre de l’en-tête change le thème et le garde d’une page à l’autre", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Passer en mode sombre" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto("/faq");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Passer en mode clair" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});
