import { ajouterMedicament, expect, onglet, premierLancement, reglage, test, toast } from "./aide";

/**
 * Décision 86 : la journée commence à l'heure choisie dans les Réglages, et une prise oubliée
 * se note sur le jour choisi (Aujourd'hui, Hier, Autre jour), sans règle cachée.
 */
test("S56 À 0 h 03, une prise d’hier soir oubliée se note sur « Hier », et la journée qui commence à 5 h la compte encore", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T00:03:00"));
  await premierLancement(page);
  await reglage(page, "Début de la journée");
  await page.getByLabel(/(Ta|Votre) journée commence à/).selectOption({ label: "5 h" });
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Aujourd’hui");
  const carte = page.locator(".app-carte").filter({ has: page.getByRole("heading", { name: "Lamaline" }) });

  // Hier à 17:00, par « Autre heure » et le bouton « Hier ».
  await carte.getByRole("button", { name: "Autre heure", exact: true }).click();
  await expect(carte.getByRole("button", { name: "Aujourd’hui", exact: true })).toHaveAttribute("aria-pressed", "true");
  await carte.getByRole("button", { name: "Hier", exact: true }).click();
  await carte.getByLabel("Heure", { exact: true }).fill("17:00");
  await carte.getByRole("button", { name: "Enregistrer à cette heure" }).click();
  await expect(toast(page, /Lamaline noté à.17:00/)).toBeVisible();

  // 23:00 sur « Aujourd’hui » n'est pas encore passée : l'app le dit, et propose hier en un toucher.
  await carte.getByRole("button", { name: "Autre heure", exact: true }).click();
  await carte.getByLabel("Heure", { exact: true }).fill("23:00");
  await expect(carte.getByText("23:00 n’est pas encore passée aujourd’hui.")).toBeVisible();
  await expect(carte.getByRole("button", { name: "Enregistrer à cette heure" })).toBeDisabled();
  await carte.getByRole("button", { name: "C’était hier à 23:00" }).click();
  await expect(carte.getByRole("button", { name: "Hier", exact: true })).toHaveAttribute("aria-pressed", "true");
  await carte.getByRole("button", { name: "Enregistrer à cette heure" }).click();
  await expect(toast(page, /Lamaline noté à.23:00/)).toBeVisible();

  // La journée a commencé hier à 5 h : les deux prises comptent encore aujourd'hui.
  await expect(carte.getByText("2 / 3")).toBeVisible();
  // Le Calendrier garde la vraie date : les deux prises sont sous hier.
  await onglet(page, "Calendrier");
  await expect(page.locator(".app-journal li")).toHaveCount(2);
  await expect(page.getByRole("heading", { level: 2, name: /hier/i })).toBeVisible();
});

test("S56b Avec la journée à minuit (par défaut), les prises d’hier ne comptent plus après minuit", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T00:03:00"));
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Aujourd’hui");
  const carte = page.locator(".app-carte").filter({ has: page.getByRole("heading", { name: "Lamaline" }) });
  await carte.getByRole("button", { name: "Autre heure", exact: true }).click();
  await carte.getByRole("button", { name: "Hier", exact: true }).click();
  await carte.getByLabel("Heure", { exact: true }).fill("23:00");
  await carte.getByRole("button", { name: "Enregistrer à cette heure" }).click();
  await expect(toast(page, /Lamaline noté à.23:00/)).toBeVisible();
  await expect(carte.getByText("0 / 3")).toBeVisible();
});

test("S56c « Autre jour » note une prise d’un jour sans téléphone", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-02T10:00:00"));
  await premierLancement(page);
  await ajouterMedicament(page, "Lamaline");
  await onglet(page, "Aujourd’hui");
  const carte = page.locator(".app-carte").filter({ has: page.getByRole("heading", { name: "Lamaline" }) });
  await carte.getByRole("button", { name: "Autre heure", exact: true }).click();
  await carte.getByRole("button", { name: "Autre jour", exact: true }).click();
  await expect(carte.getByLabel("Date", { exact: true })).toHaveValue("2026-11-30");
  await carte.getByLabel("Date", { exact: true }).fill("2026-11-28");
  await carte.getByLabel("Heure", { exact: true }).fill("09:00");
  await carte.getByRole("button", { name: "Enregistrer à cette heure" }).click();
  await expect(toast(page, /Lamaline noté à.09:00/)).toBeVisible();
  await onglet(page, "Calendrier");
  await expect(page.locator(".app-journal li")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 2, name: /28 novembre/ })).toBeVisible();
});
