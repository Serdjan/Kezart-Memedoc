import { expect, surveillerErreurs, test } from "./aide";

test.use({ installee: false });

test("S45 Visiteur : cherche un médicament, le compare à la fiche officielle et trouve où signaler une erreur", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto("/faq");
  await page.getByRole("navigation", { name: "Pages d’information" }).getByRole("link", { name: "Base des médicaments" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Médicaments de la base publique" })).toBeVisible();
  await expect(page.getByText(/médicaments, base du/)).toBeVisible();
  const champ = page.getByRole("searchbox", { name: "Chercher un médicament" });

  // Un nom avec une faute et sans majuscule.
  await champ.fill("dolipane 1000");
  const premiere = page.locator("details.lp-question").first();
  await expect(premiere.locator("summary")).toContainText("DOLIPRANE 1000");
  await expect(premiere.locator("mark.lp-faq-trouve").first()).toBeVisible();
  await premiere.locator("summary").click();
  await expect(premiere.getByText(/Paracétamol, 1\u202f000\u00a0mg par unité/).first()).toBeVisible();
  await expect(premiere.getByRole("link", { name: "Voir la fiche officielle" })).toHaveAttribute("href", /^https:\/\/base-donnees-publique\.medicaments\.gouv\.fr\/medicament\/\d{8}\/extrait$/);
  await expect(premiere.getByRole("link", { name: "signalez-la à la base publique" })).toHaveAttribute("href", "https://base-donnees-publique.medicaments.gouv.fr/contact");
  await expect(premiere.getByRole("link", { name: "écrivez-nous" })).toHaveAttribute("href", /^mailto:contact@example\.org\?subject=.*Code%20CIS/);
  // Aucune dose : la page ne montre que le nom, la forme, les substances et les codes.
  await expect(premiere).not.toContainText(/par jour|toutes les|intervalle/i);

  // Par substance : beaucoup de résultats, la page demande de préciser.
  await champ.fill("paracetamol");
  await expect(page.getByText(/voici les 20\u00a0premiers/)).toBeVisible();
  await expect(page.locator("details.lp-question")).toHaveCount(20);

  // Par code-barres.
  await champ.fill("3400935955838");
  await expect(page.locator("details.lp-question")).toHaveCount(1);

  // Rien ne correspond : un message, et où écrire.
  await champ.fill("zzqqxw");
  await expect(page.getByText("Aucun médicament ne contient ces mots", { exact: false })).toBeVisible();
  await expect(page.locator(".lp-faq-vide").getByRole("link", { name: "Écrivez-nous" })).toHaveAttribute("href", /^mailto:/);
  expect(erreurs).toEqual([]);
});

test("S45b Visiteur : le lien d’un médicament l’ouvre directement", async ({ page }) => {
  await page.goto("/medicaments#cis-60234100");
  const fiche = page.locator("details#cis-60234100");
  await expect(fiche).toHaveAttribute("open", "");
  await expect(fiche.locator("summary")).toContainText("DOLIPRANE 1000 mg, comprimé");
  await expect(fiche.getByText("60234100", { exact: true })).toBeVisible();
});
