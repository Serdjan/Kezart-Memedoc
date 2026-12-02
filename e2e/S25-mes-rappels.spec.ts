import { accepterAvertissement, expect, onglet, premierLancement, reglage, surveillerErreurs, test, type Page } from "./aide";

/** Premier lancement en ne cochant que « Le quotidien et les soins » (les médicaments sont décochés). */
async function seulementAutres(page: Page) {
  await page.goto("/");
  await page.getByRole("button", { name: /C.est parti/ }).click();
  await page.getByRole("button", { name: "Activer les notifications" }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByRole("button", { name: /Le quotidien et les soins/ }).click();
  await page.getByRole("button", { name: /Des médicaments à prendre/ }).click();
  await expect(page.getByRole("button", { name: /Des médicaments à prendre/ })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByRole("button", { name: "18 à 39 ans" }).click();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Suivant" }).click();
}

test("S25 Sans médicaments, « Mes rappels » montre directement les autres rappels, sans sous-onglets", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await seulementAutres(page);
  await accepterAvertissement(page);
  await expect(page.getByRole("button", { name: "Ajouter un médicament" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ajouter un autre rappel" })).toBeVisible();
  await onglet(page, "Mes rappels");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Ajouter un rappel", exact: true })).toBeVisible();
  expect(erreurs).toEqual([]);
});

test("S25b Un suivi coché dans Réglages ajoute son sous-onglet ; le dernier ne peut pas être retiré", async ({ page }) => {
  await premierLancement(page, { suivis: [] });
  await onglet(page, "Mes rappels");
  await expect(page.getByRole("tab")).toHaveCount(0);
  await reglage(page, "Ce que je te rappelle");
  await expect(page.getByRole("checkbox", { name: /Des médicaments à prendre/ })).toBeDisabled();
  // Case contrôlée par les réglages enregistrés : elle se coche une fois l'écriture faite.
  await page.getByRole("checkbox", { name: /Le quotidien et les soins/ }).click();
  await expect(page.getByRole("checkbox", { name: /Le quotidien et les soins/ })).toBeChecked();
  await onglet(page, "Mes rappels");
  await expect(page.getByRole("tab", { name: "Médicaments" })).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Au quotidien" }).click();
  await expect(page.getByRole("button", { name: "Ajouter un rappel", exact: true })).toBeVisible();
});

test("S25d « Me rappeler aussi » : le quotidien s'ajoute depuis Mes rappels, le cycle n'y est jamais proposé", async ({ page }) => {
  await premierLancement(page, { suivis: [] });
  await onglet(page, "Mes rappels");
  const aussi = page.getByRole("region", { name: "Me rappeler aussi" });
  await aussi.getByRole("button", { name: /Le quotidien et les soins/ }).click();
  await expect(page.getByRole("tab", { name: "Au quotidien" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: "Ajouter un rappel" })).toBeVisible();
  // Le cycle ne se choisit qu'au premier lancement ou dans Réglages (décision 61) : plus rien à proposer ici.
  await expect(aussi).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Mes règles et mon cycle/ })).toHaveCount(0);
  await expect(page.getByRole("tab", { name: "Cycles" })).toHaveCount(0);
});
