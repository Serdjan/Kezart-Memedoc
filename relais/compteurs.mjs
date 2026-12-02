/**
 * Compteurs d'usage anonymes du relais.
 *
 * Le relais ne garde que des totaux par jour : « tant d'installations le 29/11 ».
 * Aucun identifiant, aucune adresse IP, aucun appareil n'est lié à un compteur.
 * L'app envoie au plus un signal par jour (voir src/lib/compteurs.ts), sans rien qui la désigne.
 */

/** Ce que l'app peut signaler, et le compteur qui l'enregistre. */
const SIGNAUX = {
  installation: "installation", // les notifications viennent d'être activées pour la première fois
  jour: "actif_jour", // première ouverture de l'app ce jour-là
  semaine: "actif_semaine", // première ouverture de la semaine
  mois: "actif_mois", // première ouverture du mois
};

export const NOMS_COMPTEURS = [...Object.values(SIGNAUX), "desinscription", "appareils_rappels"];

/**
 * @param {import("node:sqlite").DatabaseSync} db
 * @param {{ fuseau?: string }} [options]
 */
export function creerCompteurs(db, { fuseau = "Europe/Paris" } = {}) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS compteurs (
      jour   TEXT NOT NULL,     -- AAAA-MM-JJ, dans le fuseau du relais
      nom    TEXT NOT NULL,
      valeur INTEGER NOT NULL,
      PRIMARY KEY (jour, nom)
    );
  `);
  const q = {
    ajouter: db.prepare(
      "INSERT INTO compteurs (jour, nom, valeur) VALUES (?, ?, 1) ON CONFLICT (jour, nom) DO UPDATE SET valeur = valeur + 1",
    ),
    auMoins: db.prepare(
      "INSERT INTO compteurs (jour, nom, valeur) VALUES (?, ?, ?) ON CONFLICT (jour, nom) DO UPDATE SET valeur = max(valeur, excluded.valeur)",
    ),
    appareils: db.prepare("SELECT count(DISTINCT appareil) AS n FROM rappels"),
    lire: db.prepare("SELECT jour, nom, valeur FROM compteurs WHERE jour >= ? ORDER BY jour, nom"),
  };
  const format = new Intl.DateTimeFormat("en-CA", { timeZone: fuseau, year: "numeric", month: "2-digit", day: "2-digit" });
  /** @param {number} t */
  const jourDe = (t) => format.format(t);

  return {
    jourDe,

    /** @param {string} nom @param {number} [t] */
    incrementer(nom, t = Date.now()) {
      q.ajouter.run(jourDe(t), nom);
    },

    /**
     * Signal envoyé par l'app : `{ jour: true, semaine: true }`, par exemple.
     * Tout autre champ ou valeur est refusé, pour que rien d'autre ne puisse être glissé.
     * @param {unknown} corps
     * @returns {number} statut HTTP
     */
    signaler(corps, t = Date.now()) {
      if (!corps || typeof corps !== "object" || Array.isArray(corps)) return 400;
      const cles = Object.keys(corps);
      if (!cles.length || !cles.every((c) => Object.hasOwn(SIGNAUX, c) && corps[c] === true)) return 400;
      for (const c of cles) q.ajouter.run(jourDe(t), SIGNAUX[c]);
      return 204;
    },

    /** Note le nombre d'appareils qui attendent un rappel ; on garde le maximum de la journée. */
    releverAppareils(t = Date.now()) {
      const n = Number(q.appareils.get().n);
      q.auMoins.run(jourDe(t), "appareils_rappels", n);
      return n;
    },

    /** @param {string} depuis AAAA-MM-JJ */
    lire(depuis) {
      return q.lire.all(depuis).map((l) => ({ jour: String(l.jour), nom: String(l.nom), valeur: Number(l.valeur) }));
    },

    appareilsMaintenant() {
      return Number(q.appareils.get().n);
    },
  };
}
