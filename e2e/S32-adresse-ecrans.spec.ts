import { ajouterMedicament, expect, onglet, premierLancement, test } from "./aide";

test("S32 Chaque écran a son adresse : le retour ramène à l’écran d’avant, un rechargement le garde", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await expect(page).toHaveURL(/\?ecran=rappels/);
  await expect(page).toHaveTitle("Mes rappels · Mémédoc");
  await page.getByRole("button", { name: /Lamaline/ }).click();
  await expect(page).toHaveURL(/fiche=/);
  await expect(page.getByRole("heading", { level: 1, name: "Modifier Lamaline" })).toBeVisible();
  // Le geste retour du téléphone ferme la fiche, sans quitter l'app.
  await page.goBack();
  await expect(page.getByRole("button", { name: /Lamaline/ })).toBeVisible();
  await onglet(page, "Calendrier");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "Calendrier" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1, name: "Mes rappels" })).toBeVisible();
});

test("S32b Quitter une fiche modifiée prévient avant de perdre la saisie", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await page.getByRole("button", { name: /Lamaline/ }).click();
  await page.getByLabel("Nom du médicament").fill("Lamaline modifiée");
  await onglet(page, "Aujourd’hui");
  await expect(page.getByRole("alert").filter({ hasText: "sans l’enregistrer" })).toBeVisible();
  await page.getByRole("button", { name: "Rester sur la fiche" }).click();
  await expect(page.getByLabel("Nom du médicament")).toHaveValue("Lamaline modifiée");
  // Le retour en haut de la fiche nomme l'écran où il mène, et prévient aussi.
  await page.getByRole("button", { name: "Mes rappels" }).first().click();
  await page.getByRole("button", { name: "Quitter sans enregistrer" }).click();
  await expect(page.getByRole("button", { name: /^Lamaline/ })).toBeVisible();
});

test("S32c Une notification ouvre l’écran du jour sur la carte du médicament", async ({ page }) => {
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  const id = await page.evaluate(async () => {
    const r = indexedDB.open("mes-prises");
    const db = await new Promise<IDBDatabase>((ok) => (r.onsuccess = () => ok(r.result)));
    const tous = await new Promise<{ id: string }[]>((ok) => {
      const q = db.transaction("medicaments").objectStore("medicaments").getAll();
      q.onsuccess = () => ok(q.result);
    });
    return tous[0]!.id;
  });
  await page.goto(`/?carte=${id}`);
  await expect(page.locator(`#carte-${id}`)).toBeInViewport();
  await expect(page).toHaveURL(/\/$/);

  // L'app est déjà ouverte ailleurs : le service worker lui passe l'adresse de la notification touchée.
  const toucher = (url: string) =>
    page.evaluate((u) => navigator.serviceWorker.dispatchEvent(new MessageEvent("message", { data: { type: "ouvrir", url: u } })), url);
  await onglet(page, "Calendrier");
  await toucher(`/?carte=${id}`);
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(`#carte-${id}`)).toBeInViewport();
  await expect(page.locator(`#carte-${id}`)).toHaveClass(/app-carte-visee/);
  await toucher("/?ecran=reglages&rubrique=synchro");
  await expect(page).toHaveURL(/rubrique=synchro/);
});
