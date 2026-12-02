import { ajouterMedicament, expect, onglet, premierLancement, surveillerErreurs, test, toast } from "./aide";

test("S04 Noter une prise, la voir dans l’historique, puis l’annuler", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Aujourd’hui");
  await page.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await expect(toast(page, /Lamaline noté à/)).toBeVisible();
  await expect(page.getByText("1 / 3")).toBeVisible();
  await onglet(page, "Calendrier");
  await expect(page.locator(".app-journal li")).toHaveCount(1);
  await onglet(page, "Aujourd’hui");
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(page.getByText("Prise annulée")).toBeVisible();
  await expect(page.getByText("0 / 3")).toBeVisible();
  expect(erreurs).toEqual([]);
});
