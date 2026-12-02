import { ajouterHeures, expect, ficheComplete, heuresFixes, onglet, premierLancement, surveillerErreurs, test } from "./aide";

test("S40 Une idée du quotidien remplit un rappel, cite sa source, puis passe dans ses rappels, en haut", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Au quotidien" }).click();
  await expect(page.getByRole("heading", { name: "Idées à ajouter" })).toBeVisible();

  const eau = page.getByRole("button", { name: /Boire un verre d’eau/ });
  await expect(eau).toContainText("Chaque jour à 10:00, 12:00, 15:00 et 17:00");
  await eau.click();
  await ficheComplete(page);

  // Le formulaire habituel, déjà rempli : rien n'est enregistré sans « Enregistrer ».
  await expect(page.getByLabel(/Ce que c.est/)).toHaveValue("Boire un verre d’eau");
  await expect(page.getByLabel(/Me le rappeler/)).toHaveValue("heure_fixe");
  await expect(heuresFixes(page).getByRole("listitem")).toHaveText(["10:00", "12:00", "15:00", "17:00"]);
  const pourquoi = page.getByRole("complementary", { name: "Pourquoi ce rappel" });
  await expect(pourquoi).toContainText("la seule boisson recommandée");
  await expect(pourquoi).toContainText("Si un médecin a limité l’eau à boire, c’est sa consigne qui compte.");
  await expect(pourquoi.getByRole("link", { name: /Source\s: Santé publique France/ })).toHaveAttribute("href", /^https:\/\/www\.mangerbouger\.fr\//);

  // La personne change les heures sans rien taper : elle retire des puces et en ajoute une.
  for (const h of ["10:00", "12:00", "15:00", "17:00"]) await page.getByRole("button", { name: `Retirer ${h}` }).click();
  await expect(heuresFixes(page)).toContainText("Aucune heure pour l’instant.");
  await ajouterHeures(page, "14:00", "09:00");
  await expect(heuresFixes(page).getByRole("listitem")).toHaveText(["09:00", "14:00"]);
  await page.getByLabel("Heure à ajouter").fill("14:00");
  await expect(heuresFixes(page).getByRole("button", { name: "Déjà ajoutée" })).toBeDisabled();
  await page.getByRole("button", { name: "Enregistrer le rappel" }).click();

  // Le rappel est en haut, sous « Tes rappels », et l'idée n'est plus proposée en dessous.
  const miens = page.getByRole("heading", { name: "Tes rappels" });
  const idees = page.getByRole("region", { name: "Idées à ajouter" });
  const rappel = page.getByRole("button", { name: /Boire un verre d’eau.*Chaque jour à 09:00 et 14:00.*Modifier/ });
  await expect(rappel).toBeVisible();
  await expect(idees.getByRole("button", { name: /Boire un verre d’eau/ })).toHaveCount(0);
  const [yMiens, yRappel, yIdees] = await Promise.all([miens, rappel, idees].map(async (l) => (await l.boundingBox())!.y));
  expect(yMiens).toBeLessThan(yRappel!);
  expect(yRappel).toBeLessThan(yIdees!);

  // Un rythme « après la dernière fois » se remplit aussi.
  await idees.getByRole("button", { name: /Me lever et marcher un peu/ }).click();
  await expect(page.getByLabel(/Me le rappeler/)).toHaveValue("quand_possible");
  await expect(page.getByLabel("Tous les")).toHaveValue("2");
  await page.getByRole("button", { name: "Annuler" }).click();
  await expect(idees.getByRole("button", { name: /Me lever et marcher un peu/ })).toHaveAccessibleName(/Ajouter$/);

  // Le rappel venu d'une idée se rouvre d'en haut, avec ses heures et sa source.
  await rappel.click();
  await expect(heuresFixes(page).getByRole("listitem")).toHaveText(["09:00", "14:00"]);
  await expect(page.getByRole("complementary", { name: "Pourquoi ce rappel" })).toBeVisible();
  expect(erreurs).toEqual([]);
});
