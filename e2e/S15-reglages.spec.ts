import { alerte, expect, premierLancement, reglage, test } from "./aide";

test("S15 Thème sombre, limites, confidentialité et mentions légales", async ({ page }) => {
  await premierLancement(page);
  await reglage(page, "Affichage");
  await page.getByLabel("Thème").selectOption("sombre");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await reglage(page, "Confidentialité et mentions légales");
  await page.getByText("Ce que Mémédoc garde, et où", { exact: true }).click();
  await expect(page.getByText(/sur les téléphones que (tu relies|vous reliez)/).first()).toBeVisible();
  // Le serveur STUN configuré est nommé, avec ce qu'il voit.
  await expect(page.getByText(/adresse publique à stun\.example\.org/)).toBeVisible();
  await page.getByText("Mentions légales", { exact: true }).click();
  await expect(page.getByText("Directeur de la publication")).toBeVisible();
  await expect(page.getByText("Logiciel libre sous licence AGPL-3.0.")).toBeVisible();
  // Les limites et l'urgence ont leur ligne dans le groupe Aide, et plus aucun texte en vrac sous la liste.
  await page.getByRole("button", { name: "Réglages", exact: true }).first().click();
  await expect(page.getByText(/Licence Ouverte/)).toHaveCount(0);
  await reglage(page, "Ce qu’est Mémédoc, et ses limites");
  await expect(page.getByText(/appelle ton médecin ou le 15|appelez votre médecin ou le 15/)).toBeVisible();
  await expect(page.getByText(/Mémédoc est un pense-bête/).first()).toBeVisible();
  await expect(page.getByText(/notifications sont autorisées, l’app installée et le téléphone allumé/)).toBeVisible();
});

test("S15b Un plafond au-dessus de la référence demande une confirmation", async ({ page }) => {
  await premierLancement(page);
  await reglage(page, "Plafonds par substance");
  await page.getByLabel(/Paracétamol \(mg\)/).fill("6000");
  await page.getByRole("button", { name: "Enregistrer" }).first().click();
  await expect(alerte(page)).toContainText("dépasse le repère courant");
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(alerte(page)).toHaveCount(0);
});

test("S15c Réglages : chaque ligne ouvre sa page, qui se ferme par « Réglages » ou par le geste retour", async ({ page }) => {
  await premierLancement(page);
  await reglage(page, "Mémé");
  await expect(page.getByLabel(/Comment Mémé t.appelle/)).toBeVisible();
  await page.getByRole("button", { name: "Réglages", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Réglages" })).toBeVisible();
  await reglage(page, "Notifications");
  await expect(page.getByText("Heures de silence la nuit")).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Réglages" })).toBeVisible();
  await expect(page.locator(".app-reglages-liste").getByRole("button", { name: "Questions fréquentes" })).toBeVisible();
});
