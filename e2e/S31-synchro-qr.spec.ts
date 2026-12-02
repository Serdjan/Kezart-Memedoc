import { ajouterMedicament, expect, premierLancement, preparer, reglage, surveillerErreurs, test } from "./aide";

test("S31 Relier deux téléphones par un code : celui qui rejoint reçoit sans rien envoyer", async ({ browser, page }) => {
  test.setTimeout(120_000);
  const erreurs = surveillerErreurs(page);
  // Le téléphone qui invite : sa personne s'appelle Shoushou.
  await premierLancement(page, { prenom: "Shoushou" });
  await reglage(page, "Un proche suit mes rappels");
  await page.getByRole("button", { name: /Inviter un proche|Afficher un code/ }).click();
  await expect(page.getByLabel("Shoushou (moi)")).toBeChecked();
  await page.getByRole("button", { name: "Afficher le QR code" }).click();
  await expect(page.getByRole("img", { name: "QR code à scanner avec l’autre téléphone" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Envoyer le code" })).toBeVisible();
  const code = (await page.getByLabel("Code à donner").textContent()) ?? "";
  expect(code).toMatch(/^[0-9A-Z]{4}-[0-9A-Z]{4}$/);

  // L'autre téléphone ouvre le lien de l'invitation : Réglages, code rempli, rien à envoyer par défaut.
  const contexte = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
  const autre = await contexte.newPage();
  await preparer(autre);
  await premierLancement(autre);
  await autre.goto(`/?app#rejoindre=${code}`);
  await expect(autre.getByLabel(/code affiché sur l’autre téléphone/)).toHaveValue(code);
  await expect(autre.getByText(/Rien de coché\s: tu reçois seulement/)).toBeVisible();
  await autre.getByRole("button", { name: "Se relier" }).click();

  await expect(autre.getByText(/Ce téléphone est relié à Shoushou\. Tu as reçu\s: Shoushou\. Tu as envoyé\s: personne\./)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Ce téléphone est relié à .*Tu as reçu\s: personne\. Tu as envoyé\s: Shoushou\./)).toBeVisible({ timeout: 30_000 });
  // Chaque téléphone voit son lien, et ce qui passe dans chaque sens.
  await expect(autre.getByText("Tu reçois : Shoushou · Tu envoies : personne")).toBeVisible();
  await expect(page.getByText("Tu reçois : personne · Tu envoies : Shoushou")).toBeVisible();
  await contexte.close();
  expect(erreurs).toEqual([]);
});

test("S31b Ranger un lien dans un dossier, changer ce qu'on envoie, puis le retirer", async ({ browser, page }) => {
  test.setTimeout(120_000);
  await premierLancement(page, { prenom: "Sophie" });
  await reglage(page, "Un proche suit mes rappels");
  await page.getByRole("button", { name: /Inviter un proche|Afficher un code/ }).click();
  await page.getByRole("button", { name: "Afficher le QR code" }).click();
  const code = (await page.getByLabel("Code à donner").textContent()) ?? "";

  const contexte = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
  const autre = await contexte.newPage();
  await preparer(autre);
  await premierLancement(autre, { prenom: "Papa" });
  await reglage(autre, "Un proche suit mes rappels");
  await autre.getByRole("button", { name: "J’ai un code" }).click();
  await autre.getByLabel(/code affiché sur l’autre téléphone/).fill(code);
  await autre.getByRole("button", { name: "Se relier" }).click();
  await expect(autre.getByText(/Ce téléphone est relié à Sophie/)).toBeVisible({ timeout: 60_000 });
  await contexte.close();

  await expect(page.getByText(/Ce téléphone est relié à Papa/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Modifier le lien avec Papa" }).click();
  const carte = page.getByRole("region", { name: /lien avec Papa/i });
  await carte.getByLabel("Sophie (moi)").uncheck();
  await carte.getByLabel("Dossier (facultatif)").fill("Famille 1");
  await carte.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("heading", { name: "Famille 1" })).toBeVisible();
  await expect(page.getByText("Tu reçois : personne · Tu envoies : personne")).toBeVisible();

  await page.getByRole("button", { name: "Modifier le lien avec Papa" }).click();
  await carte.getByRole("button", { name: "Retirer le lien" }).click();
  await carte.getByRole("button", { name: "Retirer le lien" }).click();
  await expect(page.getByRole("button", { name: "Modifier le lien avec Papa" })).toHaveCount(0);
});

test("S31c Deux téléphones liés se mettent à jour tout seuls quand les deux apps sont ouvertes", async ({ browser, page }) => {
  test.setTimeout(180_000);
  await premierLancement(page, { prenom: "Shoushou" });
  await reglage(page, "Un proche suit mes rappels");
  await page.getByRole("button", { name: /Inviter un proche|Afficher un code/ }).click();
  await page.getByRole("button", { name: "Afficher le QR code" }).click();
  const code = (await page.getByLabel("Code à donner").textContent()) ?? "";

  const contexte = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
  const autre = await contexte.newPage();
  await preparer(autre);
  await premierLancement(autre, { prenom: "Papa" });
  await reglage(autre, "Un proche suit mes rappels");
  await autre.getByRole("button", { name: "J’ai un code" }).click();
  await autre.getByLabel(/code affiché sur l’autre téléphone/).fill(code);
  await autre.getByRole("button", { name: "Se relier" }).click();
  await expect(autre.getByText(/Ce téléphone est relié à Shoushou/)).toBeVisible({ timeout: 60_000 });

  // L'autre app se ferme ; un médicament s'ajoute ici ; l'autre app se rouvre : il arrive sans bouton.
  await autre.goto("about:blank");
  await ajouterMedicament(page, "Doliprane");
  await autre.goto("/");
  await expect(autre.getByText(/Mis à jour avec Shoushou\s: \d+\snouveauté/)).toBeVisible({ timeout: 100_000 });
  await contexte.close();
});
