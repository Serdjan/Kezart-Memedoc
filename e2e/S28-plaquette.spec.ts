import { choisirUnite, ajouterHeures, alerte, expect, onglet, premierLancement, suivant, surveillerErreurs, test } from "./aide";

test("S28 Une pilule à heure fixe avec jours d’arrêt", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Médicaments" }).click();
  await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
  await page.getByLabel("Nom du médicament").fill("Pilule");
  await suivant(page);
  await choisirUnite(page, "comprimé");
  await suivant(page);
  await page.getByLabel("Maximum par jour").fill("1");
  await suivant(page);
  await page.getByLabel(/Intervalle minimum/).fill("0");
  await suivant(page);
  await page.getByRole("checkbox", { name: /Sans date de fin/ }).click();
  await suivant(page);
  await page.getByLabel(/Me prévenir/).selectOption("heure_fixe");
  await ajouterHeures(page, "08:00");
  await page.getByRole("checkbox", { name: /Avec des jours d.arrêt/ }).click();

  // Sans les deux nombres, l'étape ne passe pas : l'app n'en propose aucun.
  await suivant(page);
  await expect(alerte(page)).toContainText("jours de prise et de jours d’arrêt");
  await page.getByLabel("Jours de prise").fill("21");
  await page.getByLabel(/Puis jours d.arrêt/).fill("7");
  await suivant(page);
  await page.getByRole("checkbox", { name: /viennent de l.ordonnance/ }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("button", { name: /Pilule/ })).toContainText("21 jours de prise, 7 jours d’arrêt");

  await onglet(page, "Aujourd’hui");
  await expect(page.getByRole("region", { name: "Pilule" })).toContainText("Plaquette : jour 1 de prise sur 21");

  // La plaquette se relit à l'ouverture de la fiche.
  await onglet(page, "Mes rappels");
  await page.getByRole("button", { name: /Pilule/ }).click();
  await expect(page.getByLabel("Jours de prise")).toHaveValue("21");
  await expect(page.getByLabel(/Puis jours d.arrêt/)).toHaveValue("7");
  expect(erreurs).toEqual([]);
});
