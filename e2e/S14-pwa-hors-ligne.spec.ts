import { ajouterMedicament, expect, onglet, premierLancement, test } from "./aide";

test("S14 PWA : manifeste, icônes, et l’app fonctionne hors ligne", async ({ page, context }) => {
  const manifeste = await (await page.request.get("/manifest.webmanifest")).json();
  expect(manifeste.name).toBe("Mémédoc");
  expect(manifeste.display).toBe("standalone");
  for (const i of manifeste.icons) expect((await page.request.get(i.src)).ok()).toBe(true);

  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Aujourd’hui"); // l'adresse garde l'écran : on recharge sur Aujourd'hui
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload(); // le service worker contrôle désormais la page
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Lamaline" })).toBeVisible();
  await page.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await expect(page.getByText(/Lamaline noté à/)).toBeVisible();
  await context.setOffline(false);
  await onglet(page, "Calendrier");
  await expect(page.locator(".app-journal li")).toHaveCount(1);
});

test("S14b La base des médicaments se charge à la première recherche, puis reste là hors ligne", async ({ page, context }) => {
  await premierLancement(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // le service worker contrôle désormais la page
  // L'installation ne télécharge pas la base : elle n'est pas dans le cache de départ.
  expect(await page.evaluate(async () => !!(await caches.match("/bdpm/medicaments.json")))).toBe(false);
  const chercher = async () => {
    await onglet(page, "Mes rappels");
    await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
    await page.getByLabel("Nom du médicament").fill("doliprane");
    await expect(page.getByRole("list", { name: "Médicaments de la base" }).getByRole("button").first()).toBeVisible();
  };
  await chercher();
  await expect.poll(() => page.evaluate(async () => !!(await caches.match("/bdpm/medicaments.json")))).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await chercher();
  await context.setOffline(false);
});
