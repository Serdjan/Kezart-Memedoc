import { choisirUnite, ajouterMedicament, alerte, expect, premierLancement, suivant, test, toast } from "./aide";

test("S08 Ajouter, modifier puis supprimer un médicament", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await page.getByRole("button", { name: /Lamaline/ }).click();
  await page.getByLabel("Maximum par jour").fill("4");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("button", { name: /Lamaline/ })).toContainText("1 gélule");
  await page.getByRole("button", { name: /Lamaline/ }).click();
  await expect(page.getByLabel("Maximum par jour")).toHaveValue("4");
  await page.getByRole("button", { name: "Supprimer Lamaline" }).click();
  await page.getByRole("group", { name: "Supprimer Lamaline ?" }).getByRole("button", { name: "Supprimer Lamaline" }).click();
  await expect(page.getByText("Aucun médicament pour l’instant.")).toBeVisible();
  await toast(page, "Lamaline supprimé.").getByRole("button", { name: /Annuler/ }).click();
  await expect(page.getByRole("button", { name: /Lamaline.*gélule/ })).toBeVisible();
});

test("S08b L’ajout pas à pas ne passe pas une étape sans sa réponse", async ({ page }) => {
  await premierLancement(page);
  await page.getByRole("navigation", { name: "Navigation" }).getByRole("button", { name: "Mes rappels" }).click();
  await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
  await expect(page.getByRole("progressbar", { name: "Progression de l’ajout du médicament" })).toHaveAttribute("aria-valuenow", "1");
  await suivant(page);
  await expect(alerte(page)).toHaveText("Indique le nom du médicament.");
  await page.getByLabel("Nom du médicament").fill("Lamaline");
  await suivant(page);
  // La dose : ce qu'on prend se choisit d'un toucher, jamais un nombre écrit.
  await suivant(page);
  await expect(alerte(page)).toContainText("Choisis ce que tu prends");
  await choisirUnite(page, "gélule");
  await suivant(page);
  await suivant(page);
  await expect(alerte(page)).toContainText("nombre maximum de prises");
  await page.getByLabel("Maximum par jour").fill("3");
  await suivant(page);
  // Sans intervalle saisi, le calcul 24 h ÷ 3 est proposé, jamais rempli d'office.
  await expect(page.getByText(/24\sh ÷ 3 = 8/)).toBeVisible();
  await expect(page.getByLabel(/Intervalle minimum/)).toHaveValue("");
  await suivant(page);
  await expect(alerte(page)).toContainText("intervalle minimum");
  await page.getByRole("button", { name: "Reprendre ce repère" }).click();
  await expect(page.getByLabel(/Intervalle minimum/)).toHaveValue("8");
  await page.getByRole("button", { name: "Retour" }).click();
  await expect(page.getByLabel("Maximum par jour")).toHaveValue("3");
});

test("S08c Enregistrer ou Annuler ramène en haut de la liste, la ligne en vue", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  const ligne = page.getByRole("button", { name: /^Lamaline.*Modifier$/ });
  const enBas = () => page.evaluate(() => { document.body.scrollTop = document.body.scrollHeight; return document.body.scrollTop; });
  const position = () => page.evaluate(() => document.body.scrollTop || window.scrollY);
  for (const action of ["Enregistrer", "Annuler"]) {
    await ligne.click();
    const enregistrer = page.getByRole("button", { name: "Enregistrer", exact: true });
    // Les deux actions de la fiche ne se touchent pas : 16 px au moins entre les boîtes.
    const haut = await enregistrer.boundingBox();
    const bas = await page.getByRole("button", { name: "Annuler", exact: true }).boundingBox();
    expect(bas!.y - (haut!.y + haut!.height)).toBeGreaterThanOrEqual(16);
    expect(await enBas()).toBeGreaterThan(0);
    await page.getByRole("button", { name: action, exact: true }).click();
    await expect(page.getByRole("heading", { name: "Modifier Lamaline" })).toHaveCount(0);
    await expect(ligne).toBeInViewport();
    expect(await position()).toBe(0);
  }
});
