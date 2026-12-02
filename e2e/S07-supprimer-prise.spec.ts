import { actionPrise, ajouterMedicament, expect, onglet, premierLancement, test, toast } from "./aide";

test("S07 Supprimer une prise se fait d’un geste, et s’annule", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Aujourd’hui");
  await page.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await onglet(page, "Calendrier");
  await actionPrise(page, "Lamaline", "Supprimer la prise");
  await expect(page.getByText("Aucune prise enregistrée pour l’instant.")).toBeVisible();
  await expect(toast(page, /Prise de Lamaline à .* supprimée\./)).toBeVisible();
  await toast(page, /supprimée/).getByRole("button", { name: /Annuler/ }).click();
  await expect(page.locator(".app-journal li")).toHaveCount(1);
});
