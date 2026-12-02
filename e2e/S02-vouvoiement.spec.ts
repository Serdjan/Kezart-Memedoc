import { expect, onglet, premierLancement, reglage, surveillerErreurs, test } from "./aide";

// « un ton sobre », « le ton » : le nom, pas le possessif (les questions fréquentes en parlent).
const TUTOIEMENT = /(?<!\p{L})(?<!(?:un|le|du) )(tu|te|ton|ta|tes|toi)(?!\p{L})|(?<!\p{L})t’/iu;

test("S02 Vouvoiement : aucun écran ne tutoie", async ({ page }) => {
  // Chaque repli de chaque page s'ouvre, questions fréquentes comprises : plus long qu'un scénario ordinaire.
  test.setTimeout(120_000);
  const erreurs = surveillerErreurs(page);
  await premierLancement(page, { prenom: "Jeanne", age: "75 ans et plus" });
  for (const o of ["Aujourd’hui", "Mes rappels", "Calendrier", "Réglages"] as const) {
    await onglet(page, o);
    // Les replis s'ouvrent pour lire tout le texte.
    const fermes = page.locator("details:not([open]) > summary");
    while ((await fermes.count()) > 0) await fermes.first().click();
    const texte = await page.locator("main").innerText();
    expect(texte.match(TUTOIEMENT), `${o} : ${texte.match(TUTOIEMENT)?.[0]}`).toBeNull();
  }
  // Chaque page des Réglages, une à une.
  const lignes = page.locator(".app-reglages-liste button");
  const n = await lignes.count();
  for (let i = 0; i < n; i++) {
    await onglet(page, "Réglages");
    const nom = (await lignes.nth(i).innerText()).trim();
    await lignes.nth(i).click();
    await expect(page.getByRole("heading", { level: 1, name: nom })).toBeVisible();
    const fermes = page.locator("details:not([open]) > summary");
    while ((await fermes.count()) > 0) await fermes.first().click();
    const texte = await page.locator("main").innerText();
    expect(texte.match(TUTOIEMENT), `Réglages, ${nom} : ${texte.match(TUTOIEMENT)?.[0]}`).toBeNull();
  }
  await reglage(page, "Mémé");
  await expect(page.getByLabel(/Comment Mémé vous parle/)).toHaveValue("mamie-vous");
  expect(erreurs).toEqual([]);
});
