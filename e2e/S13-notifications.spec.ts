import { expect, premierLancement, test } from "./aide";

test.describe("notifications refusées", () => {
  test.use({ notifications: "refusees" });
  test("S13 Sans notifications, on ne va pas plus loin : Mémé explique comment les rouvrir", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: /C.est parti/ }).click();
    await page.getByRole("button", { name: "Activer les notifications" }).click();
    await expect(page.getByRole("alert").filter({ hasText: /refusé les notifications/ })).toBeVisible();
    await expect(page.getByRole("button", { name: "Réessayer" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Suivant" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Passer/ })).toHaveCount(0);
  });
});

test("S13b Notifications accordées : Mémé confirme, et l’écran du jour n’en reparle plus", async ({ page }) => {
  await premierLancement(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Aujourd’hui", level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: "Activer les notifications" })).toHaveCount(0);
});

test.describe("dans le navigateur", () => {
  test.use({ installee: false });
  test("S13c Sans installation, l’app ne s’ouvre pas : elle montre comment l’installer", async ({ page, isMobile }) => {
    await page.goto("/?app");
    await expect(page.getByRole("heading", { name: /Installe Mémédoc pour commencer/ })).toBeVisible();
    await expect(page.getByRole("button", { name: /Passer|C.est fait|Suivant/ })).toHaveCount(0);
    if (isMobile) await expect(page.getByRole("tab", { name: "Android" })).toBeVisible();
    else {
      await expect(page.getByText("Mémédoc s’utilise sur un téléphone")).toBeVisible();
      await expect(page.getByText("localhost:4173")).toBeVisible();
      await expect(page.getByRole("img", { name: /Code à scanner/ })).toBeVisible();
    }
  });
});
