import { expect, test } from "./aide";

/** Safari d'iOS 26 fige la version d'iOS dans son user agent, mais donne la sienne (« Version/26.0 »). */
const SAFARI_26 = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1";
const SAFARI_18 = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1";

test.use({ installee: false, viewport: { width: 390, height: 844 }, hasTouch: true });

test.describe("Safari d'iOS 26", () => {
  test.use({ userAgent: SAFARI_26 });
  test("S44 Le tuto passe par le menu ≡ de la page, et l'ancien parcours reste à un geste", async ({ page }) => {
    await page.goto("/?app");
    await expect(page.getByRole("tab", { name: "iOS 26 et plus" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("button", { name: /trois traits ≡/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Ouvrir comme app web/ })).toBeVisible();
    await page.getByRole("tab", { name: "iOS plus ancien" }).click();
    await expect(page.getByRole("button", { name: /le carré avec une flèche/ })).toBeVisible();
  });

  test("S44b Toucher iPhone, même déjà ouvert, fait défiler jusqu'aux étapes", async ({ page }) => {
    await page.goto("/?app");
    await expect(page.evaluate(() => window.scrollY)).resolves.toBe(0);
    await page.getByRole("tab", { name: "iPhone / iPad" }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  });
});

test.describe("Safari plus ancien", () => {
  test.use({ userAgent: SAFARI_18 });
  test("S44c Un iPhone sous iOS 18 ouvre l'ancien parcours, Partager dans la barre", async ({ page }) => {
    await page.goto("/?app");
    await expect(page.getByRole("tab", { name: "iOS plus ancien" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("button", { name: /le carré avec une flèche/ })).toBeVisible();
  });
});
