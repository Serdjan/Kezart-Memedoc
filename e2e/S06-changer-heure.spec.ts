import { actionPrise, ajouterMedicament, alerte, expect, onglet, premierLancement, test, toast } from "./aide";

const jourDecale = (page: import("./aide").Page, n: number) =>
  page.evaluate((n) => {
    const d = new Date(Date.now() + n * 24 * 3600_000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }, n);

test("S06 Changer l’heure d’une prise déjà notée", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Aujourd’hui");
  await page.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await onglet(page, "Calendrier");
  await actionPrise(page, "Lamaline", "Changer l’heure");
  // Une heure passée : la veille à 08:00, par le bouton « Hier ».
  await page.getByRole("form", { name: /Changer l.heure de la prise/ }).getByRole("button", { name: "Hier", exact: true }).click();
  await page.getByLabel("Heure", { exact: true }).fill("08:00");
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(toast(page, "Heure de la prise changée")).toContainText("08:00");
  await expect(page.locator(".app-journal time")).toHaveText(["08:00"]);
});

test("S06b Une heure dans le futur est refusée", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Aujourd’hui");
  await page.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await onglet(page, "Calendrier");
  await actionPrise(page, "Lamaline", "Changer l’heure");
  // Le bouton disparaît : le focus passe au formulaire, puis revient au bouton après « Annuler ».
  await expect(page.getByRole("form", { name: /Changer l.heure de la prise/ })).toBeFocused();
  await page.getByRole("form", { name: /Changer l.heure de la prise/ }).getByRole("button", { name: "Autre jour", exact: true }).click();
  await page.getByLabel("Date", { exact: true }).fill(await jourDecale(page, 1));
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(alerte(page)).toContainText("dans le futur");
  await page.getByRole("button", { name: "Annuler", exact: true }).click();
  await expect(page.locator(".app-journal li")).toHaveCount(1);
  await expect(page.getByRole("button", { name: /^Actions de la prise de Lamaline/ })).toBeFocused();
});

test("S06c Un changement d’heure s’annule", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Aujourd’hui");
  await page.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await onglet(page, "Calendrier");
  const avant = await page.locator(".app-journal time").innerText();
  await actionPrise(page, "Lamaline", "Changer l’heure");
  await page.getByRole("form", { name: /Changer l.heure de la prise/ }).getByRole("button", { name: "Hier", exact: true }).click();
  await page.getByLabel("Heure", { exact: true }).fill("08:00");
  // Entrée valide le formulaire, comme le bouton.
  await page.getByLabel("Heure", { exact: true }).press("Enter");
  await expect(page.locator(".app-journal time")).toHaveText(["08:00"]);
  await toast(page, "Heure de la prise changée").getByRole("button", { name: /Annuler/ }).click();
  await expect(page.locator(".app-journal time")).toHaveText([avant]);
  await expect(page.locator(".app-journal li")).toHaveCount(1);
});
