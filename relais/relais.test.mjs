import { test, after } from "node:test";
import assert from "node:assert/strict";
import * as webpush from "web-push";
import WebSocket from "ws";

const k = webpush.generateVAPIDKeys();
process.env.VAPID_PUBLIC_KEY = k.publicKey;
process.env.VAPID_PRIVATE_KEY = k.privateKey;
process.env.DB_PATH = `/tmp/relais-test-${process.pid}.sqlite`;
process.env.PORT = "18787";
process.env.ADMIN_ORIGINE = "http://localhost:4173";
process.env.CODE_INSCRIPTION_TEST = "TEST-CODE-0001";
process.env.SERVICES_PUSH_EN_PLUS = "push.example.invalid";
const { serveur, db, compteurs, adressePushAutorisee, adresseClient } = await import("./server.mjs");
const base = "http://localhost:18787";
after(() => serveur.close());

const appareil = crypto.randomUUID();
const abonnement = { endpoint: "https://push.example.invalid/abc", keys: { p256dh: "x".repeat(87), auth: "y".repeat(22) } };

test("donne la clé VAPID publique", async () => {
  const r = await (await fetch(`${base}/v1/vapid`)).json();
  assert.equal(r.cle, k.publicKey);
});

test("remplace les rappels d'un appareil, sans rien d'autre que heure et jeton", async () => {
  const put = (rappels) => fetch(`${base}/v1/rappels`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ appareil, abonnement, rappels }) });
  assert.equal((await put([{ id: "jetonAAAAAAAA", envoyerA: Date.now() + 3600e3 }, { id: "jetonBBBBBBBB", envoyerA: Date.now() + 7200e3 }])).status, 204);
  assert.equal(db.prepare("SELECT count(*) n FROM rappels WHERE appareil = ?").get(appareil).n, 2);
  assert.equal((await put([{ id: "jetonCCCCCCCC", envoyerA: Date.now() + 3600e3 }])).status, 204);
  const lignes = db.prepare("SELECT * FROM rappels WHERE appareil = ?").all(appareil);
  assert.deepEqual(lignes.map((l) => l.id), ["jetonCCCCCCCC"]);
  assert.deepEqual(Object.keys(lignes[0]).sort(), ["appareil", "auth", "endpoint", "envoyer_a", "id", "p256dh"]);
});

test("refuse les données invalides", async () => {
  const r = await fetch(`${base}/v1/rappels`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ appareil: "pas-un-uuid", rappels: [] }) });
  assert.equal(r.status, 400);
  const loin = await fetch(`${base}/v1/rappels`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ appareil, abonnement, rappels: [{ id: "jetonDDDDDDDD", envoyerA: Date.now() + 2 * 365 * 864e5 }] }) });
  assert.equal(loin.status, 400);
});

test("accepte un rappel lointain (cycle, pause de plaquette) sans rejeter les autres", async () => {
  const r = await fetch(`${base}/v1/rappels`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ appareil, abonnement, rappels: [{ id: "jetonProche01", envoyerA: Date.now() + 3600e3 }, { id: "jetonCycle001", envoyerA: Date.now() + 25 * 864e5 }] }) });
  assert.equal(r.status, 204);
  assert.equal(db.prepare("SELECT count(*) n FROM rappels WHERE appareil = ?").get(appareil).n, 2);
});

test("au-delà de 50 rappels, garde les 50 plus proches au lieu de tout refuser", async () => {
  const rappels = Array.from({ length: 60 }, (_, i) => ({ id: `jetonN${String(i).padStart(7, "0")}`, envoyerA: Date.now() + (60 - i) * 60e3 }));
  const r = await fetch(`${base}/v1/rappels`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ appareil, abonnement, rappels }) });
  assert.equal(r.status, 204);
  const ids = db.prepare("SELECT id FROM rappels WHERE appareil = ?").all(appareil).map((l) => l.id);
  assert.equal(ids.length, 50);
  // Les 10 plus lointains (i = 0 à 9) sont laissés au prochain recalcul.
  assert.ok(!ids.includes("jetonN0000000") && ids.includes("jetonN0000059"));
});

test("efface un rappel dû au moment de l'envoi", async () => {
  const { envoyerDus } = await import("./server.mjs");
  db.prepare("UPDATE rappels SET envoyer_a = 0 WHERE appareil = ?").run(appareil);
  await envoyerDus();
  assert.equal(db.prepare("SELECT count(*) n FROM rappels WHERE appareil = ?").get(appareil).n, 0);
});

