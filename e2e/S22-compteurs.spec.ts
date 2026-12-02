import { expect, premierLancement, reglage, test, type Page } from "./aide";

/** Note chaque signal envoyé au relais pour les statistiques. */
function signaux(page: Page): unknown[] {
  const liste: unknown[] = [];
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().endsWith("/v1/compteurs")) liste.push(r.postDataJSON());
  });
  return liste;
}

const LUNDI = new Date("2026-11-23T09:00:00");
const MARDI = new Date("2026-11-24T09:00:00");

test("S22 L’app compte une installation et une ouverture par jour, sans rien qui désigne le téléphone", async ({ page }) => {
  await page.clock.setFixedTime(LUNDI);
  const envoyes = signaux(page);
  await premierLancement(page);
  await expect.poll(() => envoyes.length).toBeGreaterThanOrEqual(2);
  // Seulement des « vrai », et seulement ces quatre mots : ni identifiant, ni médicament, ni heure.
  for (const s of envoyes) expect(Object.values(s as object).every((v) => v === true)).toBe(true);
  expect(Object.keys(Object.assign({}, ...(envoyes as object[]))).sort()).toEqual(["installation", "jour", "mois", "semaine"]);

  const avant = envoyes.length;
  await page.reload();
  await expect(page.getByRole("heading", { name: "Aujourd’hui", level: 1 })).toBeVisible();
  await page.waitForTimeout(500);
  expect(envoyes.length).toBe(avant);

  await page.clock.setFixedTime(MARDI);
  await page.reload();
  await expect.poll(() => envoyes.at(-1)).toEqual({ jour: true });
});

test("S22b Le bouton « Ne plus compter ce téléphone » de la confidentialité arrête les signaux", async ({ page }) => {
  await page.clock.setFixedTime(LUNDI);
  const envoyes = signaux(page);
  await premierLancement(page);
  await reglage(page, "Confidentialité et mentions légales");
  // Plus de case dans Réglages : le refus vit dans le texte de confidentialité.
  await expect(page.getByRole("checkbox", { name: /compter/i })).toHaveCount(0);
  await page.getByText("Ce que Mémédoc garde, et où", { exact: true }).click();
  await page.getByRole("button", { name: "Ne plus compter ce téléphone" }).click();
  await expect(page.getByText("Ce téléphone n’est plus compté.")).toBeVisible();
  await expect.poll(() => envoyes.length).toBeGreaterThan(0);
  const avant = envoyes.length;
  await page.clock.setFixedTime(MARDI);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Aujourd’hui", level: 1 })).toBeVisible();
  await page.waitForTimeout(800);
  expect(envoyes.length).toBe(avant);
});

test.describe("site public", () => {
  test.use({ installee: false });

  test("S00c Les pages publiques chargent Umami sans cookie, l’app jamais, et le refus se garde", async ({ page, context }) => {
    await page.goto("/");
    await expect.poll(() => page.evaluate(() => (window as unknown as { __umami?: Record<string, string> }).__umami)).toMatchObject({
      websiteId: "00000000-0000-4000-8000-000000000000",
      excludeSearch: "true",
      excludeHash: "true",
      beforeSend: "memedocAvantEnvoi",
    });
    expect(await context.cookies()).toEqual([]);

    await page.goto("/?app");
    await page.waitForTimeout(500);
    expect(await page.locator('script[src*="umami-test"]').count()).toBe(0);

    await page.goto("/confidentialite");
    await page.getByRole("button", { name: "Ne plus compter mes visites" }).click();
    await expect(page.getByText("Vos visites sur ce navigateur ne sont plus comptées.")).toBeVisible();
    await page.goto("/faq");
    await page.waitForTimeout(500);
    expect(await page.locator('script[src*="umami-test"]').count()).toBe(0);
  });
});
