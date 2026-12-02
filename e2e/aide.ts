import { test as base, expect, type Locator, type Page } from "@playwright/test";

export { expect };
export type { Page };

/**
 * Les scénarios jouent l'app comme une app installée (écran d'accueil), avec les notifications accordées,
 * puisqu'elle ne fonctionne qu'ainsi. Le navigateur de test n'a pas de service de push : l'abonnement est simulé.
 * `test.use({ installee: false })` joue un visiteur dans le navigateur ; `notifications: "refusees"`, un refus.
 */
export const test = base.extend<{ installee: boolean; notifications: "accordees" | "refusees" }>({
  installee: [true, { option: true }],
  notifications: ["accordees", { option: true }],
  page: async ({ page, installee, notifications }, fournir) => {
    await preparer(page, { installee, notifications });
    await fournir(page);
  },
});

/** Prépare une page comme l'app installée, notifications accordées (ou non). Sert aussi au second téléphone. */
export async function preparer(page: Page, { installee = true, notifications = "accordees" }: { installee?: boolean; notifications?: "accordees" | "refusees" } = {}) {
  const context = page.context();
    if (notifications === "accordees") await context.grantPermissions(["notifications"]);
    await page.addInitScript(
      ({ installee, refus }) => {
        if (installee) {
          const d = window.matchMedia.bind(window);
          window.matchMedia = (q: string) =>
            q.includes("display-mode: standalone")
              ? ({ matches: true, media: q, onchange: null, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false } as MediaQueryList)
              : d(q);
        }
        if (refus) Notification.requestPermission = async () => "denied";
        if ("PushManager" in window) {
          const faux = {
            endpoint: "https://push.exemple.test/scenarios",
            expirationTime: null,
            options: {},
            getKey: () => null,
            toJSON: () => ({ endpoint: "https://push.exemple.test/scenarios", keys: { p256dh: "cle-de-test", auth: "auth-de-test" } }),
            unsubscribe: async () => true,
          };
          PushManager.prototype.subscribe = async () => faux as unknown as PushSubscription;
          PushManager.prototype.getSubscription = async () => faux as unknown as PushSubscription;
        }
      },
      { installee, refus: notifications === "refusees" },
    );
}

/** Échoue sur toute erreur de la console du navigateur ou réponse en 500. */
export function surveillerErreurs(page: Page): string[] {
  const erreurs: string[] = [];
  page.on("console", (m) => {
    // Le navigateur de test n'a pas de service de push : refus attendu, pas une erreur de l'app.
    if (m.type() === "error" && !/push service|AbortError: Registration failed/i.test(m.text())) erreurs.push(m.text());
  });
  page.on("pageerror", (e) => erreurs.push(e.message));
  page.on("response", (r) => r.status() >= 500 && erreurs.push(`${r.status()} ${r.url()}`));
  return erreurs;
}

export interface Choix {
  proche?: string;
  /** « Les miennes et celles d'un proche », avec le prénom du proche. */
  procheEnPlus?: string;
  prenom?: string;
  age?: string;
  /** Âge du proche suivi en plus de soi (« Les miennes et celles d’un proche »). */
  ageProche?: string;
  ton?: "On se tutoie" | "Vouvoyez-moi" | "Sobre, sans Mémé";
  /** Suivis à cocher en plus des médicaments (cochés par défaut). */
  suivis?: ("cycles" | "rappels")[];
}

const BOUTON_SUIVI = { cycles: /Mes règles et mon cycle/, rappels: /Le quotidien et les soins/ };

