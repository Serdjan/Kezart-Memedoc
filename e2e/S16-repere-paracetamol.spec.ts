import { ajouterMedicament, ajouterSubstance, etapesMedicament, expect, onglet, premierLancement, reglage, test, type Page } from "./aide";

// Valeurs de test, pas des recommandations.

async function noterMaintenant(page: Page, nom: string) {
  await page.getByRole("region", { name: nom }).getByRole("button", { name: "J’ai pris maintenant" }).click();
}

test("S16 Sans plafond saisi, dépasser le repère ANSM demande de cocher « j'en parle à mon médecin »", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Test A", "0", "3", "1000");
  await ajouterMedicament(page, "Test B", "0", "4", "500");
  await onglet(page, "Aujourd’hui");
  for (let i = 0; i < 3; i++) await noterMaintenant(page, "Test A");
  // Le repère est atteint : la carte demande un second appui, puis explique.
  await noterMaintenant(page, "Test B");
  await page.getByRole("region", { name: "Test B" }).getByRole("button", { name: /Appuie encore/ }).click();
  const carte = page.getByRole("region", { name: "Test B" });
  await expect(carte.getByText(/repère courant, pas celui de ton ordonnance/)).toBeVisible();
  const prendre = carte.getByRole("button", { name: "Prendre quand même" });
  await expect(prendre).toBeDisabled();
  await carte.getByRole("checkbox", { name: /en parler à mon médecin/ }).check();
  await prendre.click();
  await onglet(page, "Calendrier");
  await expect(page.getByText(/notée hors réglages/).first()).toBeVisible();
});

test("S16b Une ordonnance au-delà du repère se confirme une seule fois, puis elle prime", async ({ page }) => {
  await premierLancement(page);
  await onglet(page, "Mes rappels");
  await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
  await etapesMedicament(page, { nom: "Test C", dose: "comprimé", max: "4", intervalle: "6" });
  await ajouterSubstance(page, "Paracétamol", "1000");
  await page.getByRole("checkbox", { name: /viennent de l.ordonnance/ }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("On a bien lu ton ordonnance ?")).toBeVisible();
  await page.getByRole("button", { name: "Oui, c’est bien l’ordonnance" }).click();
  await expect(page.getByRole("button", { name: /Test C/ })).toBeVisible();
  await reglage(page, "Plafonds par substance");
  await expect(page.locator(".app-plafond").first()).toContainText(/Actuel\s:\s4.000\smg/);
});
