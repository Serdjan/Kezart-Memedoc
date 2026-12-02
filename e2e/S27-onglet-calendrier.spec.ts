import { ajouterMedicament, expect, onglet, premierLancement, surveillerErreurs, test, toucherJour } from "./aide";

test("S27 Le Calendrier marque les jours de prise ; toucher un jour ne montre que ses prises", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Aujourd’hui");
  await page.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await onglet(page, "Calendrier");
  const calendrier = page.getByRole("group", { name: "Calendrier des prises" });
  await expect(calendrier.locator(".app-jour-prise")).toHaveCount(1);
  // Règle Kézart : chaque jour est une cible d'au moins 44 px.
  const taille = await calendrier.locator(".rdp-day_button").first().boundingBox();
  expect(Math.min(taille!.width, taille!.height)).toBeGreaterThanOrEqual(44);
  const aujourdhui = await calendrier.locator(".app-jour-prise").getAttribute("data-day");
  const autre = aujourdhui!.endsWith("-15") ? aujourdhui!.replace(/-15$/, "-16") : aujourdhui!.replace(/-\d\d$/, "-15");
  await toucherJour(calendrier, autre);
  await expect(page.getByText("Aucune prise notée ce jour-là.")).toBeVisible();
  await page.getByRole("button", { name: "Voir tous les jours" }).click();
  await expect(page.locator(".app-journal li")).toHaveCount(1);
  expect(erreurs).toEqual([]);
});
