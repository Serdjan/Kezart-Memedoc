import { expect, surveillerErreurs, test } from "./aide";

test.use({ installee: false });

test("S19 Visiteur : cherche dans la FAQ avec une faute, un synonyme, puis par rubrique", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto("/faq");
  const champ = page.getByRole("searchbox", { name: "Chercher dans les questions" });

  // Une faute de frappe et sans accent.
  await champ.fill("notifcation nuit");
  await expect(page.locator("details.lp-question").first()).toContainText("dormir la nuit");
  await expect(page.locator("mark.lp-faq-trouve").first()).toBeVisible();

  // Un nom de marque, ramené au paracétamol.
  await champ.fill("doliprane");
  const premiere = page.locator("details.lp-question").first();
  await expect(premiere).toContainText("3 g pour le paracétamol");
  await premiere.locator("summary").click();
  await expect(premiere.getByText(/repère public de l’ANSM/)).toBeVisible();

  // Rien ne correspond : un message, et où écrire.
  await champ.fill("zzqqxw");
  await expect(page.getByText("Aucune réponse", { exact: false }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Mentions légales et limites" }).first()).toBeVisible();

  // Effacer, puis filtrer par rubrique.
  await page.getByRole("button", { name: "Effacer la recherche" }).click();
  await expect(champ).toHaveValue("");
  await page.getByRole("button", { name: "Urgences et limites" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Urgences et limites" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Installer l’app" })).toHaveCount(0);
  await expect(page.getByText("Qui appeler en cas d’urgence ?")).toBeVisible();
  expect(erreurs).toEqual([]);
});

test("S19b Visiteur : le lien d’une question l’ouvre directement", async ({ page }) => {
  await page.goto("/faq#prise-oubliee");
  const question = page.locator("details#prise-oubliee");
  await expect(question).toHaveAttribute("open", "");
  await expect(question.getByText(/Si vous oubliez de prendre/)).toBeInViewport();
});

test("S20 Visiteur : la page À propos raconte l’histoire et cite chaque librairie avec sa licence", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await page.goto("/faq");
  await page.getByRole("navigation", { name: "Pages d’information" }).getByRole("link", { name: "À propos" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "À propos de Mémédoc" })).toBeVisible();
  await expect(page.getByText(/rentré chez lui après une opération/)).toBeVisible();
  await expect(page.getByText(/Claude \(Anthropic\), ChatGPT \(OpenAI\) et Mistral \(Mistral AI\)/)).toBeVisible();
  await expect(page.getByText(/gratuitement, au service des Français/)).toBeVisible();
  const minisearch = page.locator(".lp-credits li").filter({ hasText: "minisearch" });
  await expect(minisearch).toContainText("MIT");
  await expect(page.locator(".lp-credits li")).not.toHaveCount(0);
  expect(erreurs).toEqual([]);
});
