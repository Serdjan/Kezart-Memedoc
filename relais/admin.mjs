/**
 * Accès à la page des statistiques, par passkey seulement (WebAuthn, bibliothèque SimpleWebAuthn).
 *
 * Aucun mot de passe n'existe. La première passkey s'enregistre avec un code à usage unique,
 * écrit dans le journal du relais tant qu'aucune passkey n'existe (valable une heure, cinq essais).
 * Ensuite, une personne connectée peut ajouter une autre passkey (un second téléphone) ou en retirer une.
 * Les sessions vivent en mémoire : un redémarrage du relais demande de se reconnecter.
 */
import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";

const DUREE_CODE_MS = 3600_000;
const ESSAIS_CODE = 5;
const DUREE_DEFI_MS = 5 * 60_000;
const DUREE_SESSION_MS = 8 * 3600_000;
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // sans 0/O ni 1/I/L, pour se recopier sans erreur

function nouveauCode() {
  const c = Array.from({ length: 12 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
}

function memeTexte(a, b) {
  const x = Buffer.from(String(a ?? "").toUpperCase().trim());
  const y = Buffer.from(String(b));
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * @param {import("node:sqlite").DatabaseSync} db
 * @param {{ origine: string, lireStats: (depuis: string) => unknown, codeImpose?: string, journal?: (m: string) => void }} options
 */
export function creerAdmin(db, { origine, lireStats, codeImpose, journal = console.log }) {
  const rpID = new URL(origine).hostname;
  db.exec(`
    CREATE TABLE IF NOT EXISTS cles_admin (
      id           TEXT PRIMARY KEY,  -- identifiant de la passkey (base64url)
      cle_publique BLOB NOT NULL,
      compteur     INTEGER NOT NULL,
      transports   TEXT NOT NULL,     -- JSON
      nom          TEXT NOT NULL,     -- choisi par la personne, « iPhone de Serdjan » par exemple
      creee_le     INTEGER NOT NULL
    );
  `);
  const q = {
    nombre: db.prepare("SELECT count(*) AS n FROM cles_admin"),
    toutes: db.prepare("SELECT id, nom, creee_le, transports FROM cles_admin ORDER BY creee_le"),
    une: db.prepare("SELECT * FROM cles_admin WHERE id = ?"),
    inserer: db.prepare("INSERT INTO cles_admin (id, cle_publique, compteur, transports, nom, creee_le) VALUES (?, ?, ?, ?, ?, ?)"),
    compteur: db.prepare("UPDATE cles_admin SET compteur = ? WHERE id = ?"),
    supprimer: db.prepare("DELETE FROM cles_admin WHERE id = ?"),
  };
  const aucuneCle = () => Number(q.nombre.get().n) === 0;

  /** @type {Map<string, { type: "inscription" | "connexion", expire: number }>} */
  const defis = new Map();
  /** @type {Map<string, number>} jeton -> expiration */
  const sessions = new Map();
  /** @type {{ valeur: string, expire: number, essais: number } | null} */
  let code = null;

  function ouvrirInscription() {
    code = { valeur: codeImpose || nouveauCode(), expire: Date.now() + DUREE_CODE_MS, essais: 0 };
    journal(`Statistiques : aucune passkey enregistrée. Code d'inscription, valable une heure : ${code.valeur}`);
  }
  /** Le code est-il encore utilisable ? Un code expiré ou épuisé est remplacé par un nouveau, écrit au journal. */
  function codeActif() {
    if (!aucuneCle()) return null;
    if (!code || code.expire < Date.now() || code.essais >= ESSAIS_CODE) ouvrirInscription();
    return code;
  }
  function codeValide(propose) {
    const c = codeActif();
    if (!c) return false;
    if (memeTexte(propose, c.valeur)) return true;
    c.essais += 1;
    return false;
  }
  if (aucuneCle()) ouvrirInscription();

  function nettoyer() {
    const t = Date.now();
    for (const [k, d] of defis) if (d.expire < t) defis.delete(k);
    for (const [k, e] of sessions) if (e < t) sessions.delete(k);
  }
  setInterval(nettoyer, 60_000).unref();

  function ouvrirSession() {
    const jeton = randomBytes(32).toString("base64url");
    sessions.set(jeton, Date.now() + DUREE_SESSION_MS);
    return jeton;
  }
  function connecte(enTetes) {
    const m = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(String(enTetes.authorization ?? ""));
    const e = m && sessions.get(m[1]);
    return e && e > Date.now() ? m[1] : null;
  }
  const consommerDefi = (type) => (defi) => {
    const d = defis.get(defi);
    defis.delete(defi);
    return !!d && d.type === type && d.expire > Date.now();
  };
  const nomValide = (n) => (typeof n === "string" && n.trim() ? n.trim().slice(0, 60) : "Passkey");

  /**
   * Répond aux adresses /v1/admin/… ; null pour toute autre adresse.
   * @returns {Promise<{ statut: number, json?: unknown } | null>}
   */
  async function gerer(methode, chemin, corps, enTetes, parametres) {
    if (!chemin.startsWith("/v1/admin/")) return null;
    const route = `${methode} ${chemin}`;

    if (route === "GET /v1/admin/etat") return { statut: 200, json: { inscriptionOuverte: !!codeActif() } };

    if (route === "POST /v1/admin/inscription/options") {
      if (!connecte(enTetes) && !codeValide(corps?.code)) return { statut: 403 };
      const options = await generateRegistrationOptions({
        rpName: "Mémédoc, statistiques",
        rpID,
        userName: "statistiques",
        userDisplayName: "Statistiques Mémédoc",
        attestationType: "none",
        excludeCredentials: q.toutes.all().map((c) => ({ id: String(c.id), transports: JSON.parse(String(c.transports)) })),
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
      });
      defis.set(options.challenge, { type: "inscription", expire: Date.now() + DUREE_DEFI_MS });
      return { statut: 200, json: options };
    }

    if (route === "POST /v1/admin/inscription/verification") {
      const parCode = !connecte(enTetes);
      if (parCode && !codeValide(corps?.code)) return { statut: 403 };
      let v;
      try {
        v = await verifyRegistrationResponse({
          response: corps?.reponse,
          expectedChallenge: consommerDefi("inscription"),
          expectedOrigin: origine,
          expectedRPID: rpID,
          requireUserVerification: true,
        });
      } catch {
        return { statut: 400 };
      }
      if (!v.verified) return { statut: 400 };
      const { credential } = v.registrationInfo;
      q.inserer.run(credential.id, credential.publicKey, credential.counter, JSON.stringify(credential.transports ?? []), nomValide(corps?.nom), Date.now());
      code = null;
      return { statut: 200, json: parCode ? { jeton: ouvrirSession() } : {} };
    }

    if (route === "POST /v1/admin/connexion/options") {
      const options = await generateAuthenticationOptions({ rpID, userVerification: "required" });
      defis.set(options.challenge, { type: "connexion", expire: Date.now() + DUREE_DEFI_MS });
      return { statut: 200, json: options };
    }

    if (route === "POST /v1/admin/connexion/verification") {
      const ligne = typeof corps?.reponse?.id === "string" ? q.une.get(corps.reponse.id) : undefined;
      if (!ligne) return { statut: 401 };
      let v;
      try {
        v = await verifyAuthenticationResponse({
          response: corps.reponse,
          expectedChallenge: consommerDefi("connexion"),
          expectedOrigin: origine,
          expectedRPID: rpID,
          requireUserVerification: true,
          credential: {
            id: String(ligne.id),
            publicKey: new Uint8Array(ligne.cle_publique),
            counter: Number(ligne.compteur),
            transports: JSON.parse(String(ligne.transports)),
          },
        });
      } catch {
        return { statut: 401 };
      }
      if (!v.verified) return { statut: 401 };
      q.compteur.run(v.authenticationInfo.newCounter, ligne.id);
      return { statut: 200, json: { jeton: ouvrirSession() } };
    }

    // Tout le reste demande d'être connecté.
    const jeton = connecte(enTetes);
    if (!jeton) return { statut: 401 };

    if (route === "POST /v1/admin/deconnexion") {
      sessions.delete(jeton);
      return { statut: 204 };
    }
    if (route === "GET /v1/admin/stats") {
      const depuis = /^\d{4}-\d{2}-\d{2}$/.test(parametres.get("depuis") ?? "") ? parametres.get("depuis") : "0000-00-00";
      return { statut: 200, json: lireStats(depuis) };
    }
    if (route === "GET /v1/admin/cles") {
      return { statut: 200, json: q.toutes.all().map((c) => ({ id: String(c.id), nom: String(c.nom), creeeLe: Number(c.creee_le) })) };
    }
    const m = /^DELETE \/v1\/admin\/cles\/([A-Za-z0-9_-]{1,1024})$/.exec(route);
    if (m) {
      q.supprimer.run(m[1]);
      // Sans passkey, plus personne ne doit rester connecté : une nouvelle inscription repart du code.
      if (aucuneCle()) {
        sessions.clear();
        ouvrirInscription();
      }
      return { statut: 204 };
    }
    return { statut: 404 };
  }

  return { gerer };
}
