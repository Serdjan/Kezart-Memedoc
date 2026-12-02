import { choisirUnite, ajouterHeures, ajouterSubstance, expect, onglet, premierLancement, suivant, surveillerErreurs, test, toast, type Page } from "./aide";

/*
 * Décision 83 : une dose qui varie (« 1 à 2 gélules »). Valeurs de test, pas des recommandations.
 */

/** Ajoute « Lamaline, 1 à 2 gélules, 4 h d'écart, max 10 gélules », pas à pas. `rappel` règle l'étape des notifications. */
async function ajouterDoseVariable(page: Page, rappel?: () => Promise<void>) {
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Médicaments" }).click();
  await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
  await page.getByLabel("Nom du médicament").fill("Lamaline");
  await suivant(page);
  await page.getByRole("button", { name: /Ça dépend/ }).click();
  await expect(page.getByRole("group", { name: "Au moins" }).locator("output")).toHaveText("1");
  await expect(page.getByRole("group", { name: "Au plus" }).locator("output")).toHaveText("2");
  await choisirUnite(page, "gélule");
  await suivant(page);
  await expect(page.getByText(/En gélules, sur une journée/)).toBeVisible();
  await page.getByLabel("Maximum par jour").fill("10");
  await suivant(page);
  // L'écart ne change pas avec le nombre : l'aide le dit, aucun écart n'est proposé.
  await expect(page.getByText(/Le même, que tu en prennes 1 ou 2/)).toBeVisible();
  await page.getByLabel(/Intervalle minimum/).fill("4");
  await suivant(page);
  await page.getByRole("checkbox", { name: /Sans date de fin/ }).check();
  await suivant(page);
  await rappel?.();
  await suivant(page);
  await expect(page.locator(".app-recap")).toContainText("1 à 2 gélules");
  await ajouterSubstance(page, "Paracétamol", "300");
  await page.getByRole("checkbox", { name: /viennent de l.ordonnance/ }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
}

test("S54 Dose de 1 à 2 gélules : un bouton par nombre, le compte du jour en gélules, le nombre dans le Calendrier", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await ajouterDoseVariable(page);
  await expect(page.getByRole("button", { name: /^Lamaline.*1 à 2 gélules/ })).toBeVisible();

  await onglet(page, "Aujourd’hui");
  const carte = page.locator(".app-carte").filter({ has: page.getByRole("heading", { name: "Lamaline" }) });
  await expect(carte).toContainText("1 à 2 gélules · au moins 4 h d’écart · max 10 gélules par jour");
  const choix = carte.getByRole("group", { name: /J’ai pris maintenant/ });
  await expect(choix.getByRole("button")).toHaveText(["1 gélule", "2 gélules"]);
  await choix.getByRole("button", { name: "2 gélules" }).click();
  await expect(toast(page, /Lamaline noté à/)).toBeVisible();
  await expect(carte.getByText("2 / 10")).toBeVisible();
  await expect(carte.getByText("Gélules aujourd’hui")).toBeVisible();

  // Plus tôt que l'écart, une prise de 1 se note par « Autre heure ou autre nombre » avec sa double confirmation.
  await carte.getByRole("button", { name: "Autre heure ou autre nombre" }).click();
  const combien = carte.getByRole("group", { name: "Combien" });
  await expect(combien.locator("output")).toHaveText("1 gélule");
  await combien.getByRole("button", { name: "Combien : plus" }).click();
  await expect(combien.locator("output")).toHaveText("2 gélules");

  await onglet(page, "Calendrier");
  await expect(page.locator(".app-journal li").first()).toContainText("Lamaline, 2 gélules");
  expect(erreurs).toEqual([]);
});

test("S54b Dose qui varie à heures fixes : 1 gélule le matin, 2 le soir, et la carte de 20:00 propose 2", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-01T20:05:00"));
  await premierLancement(page);
  await ajouterDoseVariable(page, async () => {
    await page.getByLabel("Me prévenir").selectOption("heure_fixe");
    await ajouterHeures(page, "08:00", "20:00");
    const soir = page.getByRole("group", { name: "À 20:00" });
    await expect(soir.locator("output")).toHaveText("1 gélule");
    await soir.getByRole("button", { name: "À 20:00 : plus" }).click();
    await expect(soir.locator("output")).toHaveText("2 gélules");
  });
  await expect(page.getByRole("button", { name: /^Lamaline.*1 gélule à 08:00\s· 2 gélules à 20:00/ })).toBeVisible();

  await onglet(page, "Aujourd’hui");
  const carte = page.locator(".app-carte").filter({ has: page.getByRole("heading", { name: "Lamaline" }) });
  await carte.getByRole("button", { name: "J’ai pris 2 gélules maintenant" }).click();
  await expect(carte.getByText("2 / 10")).toBeVisible();
});
