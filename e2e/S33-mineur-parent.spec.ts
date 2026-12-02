import { accepterAvertissement, ajouterMedicament, choisirPersonne, expect, onglet, premierLancement, preparer, reglage, surveillerErreurs, test, type Page } from "./aide";

/** Parcours d'entrée jusqu'à l'étape de l'âge, pour soi-même. */
async function jusquALAge(page: Page, prenom: string) {
  await page.goto("/");
  await page.getByRole("button", { name: /C.est parti/ }).click();
  await page.getByRole("button", { name: "Activer les notifications" }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByLabel(/Prénom ou surnom/).fill(prenom);
  await page.getByRole("button", { name: "Suivant" }).click();
}

/** Fin du parcours après l'étape de l'âge : ton, mots, puis les trois cartes. */
async function finirParcours(page: Page) {
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  await accepterAvertissement(page);
  await expect(page.getByRole("heading", { name: "Aujourd’hui", level: 1 })).toBeVisible();
}

/** L'autre téléphone tape le code affiché, sans rien envoyer. */
async function rejoindre(page: Page, code: string) {
  await reglage(page, "Un proche suit mes rappels");
  await page.getByRole("button", { name: "J’ai un code" }).click();
  await page.getByLabel(/code affiché sur l’autre téléphone/).fill(code);
  await page.getByRole("button", { name: "Se relier" }).click();
}

/** Le jeton que ce téléphone a créé pour être prévenu, lu dans sa base locale. */
async function jetonDemande(page: Page): Promise<string> {
  const lire = () =>
    page.evaluate(
      () =>
        new Promise<string>((ok, ko) => {
          const ouverture = indexedDB.open("mes-prises");
          ouverture.onerror = () => ko(ouverture.error);
          ouverture.onsuccess = () => {
            const requete = ouverture.result.transaction("pairs").objectStore("pairs").getAll();
            requete.onsuccess = () => {
              ouverture.result.close();
              const pairs = requete.result as { prevenirMoi?: Record<string, string> }[];
              ok(pairs.flatMap((p) => Object.values(p.prevenirMoi ?? {}))[0] ?? "");
            };
          };
        }),
    );
  await expect.poll(lire).not.toBe("");
  return lire();
}

test("S33 Un mineur montre son QR code dès l’âge ; son parent le relie et ajoute ses médicaments", async ({ browser, page }) => {
  test.setTimeout(240_000);
  const erreurs = surveillerErreurs(page);
  await jusquALAge(page, "Léo");
  await page.getByRole("button", { name: "Moins de 18 ans" }).click();
  await expect(page.getByText(/Avant 18\sans, ce sont tes parents qui ajoutent tes médicaments/)).toBeVisible();
  await expect(page.getByRole("img", { name: "QR code à scanner avec l’autre téléphone" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Plus tard" })).toBeVisible();
  const code = (await page.getByLabel("Code à donner").textContent()) ?? "";

  const contexte = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
  const parent = await contexte.newPage();
  await preparer(parent);
  await premierLancement(parent, { prenom: "Sarah", age: "40 à 59 ans" });
  await rejoindre(parent, code);
  await expect(parent.getByText(/Ce téléphone est relié à Léo\. Tu as reçu\s: Léo\./)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Ce téléphone est relié à Sarah\. Sarah peut maintenant ajouter tes médicaments/)).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Suivant" }).click();
  await finirParcours(page);

  // Sur le téléphone de Léo : aucun « Ajouter un médicament », seulement qui les ajoute.
  await expect(page.getByRole("button", { name: "Ajouter un médicament" })).toHaveCount(0);
  await onglet(page, "Mes rappels");
  await expect(page.getByRole("button", { name: "Ajouter un médicament" })).toHaveCount(0);
  await expect(page.getByText(/Tes médicaments sont ajoutés par Sarah/)).toBeVisible();

  // Le parent ajoute un médicament pour Léo ; il arrive tout seul chez Léo, réglé par Sarah.
  await choisirPersonne(parent, "Léo");
  await ajouterMedicament(parent, "Doliprane");
  await expect(page.getByRole("button", { name: /Doliprane/ })).toBeVisible({ timeout: 100_000 });
  await expect(page.getByText("Réglé par Sarah")).toBeVisible();
  await page.getByRole("button", { name: /Doliprane/ }).click();
  await expect(page.getByText(/Réglé par Sarah depuis son téléphone\. Pour changer quelque chose, demande-lui\./)).toBeVisible();
  await expect(page.getByRole("button", { name: /^Enregistrer/ })).toHaveCount(0);
  await page.locator(".app-retour").click();

  // Sarah demande à être prévenue quand Léo note une prise ; Léo le lit sur sa fiche (décision 79).
  await parent.getByRole("button", { name: /Doliprane/ }).click();
  // La case suit la base locale : elle se coche dès que la demande est écrite.
  const prevenir = parent.getByRole("checkbox", { name: "Me prévenir quand Léo note une prise" });
  await prevenir.click();
  await expect(prevenir).toBeChecked();
  const jeton = await jetonDemande(parent);
  await page.getByRole("button", { name: /Doliprane/ }).click();
  await expect(page.getByText(/Sarah reçoit une notification quand tu notes une prise\./)).toBeVisible({ timeout: 100_000 });
  await page.locator(".app-retour").click();
  // La prise de Léo part au relais avec le seul jeton de Sarah : ni nom, ni médicament.
  const envoi = page.waitForRequest((r) => r.url().endsWith("/v1/reveil") && r.postData() === JSON.stringify({ id: jeton }));
  await onglet(page, "Aujourd’hui");
  await page.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await envoi;

  // Relié, son menu du haut propose de se synchroniser avec Sarah, ou de relier un autre parent.
  await page.getByRole("button", { name: /Personne suivie\s: Léo/ }).click();
  await expect(page.getByRole("menuitem", { name: "Synchroniser avec Sarah" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Relier un autre parent" })).toBeVisible();
  await page.keyboard.press("Escape");
  await contexte.close();
  expect(erreurs).toEqual([]);
});

test("S33b Un mineur ne se relie qu’au téléphone d’un adulte", async ({ browser, page }) => {
  test.setTimeout(120_000);
  await jusquALAge(page, "Léo");
  await page.getByRole("button", { name: "Moins de 18 ans" }).click();
  const code = (await page.getByLabel("Code à donner").textContent()) ?? "";

  const contexte = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
  const autre = await contexte.newPage();
  await preparer(autre);
  // Ce téléphone note les prises d’un proche : l’âge de la personne qui le tient n’est pas connu.
  await premierLancement(autre, { proche: "Mamie" });
  await rejoindre(autre, code);
  await expect(autre.getByText(/Pour suivre un mineur, ce téléphone doit être celui d’un adulte/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/L’autre téléphone n’est pas celui d’un adulte/)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Afficher le QR code" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Plus tard" })).toBeVisible();
  await contexte.close();
});

test("S33c Un mineur seul finit la mise en route, sans pouvoir ajouter de médicament", async ({ page }) => {
  await premierLancement(page, { prenom: "Léo", age: "Moins de 18 ans" });
  await expect(page.getByRole("button", { name: "Ajouter un médicament" })).toHaveCount(0);
  await expect(page.getByRole("img", { name: "QR code à scanner avec l’autre téléphone" })).toBeVisible();
  await expect(page.getByText("Relier ton téléphone à celui d’un parent")).toBeVisible();
  // Ses propres rappels libres restent à lui.
  await page.getByRole("button", { name: "Ajouter un autre rappel" }).click();
  await expect(page.getByRole("heading", { name: "Ajouter un rappel" })).toBeVisible();
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Médicaments" }).click();
  await expect(page.getByRole("button", { name: "Ajouter un médicament" })).toHaveCount(0);
  await expect(page.getByText(/J.ai une ordonnance/)).toHaveCount(0);

  // Son téléphone est à lui seul (décision 77) : le menu du haut le relie à un parent, sans ajouter personne.
  await page.getByRole("button", { name: /Personne suivie\s: Léo/ }).click();
  await expect(page.getByRole("menuitem", { name: "Ajouter une personne" })).toHaveCount(0);
  await page.getByRole("menuitem", { name: "Relier à mon parent" }).click();
  await expect(page.getByRole("heading", { name: "Relier à mon parent", level: 1 })).toBeVisible();
  await expect(page.getByRole("img", { name: "QR code à scanner avec l’autre téléphone" })).toBeVisible();
  await page.getByRole("button", { name: "Retour", exact: true }).click();
  await reglage(page, "Personnes suivies");
  await expect(page.getByRole("button", { name: "Ajouter une personne" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Relier à mon parent" })).toBeVisible();
});

test("S33d Un adulte laisse un proche gérer ses médicaments, et garde les siens", async ({ browser, page }) => {
  test.setTimeout(240_000);
  await premierLancement(page, { prenom: "Jeanne", age: "75 ans et plus" });
  await reglage(page, "Un proche suit mes rappels");
  await page.getByRole("button", { name: "Inviter un proche" }).click();
  await page.getByRole("button", { name: "Afficher le QR code" }).click();
  const code = (await page.getByLabel("Code à donner").textContent()) ?? "";

  const contexte = await browser.newContext({ viewport: page.viewportSize() ?? undefined });
  const paul = await contexte.newPage();
  await preparer(paul);
  await premierLancement(paul, { prenom: "Paul", age: "40 à 59 ans" });
  await rejoindre(paul, code);
  await expect(paul.getByText(/Ce téléphone est relié à Jeanne/)).toBeVisible({ timeout: 60_000 });
  await expect(page.getByText(/Ce téléphone est relié à Paul/)).toBeVisible({ timeout: 30_000 });

  await page.getByRole("button", { name: "Modifier le lien avec Paul" }).click();
  const carte = page.getByRole("region", { name: /lien avec Paul/i });
  await expect(carte.getByLabel(/Laisser Paul gérer mes médicaments/)).not.toBeChecked();
  await carte.getByLabel(/Laisser Paul gérer mes médicaments/).check();
  await carte.getByRole("button", { name: "Enregistrer" }).click();

  await choisirPersonne(paul, "Jeanne");
  await ajouterMedicament(paul, "Kardegic");
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Médicaments" }).click();
  await expect(page.getByRole("button", { name: /Kardegic/ })).toBeVisible({ timeout: 100_000 });
  await expect(page.getByText("Réglé par Paul")).toBeVisible();
  // Paul demande à être prévenu ; Jeanne, adulte, l'accepte elle-même, décoché au départ (décision 79).
  await paul.getByRole("button", { name: /Kardegic/ }).click();
  const prevenir = paul.getByRole("checkbox", { name: "Me prévenir quand Jeanne note une prise" });
  await prevenir.click();
  await expect(prevenir).toBeChecked();
  const jeton = await jetonDemande(paul);
  await page.getByRole("button", { name: /Kardegic/ }).click();
  const accepter = page.getByRole("checkbox", { name: /^Prévenir Paul quand je note une prise/ });
  await expect(accepter).not.toBeChecked({ timeout: 100_000 });
  await accepter.click();
  await expect(accepter).toBeChecked();
  await page.locator(".app-retour").click();
  const envoi = page.waitForRequest((r) => r.url().endsWith("/v1/reveil") && r.postData() === JSON.stringify({ id: jeton }));
  await onglet(page, "Aujourd’hui");
  await page.getByRole("button", { name: "J’ai pris maintenant" }).click();
  await envoi;
  // Jeanne ajoute encore les siens, et les modifie.
  await ajouterMedicament(page, "Doliprane");
  await page.getByRole("button", { name: /Doliprane/ }).click();
  await expect(page.getByRole("heading", { name: "Modifier Doliprane" })).toBeVisible();
  await contexte.close();
});
