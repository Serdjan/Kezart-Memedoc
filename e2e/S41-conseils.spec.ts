import { expect, surveillerErreurs, test } from "./aide";

test.use({ installee: false });

test("S41 Visiteur : cherche un conseil de Mémé, lit quand consulter et la source", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto("/conseils");
  await expect(page.getByRole("heading", { level: 1, name: "Conseils de Mémé" })).toBeVisible();
  const champ = page.getByRole("searchbox", { name: "Chercher dans les conseils" });

  await champ.fill("lombalgie");
  const dos = page.locator("details.lp-question").first();
  await expect(dos).toContainText("Mal de dos");
  await dos.locator("summary").click();
  await expect(dos.getByText(/avis médical urgent/)).toBeVisible();
  await expect(dos.getByRole("link", { name: /sante\.fr, «\sMal de dos/ })).toHaveAttribute("href", "https://www.sante.fr/mal-de-dos-lombalgie");
  await expect(dos.getByText(/ne remplace pas l’avis de votre médecin/)).toBeVisible();

  await champ.fill("zzqqxw");
  await expect(page.getByText("Aucun conseil ne contient ces mots", { exact: false })).toBeVisible();

  await page.getByRole("button", { name: "Effacer la recherche" }).click();
  await page.getByRole("button", { name: "Fortes chaleurs" }).click();
  await expect(page.getByText("Fortes chaleurs : comment se protéger ?")).toBeVisible();
  await expect(page.getByText("Rhume : comment se soulager sans médicament ?")).toHaveCount(0);
  expect(erreurs).toEqual([]);
});
