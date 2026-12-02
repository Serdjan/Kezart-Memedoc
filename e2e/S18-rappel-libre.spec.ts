import { ajouterHeures, alerte, expect, ficheComplete, heuresFixes, onglet, premierLancement, suivant, surveillerErreurs, test, toast } from "./aide";

const TUTOIEMENT = /(?<!\p{L})(tu|te|ton|ta|tes|toi)(?!\p{L})|(?<!\p{L})t’/iu;

test("S18 Ajouter un rappel libre, le cocher, le modifier puis le supprimer", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Au quotidien" }).click();
  await page.getByRole("button", { name: "Ajouter un rappel", exact: true }).click();
  await ficheComplete(page);
  await page.getByLabel(/Ce que c.est/).fill("Lotion cheveux");
  await page.getByLabel(/Détails/).fill("Sur le cuir chevelu, le soir");
  await page.getByLabel("Tous les").fill("24");
  await page.getByRole("button", { name: "Enregistrer le rappel" }).click();
  await expect(page.getByRole("button", { name: /Lotion cheveux/ })).toContainText("Tous les jours, 24 h après la dernière fois");

  await onglet(page, "Aujourd’hui");
  const carte = page.getByRole("region", { name: "Lotion cheveux" });
  await expect(carte.getByText("Pas encore fait")).toBeVisible();
  await carte.getByRole("button", { name: "C’est fait" }).click();
  await expect(toast(page, /Lotion cheveux noté à/)).toBeVisible();
  await expect(carte.getByText(/Prochain rappel dans 24\sh/)).toBeVisible();
  // Fait une deuxième fois plus tôt : noté sans confirmation, l'app ne retient jamais le geste.
  await carte.getByRole("button", { name: "C’est fait" }).click();
  await expect(alerte(page)).toHaveCount(0);
  await expect(carte.locator(".app-stat b").nth(1)).toHaveText("2");
  await onglet(page, "Calendrier");
  await expect(page.locator(".app-journal li")).toHaveCount(2);

  await onglet(page, "Mes rappels");
  await page.getByRole("button", { name: /Lotion cheveux/ }).click();
  await page.getByLabel(/Me le rappeler/).selectOption("heure_fixe");
  await ajouterHeures(page, "21:00");
  await page.getByRole("button", { name: "Enregistrer le rappel" }).click();
  await expect(page.getByRole("button", { name: /Lotion cheveux/ })).toContainText("Chaque jour à 21:00");
  await page.getByRole("button", { name: /Lotion cheveux/ }).click();
  await page.getByRole("button", { name: "Supprimer Lotion cheveux" }).click();
  await page.getByRole("group", { name: /^Supprimer Lotion cheveux\s\?$/ }).getByRole("button", { name: "Supprimer Lotion cheveux" }).click();
  await expect(page.getByText("Tu n’as pas encore de rappel ici.")).toBeVisible();
  expect(erreurs).toEqual([]);
});

test("S18b Un rappel sans nom ou sans rythme est refusé", async ({ page }) => {
  await premierLancement(page);
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Au quotidien" }).click();
  await page.getByRole("button", { name: "Ajouter un rappel", exact: true }).click();
  await ficheComplete(page);
  await page.getByRole("button", { name: "Enregistrer le rappel" }).click();
  await expect(alerte(page)).toContainText("Écris ce que c’est");
  await page.getByLabel(/Ce que c.est/).fill("Piqûre");
  await page.getByRole("button", { name: "Enregistrer le rappel" }).click();
  await expect(alerte(page)).toContainText("tous les combien");
  await page.getByLabel(/Me le rappeler/).selectOption("heure_fixe");
  await page.getByRole("button", { name: "Enregistrer le rappel" }).click();
  await expect(alerte(page)).toContainText("au moins une heure");
});

