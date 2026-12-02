import { jsPDF } from "jspdf";
import { expect, onglet, premierLancement, test } from "./aide";

/** Une ordonnance en PDF, faite pour le test. Valeurs de test, pas des recommandations. */
function ordonnancePdf(lignes: string[]): Buffer {
  const doc = new jsPDF();
  lignes.forEach((l, i) => doc.text(l, 20, 20 + i * 10));
  return Buffer.from(doc.output("arraybuffer"));
}

test("S51 Une ordonnance en PDF se lit sur le téléphone, sans IA, puis se vérifie ligne par ligne", async ({ page }) => {
  await premierLancement(page);
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Médicaments" }).click();
  await page.getByRole("button", { name: /J’ai une ordonnance/ }).click();
  // La voie sans IA passe avant celle de l'IA (décision 85).
  const titres = await page.getByRole("heading", { level: 2 }).allTextContents();
  expect(titres.indexOf("Sans IA, sur le téléphone")).toBeGreaterThanOrEqual(0);
  expect(titres.indexOf("Sans IA, sur le téléphone")).toBeLessThan(titres.indexOf("Avec ton IA"));
  const pdf = ordonnancePdf(["Docteur Martin", "DOLIPRANE 1000 mg", "1 comprimé toutes les 6 heures si douleur", "pendant 5 jours"]);
  await page.getByLabel("Choisir la photo ou le PDF").setInputFiles({ name: "ordonnance.pdf", mimeType: "application/pdf", buffer: pdf });
  await expect(page.getByRole("heading", { name: "Vérifier l’ordonnance lue" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/lues sur le téléphone, sans IA/)).toBeVisible();
  await expect(page.getByText("Lu sur l’ordonnance")).toBeVisible();
  await expect(page.getByLabel("Nom", { exact: true })).toHaveValue("Doliprane 1000 mg");
  await expect(page.getByLabel("Dose par prise")).toHaveValue("1 comprimé");
  await expect(page.getByLabel("Intervalle minimum (heures)")).toHaveValue("6");
});

test("S51b Un PDF sans médicament connu le dit, sans rien ajouter", async ({ page }) => {
  await premierLancement(page);
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Médicaments" }).click();
  await page.getByRole("button", { name: /J’ai une ordonnance/ }).click();
  const pdf = ordonnancePdf(["Docteur Martin", "Repos pendant 3 jours"]);
  await page.getByLabel("Choisir la photo ou le PDF").setInputFiles({ name: "ordonnance.pdf", mimeType: "application/pdf", buffer: pdf });
  await expect(page.getByText(/Aucun médicament reconnu/)).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("heading", { name: "Vérifier l’ordonnance lue" })).toHaveCount(0);
});

test("S51c Une photo d’ordonnance imprimée se lit aussi, sur le téléphone", async ({ page, browser }) => {
  test.setTimeout(120_000);
  // La « photo » : une ordonnance imprimée, rendue en image par un autre onglet.
  const papier = await browser.newPage({ viewport: { width: 900, height: 400 } });
  await papier.setContent(`<body style="font: 32px Arial; padding: 30px; background: white">Docteur Martin<br>DOLIPRANE 1000 mg<br>1 comprimé matin et soir pendant 5 jours</body>`);
  const photo = await papier.screenshot();
  await papier.close();
  await premierLancement(page);
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Médicaments" }).click();
  await page.getByRole("button", { name: /J’ai une ordonnance/ }).click();
  await page.getByLabel("Choisir la photo ou le PDF").setInputFiles({ name: "ordonnance.png", mimeType: "image/png", buffer: photo });
  await expect(page.getByRole("heading", { name: "Vérifier l’ordonnance lue" })).toBeVisible({ timeout: 90_000 });
  await expect(page.getByLabel("Nom", { exact: true })).toHaveValue("Doliprane 1000 mg");
  await expect(page.getByLabel("Maximum par jour")).toHaveValue("2");
});
