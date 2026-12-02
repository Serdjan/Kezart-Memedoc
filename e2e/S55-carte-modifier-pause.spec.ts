import { ajouterMedicament, expect, ficheComplete, onglet, premierLancement, surveillerErreurs, test, toast } from "./aide";

/* Valeurs de test : ce ne sont pas des recommandations. */

test("S55 Le crayon d’une carte ouvre sa fiche, la pause coupe ses notifications et se retrouve dans la fiche", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline", "4", "6");

  // Le crayon ouvre la fiche sur Aujourd'hui, et le retour y ramène.
  await onglet(page, "Aujourd’hui");
  const carte = page.getByRole("region", { name: "Lamaline" });
  await carte.getByRole("button", { name: "Modifier Lamaline" }).click();
  await expect(page).toHaveURL(/\?fiche=/);
  await expect(page.getByLabel(/Me prévenir/)).toBeVisible();
  await expect(page.getByLabel("Mettre les notifications en pause")).not.toBeChecked();
  await page.locator(".app-retour").click();
  await expect(carte).toBeVisible();

  // La pause : la carte reste, le dit, et une prise se note toujours.
  await carte.getByRole("button", { name: "Mettre en pause les notifications de Lamaline" }).click();
  await expect(toast(page, "Notifications de Lamaline en pause.")).toBeVisible();
  await expect(carte.getByText("Notifications en pause")).toBeVisible();
  await carte.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await expect(carte.getByText("1 / 6")).toBeVisible();

  // Le même réglage dans la fiche : coché, il se décoche et relance les notifications.
  await carte.getByRole("button", { name: "Modifier Lamaline" }).click();
  await page.getByLabel("Mettre les notifications en pause").uncheck();
  await page.getByLabel(/Ces valeurs viennent de l’ordonnance/).check();
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(carte.getByText("Notifications en pause")).toHaveCount(0);
  await expect(carte.getByRole("button", { name: "Mettre en pause les notifications de Lamaline" })).toBeVisible();

  // Mes rappels dit la pause sur la ligne de la fiche.
  await carte.getByRole("button", { name: "Mettre en pause les notifications de Lamaline" }).click();
  await onglet(page, "Mes rappels");
  await expect(page.getByRole("button", { name: /Lamaline/ })).toContainText("notifications en pause");
  expect(erreurs).toEqual([]);
});

test("S55b Un rappel du quotidien a aussi son crayon et sa pause", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Au quotidien" }).click();
  await page.getByRole("button", { name: "Ajouter un rappel", exact: true }).click();
  await ficheComplete(page);
  await page.getByLabel(/Ce que c.est/).fill("Lotion cheveux");
  await page.getByLabel("Tous les").fill("24");
  await page.getByRole("button", { name: "Enregistrer le rappel" }).click();
  await expect(page.getByRole("button", { name: /Lotion cheveux/ })).toBeVisible();

  await onglet(page, "Aujourd’hui");
  const carte = page.getByRole("region", { name: "Lotion cheveux" });
  await carte.getByRole("button", { name: "Mettre en pause les notifications de Lotion cheveux" }).click();
  await expect(carte.getByText("Notifications en pause")).toBeVisible();
  await carte.getByRole("button", { name: "Modifier Lotion cheveux" }).click();
  await expect(page.getByLabel("Mettre les notifications en pause")).toBeChecked();
  expect(erreurs).toEqual([]);
});