test("S18c Rappel libre en vouvoiement, depuis l’écran vide", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page, { ton: "Vouvoyez-moi" });
  await page.getByRole("button", { name: "Ajouter un autre rappel" }).click();
  expect((await page.locator("main").innerText()).match(TUTOIEMENT)).toBeNull();
  await ficheComplete(page);
  await page.getByLabel(/Ce que c.est/).fill("Piqûre");
  await page.getByLabel("Tous les").fill("8");
  await page.getByRole("button", { name: "Enregistrer le rappel" }).click();
  await onglet(page, "Aujourd’hui");
  await page.getByRole("region", { name: "Piqûre" }).getByRole("button", { name: "C’est fait" }).click();
  await expect(page.getByText(/Prochain rappel dans 8\sh/)).toBeVisible();
  expect((await page.locator("main").innerText()).match(TUTOIEMENT)).toBeNull();
  expect(erreurs).toEqual([]);
});

test("S18d Un rappel du quotidien s’ajoute pas à pas avec Mémé, et l’app retient la façon choisie", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Au quotidien" }).click();
  await page.getByRole("button", { name: "Ajouter un rappel", exact: true }).click();
  await expect(page.getByRole("progressbar", { name: "Progression de l’ajout du rappel" })).toHaveAttribute("aria-valuenow", "1");
  await expect(page.getByRole("heading", { name: /^Qu’est-ce que tu ne veux plus oublier\s\?$/ })).toBeVisible();
  // Une question obligatoire ne se saute pas.
  await suivant(page);
  await expect(alerte(page)).toContainText("Écris ce que c’est");
  await page.getByLabel(/Ce que c.est/).fill("Exercices du talon");
  await suivant(page);
  await expect(page.getByRole("heading", { name: /^Quand veux-tu que je te le rappelle\s\?$/ })).toBeVisible();
  await page.getByLabel(/Me le rappeler/).selectOption("heure_fixe");
  await suivant(page);
  await expect(alerte(page)).toContainText("au moins une heure");
  await ajouterHeures(page, "18:00");
  await suivant(page);
  await expect(page.getByRole("heading", { name: /^Pendant combien de temps\s\?$/ })).toBeVisible();
  // Retour garde la réponse donnée.
  await page.getByRole("button", { name: "Retour", exact: true }).click();
  await expect(heuresFixes(page).getByRole("listitem")).toHaveText(["18:00"]);
  await suivant(page);
  await page.getByRole("checkbox", { name: /Sans date de fin/ }).check();
  await suivant(page);
  const recap = page.getByRole("list", { name: "Ce que tu as saisi" });
  await expect(recap).toContainText("Exercices du talon");
  await expect(recap).toContainText("Chaque jour à 18:00");
  await expect(recap).toContainText("Sans date de fin");
  // « Modifier » ramène à la question, puis on revient au récapitulatif.
  await page.getByRole("button", { name: /Modifier\s: Ce que c’est/ }).click();
  await page.getByRole("textbox", { name: /Ce que c.est/ }).fill("Exercices pour le talon");
  await suivant(page);
  await suivant(page);
  await suivant(page);
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByRole("button", { name: /Exercices pour le talon/ })).toContainText("Chaque jour à 18:00");

  // « Tout remplir d’un coup » est retenu, et « Remplir pas à pas » ramène Mémé.
  await page.getByRole("button", { name: "Ajouter un rappel", exact: true }).click();
  await page.getByLabel(/Ce que c.est/).fill("Pansement");
  await ficheComplete(page);
  await expect(page.getByLabel(/Ce que c.est/)).toHaveValue("Pansement");
  await page.getByRole("button", { name: "Annuler" }).click();
  await page.getByRole("button", { name: "Ajouter un rappel", exact: true }).click();
  await expect(page.getByRole("button", { name: "Enregistrer le rappel" })).toBeVisible();
  await page.getByRole("button", { name: "Remplir pas à pas" }).click();
  await expect(page.getByRole("heading", { name: /^Qu’est-ce que tu ne veux plus oublier\s\?$/ })).toBeVisible();
  expect(erreurs).toEqual([]);
});
