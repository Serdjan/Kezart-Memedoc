import { expect, onglet, premierLancement, reglage, test, type Page } from "./aide";

/**
 * iOS 26 et 27, app installée : après le clavier (parfois un retour ou un menu), iOS laisse la fenêtre décalée
 * vers le haut. La barre du haut sort de l'écran et les touchers tombent à côté des boutons : plus rien ne répond
 * (décision 72). Dans l'app, seul le corps défile : la fenêtre décalée revient aussitôt en haut, sauf clavier ouvert.
 * Chromium ne décale pas la fenêtre de lui-même : on la rend défilable le temps du test, puis on la décale.
 */
async function decalerFenetre(page: Page, y: number) {
  await page.evaluate((y) => {
    const cale = document.createElement("div");
    cale.id = "cale-test";
    cale.style.height = "3000px";
    document.documentElement.append(cale);
    window.scrollTo(0, y);
  }, y);
}
const fenetre = (page: Page) => page.evaluate(() => window.scrollY);

test("S50 La fenêtre décalée par iOS revient en haut : barre visible, boutons touchables", async ({ page }, info) => {
  test.skip(info.project.name !== "téléphone", "iPhone : écran étroit");
  await premierLancement(page);
  await reglage(page, "Affichage");
  await decalerFenetre(page, 48);
  await expect.poll(() => fenetre(page)).toBe(0);
  // La barre du haut est à sa place, et un toucher au centre d'un onglet tombe bien sur lui.
  expect(await page.locator(".app-entete").evaluate((n) => n.getBoundingClientRect().top)).toBe(0);
  const bouton = page.getByRole("navigation", { name: "Navigation" }).getByRole("button", { name: "Calendrier" });
  const b = (await bouton.boundingBox())!;
  expect(await bouton.evaluate((n, b) => n.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)), b)).toBe(true);
  await bouton.click();
  await expect(page.getByRole("heading", { level: 1, name: "Calendrier" })).toBeVisible();
});

test("S50b Clavier ouvert, la fenêtre peut se décaler ; elle revient en haut quand il se ferme", async ({ page }, info) => {
  test.skip(info.project.name !== "téléphone", "iPhone : écran étroit");
  await premierLancement(page);
  await reglage(page, "Mémé");
  const champ = page.getByLabel(/Comment Mémé t.appelle/);
  await champ.focus();
  await decalerFenetre(page, 120);
  await page.waitForTimeout(100);
  expect(await fenetre(page)).toBe(120);
  await champ.blur();
  await expect.poll(() => fenetre(page)).toBe(0);
  await onglet(page, "Aujourd’hui");
});
