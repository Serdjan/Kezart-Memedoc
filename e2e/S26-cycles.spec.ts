import { expect, noterJoursDeRegles, onglet, premierLancement, reglage, surveillerErreurs, test } from "./aide";

/** "AAAA-MM-JJ" à n jours d'aujourd'hui, en heure locale du navigateur. */
const ilYa = (n: number) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

test("S26 Noter le début des règles depuis l’écran du jour, puis un symptôme", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page, { suivis: ["cycles"] });
  const carte = page.getByRole("region", { name: "Cycle" });
  await expect(carte).toContainText("pendant deux cycles");
  await carte.getByRole("button", { name: "Tes règles ont commencé aujourd’hui" }).click();
  await expect(carte).toContainText("Jour 1 des règles.");
  await carte.getByRole("button", { name: "Noter le flux ou un symptôme" }).click();
  // Le jour s'ouvre sur la page, à la place de la carte, sans fenêtre par-dessus.
  const feuille = page.getByRole("region").filter({ has: page.getByLabel("Flux") });
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await feuille.getByLabel("Flux").selectOption("moyen");
  await feuille.getByRole("checkbox", { name: "Fatigue" }).check();
  await feuille.getByRole("button", { name: "Enregistrer" }).click();
  await expect(feuille).toHaveCount(0);
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Cycles" }).click();
  await expect(page.locator(".app-calendrier .app-jour-regles")).toHaveCount(1);
  expect(erreurs).toEqual([]);
});

test("S26b Après trois cycles notés, une fourchette apparaît et un cycle inhabituel peut être écarté", async ({ page }) => {
  await premierLancement(page, { suivis: ["cycles"] });
  // Débuts il y a 89, 61 et 30 jours : cycles de 28 et 31 jours, dernières règles il y a 30 jours.
  await noterJoursDeRegles(page, [89, 88, 87, 61, 60, 59, 30, 29, 28].map(ilYa));
  await page.reload();
  const carte = page.getByRole("region", { name: "Cycle" });
  await expect(carte).toContainText("D’après les 2 derniers cycles (de 28 à 31 jours)");
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Cycles" }).click();
  await expect(page.locator(".app-journal li")).toHaveCount(2);
  await expect(page.locator(".app-journal li").first()).toContainText("Cycle de 31 jours, règles 3 jours");
  expect(await page.locator(".app-calendrier .app-jour-estime").count()).toBeGreaterThan(0);
});

test("S26c « Non, elles sont finies » arrête la question du jour", async ({ page }) => {
  await premierLancement(page, { suivis: ["cycles"] });
  await noterJoursDeRegles(page, [2, 1].map(ilYa));
  await page.reload();
  const carte = page.getByRole("region", { name: "Cycle" });
  await expect(carte).toContainText("Tes règles continuent aujourd’hui ?");
  await carte.getByRole("button", { name: "Non, elles sont finies" }).click();
  await expect(carte).not.toContainText("continuent");
  await expect(carte.getByRole("button", { name: "Tes règles ont commencé aujourd’hui" })).toBeVisible();
});

test("S26d Le rappel de la veille est désactivé par défaut et se coche exprès", async ({ page }) => {
  await premierLancement(page, { suivis: ["cycles"] });
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Cycles" }).click();
  const caseVeille = page.getByRole("checkbox", { name: "Me prévenir la veille" });
  await expect(caseVeille).not.toBeChecked();
  await expect(page.getByText(/rien sur les règles, même sur l’écran verrouillé/)).toBeVisible();
  await caseVeille.click();
  await expect(caseVeille).toBeChecked();
  await page.reload();
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Cycles" }).click();
  await expect(page.getByRole("checkbox", { name: "Me prévenir la veille" })).toBeChecked();
});

test("S26e Le partage des cycles avec un proche se coche exprès, et seulement si les cycles sont suivis", async ({ page }) => {
  await premierLancement(page, { suivis: ["cycles"] });
  await reglage(page, "Un proche suit mes rappels");
  const partage = page.getByRole("checkbox", { name: "Partager aussi le suivi des cycles" });
  await expect(partage).not.toBeChecked();
  await expect(page.getByText(/restent sur ce téléphone/)).toBeVisible();
  await partage.click();
  await expect(partage).toBeChecked();
  // Sans suivi des cycles, la case disparaît.
  await reglage(page, "Ce que je te rappelle");
  await page.getByRole("checkbox", { name: /Mes règles et mon cycle/ }).click();
  await expect(page.getByRole("checkbox", { name: /Mes règles et mon cycle/ })).not.toBeChecked();
  await reglage(page, "Un proche suit mes rappels");
  await expect(partage).toHaveCount(0);
});

test("S26f « Ne plus suivre le cycle » retire la carte d'un geste, et le toast l'annule", async ({ page }) => {
  const erreurs = surveillerErreurs(page);
  await premierLancement(page, { suivis: ["cycles"] });
  const carte = page.getByRole("region", { name: "Cycle" });
  await carte.getByRole("button", { name: "Ne plus suivre le cycle" }).click();
  await expect(carte).toHaveCount(0);
  await page.getByRole("button", { name: "Suivre à nouveau le cycle" }).click();
  await expect(carte).toBeVisible();
  await carte.getByRole("button", { name: "Ne plus suivre le cycle" }).click();
  await expect(carte).toHaveCount(0);
  await onglet(page, "Mes rappels");
  await expect(page.getByRole("tab", { name: "Cycles" })).toHaveCount(0);
  await reglage(page, "Ce que je te rappelle");
  await expect(page.getByRole("checkbox", { name: /Mes règles et mon cycle/ })).not.toBeChecked();
  expect(erreurs).toEqual([]);
});

test("S26g Quand le cycle est le seul suivi, la carte ne propose pas de le retirer", async ({ page }) => {
  await premierLancement(page, { suivis: ["cycles"] });
  await reglage(page, "Ce que je te rappelle");
  await page.getByRole("checkbox", { name: /Des médicaments à prendre/ }).click();
  await onglet(page, "Aujourd’hui");
  await expect(page.getByRole("region", { name: "Cycle" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Ne plus suivre le cycle" })).toHaveCount(0);
});