/** Premier lancement dans l'app installée : notifications, questions de Mémé, trois cartes à accepter, puis Aujourd'hui. */
export async function premierLancement(page: Page, c: Choix = {}) {
  await page.goto("/");
  await page.getByRole("button", { name: /C.est parti/ }).click();
  await page.getByRole("button", { name: "Activer les notifications" }).click();
  await expect(page.getByText(/C.est fait\s: je pourrai/)).toBeVisible();
  await page.getByRole("button", { name: "Suivant" }).click();
  if (c.proche) {
    await page.getByRole("button", { name: /^Celles d.un proche/ }).click();
    await page.getByLabel(/Prénom du proche/).fill(c.proche);
  }
  if (c.procheEnPlus) {
    await page.getByRole("button", { name: /Les miennes et celles d.un proche/ }).click();
    await page.getByLabel(/Prénom du proche/).fill(c.procheEnPlus);
  }
  await page.getByRole("button", { name: "Suivant" }).click();
  for (const x of c.suivis ?? ["rappels"]) await page.getByRole("button", { name: BOUTON_SUIVI[x] }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  if (c.prenom) await page.getByLabel(/Prénom ou surnom/).fill(c.prenom);
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByRole("button", { name: c.age ?? "18 à 39 ans" }).click();
  // Avant 18 ans, l'étape montre le QR code pour le parent, et se passe avec « Plus tard ».
  await page.getByRole("button", { name: /^(Suivant|Plus tard)$/ }).click();
  if (c.procheEnPlus) {
    await page.getByRole("button", { name: c.ageProche ?? "40 à 59 ans" }).click();
    await page.getByRole("button", { name: "Suivant" }).click();
  }
  if (c.ton) await page.getByRole("button", { name: c.ton }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByRole("button", { name: "Suivant" }).click();
  await accepterAvertissement(page);
  await expect(page.getByRole("heading", { name: "Aujourd’hui", level: 1 })).toBeVisible();
}

/** Les trois cartes « À lire avant de commencer », une à une, puis la case et Commencer. */
export async function accepterAvertissement(page: Page) {
  await expect(page.getByRole("heading", { name: "Un pense-bête, pas un médecin" })).toBeVisible();
  await page.getByRole("button", { name: /J.ai compris/ }).click();
  await expect(page.getByRole("heading", { name: /pas infaillible/ })).toBeVisible();
  await page.getByRole("button", { name: /J.ai compris/ }).click();
  await page.getByRole("button", { name: /D.accord/ }).click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Commencer" }).click();
}

/** Va dans un onglet de la barre du bas. */
export async function onglet(page: Page, nom: "Aujourd’hui" | "Calendrier" | "Mes rappels" | "Réglages") {
  await page.getByRole("navigation", { name: "Navigation" }).getByRole("button", { name: nom }).click();
}

/** Ouvre une page des Réglages depuis sa ligne (« Notifications », « Mémé »…). */
export async function reglage(page: Page, ligne: string | RegExp) {
  await onglet(page, "Réglages");
  const exact = typeof ligne === "string"; // « Mémé » ne doit pas trouver aussi « Envoyer Mémédoc à quelqu’un »
  await page.locator(".app-reglages-liste").getByRole("button", { name: ligne, exact }).click();
  await expect(page.getByRole("heading", { level: 1, name: ligne, exact })).toBeVisible();
}

/** Les heures fixes d'une fiche, choisies une à une dans le sélecteur puis ajoutées en puces. */
export const heuresFixes = (page: Page) => page.getByRole("group", { name: "Heures du rappel" });
export async function ajouterHeures(page: Page, ...heures: string[]) {
  for (const h of heures) {
    await page.getByLabel("Heure à ajouter").fill(h);
    await heuresFixes(page).getByRole("button", { name: "Ajouter" }).click();
  }
}

/** Choisit ce qui se compte : un bouton (« Gélules ») pour une unité courante, sinon « Autre » et son champ. */
export async function choisirUnite(page: Page, unite: string) {
  const courantes: Record<string, string> = { gélule: "Gélules", comprimé: "Comprimés", sachet: "Sachets", ampoule: "Ampoules", goutte: "Gouttes" };
  if (courantes[unite]) return page.getByRole("button", { name: courantes[unite], exact: true }).click();
  await page.getByRole("button", { name: "Autre", exact: true }).click();
  await page.getByLabel("Quoi, au singulier").fill(unite);
}

/** Passe à l'étape suivante de l'ajout guidé d'un médicament. */
export const suivant = (page: Page) => page.getByRole("button", { name: "Suivant", exact: true }).click();

/**
 * Remplit l'ajout pas à pas d'un nouveau médicament jusqu'au récapitulatif, déjà ouvert sur la première étape.
 * `rappel` règle l'étape des notifications ; sans `jours`, le traitement est « Sans date de fin ».
 */
export async function etapesMedicament(page: Page, o: { nom: string; /** Ce qui se compte : « gélule » par défaut. */ dose?: string; max: string; intervalle: string; jours?: string; rappel?: () => Promise<void> }) {
  await page.getByLabel("Nom du médicament").fill(o.nom);
  await suivant(page);
  // La dose : ce qui se compte (« gélule »), le nombre par prise reste à 1.
  await choisirUnite(page, o.dose ?? "gélule");
  await suivant(page);
  await page.getByLabel("Maximum par jour").fill(o.max);
  await suivant(page);
  await page.getByLabel(/Intervalle minimum/).fill(o.intervalle);
  await suivant(page);
  if (o.jours) await page.getByLabel("Nombre de jours").fill(o.jours);
  else await page.getByRole("checkbox", { name: /Sans date de fin/ }).check();
  await suivant(page);
  await o.rappel?.();
  await suivant(page);
}

/** Quitte le pas à pas d'un ajout pour la fiche complète (l'app retient ensuite ce choix). */
export const ficheComplete = (page: Page) => page.getByRole("button", { name: "Tout remplir d’un coup" }).click();

/** Ajoute une substance au récapitulatif de l'ajout guidé. */
export async function ajouterSubstance(page: Page, nom: string, mg: string) {
  await page.getByRole("button", { name: "Ajouter une substance" }).click();
  await page.getByLabel(/Substance/).last().fill(nom);
  await page.getByLabel(/mg par|Quantité/).last().fill(mg);
}

/** Ajoute un médicament à la main. Valeurs de test, pas des recommandations. */
export async function ajouterMedicament(page: Page, nom: string, intervalle = "6", max = "3", mg = "") {
  await onglet(page, "Mes rappels");
  await page.getByRole("tab", { name: "Médicaments" }).click();
  await page.getByRole("button", { name: "Ajouter un médicament" }).first().click();
  await etapesMedicament(page, { nom, max, intervalle, jours: "30" });
  if (mg) await ajouterSubstance(page, "Paracétamol", mg);
  await page.getByRole("checkbox", { name: /viennent de l.ordonnance/ }).check();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByRole("button", { name: new RegExp(nom) })).toBeVisible();
}

/** Lit ou écrit les réglages dans IndexedDB, pour simuler le temps qui passe. */
export async function modifierReglages(page: Page, x: Record<string, unknown>) {
  await page.evaluate(async (x) => {
    const db: IDBDatabase = await new Promise((ok, ko) => {
      const r = indexedDB.open("mes-prises");
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
    const tx = db.transaction("reglages", "readwrite");
    const st = tx.objectStore("reglages");
    const actuel: { cle: string; valeur: Record<string, unknown> } = await new Promise((ok) => {
      const g = st.get("reglages");
      g.onsuccess = () => ok(g.result);
    });
    st.put({ ...actuel, valeur: { ...actuel.valeur, ...x } });
    await new Promise((ok) => (tx.oncomplete = ok));
    db.close();
  }, x);
}

/** Les alertes de l'app (sans l'annonceur de navigation de Next.js, toujours présent et vide). */
// Le titre annoncé par Next.js à chaque écran (« Calendrier · Mémédoc ») n’est pas une alerte de l’app.
export const alerte = (page: Page) => page.locator("[role=alert]:not(#__next-route-announcer__)").filter({ hasText: /\S/ });

/** Le message bref du bas de l'écran (Sonner), qui annonce lui-même son texte. */
export const toast = (page: Page, texte: string | RegExp) => page.locator("[data-sonner-toast]").filter({ hasText: texte });

/** Ajoute des jours de règles dans IndexedDB (suivi des cycles), comme s'ils avaient été notés avant. */
export async function noterJoursDeRegles(page: Page, jours: string[]) {
  await page.evaluate(async (jours) => {
    const db: IDBDatabase = await new Promise((ok, ko) => {
      const r = indexedDB.open("mes-prises");
      r.onsuccess = () => ok(r.result);
      r.onerror = () => ko(r.error);
    });
    const reglages: { valeur: { patientId: string } } = await new Promise((ok) => {
      const g = db.transaction("reglages").objectStore("reglages").get("reglages");
      g.onsuccess = () => ok(g.result);
    });
    const tx = db.transaction("jours", "readwrite");
    for (const jour of jours)
      tx.objectStore("jours").put({ profilId: reglages.valeur.patientId, jour, regles: true, flux: null, symptomes: [], note: "", cycleInhabituel: false, finDesRegles: false, modifieLe: 1 });
    await new Promise((ok) => (tx.oncomplete = ok));
    db.close();
  }, jours);
}

/** Touche un jour ("AAAA-MM-JJ") sur un calendrier, en changeant de mois s'il n'est pas affiché. */
export async function toucherJour(calendrier: Locator, jour: string) {
  const cible = calendrier.locator(`[data-day="${jour}"] button`);
  for (let i = 0; i < 24 && (await cible.count()) === 0; i++) {
    const premier = await calendrier.locator("[data-day]").first().getAttribute("data-day");
    await calendrier.getByRole("button", { name: premier && jour < premier ? /précédent/i : /suivant/i }).click();
  }
  await cible.click();
}

/** Ajoute une personne suivie depuis Réglages. */
export async function ajouterPersonne(page: Page, prenom: string, age = "40 à 59 ans", poids = "") {
  await reglage(page, "Personnes suivies");
  await page.getByRole("button", { name: "Ajouter une personne" }).click();
  const fiche = page.getByRole("region", { name: "Ajouter une personne" });
  await fiche.getByLabel(/Prénom ou surnom/).fill(prenom);
  await fiche.getByLabel(/Âge/).selectOption({ label: age });
  if (poids) await fiche.getByLabel(/Poids/).fill(poids);
  await fiche.getByRole("button", { name: "Enregistrer" }).click();
}

/** Change de personne suivie avec le sélecteur du haut de l'écran. */
export async function choisirPersonne(page: Page, prenom: string) {
  await page.getByRole("button", { name: /Personne suivie/ }).click();
  await page.getByRole("menuitemradio", { name: new RegExp(prenom) }).click();
  await expect(page.getByRole("button", { name: new RegExp(`Personne suivie : ${prenom}`) })).toBeVisible();
}

/** Une action d'une prise du Calendrier, par son menu « … » (la première prise du médicament nommé). */
export async function actionPrise(page: Page, medicament: string, action: "Changer l’heure" | "Supprimer la prise") {
  await page.getByRole("button", { name: new RegExp(`^Actions de la prise de ${medicament}`) }).first().click();
  await page.getByRole("menuitem", { name: action }).click();
}

/** Exporte les prises du Calendrier, par le menu « Exporter ». */
export async function exporter(page: Page, format: "Tableau (Excel, Sheets)" | "PDF pour le médecin") {
  await page.getByRole("button", { name: /^Exporter/ }).click();
  await page.getByRole("menuitem", { name: format }).click();
}
