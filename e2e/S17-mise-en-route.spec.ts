import { expect, onglet, premierLancement, reglage, suivant, test } from "./aide";

test("S17 La mise en route se coche au fil des réglages, puis se range et revient depuis Réglages", async ({ page }) => {
  await premierLancement(page);
  const carte = page.getByRole("region", { name: "Ta mise en route" });
  await expect(carte).toContainText("2 sur 3");
  await carte.getByRole("button", { name: /Ajouter\s: Ajouter un premier rappel/ }).click();
  // Mémé demande d'abord ce qu'on ne veut plus oublier, puis, pour un médicament, comment l'ajouter.
  await expect(page.getByRole("heading", { name: "Ajouter un premier rappel", level: 1 })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^Qu’est-ce que tu ne veux plus oublier\s\?$/ })).toBeVisible();
  await page.getByRole("button", { name: /Un médicament/ }).click();
  await expect(page.getByRole("heading", { name: /^Comment veux-tu l’ajouter\s\?$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /Scanner la boîte/ })).toBeVisible();
  await expect(page.getByRole("button", { name: /J’ai une ordonnance/ })).toBeVisible();
  await page.getByRole("button", { name: "Retour", exact: true }).click();
  await page.getByRole("button", { name: /Un exercice, un geste du quotidien/ }).click();
  await expect(page.getByRole("heading", { name: /^Qu’est-ce que tu ne veux plus oublier\s\?$/ })).toBeVisible();
  await page.getByLabel(/Ce que c.est/).fill("Exercices du talon");
  await suivant(page);
  await page.getByLabel("Tous les").fill("24");
  await suivant(page);
  await suivant(page);
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  // Enregistrer ramène à Aujourd’hui, où le rappel a sa carte.
  await expect(page.getByRole("heading", { name: "Aujourd’hui", level: 1 })).toBeVisible();
  await expect(page.getByRole("region", { name: "Exercices du talon" })).toBeVisible();
  await expect(carte).toContainText("Tout est prêt");
  await carte.getByRole("button", { name: "Ranger la carte" }).click();
  await expect(carte).toHaveCount(0);
  await reglage(page, "Affichage");
  // La case suit la base locale : elle se coche dès que le réglage est écrit.
  const montrer = page.getByRole("checkbox", { name: /Montrer la mise en route/ });
  await expect(montrer).not.toBeChecked();
  await montrer.click();
  await expect(montrer).toBeChecked();
  await onglet(page, "Aujourd’hui");
  await expect(carte).toBeVisible();
});