test("à heure ronde, envoie tous les rappels dus d'un coup, au-delà d'un lot", async () => {
  const { envoyerDus } = await import("./server.mjs");
  const inserer = db.prepare("INSERT INTO rappels (id, appareil, endpoint, p256dh, auth, envoyer_a) VALUES (?, ?, ?, ?, ?, 0)");
  db.exec("BEGIN");
  for (let i = 0; i < 1200; i++) inserer.run(`pic${String(i).padStart(8, "0")}`, crypto.randomUUID(), `https://push.example.invalid/${i}`, "x".repeat(87), "y".repeat(22));
  db.exec("COMMIT");
  await envoyerDus();
  assert.equal(db.prepare("SELECT count(*) n FROM rappels WHERE id LIKE 'pic%'").get().n, 0);
});

test("garde un jeton de réveil par téléphone lié, et ne dit pas s'il existe", async () => {
  const put = (reveils) => fetch(`${base}/v1/rappels`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ appareil, abonnement, rappels: [], reveils }) });
  assert.equal((await put(["reveilAAAAAAAA", "reveilBBBBBBBB"])).status, 204);
  assert.equal(db.prepare("SELECT count(*) n FROM reveils WHERE appareil = ?").get(appareil).n, 2);
  assert.deepEqual(Object.keys(db.prepare("SELECT * FROM reveils WHERE appareil = ?").get(appareil)).sort(), ["appareil", "auth", "endpoint", "id", "p256dh"]);
  assert.equal((await put(["reveilCCCCCCCC"])).status, 204);
  assert.deepEqual(db.prepare("SELECT id FROM reveils WHERE appareil = ?").all(appareil).map((l) => l.id), ["reveilCCCCCCCC"]);
  const reveiller = (id) => fetch(`${base}/v1/reveil`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
  assert.equal((await reveiller("reveilCCCCCCCC")).status, 204);
  assert.equal((await reveiller("inconnuDDDDDDDD")).status, 204);
  assert.equal((await reveiller("x")).status, 400);
  // Un jeton par téléphone lié et par rappel suivi : jusqu'à 100 par téléphone (décision 79), pas plus.
  assert.equal((await put(Array.from({ length: 100 }, (_, i) => `reveil${String(i).padStart(8, "0")}`))).status, 204);
  assert.equal((await put(Array.from({ length: 101 }, (_, i) => `reveil${String(i).padStart(8, "0")}`))).status, 400);
});

test("n'envoie qu'aux services de push des navigateurs", async () => {
  for (const ok of [
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/abc",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
  ]) assert.equal(adressePushAutorisee(ok), true, ok);
  for (const ko of [
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com:8443/abc",
    "https://evilfcm.googleapis.com.attaquant.fr/abc",
    "https://attaquant.fr/fcm.googleapis.com",
    "https://user@fcm.googleapis.com/abc",
    "https://169.254.169.254/latest/meta-data",
    "https://localhost/abc",
    "pas une adresse",
  ]) assert.equal(adressePushAutorisee(ko), false, ko);
  const r = await fetch(`${base}/v1/rappels`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ appareil, abonnement: { ...abonnement, endpoint: "https://attaquant.fr/x" }, rappels: [{ id: "jetonEEEEEEEE", envoyerA: Date.now() + 3600e3 }] }),
  });
  assert.equal(r.status, 400);
});

test("compte les requêtes par téléphone, même derrière le proxy", () => {
  // Connexion directe d'un téléphone : son adresse, et un X-Forwarded-For inventé ne change rien.
  assert.equal(adresseClient("203.0.113.7", "198.51.100.1"), "203.0.113.7");
  // Derrière le proxy (adresse privée) : la dernière adresse, celle que le proxy a ajoutée.
  assert.equal(adresseClient("10.0.1.5", "198.51.100.1, 203.0.113.7"), "203.0.113.7");
  assert.equal(adresseClient("::ffff:172.18.0.3", "203.0.113.8"), "203.0.113.8");
  assert.notEqual(adresseClient("10.0.1.5", "203.0.113.7"), adresseClient("10.0.1.5", "203.0.113.8"));
  // Le proxy sans en-tête : son adresse, comme avant.
  assert.equal(adresseClient("10.0.1.5", undefined), "10.0.1.5");
});

test("supprime tous les rappels d'un appareil", async () => {
  assert.equal((await fetch(`${base}/v1/appareils/${appareil}`, { method: "DELETE" })).status, 204);
  assert.equal(db.prepare("SELECT count(*) n FROM reveils WHERE appareil = ?").get(appareil).n, 0);
});

