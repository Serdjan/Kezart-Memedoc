/**
 * Relais aveugle de « Mémédoc ».
 *
 * Quatre rôles, et rien d'autre :
 *  1. Rappels : un appareil confie des heures d'envoi et des jetons aléatoires.
 *     À l'heure dite, le relais envoie le jeton par Web Push, puis efface la ligne.
 *     Il ne reçoit jamais un nom de médicament, une prise, un compte ou un e-mail.
 *  2. Mise en relation WebRTC : il fait passer l'offre et la réponse entre deux
 *     téléphones d'une même salle, en mémoire seulement, puis oublie tout.
 *  3. Réveil d'un proche : chaque téléphone confie, avec son abonnement, un jeton aléatoire par
 *     téléphone lié, et un par rappel suivi dont il veut savoir quand il est fait (décision 79).
 *     Le téléphone lié, qui seul connaît ce jeton, demande « envoie-le » : le relais envoie ce jeton
 *     par Web Push. Le texte (« Papa veut se synchroniser », « Léa a fait ses exercices ») est écrit
 *     sur le téléphone qui reçoit, à partir de sa base locale : le relais ne connaît aucun nom.
 *  4. Statistiques : des totaux par jour (installations, appareils actifs), sans aucun
 *     identifiant, lisibles seulement après connexion par passkey (voir compteurs.mjs, admin.mjs).
 *
 * Aucun journal d'accès, aucune adresse IP enregistrée.
 */
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import * as webpush from "web-push";
import { WebSocketServer } from "ws";
import { creerCompteurs } from "./compteurs.mjs";
import { creerAdmin } from "./admin.mjs";

const PORT = Number(process.env.PORT ?? 8787);
const ORIGINES = (process.env.APP_ORIGIN ?? "*").split(",").map((s) => s.trim());
const FICHIER_BASE = process.env.DB_PATH ?? "./data/relais.sqlite";
const { VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT = "mailto:contact@example.org" } = process.env;
const MAX_RAPPELS_PAR_APPAREIL = 50;
/** Un jeton par téléphone lié et par rappel suivi (décision 79). */
const MAX_REVEILS_PAR_APPAREIL = 100;
/** Un même téléphone ne peut être réveillé qu'une fois par minute. */
const INTERVALLE_REVEIL_MS = 60_000;
/** Au-delà, une heure n'a pas de sens : la pause d'une plaquette peut durer jusqu'à un an (PLAQUETTE_MAX_JOURS). */
const HORIZON_MAX_MS = 400 * 24 * 3600_000;
/** Notifications envoyées en même temps : à 8 h pile, des milliers de rappels tombent ensemble. */
const ENVOIS_SIMULTANES = 50;
/** Un service de push qui ne répond pas en 10 s est abandonné, sinon il bloquerait tous les envois suivants. */
const DELAI_ENVOI_MS = 10_000;
/** Attentes avant de réessayer un envoi refusé pour une raison passagère (coupure réseau, 429, 5xx). */
const REPRISES_MS = [2_000, 8_000];
/** Erreurs réseau passagères : la connexion a lâché ou le service n'a pas répondu à temps. */
const COUPURES = new Set(["ECONNRESET", "ECONNREFUSED", "ETIMEDOUT", "EPIPE", "EAI_AGAIN"]);
const DUREE_SALLE_MS = 2 * 60_000;
/** Adresse de la page des statistiques (https://memedoc.fr) : la passkey y est liée. Par défaut, l'origine de l'app. */
const ORIGINE_ADMIN = process.env.ADMIN_ORIGINE ?? (ORIGINES.length === 1 && ORIGINES[0] !== "*" ? ORIGINES[0] : "");

if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
  console.error("VAPID_PUBLIC_KEY et VAPID_PRIVATE_KEY sont obligatoires (npm run vapid pour en générer).");
  process.exit(1);
}
webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

