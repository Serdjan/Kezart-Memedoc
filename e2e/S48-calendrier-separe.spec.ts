import { readFile } from "node:fs/promises";
import { ajouterMedicament, expect, exporter, ficheComplete, onglet, premierLancement, surveillerErreurs, test } from "./aide";

test("S48 Le Calendrier sépare médicaments et rappels du quotidien ; l'export pour le médecin ne garde que les médicaments", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Au quotidien" }).click();
  await page.getByRole("button", { name: "Ajouter un rappel", exact: true }).click();
  await ficheComplete(page);
  await page.getByLabel(/Ce que c.est/).fill("Boire un verre d’eau");
  await page.getByLabel("Tous les").fill("2");
  await page.getByRole("button", { name: "Enregistrer le rappel" }).click();
  await expect(page.getByRole("button", { name: /Boire un verre d’eau Toutes les 2/ })).toBeVisible();

  await onglet(page, "Aujourd’hui");
  await page.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await page.getByRole("region", { name: "Boire un verre d’eau" }).getByRole("button", { name: "C’est fait" }).click();

  await onglet(page, "Calendrier");
  const onglets = page.getByRole("tablist", { name: "Ce qui est montré et exporté" });
  await expect(onglets.getByRole("tab", { name: "Médicaments" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".app-journal li").filter({ visible: true })).toHaveCount(1);
  await expect(page.locator(".app-journal").filter({ visible: true })).toContainText("Lamaline");

  // L'export suit l'onglet ouvert : les médicaments seuls, pour les montrer au médecin.
  const telechargement = page.waitForEvent("download");
  await exporter(page, "Tableau (Excel, Sheets)");
  const fichier = await telechargement;
  expect(fichier.suggestedFilename()).toMatch(/^memedoc-medicaments-\d{4}-\d{2}-\d{2}\.csv$/);
  const contenu = await readFile((await fichier.path())!, "utf8");
  expect(contenu).toContain("Lamaline");
  expect(contenu).not.toContain("Boire");
  // Le PDF est un vrai fichier fait sur le téléphone (window.print ne marche pas dans l'app installée sur iPhone).
  const pdf = page.waitForEvent("download");
  await exporter(page, "PDF pour le médecin");
  const fichierPdf = await pdf;
  expect(fichierPdf.suggestedFilename()).toMatch(/^memedoc-medicaments-\d{4}-\d{2}-\d{2}\.pdf$/);
  expect((await readFile((await fichierPdf.path())!)).subarray(0, 5).toString()).toBe("%PDF-");

  await onglets.getByRole("tab", { name: "Au quotidien" }).click();
  await expect(page.locator(".app-journal li").filter({ visible: true })).toHaveCount(1);
  await expect(page.locator(".app-journal").filter({ visible: true })).toContainText("Boire un verre d’eau");
  await expect(page.getByLabel("Rappel").filter({ visible: true })).toBeVisible();

  await onglets.getByRole("tab", { name: "Tout" }).click();
  await expect(page.locator(".app-journal li").filter({ visible: true })).toHaveCount(2);
  const tout = page.waitForEvent("download");
  await exporter(page, "Tableau (Excel, Sheets)");
  const contenuTout = await readFile((await (await tout).path())!, "utf8");
  expect(contenuTout).toContain("Lamaline");
  expect(contenuTout).toContain("Boire un verre d’eau");
  expect(erreurs).toEqual([]);
});
