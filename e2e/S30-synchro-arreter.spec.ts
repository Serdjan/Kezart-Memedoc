import { expect, premierLancement, reglage, surveillerErreurs, test } from "./aide";

test("S30 Arrêter une synchronisation pendant l'attente de l'autre téléphone", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await reglage(page, "Un proche suit mes rappels");
  const inviter = async () => {
    await page.getByRole("button", { name: /Inviter un proche|Afficher un code/ }).click();
    await page.getByRole("button", { name: "Afficher le QR code" }).click();
  };
  await inviter();
  const attente = page.getByText(/En attente de l’autre téléphone/);
  await expect(attente).toBeVisible();
  await expect(page.getByLabel("Code à donner")).toBeVisible();
  // Le relais garde la salle ouverte : seul « Arrêter » peut fermer l'attente, et tout de suite.
  await page.getByRole("button", { name: "Arrêter" }).click();
  await expect(attente).toHaveCount(0, { timeout: 3000 });
  await expect(page.getByLabel("Code à donner")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Inviter un proche|Afficher un code/ })).toBeVisible();
  // Arrêter n'est pas un échec : aucun message d'erreur.
  await expect(page.getByText(/n’a pas répondu|a échoué|Impossible de relier/)).toHaveCount(0);
  // On peut relancer aussitôt, puis arrêter encore.
  await inviter();
  await expect(attente).toBeVisible();
  await page.getByRole("button", { name: "Arrêter" }).click();
  await expect(attente).toHaveCount(0, { timeout: 3000 });
  expect(erreurs).toEqual([]);
});