test("met en relation deux téléphones d'une même salle et relaie leurs messages", async () => {
  const salle = "0123456789abcdef0123456789abcdef";
  const ouvrir = () => new Promise((ok) => { const ws = new WebSocket(`ws://localhost:18787/v1/signal?salle=${salle}`); const msgs = []; ws.on("message", (m) => msgs.push(JSON.parse(String(m)))); ws.on("open", () => ok({ ws, msgs })); });
  const a = await ouvrir();
  const b = await ouvrir();
  await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(a.msgs[0], { type: "pret", initiateur: true });
  assert.deepEqual(b.msgs[0], { type: "pret", initiateur: false });
  a.ws.send(JSON.stringify({ type: "relai", data: { type: "offer", sdp: "v=0" } }));
  await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(b.msgs[1], { type: "relai", data: { type: "offer", sdp: "v=0" } });
  const c = await ouvrir();
  await new Promise((r) => setTimeout(r, 100));
  assert.deepEqual(c.msgs[0], { type: "plein" });
  a.ws.close(); b.ws.close();
});

// --- Compteurs anonymes ----------------------------------------------------------------
const signaler = (corps) => fetch(`${base}/v1/compteurs`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) });
const valeur = (nom) => Number(db.prepare("SELECT coalesce(sum(valeur), 0) AS n FROM compteurs WHERE nom = ?").get(nom).n);

test("compte une installation et une ouverture, sans rien garder d'autre qu'un total par jour", async () => {
  const avant = valeur("actif_jour");
  assert.equal((await signaler({ installation: true, jour: true, semaine: true, mois: true })).status, 204);
  assert.equal((await signaler({ jour: true })).status, 204);
  assert.equal(valeur("installation"), 1);
  assert.equal(valeur("actif_jour"), avant + 2);
  assert.equal(valeur("actif_semaine"), 1);
  const colonnes = Object.keys(db.prepare("SELECT * FROM compteurs LIMIT 1").get()).sort();
  assert.deepEqual(colonnes, ["jour", "nom", "valeur"]);
});

test("refuse un signal qui contiendrait autre chose", async () => {
  for (const corps of [{}, { jour: 2 }, { jour: true, appareil: "abc" }, [true], "jour", null]) {
    assert.equal((await signaler(corps)).status, 400, JSON.stringify(corps));
  }
});

test("relève le nombre d'appareils qui attendent un rappel, et garde le maximum du jour", async () => {
  const autre = crypto.randomUUID();
  const put = (a) => fetch(`${base}/v1/rappels`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ appareil: a, abonnement, rappels: [{ id: `jeton${a.slice(0, 8)}`, envoyerA: Date.now() + 3600e3 }] }) });
  await put(appareil);
  await put(autre);
  assert.equal(compteurs.releverAppareils(), 2);
  await fetch(`${base}/v1/appareils/${autre}`, { method: "DELETE" });
  assert.equal(compteurs.releverAppareils(), 1);
  const jour = compteurs.jourDe(Date.now());
  assert.equal(db.prepare("SELECT valeur FROM compteurs WHERE jour = ? AND nom = 'appareils_rappels'").get(jour).valeur, 2);
  await fetch(`${base}/v1/appareils/${appareil}`, { method: "DELETE" });
});

// --- Accès aux statistiques par passkey ------------------------------------------------------
const poster = (chemin, corps, enTetes = {}) => fetch(`${base}${chemin}`, { method: "POST", headers: { "content-type": "application/json", ...enTetes }, body: JSON.stringify(corps) });

test("les statistiques demandent une session ouverte par passkey", async () => {
  assert.equal((await fetch(`${base}/v1/admin/stats`)).status, 401);
  assert.equal((await fetch(`${base}/v1/admin/stats`, { headers: { authorization: `Bearer ${"a".repeat(43)}` } })).status, 401);
  assert.equal((await fetch(`${base}/v1/admin/cles`)).status, 401);
});

test("sans passkey, l'inscription s'ouvre seulement avec le code du journal", async () => {
  assert.deepEqual(await (await fetch(`${base}/v1/admin/etat`)).json(), { inscriptionOuverte: true });
  assert.equal((await poster("/v1/admin/inscription/options", { code: "MAUVAIS" })).status, 403);
  const r = await poster("/v1/admin/inscription/options", { code: "test-code-0001" });
  assert.equal(r.status, 200);
  const options = await r.json();
  assert.equal(options.rp.id, "localhost");
  assert.equal(options.authenticatorSelection.userVerification, "required");
});

test("une réponse de passkey inventée est refusée", async () => {
  const faux = { id: "abc", rawId: "abc", type: "public-key", response: { clientDataJSON: "e30", attestationObject: "e30" }, clientExtensionResults: {} };
  assert.equal((await poster("/v1/admin/inscription/verification", { code: "TEST-CODE-0001", reponse: faux })).status, 400);
  assert.equal((await poster("/v1/admin/connexion/verification", { reponse: { ...faux, response: {} } })).status, 401);
});