// --- Base : une seule table ------------------------------------------------------
mkdirSync(dirname(FICHIER_BASE), { recursive: true });
const db = new DatabaseSync(FICHIER_BASE);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS rappels (
    id         TEXT PRIMARY KEY,   -- jeton aléatoire choisi par l'appareil
    appareil   TEXT NOT NULL,      -- identifiant aléatoire, sans lien avec une personne
    endpoint   TEXT NOT NULL,
    p256dh     TEXT NOT NULL,
    auth       TEXT NOT NULL,
    envoyer_a  INTEGER NOT NULL    -- millisecondes UTC
  );
  CREATE INDEX IF NOT EXISTS rappels_envoyer_a ON rappels (envoyer_a);
  CREATE INDEX IF NOT EXISTS rappels_appareil ON rappels (appareil);
  CREATE TABLE IF NOT EXISTS reveils (
    id         TEXT PRIMARY KEY,   -- jeton aléatoire, connu seulement du téléphone lié
    appareil   TEXT NOT NULL,
    endpoint   TEXT NOT NULL,
    p256dh     TEXT NOT NULL,
    auth       TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS reveils_appareil ON reveils (appareil);
`);
const q = {
  supprimerAppareil: db.prepare("DELETE FROM rappels WHERE appareil = ?"),
  inserer: db.prepare("INSERT OR REPLACE INTO rappels (id, appareil, endpoint, p256dh, auth, envoyer_a) VALUES (?, ?, ?, ?, ?, ?)"),
  dus: db.prepare("SELECT * FROM rappels WHERE envoyer_a <= ? ORDER BY envoyer_a LIMIT 500"),
  supprimer: db.prepare("DELETE FROM rappels WHERE id = ?"),
  supprimerEndpoint: db.prepare("DELETE FROM rappels WHERE endpoint = ?"),
  supprimerReveilsAppareil: db.prepare("DELETE FROM reveils WHERE appareil = ?"),
  insererReveil: db.prepare("INSERT OR REPLACE INTO reveils (id, appareil, endpoint, p256dh, auth) VALUES (?, ?, ?, ?, ?)"),
  reveil: db.prepare("SELECT * FROM reveils WHERE id = ?"),
  supprimerReveilsEndpoint: db.prepare("DELETE FROM reveils WHERE endpoint = ?"),
};

const compteurs = creerCompteurs(db, { fuseau: process.env.FUSEAU ?? "Europe/Paris" });
// Le nombre d'appareils qui attendent un rappel, relevé chaque heure (on garde le maximum du jour).
compteurs.releverAppareils();
setInterval(() => compteurs.releverAppareils(), 3600_000).unref();

const admin = ORIGINE_ADMIN
  ? creerAdmin(db, {
      origine: ORIGINE_ADMIN,
      // Réservé aux scénarios de test : en production, le code est tiré au hasard et écrit au journal.
      codeImpose: process.env.CODE_INSCRIPTION_TEST,
      lireStats: (depuis) => ({ compteurs: compteurs.lire(depuis), appareilsAvecRappels: compteurs.appareilsMaintenant() }),
    })
  : null;

// --- Validation -------------------------------------------------------------------
const ID = /^[A-Za-z0-9_-]{8,64}$/;
const UUID = /^[0-9a-f-]{36}$/i;

/**
 * Services de push des navigateurs : le relais n'envoie qu'à eux, jamais à une adresse
 * choisie par l'appelant (sinon n'importe qui pourrait lui faire appeler l'hôte de son choix).
 * Chrome, Edge, Samsung Internet et Opera passent par FCM ; Firefox par Mozilla ; Safari par Apple.
 * SERVICES_PUSH_EN_PLUS (liste séparée par des virgules) n'existe que pour les tests.
 */
const SERVICES_PUSH = [
  "fcm.googleapis.com",
  "android.googleapis.com",
  "push.services.mozilla.com",
  "push.apple.com",
  "notify.windows.com",
  ...(process.env.SERVICES_PUSH_EN_PLUS ?? "").split(",").map((s) => s.trim()).filter(Boolean),
];
export function adressePushAutorisee(adresse) {
  let u;
  try {
    u = new URL(adresse);
  } catch {
    return false;
  }
  if (u.protocol !== "https:" || u.port || u.username || u.password) return false;
  const hote = u.hostname.toLowerCase();
  return SERVICES_PUSH.some((d) => hote === d || hote.endsWith(`.${d}`));
}

function abonnementValide(a) {
  return (
    a && typeof a.endpoint === "string" && a.endpoint.length < 1024 && adressePushAutorisee(a.endpoint) &&
    typeof a.keys?.p256dh === "string" && a.keys.p256dh.length < 256 &&
    typeof a.keys?.auth === "string" && a.keys.auth.length < 64
  );
}

function remplacerRappels(corps) {
  const { appareil, abonnement, rappels, reveils = [] } = corps ?? {};
  if (typeof appareil !== "string" || !UUID.test(appareil)) return 400;
  if (!Array.isArray(rappels)) return 400;
  if (!Array.isArray(reveils) || reveils.length > MAX_REVEILS_PAR_APPAREIL) return 400;
  const maintenant = Date.now();
  db.exec("BEGIN");
  try {
    q.supprimerAppareil.run(appareil);
    q.supprimerReveilsAppareil.run(appareil);
    if (reveils.length) {
      if (!abonnementValide(abonnement)) throw new Error("abonnement");
      for (const id of reveils) {
        if (typeof id !== "string" || !ID.test(id)) throw new Error("id");
        q.insererReveil.run(id, appareil, abonnement.endpoint, abonnement.keys.p256dh, abonnement.keys.auth);
      }
    }
    if (rappels.length) {
      if (!abonnementValide(abonnement)) throw new Error("abonnement");
      const valides = rappels.map((r) => {
        if (typeof r?.id !== "string" || !ID.test(r.id)) throw new Error("id");
        const t = Number(r.envoyerA);
        if (!Number.isFinite(t) || t > maintenant + HORIZON_MAX_MS) throw new Error("heure");
        return { id: r.id, t: Math.max(t, maintenant) };
      });
      // On garde les plus proches : les suivants seront confiés au prochain recalcul,
      // que chaque notification reçue déclenche sur le téléphone.
      valides.sort((a, b) => a.t - b.t);
      for (const r of valides.slice(0, MAX_RAPPELS_PAR_APPAREIL)) {
        q.inserer.run(r.id, appareil, abonnement.endpoint, abonnement.keys.p256dh, abonnement.keys.auth, r.t);
      }
    }
    db.exec("COMMIT");
    return 204;
  } catch {
    db.exec("ROLLBACK");
    return 400;
  }
}

// --- Envoi des notifications ---------------------------------------------------------
const attendre = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Lance `traiter` sur chaque élément, au plus `n` à la fois. */
async function enParallele(elements, n, traiter) {
  let suivant = 0;
  const ouvrier = async () => {
    while (suivant < elements.length) await traiter(elements[suivant++]);
  };
  await Promise.all(Array.from({ length: Math.min(n, elements.length) }, ouvrier));
}

/** L'abonnement n'existe plus (app désinstallée, notifications coupées) : on oublie tout ce qui y mène. */
function oublierAbonnement(endpoint) {
  q.supprimerEndpoint.run(endpoint);
  q.supprimerReveilsEndpoint.run(endpoint);
}

/**
 * Envoie une charge par Web Push. Réessaie deux fois une panne passagère (coupure réseau, délai
 * dépassé, 429, 5xx). Rend « perdu » si le service dit que l'abonnement n'existe plus (404, 410).
 * @returns {Promise<"envoye" | "perdu" | "echec">}
 */
async function pousser(ligne, charge, options) {
  for (let essai = 0; ; essai++) {
    try {
      await webpush.sendNotification({ endpoint: ligne.endpoint, keys: { p256dh: ligne.p256dh, auth: ligne.auth } }, JSON.stringify(charge), {
        ...options,
        timeout: DELAI_ENVOI_MS,
      });
      return "envoye";
    } catch (e) {
      const statut = e?.statusCode;
      if (statut === 404 || statut === 410) {
        oublierAbonnement(ligne.endpoint);
        return "perdu";
      }
      const passager = statut === 429 || statut >= 500 || COUPURES.has(e?.code) || e?.message === "Socket timeout";
      if (!passager || essai >= REPRISES_MS.length) return "echec";
      await attendre(REPRISES_MS[essai]);
    }
  }
}

let envoiEnCours = false;
/** Envoie tous les rappels dus, par lots, plusieurs à la fois. */
async function envoyerDus() {
  if (envoiEnCours) return;
  envoiEnCours = true;
  const abonnementsPerdus = new Set();
  try {
    for (let lot = q.dus.all(Date.now()); lot.length; lot = q.dus.all(Date.now())) {
      // Effacés avant l'envoi : jamais deux fois le même rappel, et rien ne reste après.
      db.exec("BEGIN");
      for (const r of lot) q.supprimer.run(r.id);
      db.exec("COMMIT");
      await enParallele(lot, ENVOIS_SIMULTANES, async (r) => {
        if (abonnementsPerdus.has(r.endpoint)) return;
        if ((await pousser(r, { j: r.id }, { TTL: 3600, urgency: "high" })) === "perdu" && !abonnementsPerdus.has(r.endpoint)) {
          abonnementsPerdus.add(r.endpoint);
          compteurs.incrementer("desinscription");
        }
      });
    }
  } catch (e) {
    console.error("Envoi des rappels interrompu :", e?.message);
  } finally {
    envoiEnCours = false;
  }
}
// Toutes les 20 secondes : un rappel part au plus tard 20 s après son heure.
setInterval(envoyerDus, 20_000).unref();

// --- Réveil d'un proche --------------------------------------------------------------
const derniersReveils = new Map(); // jeton -> instant du dernier envoi, oublié après une minute
setInterval(() => {
  const limite = Date.now() - INTERVALLE_REVEIL_MS;
  for (const [id, t] of derniersReveils) if (t < limite) derniersReveils.delete(id);
}, INTERVALLE_REVEIL_MS).unref();

/** Envoie le jeton au téléphone qui l'a confié. Répond 204 dans tous les cas : rien ne dit si le jeton existe. */
async function reveiller(corps) {
  const id = corps?.id;
  if (typeof id !== "string" || !ID.test(id)) return 400;
  const r = q.reveil.get(id);
  if (!r || Date.now() - (derniersReveils.get(id) ?? 0) < INTERVALLE_REVEIL_MS) return 204;
  derniersReveils.set(id, Date.now());
  // Le téléphone qui demande n'attend pas l'envoi (ni ses reprises).
  void pousser(r, { r: id }, { TTL: 600, urgency: "high" });
  return 204;
}

// --- HTTP ---------------------------------------------------------------------------
function cors(req, res) {
  const o = req.headers.origin;
  const ok = ORIGINES.includes("*") ? "*" : ORIGINES.includes(o) ? o : null;
  if (ok) res.setHeader("access-control-allow-origin", ok);
  res.setHeader("access-control-allow-methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("access-control-allow-headers", "content-type, authorization");
  res.setHeader("access-control-max-age", "86400");
  res.setHeader("vary", "origin");
}

function lireCorps(req, max = 32_000) {
  return new Promise((ok, ko) => {
    let n = 0;
    const morceaux = [];
    req.on("data", (c) => {
      n += c.length;
      if (n > max) {
        ko(new Error("trop gros"));
        req.destroy();
      } else morceaux.push(c);
    });
    req.on("end", () => {
      try {
        ok(JSON.parse(Buffer.concat(morceaux).toString("utf8") || "null"));
      } catch (e) {
        ko(e);
      }
    });
    req.on("error", ko);
  });
}

// Limitation de débit très simple, en mémoire, sans conserver d'adresse au-delà d'une minute.
/** Requêtes par minute et par adresse IP. Les scénarios Playwright, tous depuis localhost, le relèvent. */
const LIMITE_PAR_MINUTE = Number(process.env.LIMITE_PAR_MINUTE) || 120;
const requetesParAdresse = new Map();
setInterval(() => requetesParAdresse.clear(), 60_000).unref();

/** Adresse privée ou locale : c'est le proxy de Coolify (Traefik) qui nous parle, pas un téléphone. */
const ADRESSE_PRIVEE = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cd][0-9a-f]{2}:)/i;

/**
 * L'adresse du téléphone. Derrière le proxy, la connexion vient toujours de lui : on prend alors
 * la dernière adresse de X-Forwarded-For, celle que le proxy a ajoutée lui-même (les précédentes
 * viennent de l'appelant et peuvent être inventées). Sans proxy, l'adresse de la connexion.
 */
export function adresseClient(adresseConnexion = "", xForwardedFor) {
  const directe = adresseConnexion.replace(/^::ffff:/, "");
  if (!ADRESSE_PRIVEE.test(directe) || typeof xForwardedFor !== "string") return directe;
  const derniere = xForwardedFor.split(",").at(-1)?.trim();
  return derniere || directe;
}

function tropDeRequetes(req) {
  const xff = req.headers["x-forwarded-for"];
  const cle = adresseClient(req.socket.remoteAddress, Array.isArray(xff) ? xff.at(-1) : xff);
  const n = (requetesParAdresse.get(cle) ?? 0) + 1;
  requetesParAdresse.set(cle, n);
  return n > LIMITE_PAR_MINUTE;
}

const serveur = createServer(async (req, res) => {
  cors(req, res);
  if (req.method === "OPTIONS") return res.writeHead(204).end();
  if (tropDeRequetes(req)) return res.writeHead(429).end();
  const url = new URL(req.url ?? "/", "http://x");
  try {
    if (req.method === "GET" && url.pathname === "/v1/vapid") {
      res.writeHead(200, { "content-type": "application/json", "cache-control": "public, max-age=3600" });
      return res.end(JSON.stringify({ cle: VAPID_PUBLIC_KEY }));
    }
    if (req.method === "GET" && url.pathname === "/sante") return res.writeHead(200).end("ok");
    if (req.method === "PUT" && url.pathname === "/v1/rappels") {
      return res.writeHead(remplacerRappels(await lireCorps(req))).end();
    }
    if (req.method === "POST" && url.pathname === "/v1/reveil") {
      return res.writeHead(await reveiller(await lireCorps(req, 1_000))).end();
    }
    if (req.method === "POST" && url.pathname === "/v1/compteurs") {
      return res.writeHead(compteurs.signaler(await lireCorps(req, 1_000))).end();
    }
    if (admin && url.pathname.startsWith("/v1/admin/")) {
      const corps = req.method === "POST" ? await lireCorps(req) : null;
      const r = await admin.gerer(req.method, url.pathname, corps, req.headers, url.searchParams);
      if (r) {
        if (r.json === undefined) return res.writeHead(r.statut, { "cache-control": "no-store" }).end();
        res.writeHead(r.statut, { "content-type": "application/json", "cache-control": "no-store" });
        return res.end(JSON.stringify(r.json));
      }
    }
    const m = /^\/v1\/appareils\/([0-9a-f-]{36})$/i.exec(url.pathname);
    if (req.method === "DELETE" && m) {
      q.supprimerAppareil.run(m[1]);
      q.supprimerReveilsAppareil.run(m[1]);
      return res.writeHead(204).end();
    }
    res.writeHead(404).end();
  } catch {
    res.writeHead(400).end();
  }
});

// --- Mise en relation WebRTC (en mémoire) ----------------------------------------------
const salles = new Map(); // salle -> { sockets: Set, minuteur }
const wss = new WebSocketServer({ noServer: true, maxPayload: 64_000 });

serveur.on("upgrade", (req, socket, tete) => {
  const url = new URL(req.url ?? "/", "http://x");
  const salle = url.searchParams.get("salle") ?? "";
  if (url.pathname !== "/v1/signal" || !/^[0-9a-f]{32}$/.test(salle)) return socket.destroy();
  const o = req.headers.origin;
  if (!ORIGINES.includes("*") && !ORIGINES.includes(o)) return socket.destroy();
  wss.handleUpgrade(req, socket, tete, (ws) => rejoindre(ws, salle));
});

function fermerSalle(salle) {
  const s = salles.get(salle);
  if (!s) return;
  clearTimeout(s.minuteur);
  for (const ws of s.sockets) ws.close();
  salles.delete(salle);
}

function rejoindre(ws, salle) {
  let s = salles.get(salle);
  if (!s) {
    s = { sockets: new Set(), minuteur: setTimeout(() => fermerSalle(salle), DUREE_SALLE_MS) };
    salles.set(salle, s);
  }
  if (s.sockets.size >= 2) {
    ws.send(JSON.stringify({ type: "plein" }));
    return ws.close();
  }
  s.sockets.add(ws);
  if (s.sockets.size === 2) {
    const [premier, second] = [...s.sockets];
    premier.send(JSON.stringify({ type: "pret", initiateur: true }));
    second.send(JSON.stringify({ type: "pret", initiateur: false }));
  }
  ws.on("message", (brut) => {
    let m;
    try {
      m = JSON.parse(String(brut));
    } catch {
      return;
    }
    if (m?.type !== "relai") return;
    // Transmis tel quel à l'autre téléphone de la salle, jamais conservé.
    for (const autre of s.sockets) if (autre !== ws && autre.readyState === 1) autre.send(JSON.stringify({ type: "relai", data: m.data }));
  });
  ws.on("close", () => {
    s.sockets.delete(ws);
    if (s.sockets.size === 0) fermerSalle(salle);
  });
}

serveur.listen(PORT, () => console.log(`Relais Mémédoc à l'écoute sur le port ${PORT}`));

export { serveur, remplacerRappels, envoyerDus, db, compteurs };
