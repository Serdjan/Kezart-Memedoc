import type { Page } from "@playwright/test";
import { alerte, expect, onglet, premierLancement, test } from "./aide";

const code = (donnees: unknown) => `MEMEDOC1-${Buffer.from(JSON.stringify(donnees)).toString("base64url")}`;

/** Colle le code de l'IA dans Mes rappels, comme le ferait la personne. */
async function coller(page: Page, texte: string) {
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Médicaments" }).click();
  await page.getByRole("button", { name: /J’ai une ordonnance/ }).click();
  await page.getByLabel("Colle le code de l’IA").fill(texte);
}

test("S10 Code de l’IA : vérifier ligne par ligne, puis enregistrer", async ({ page }) => {
  await premierLancement(page);
  await coller(page, code({ medicaments: [{ nom: "Lamaline", dose: "1 gélule", intervalleH: 6, max24h: 3, substances: [{ nom: "Paracétamol", mg: 300 }] }] }));
  await expect(page.getByRole("heading", { name: "Vérifier l’ordonnance lue" })).toBeVisible();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(alerte(page)).toContainText("combien de jours");
  await page.getByLabel("Nombre de jours").fill("7");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(alerte(page)).toContainText("coche la case");
  await page.getByRole("checkbox", { name: /J.ai vérifié cette ligne/ }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("médicament ajouté.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Lamaline" })).toBeVisible();
});

test("S10d La durée écrite sur l’ordonnance est reprise du code", async ({ page }) => {
  await premierLancement(page);
  await coller(page, code({ medicaments: [{ nom: "Amoxicilline", dose: "1 gélule", intervalleH: 8, max24h: 3, jours: 7 }] }));
  await expect(page.getByLabel("Nombre de jours")).toHaveValue("7");
  await page.getByRole("checkbox", { name: /J.ai vérifié cette ligne/ }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("médicament ajouté.")).toBeVisible();
});

test("S10e Sans intervalle écrit : le repère de la notice, sinon 24 h divisées par le maximum, à reprendre soi-même", async ({ page }) => {
  await premierLancement(page);
  await coller(page, code({ medicaments: [
    { nom: "Lamaline", dose: "1", intervalleH: null, max24h: 3, repere: { intervalleH: 6, source: "https://base-donnees-publique.medicaments.gouv.fr/extrait.php?specid=1" } },
    { nom: "Acupan", dose: "1A", intervalleH: null, max24h: 6 },
  ] }));
  const lamaline = page.getByRole("group", { name: "Lamaline" });
  const acupan = page.getByRole("group", { name: "Acupan" });
  await expect(lamaline.getByRole("link", { name: "notice officielle" })).toBeVisible();
  await expect(acupan.getByText(/24\sh ÷ 6 = 4/)).toBeVisible();
  const intervalle = (g: typeof lamaline) => g.getByLabel(/Intervalle minimum/);
  await expect(intervalle(lamaline)).toHaveValue("");
  await expect(intervalle(acupan)).toHaveValue("");
  await lamaline.getByRole("button", { name: "Reprendre ce repère" }).click();
  await acupan.getByRole("button", { name: "Reprendre ce repère" }).click();
  await expect(intervalle(lamaline)).toHaveValue("6");
  await expect(intervalle(acupan)).toHaveValue("4");
});

test("S10b Un texte qui n’est pas un code, ou un code abîmé, s’explique sans rien ajouter", async ({ page }) => {
  await premierLancement(page);
  await coller(page, "https://exemple.test/pas-un-code");
  await page.getByRole("button", { name: "Importer le code" }).click();
  await expect(alerte(page)).toContainText("pas un code de Mémédoc");
  await page.getByLabel("Colle le code de l’IA").fill("MEMEDOC1-pas-du-json");
  await expect(alerte(page)).toContainText("incomplet ou abîmé");
  await expect(page.getByRole("heading", { name: "Vérifier l’ordonnance lue" })).toHaveCount(0);
});

test("S10c Le code collé ouvre aussitôt la vérification, même avec la réponse entière de l’IA", async ({ page }) => {
  await premierLancement(page);
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Médicaments" }).click();
  // « J’ai une ordonnance » ouvre une page courte : ce qui part où, le bouton de copie, le champ du code.
  await page.getByRole("button", { name: /J’ai une ordonnance/ }).click();
  await expect(page.getByRole("heading", { name: "Lire mon ordonnance" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copier le texte pour l’IA" })).toBeVisible();
  await expect(page.getByLabel("Texte à donner à l’IA")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Ouvrir/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Importer le code" })).toBeDisabled();
  const reponse = `Copie ce code dans Mémédoc :\n\n${code({ medicaments: [{ nom: "Lamaline", dose: "1 gélule", intervalleH: 6, max24h: 3, substances: [] }] })}\n\nJ’ai lu : Lamaline, 1 gélule.`;
  await page.getByLabel("Colle le code de l’IA").fill(reponse);
  await expect(page.getByRole("heading", { name: "Vérifier l’ordonnance lue" })).toBeVisible();
  await page.getByRole("button", { name: "Ne rien ajouter" }).click();
  await expect(page.getByRole("heading", { name: "Vérifier l’ordonnance lue" })).toHaveCount(0);
});
