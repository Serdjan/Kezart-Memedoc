import { expect, surveillerErreurs, test, type Page } from "./aide";

/** Un authentificateur virtuel de Chromium tient lieu de passkey (Face ID, empreinte, clé de sécurité). */
async function passkeyVirtuelle(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true },
  });
}

test.describe("page des statistiques", () => {
  test.use({ installee: false });

  test("S21 L’éditeur crée sa passkey avec le code du journal, voit les chiffres, se déconnecte puis revient sans mot de passe", async ({ page }, info) => {
    // La passkey s'inscrit une seule fois sur le relais de test : ce scénario se joue une fois, aux deux tailles d'écran.
    test.skip(info.project.name !== "ordinateur", "Joué une seule fois, à 1440 px puis à 390 px.");
    const erreurs = surveillerErreurs(page);
    await passkeyVirtuelle(page);
    await page.goto("/stats");
    await expect(page.getByRole("heading", { name: "Statistiques", level: 1 })).toBeVisible();
    await expect(page.getByLabel("Code d’inscription")).toBeVisible();
    await expect(page.getByText(/mot de passe/)).toHaveCount(0);

    await page.getByLabel("Code d’inscription").fill("test-code-0001");
    await page.getByLabel("Nom de cette passkey").fill("Ordinateur de test");
    await page.getByRole("button", { name: "Créer ma passkey" }).click();

    await expect(page.getByRole("term").filter({ hasText: /^Installations$/ })).toBeVisible();
    await expect(page.getByText("Utilisateurs aujourd’hui")).toBeVisible();
    await expect(page.getByRole("img", { name: /Utilisateurs par jour/ })).toBeVisible();
    await expect(page.getByText("Ordinateur de test")).toBeVisible();
    const telechargement = page.waitForEvent("download");
    await page.getByRole("button", { name: "Télécharger en CSV" }).click();
    expect((await telechargement).suggestedFilename()).toMatch(/^memedoc-statistiques-\d{4}-\d{2}-\d{2}\.csv$/);

    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByText("Utilisateurs ce mois-ci")).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);

    await page.getByRole("button", { name: "Me déconnecter" }).click();
    await expect(page.getByRole("button", { name: "Me connecter avec ma passkey" })).toBeVisible();
    await expect(page.getByLabel("Code d’inscription")).toHaveCount(0);
    await page.getByRole("button", { name: "Me connecter avec ma passkey" }).click();
    await expect(page.getByText("Utilisateurs cette semaine")).toBeVisible();
    expect(erreurs).toEqual([]);
  });

  test("S21b Sans passkey ni bon code, les chiffres restent fermés", async ({ page, request }) => {
    expect((await request.get("http://localhost:8788/v1/admin/stats")).status()).toBe(401);
    const r = await request.post("http://localhost:8788/v1/admin/inscription/options", { data: { code: "PAS-LE-BON" } });
    expect(r.status()).toBe(403);
    await page.goto("/stats");
    await expect(page.getByRole("heading", { name: "Statistiques", level: 1 })).toBeVisible();
    await expect(page.getByRole("term")).toHaveCount(0);
  });
});
