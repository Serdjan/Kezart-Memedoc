import { ajouterMedicament, ajouterPersonne, alerte, choisirPersonne, expect, onglet, premierLancement, reglage, test } from "./aide";

test("S29 Un parent suit ses prises et celles de son enfant sur le même téléphone", async ({ page }) => {
  await premierLancement(page, { prenom: "Sam", age: "40 à 59 ans" });
  await ajouterMedicament(page, "Doliprane");
  // Une seule personne : le sélecteur est déjà là, pour en ajouter une.
  await page.getByRole("button", { name: /Personne suivie\s: Sam/ }).click();
  await expect(page.getByRole("menuitem", { name: /Ajouter une personne/ })).toBeVisible();
  await page.keyboard.press("Escape");

  await ajouterPersonne(page, "Léo", "Moins de 18 ans", "18");
  await expect(page.getByRole("button", { name: /Personne suivie\s: Léo/ })).toBeVisible();
  await expect(page.locator(".app-personnes")).toContainText("18 kg");

  // Léo n'a encore rien : ses rappels sont vides, ceux de Sam ne se mélangent pas.
  await onglet(page, "Aujourd’hui");
  await expect(page.getByText("Doliprane")).toHaveCount(0);
  await expect(page.getByText(/médicaments de Léo|médocs de Léo/).first()).toBeVisible();

  // Sa fiche rappelle son poids et demande la ligne de la notice, sans calculer de dose.
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Médicaments" }).click();
  await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
  await expect(page.getByText(/Pour Léo \(18 kg\).*notice.*ne calcule aucune dose/)).toBeVisible();
  await page.getByRole("button", { name: /Annuler|Retour/ }).first().click();

  // On revient à Sam en un geste.
  await choisirPersonne(page, "Sam");
  await onglet(page, "Aujourd’hui");
  await expect(page.getByText("Doliprane").first()).toBeVisible();
});

test("S29b Sans adulte déclaré sur le téléphone, on ne peut pas ajouter un enfant", async ({ page }) => {
  // Le téléphone note les prises d’un proche : l’âge de la personne qui le tient n’est pas connu.
  await premierLancement(page, { proche: "Mamie", age: "75 ans et plus" });
  await ajouterPersonne(page, "Léo", "Moins de 18 ans");
  await expect(alerte(page)).toContainText("Un enfant se suit depuis le téléphone d’un adulte");
  // Un proche adulte, lui, s'ajoute sans condition.
  await page.getByRole("region", { name: "Ajouter une personne" }).getByLabel(/Prénom ou surnom/).fill("Maman");
  await page.getByRole("region", { name: "Ajouter une personne" }).getByLabel(/Âge/).selectOption({ label: "75 ans et plus" });
  await page.getByRole("region", { name: "Ajouter une personne" }).getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("button", { name: /Personne suivie\s: Maman/ })).toBeVisible();
});

test("S29c La mise en route suit à la fois soi et un proche", async ({ page }) => {
  await premierLancement(page, { prenom: "Sam", procheEnPlus: "Maman", ageProche: "75 ans et plus" });
  await expect(page.getByRole("button", { name: /Personne suivie\s: Sam/ })).toBeVisible();
  await choisirPersonne(page, "Maman");
  await reglage(page, "Personnes suivies");
  await expect(page.locator(".app-personnes")).toContainText("Maman");
  // L'âge du proche, demandé au parcours, est enregistré dans sa fiche.
  await expect(page.locator(".app-personnes")).toContainText("75 ans et plus");
  await reglage(page, "Plafonds par substance");
  await expect(page.getByRole("group", { name: /Plafonds de Maman/ })).toBeVisible();
});

test("S29d Un téléphone d’avant les personnes suivies garde tout, rangé sous sa personne", async ({ page }) => {
  // Base locale telle qu'une version précédente la laissait (Dexie version 1), avec un proche et un plafond.
  await page.goto("/mentions-legales");
  await page.evaluate(async () => {
    await new Promise<void>((ok) => {
      const r = indexedDB.open("mes-prises", 10);
      r.onupgradeneeded = () => {
        const b = r.result;
        b.createObjectStore("medicaments", { keyPath: "id" }).createIndex("statut", "statut");
        const p = b.createObjectStore("prises", { keyPath: "id" });
        p.createIndex("medicamentId", "medicamentId");
        p.createIndex("prisA", "prisA");
        b.createObjectStore("substances", { keyPath: "id" });
        b.createObjectStore("personnes", { keyPath: "id" });
        b.createObjectStore("rappels", { keyPath: "jeton" }).createIndex("medicamentId", "medicamentId");
        b.createObjectStore("reports", { keyPath: "id", autoIncrement: true }).createIndex("medicamentId", "medicamentId");
        b.createObjectStore("pairs", { keyPath: "id" });
        b.createObjectStore("reglages", { keyPath: "cle" });
      };
      r.onsuccess = () => {
        const tx = r.result.transaction(["medicaments", "reglages"], "readwrite");
        tx.objectStore("medicaments").put({
          id: "ancien", nom: "Lamaline", intervalleMinH: 6, maxPar24h: 3, statut: "actif", modifieLe: 1, modifiePar: "app",
          substances: [{ substanceId: "paracetamol", quantiteMgParPrise: 300 }], formeDose: "1 gélule", consignes: "", dateFin: null,
          modeNotification: "aucun", heuresFixes: [], relance: false,
        });
        tx.objectStore("reglages").put({
          cle: "reglages",
          valeur: {
            appareilId: "app", moi: { id: "moi", nom: "Sam" }, patientId: "pat", consentementLe: 1, procheNom: "Jeanne", age: "75-plus",
            plafonds: [{ substanceId: "paracetamol", plafondMg24h: 2000 }], plafondsModifiesLe: 1, notificationsActives: true,
            miseEnRouteRangeeLe: 1, tonNotifications: "mamie", vocabulaire: "medocs",
          },
        });
        tx.oncomplete = () => {
          r.result.close();
          ok();
        };
      };
    });
  });
  await page.goto("/");
  await reglage(page, "Personnes suivies");
  await expect(page.locator(".app-personnes")).toContainText("Jeanne");
  await expect(page.locator(".app-personnes")).toContainText("75 ans et plus");
  await reglage(page, "Plafonds par substance");
  await expect(page.getByLabel(/Paracétamol \(mg\)/)).toHaveValue("2000");
  await onglet(page, "Mes rappels");
  await expect(page.getByRole("button", { name: /Lamaline/ })).toBeVisible();
});

test("S29e « Ajouter une personne » depuis le sélecteur propose aussi de relier son téléphone, sans fenêtre par-dessus", async ({ page }) => {
  await premierLancement(page, { prenom: "Sam", procheEnPlus: "Maman" });
  await page.getByRole("button", { name: /Personne suivie/ }).click();
  await page.getByRole("menuitem", { name: /Ajouter une personne/ }).click();
  const ecran = page.getByRole("region", { name: "Ajouter une personne" });
  await expect(ecran).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  // L'écran remplace celui de l'onglet : son titre est le seul de la page, aucun titre d'onglet au-dessus.
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1, name: "Ajouter une personne" })).toBeVisible();
  await ecran.getByRole("tab", { name: "Avec son téléphone" }).click();
  await expect(ecran.getByRole("button", { name: /Inviter un proche|Afficher un code/ })).toBeVisible();
  await expect(ecran.getByRole("button", { name: "J’ai un code" })).toBeVisible();
  await ecran.getByRole("button", { name: "Retour" }).click();
  await expect(ecran).toHaveCount(0);
});
