import { ajouterMedicament, expect, onglet, premierLancement, reglage, test } from "./aide";

test("S03 Je note pour un proche : les phrases parlent du proche", async ({ page }) => {
  await premierLancement(page, { proche: "Jeanne", prenom: "Sam" });
  await expect(page.getByRole("status").first()).toContainText("les médocs de Jeanne");
  await ajouterMedicament(page, "Doliprane");
  await onglet(page, "Aujourd’hui");
  await expect(page.getByText(/possible pour Jeanne/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Pris maintenant" })).toBeVisible();
  await onglet(page, "Mes rappels");
  await expect(page.getByRole("heading", { name: "Rappels de Jeanne" })).toBeVisible();
  await reglage(page, "Personnes suivies");
  // Le proche est la personne suivie de ce téléphone.
  await expect(page.locator(".app-personnes")).toContainText("Jeanne");
});
