import { ajouterMedicament, alerte, expect, onglet, premierLancement, test } from "./aide";

test("S05 Prise trop tôt : double appui, explication, puis notée hors réglages", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Aujourd’hui");
  await page.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await page.getByRole("button", { name: /^Prochaine prise d.après/ }).click();
  await page.getByRole("button", { name: /Appuie encore/ }).click();
  await expect(alerte(page)).toContainText("ne respecte pas tes réglages");
  await page.getByRole("button", { name: /Je l.ai déjà prise/ }).click();
  await expect(page.getByText("2 / 3")).toBeVisible();
  await onglet(page, "Calendrier");
  await expect(page.getByText(/notée hors réglages/)).toBeVisible();
});

test("S05b Ne rien noter laisse le compte inchangé", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Aujourd’hui");
  await page.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await page.getByRole("button", { name: /^Prochaine prise d.après/ }).click();
  await page.getByRole("button", { name: /Appuie encore/ }).click();
  await page.getByRole("button", { name: "Ne rien noter" }).click();
  await expect(page.getByText("1 / 3")).toBeVisible();
});
