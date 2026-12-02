import { expect, premierLancement, suivant, test } from "./aide";

test("S09 Chercher un médicament dans la base publique remplit le nom et les substances", async ({ page }) => {
  await premierLancement(page);
  await page.getByRole("navigation", { name: "Navigation" }).getByRole("button", { name: "Mes rappels" }).click();
  await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
  await page.getByLabel("Nom du médicament").fill("doliprane");
  await page.getByRole("list", { name: "Médicaments de la base" }).getByRole("button").first().click();
  await expect(page.getByText("Nom, forme et substances remplis depuis la base.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Changer", exact: true })).toBeVisible();
  await expect(page.getByText(/J’ai trouvé DOLIPRANE/i)).toBeVisible();
  await suivant(page);
  await suivant(page);
  await page.getByLabel("Maximum par jour").fill("4");
  await suivant(page);
  // La base ne donne jamais l'intervalle : il reste à saisir.
  await expect(page.getByLabel(/Intervalle minimum/)).toHaveValue("");
  await page.getByLabel(/Intervalle minimum/).fill("6");
  await suivant(page);
  await page.getByRole("checkbox", { name: /Sans date de fin/ }).check();
  await suivant(page);
  await suivant(page);
  await expect(page.getByLabel("Substance").first()).toHaveValue(/PARACÉTAMOL/i);
});

test("S09b Un nom absent de la base est gardé tel qu’il est tapé", async ({ page }) => {
  await premierLancement(page);
  await page.getByRole("navigation", { name: "Navigation" }).getByRole("button", { name: "Mes rappels" }).click();
  await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
  await page.getByLabel("Nom du médicament").fill("zzzzqqq");
  await expect(page.getByText("Ce nom n’est pas dans la base : il sera gardé tel que tu l’as tapé.")).toBeVisible();
  await suivant(page);
  await expect(page.getByRole("heading", { name: "Quelle dose à chaque prise ?" })).toBeVisible();
});

test("S09c Sous le médicament choisi, sa fiche se compare à la fiche officielle sans quitter l’app", async ({ page }) => {
  await premierLancement(page);
  await page.getByRole("navigation", { name: "Navigation" }).getByRole("button", { name: "Mes rappels" }).click();
  await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
  const verifier = page.getByText("Vérifier ou signaler une erreur", { exact: true });
  await expect(verifier).toHaveCount(0);
  await page.getByLabel("Nom du médicament").fill("doliprane 1000 comprime");
  await page.getByRole("list", { name: "Médicaments de la base" }).getByRole("button").first().click();
  await verifier.click();
  await expect(page.getByText("Code CIS")).toBeVisible();
  await expect(page.getByRole("link", { name: "Voir la fiche officielle" })).toHaveAttribute("href", /^https:\/\/base-donnees-publique\.medicaments\.gouv\.fr\/medicament\/\d{8}\/extrait$/);
  await expect(page.getByRole("link", { name: "écris-nous" })).toHaveAttribute("href", /^mailto:/);
  // Aucun lien de la fiche ne mène à une page du site : la saisie n'est jamais perdue.
  await expect(page.locator('main a[href^="/"]')).toHaveCount(0);
});
