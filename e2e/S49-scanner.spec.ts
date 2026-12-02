import { chromium, type Browser } from "@playwright/test";
import { expect, premierLancement, preparer, reglage, surveillerErreurs, test, type Page } from "./aide";
import { boiteConnue, boiteInconnue, filmer, optionsCamera } from "./camera";

/**
 * Le scanner en direct : chaque téléphone de ces scénarios a une fausse caméra qui filme un vrai code
 * (voir camera.ts). Chromium ne choisit son film qu'au lancement : chaque téléphone est donc un navigateur à part.
 */
const ouverts: Browser[] = [];
test.afterEach(async () => {
  await Promise.all(ouverts.splice(0).map((b) => b.close()));
});

async function telephoneQuiFilme(film: string, { viewport, baseURL, isMobile, hasTouch }: { viewport: { width: number; height: number } | null; baseURL?: string; isMobile: boolean; hasTouch: boolean }): Promise<Page> {
  const navigateur = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM ?? undefined, args: optionsCamera(film) });
  ouverts.push(navigateur);
  const contexte = await navigateur.newContext({ viewport, baseURL, isMobile, hasTouch, permissions: ["camera"] });
  const page = await contexte.newPage();
  await preparer(page);
  return page;
}

test("S49 « Scanner la boîte » depuis Aujourd’hui ouvre la caméra, lit la boîte et ouvre la fiche remplie", async ({ viewport, baseURL, isMobile, hasTouch }) => {
  const { cip, nom } = boiteConnue();
  const page = await telephoneQuiFilme(await filmer(`010${cip}17271231`, "DataMatrix", "boite-connue"), { viewport, baseURL, isMobile, hasTouch });
  const erreurs = surveillerErreurs(page);
  await premierLancement(page);
  await page.getByRole("button", { name: "Scanner la boîte" }).click();
  // La fiche s'ouvre d'elle-même dès que le code est lu : le scanner s'est refermé.
  await expect(page.getByRole("heading", { name: "Ajouter un médicament" })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("dialog", { name: "Scanner la boîte" })).toBeHidden();
  await expect(page.getByText(`J’ai trouvé ${nom}.`)).toBeVisible();
  await expect(page.getByRole("button", { name: "Changer", exact: true })).toBeVisible();
  await expect(page.getByText("L’intervalle et le maximum restent à saisir d’après l’ordonnance.")).toBeVisible();
  // « Changer » revient au choix, champ vide.
  await page.getByRole("button", { name: "Changer", exact: true }).click();
  await expect(page.getByLabel("Nom du médicament")).toHaveValue("");
  expect(erreurs).toEqual([]);
});

test("S49b Une boîte absente de la base : le scanner le dit et laisse chercher par le nom", async ({ viewport, baseURL, isMobile, hasTouch }) => {
  const page = await telephoneQuiFilme(await filmer(`010${boiteInconnue()}`, "DataMatrix", "boite-inconnue"), { viewport, baseURL, isMobile, hasTouch });
  await premierLancement(page);
  await page.getByRole("navigation", { name: "Navigation" }).getByRole("button", { name: "Mes rappels" }).click();
  await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
  await page.getByRole("button", { name: "Scanner la boîte" }).click();
  const scanner = page.getByRole("dialog", { name: "Scanner la boîte" });
  await expect(scanner.getByText(/Cette boîte n’est pas dans la base publique/)).toBeVisible({ timeout: 15_000 });
  await scanner.getByRole("button", { name: "Chercher par le nom" }).click();
  await expect(scanner).toBeHidden();
  await expect(page.getByLabel("Nom du médicament")).toBeFocused();
  await page.getByLabel("Nom du médicament").fill("Mon sirop maison");
  await expect(page.getByText(/il sera gardé tel que tu l’as tapé/)).toBeVisible();
});

test("S49c Scanner le QR code de l’autre téléphone relie les deux téléphones", async ({ page, viewport, baseURL, isMobile, hasTouch }) => {
  test.setTimeout(120_000);
  await premierLancement(page, { prenom: "Shoushou" });
  await reglage(page, "Un proche suit mes rappels");
  await page.getByRole("button", { name: /Inviter un proche|Afficher un code/ }).click();
  await page.getByRole("button", { name: "Afficher le QR code" }).click();
  const code = (await page.getByLabel("Code à donner").textContent()) ?? "";

  // Le second téléphone filme ce QR code : la même adresse que celle affichée à l'écran.
  const autre = await telephoneQuiFilme(await filmer(`${baseURL}/?app#rejoindre=${code}`, "QRCode", `qr-${code}`), { viewport, baseURL, isMobile, hasTouch });
  await premierLancement(autre);
  await reglage(autre, "Un proche suit mes rappels");
  await autre.getByRole("button", { name: "J’ai un code" }).click();
  await autre.getByRole("button", { name: "Scanner le QR code" }).click();
  await expect(autre.getByRole("dialog", { name: "Scanner le QR code" })).toBeHidden({ timeout: 15_000 });
  await expect(autre.getByText(/Ce téléphone est relié à Shoushou/)).toBeVisible({ timeout: 60_000 });
});

test("S49d Une boîte plus ancienne, à code-barres classique (EAN-13), se scanne aussi", async ({ viewport, baseURL, isMobile, hasTouch }) => {
  const { cip, nom } = boiteConnue();
  const page = await telephoneQuiFilme(await filmer(cip, "EAN13", "boite-ean13"), { viewport, baseURL, isMobile, hasTouch });
  await premierLancement(page);
  await page.getByRole("button", { name: "Scanner la boîte" }).click();
  await expect(page.getByText(`J’ai trouvé ${nom}.`)).toBeVisible({ timeout: 15_000 });
});

test("S49e Chaque scanner ne lit que ses formats : un QR code devant « Scanner la boîte » est ignoré", async ({ viewport, baseURL, isMobile, hasTouch }) => {
  // Un QR code qui porte pourtant le code d'une boîte : seuls le Data Matrix et les codes-barres comptent pour une boîte.
  const { cip } = boiteConnue();
  const page = await telephoneQuiFilme(await filmer(cip, "QRCode", "qr-devant-boite"), { viewport, baseURL, isMobile, hasTouch });
  await premierLancement(page);
  await page.getByRole("button", { name: "Scanner la boîte" }).click();
  const scanner = page.getByRole("dialog", { name: "Scanner la boîte" });
  // On vise toujours : l'aide arrive au bout de 10 secondes, aucune fiche ne s'ouvre.
  await expect(scanner.getByText(/Approche le code du cadre/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Ajouter un médicament" })).toBeHidden();
});
