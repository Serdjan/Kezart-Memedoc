import { appendFile, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, premierLancement, reglage, test, type Page } from "./aide";

// Une nouvelle version se simule en changeant un octet du service worker servi : les deux scénarios
// touchent au même fichier, ils passent donc l'un après l'autre, sur l'ordinateur seulement (le téléphone,
// lancé en même temps, verrait la version de l'autre), et le remettent comme avant.
const SW = join(import.meta.dirname, "..", "out", "sw.js");
test.describe.configure({ mode: "serial" });
test.skip(({ isMobile }) => isMobile, "un seul service worker servi pour les deux appareils");

let original = "";
test.beforeEach(async () => {
  original = await readFile(SW, "utf8");
});
test.afterEach(async () => {
  await writeFile(SW, original);
});

async function controlee(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // le service worker contrôle désormais la page
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect(page.getByRole("navigation").first()).toBeVisible();
  // Repère posé dans la page : il disparaît quand l'app se recharge.
  await page.evaluate(() => ((window as unknown as { avant: boolean }).avant = true));
}
const rechargee = (page: Page) => page.evaluate(() => !(window as unknown as { avant?: boolean }).avant).catch(() => false);

test("S42 Réglages : la version s’affiche, et « Vérifier les mises à jour » installe la nouvelle puis recharge", async ({ page }) => {
  await premierLancement(page);
  await controlee(page);
  await reglage(page, "Version de l’app");
  await expect(page.getByText(/Mémédoc du \d{1,2} \S+ \d{4} à \d{2}:\d{2}/)).toBeVisible();
  const verifier = page.getByRole("button", { name: "Vérifier les mises à jour" });
  await verifier.click();
  await expect(page.getByText(/(Tu as|Vous avez) la dernière version\./)).toBeVisible();

  await appendFile(SW, `\n// nouvelle version ${Date.now()}\n`);
  await verifier.click();
  await expect.poll(() => rechargee(page), { timeout: 20_000 }).toBe(true);
  await expect(page.getByRole("button", { name: "Vérifier les mises à jour" })).toBeVisible();
});

async function nouvelleVersion(page: Page) {
  await appendFile(SW, `\n// nouvelle version ${Date.now()}\n`);
  // Ce que fait le navigateur de lui-même (ouverture, retour à l'écran) : il redemande le service worker.
  await page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.update());
}

test("S42b Une nouvelle version arrivée d’elle-même : un bandeau propose de mettre à jour", async ({ page }) => {
  await premierLancement(page);
  await controlee(page);
  const bandeau = page.getByRole("status").filter({ hasText: "Une nouvelle version de Mémédoc est prête." });
  await expect(bandeau).toHaveCount(0);
  await nouvelleVersion(page);
  await expect(bandeau).toBeVisible({ timeout: 20_000 });
  expect(await rechargee(page)).toBe(false);
  // « Plus tard » le range ; il revient avec la version suivante.
  await bandeau.getByRole("button", { name: "Plus tard" }).click();
  await expect(bandeau).toHaveCount(0);
  await controlee(page);
  await expect(bandeau).toHaveCount(0);
  await nouvelleVersion(page);
  await expect(bandeau).toBeVisible({ timeout: 20_000 });
  await bandeau.getByRole("button", { name: "Mettre à jour" }).click();
  await expect.poll(() => rechargee(page)).toBe(true);
  await expect(bandeau).toHaveCount(0);
});
