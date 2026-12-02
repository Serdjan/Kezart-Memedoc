import { expect, onglet, premierLancement, reglage, test, type Page } from "./aide";

/**
 * iOS 26 et plus floute le haut d'une app web installée et ce flou mange les touchers.
 * WebKit le remplace par une couleur unie quand un élément collant et opaque couvre le haut de l'écran
 * sur au moins 90 % de sa largeur (décision 62). Le sélecteur et le retour, tous deux dans cette barre, restent à leur place quand on défile.
 */
async function hautCouvertParEntete(page: Page) {
  return page.evaluate(() => {
    const el = document.elementFromPoint(window.innerWidth / 2, 4)?.closest(".app-entete");
    if (!el) return null;
    const s = getComputedStyle(el);
    return {
      position: s.position,
      largeur: el.getBoundingClientRect().width / window.innerWidth,
      opaque: !s.backgroundColor.includes("/") && !/rgba\(.*, 0(\.\d+)?\)$/.test(s.backgroundColor),
      flou: s.backdropFilter,
    };
  });
}

/** L'élément est-il le premier touché en son centre, et entier sous le haut de l'écran ? */
async function touchable(page: Page, nom: string | RegExp, role: "button" = "button") {
  const el = page.getByRole(role, { name: nom }).first();
  const boite = (await el.boundingBox())!;
  expect(boite.y).toBeGreaterThanOrEqual(0);
  const dessus = await el.evaluate((n, b) => {
    const touche = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2);
    return !!touche && (n === touche || n.contains(touche));
  }, boite);
  expect(dessus).toBe(true);
  return boite;
}

test("S46 Le sélecteur de personne et le retour restent touchables quand on fait défiler", async ({ page }, info) => {
  test.skip(info.project.name !== "téléphone", "iPhone : écran étroit");
  await premierLancement(page);
  await onglet(page, "Réglages");
  await reglage(page, "Plafonds par substance");
  const avant = await touchable(page, /Personne suivie/);
  const retourAvant = await touchable(page, "Réglages", "button");
  await page.evaluate(() => document.body.scrollTo({ top: 10_000 }));
  await expect.poll(() => page.evaluate(() => document.body.scrollTop)).toBeGreaterThan(100);
  // Le sélecteur et le retour n'ont pas bougé : ils sont dans la barre du haut, côte à côte.
  const apres = await touchable(page, /Personne suivie/);
  expect(apres.y).toBeCloseTo(avant.y, 0);
  const retourApres = await touchable(page, "Réglages", "button");
  expect(retourApres.y).toBeCloseTo(retourAvant.y, 0);
  expect(await page.getByRole("button", { name: "Réglages", exact: true }).first().evaluate((n) => !!n.closest(".app-entete"))).toBe(true);
  expect(await hautCouvertParEntete(page)).toEqual({ position: "sticky", largeur: 1, opaque: true, flou: "none" });
  // Le retour fonctionne depuis la page défilée.
  await page.getByRole("button", { name: "Réglages", exact: true }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Réglages" })).toBeVisible();
});

test("S46b Sur Aujourd'hui, le haut de l'écran est l'en-tête opaque, même défilé", async ({ page }, info) => {
  test.skip(info.project.name !== "téléphone", "iPhone : écran étroit");
  await premierLancement(page);
  await page.evaluate(() => document.body.scrollTo({ top: 10_000 }));
  await touchable(page, /Personne suivie/);
  expect(await hautCouvertParEntete(page)).toEqual({ position: "sticky", largeur: 1, opaque: true, flou: "none" });
});
