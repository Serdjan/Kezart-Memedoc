import { ajouterMedicament, expect, onglet, premierLancement, surveillerErreurs, test, toast } from "./aide";

test("S52 Le compte du jour, le récap d’aujourd’hui et d’hier (« Dernières prises »), et le Calendrier filtré sur la fiche", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await ajouterMedicament(page, "Acupan");
  await onglet(page, "Aujourd’hui");
  for (const nom of ["Lamaline", "Acupan"]) {
    await page.locator(".app-carte").filter({ hasText: nom }).getByRole("button", { name: "J’ai pris maintenant" }).click();
    await expect(toast(page, new RegExp(`${nom} noté à`))).toBeVisible();
  }

  const lamaline = page.locator(".app-carte").filter({ has: page.getByRole("heading", { name: "Lamaline" }) });
  await expect(lamaline.getByText("1 / 3")).toBeVisible();
  await expect(lamaline.getByText("Prises aujourd’hui")).toBeVisible();

  // Le récap est replié ; ouvert, il montre l'heure d'aujourd'hui et rien hier.
  await expect(lamaline.locator(".app-recap-prises")).toBeHidden();
  await lamaline.getByText("Dernières prises").click();
  const recap = lamaline.locator(".app-recap-prises");
  await expect(recap.locator("div").filter({ hasText: "Aujourd’hui" }).locator("time")).toHaveCount(1);
  await expect(recap.locator("div").filter({ hasText: "Hier" })).toContainText("Rien de noté");

  // Le lien ouvre le Calendrier filtré sur Lamaline : la prise d'Acupan n'y est pas.
  await lamaline.getByRole("button", { name: "Tout voir dans le Calendrier" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Calendrier" })).toBeVisible();
  await expect(page.locator(".app-outils select")).toHaveValue(/.+/);
  await expect(page.locator(".app-outils select option:checked")).toHaveText("Lamaline");
  await expect(page.locator(".app-journal li")).toHaveCount(1);
  await expect(page.locator(".app-journal li")).toContainText("Lamaline");

  // Par la barre de navigation, le Calendrier revient sans filtre.
  await onglet(page, "Aujourd’hui");
  await onglet(page, "Calendrier");
  await expect(page.locator(".app-journal li")).toHaveCount(2);
  expect(erreurs).toEqual([]);
});
