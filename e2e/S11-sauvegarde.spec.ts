import { ajouterMedicament, expect, onglet, premierLancement, reglage, test } from "./aide";

test("S11 Sauvegarder, tout effacer, puis restaurer", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await reglage(page, "Sauvegarde");
  await page.getByLabel(/Mot de passe de la sauvegarde/).fill("secret123");
  const telechargement = page.waitForEvent("download");
  await page.getByRole("button", { name: /Enregistrer une sauvegarde/ }).click();
  const fichier = await (await telechargement).path();
  await expect(page.getByText("Sauvegarde téléchargée.")).toBeVisible();

  await reglage(page, "Mes données");
  await page.getByRole("button", { name: "Remettre à zéro" }).click();
  await page.getByRole("button", { name: "Oui, tout supprimer" }).click();
  await expect(page.getByRole("heading", { name: "Bienvenue dans Mémédoc" })).toBeVisible();

  await premierLancement(page);
  await reglage(page, "Sauvegarde");
  await page.getByLabel(/Mot de passe de la sauvegarde/).fill("mauvais1");
  await page.getByLabel(/Choisir le fichier/).setInputFiles(fichier);
  await page.getByRole("button", { name: "Restaurer", exact: true }).click();
  await expect(page.getByText("Impossible d’ouvrir ce fichier. Vérifie le mot de passe.")).toBeVisible();
  await page.getByLabel(/Mot de passe de la sauvegarde/).fill("secret123");
  await page.getByRole("button", { name: "Restaurer", exact: true }).click();
  await expect(page.getByText(/Sauvegarde restaurée/)).toBeVisible();
  await onglet(page, "Mes rappels");
  await expect(page.getByRole("button", { name: /Lamaline/ })).toBeVisible();
});
