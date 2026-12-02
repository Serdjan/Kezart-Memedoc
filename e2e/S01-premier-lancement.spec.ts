import { expect, premierLancement, surveillerErreurs, test } from "./aide";

test("S01 Premier lancement : Mémé pose ses questions, puis l’écran du jour s’ouvre", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page, { prenom: "Sam", age: "40 à 59 ans" });
  await expect(page.getByRole("status").filter({ hasText: "Coucou Sam" })).toContainText("Ici, je te rappelle tes médocs, tes gestes du quotidien, tes soins, ton cycle, et ceux de tes proches.");
  await expect(page.getByRole("button", { name: "Ajouter un médicament" })).toBeVisible();
  expect(erreurs).toEqual([]);
});

test("S01b Aller à l’essentiel demande seulement l’âge, puis les trois cartes à accepter, une à une", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /C.est parti/ }).click();
  await page.getByRole("button", { name: "Activer les notifications" }).click();
  await page.getByRole("button", { name: /Aller à l.essentiel/ }).click();
  await expect(page.getByText("Une seule question compte avant de commencer : quel âge as-tu ?")).toBeVisible();
  await expect(page.getByRole("button", { name: "Passer" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Suivant" })).toBeDisabled();
  await page.getByRole("button", { name: "40 à 59 ans" }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  await expect(page.getByRole("heading", { name: "À lire avant de commencer" })).toBeVisible();
  await expect(page.getByText(/appelez votre médecin ou le 15|appelle ton médecin ou le 15/).first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Commencer" })).toHaveCount(0);
  await page.getByRole("button", { name: /J.ai compris/ }).click();
  await page.getByRole("button", { name: /J.ai compris/ }).click();
  await page.getByRole("button", { name: /D.accord/ }).click();
  await expect(page.getByRole("button", { name: "Commencer" })).toBeDisabled();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Commencer" }).click();
  await expect(page.getByRole("heading", { name: "Aujourd’hui", level: 1 })).toBeVisible();
});
