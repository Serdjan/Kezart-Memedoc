/**
 * Le « code de l'ordonnance » (version 1), que l'IA de son choix renvoie et que la personne colle dans l'app.
 *
 *   MEMEDOC1-<données>
 *
 * <données> = JSON encodé en UTF-8 puis en base64url, de la forme :
 *   { "medicaments": [ { "nom": "Lamaline", "dose": "1 gélule", "intervalleH": 6, "max24h": 3,
 *                        "substances": [ { "nom": "Paracétamol", "mg": 300 } ],
 *                        "consignes": "pendant un repas", "jours": 30, "fin": null,
 *                        "repere": { "intervalleH": 6, "source": "https://base-donnees-publique.medicaments.gouv.fr/…" } } ] }
 *
 * Un code plutôt qu'un lien : l'app installée ne voit pas un lien ouvert dans le navigateur, et une IA
 * qui en fait un lien cliquable égare la personne. Le code ne contient ni « http », ni « # », ni point :
 * rien qu'une IA ou une app de discussion puisse prendre pour une adresse. Il se copie, se colle, et ne quitte pas le téléphone.
 *
 * `repere` n'existe que si l'ordonnance n'écrit pas d'intervalle : c'est celui de la notice officielle,
 * trouvé par l'IA, gardé seulement si sa source est un site public (voir `sourceOfficielle`).
 *
 * Toutes les valeurs sont des PROPOSITIONS : l'utilisateur les vérifie une par une avant d'enregistrer.
 */
import { z } from "zod";

export interface MedicamentPropose {
  nom: string;
  dose: string;
  intervalleH: number | null;
  max24h: number | null;
  substances: { nom: string; mg: number | null }[];
  consignes: string;
  /** Durée du traitement en jours, quand l'ordonnance la donne (« pendant 7 jours »). */
  jours: number | null;
  fin: string | null;
  /** Intervalle de la notice officielle, quand l'ordonnance n'en écrit pas. Une recommandation, jamais une valeur saisie. */
  repere: { intervalleH: number; source: string } | null;
  /** Le passage de l'ordonnance d'où vient la ligne, quand elle a été lue sur le téléphone (décision 75). */
  lu?: string;
}

export type ResultatCode = { ok: true; medicaments: MedicamentPropose[] } | { ok: false; raison: string };

const MAX_MEDICAMENTS = 20;

/*
 * Schéma tolérant : une valeur illisible devient vide ou null au lieu de rejeter tout le code,
 * car l'utilisateur complète ensuite chaque ligne sur l'écran de vérification.
 */
const texte = (max: number) => z.unknown().optional().transform((v) => (typeof v === "string" ? v.trim().slice(0, max) : ""));
const nombre = (min: number, max: number, entier = false) =>
  z.unknown().optional().transform((v): number | null => {
    const n = typeof v === "string" ? Number(v.replace(",", ".")) : v;
    if (typeof n !== "number" || !Number.isFinite(n) || n < min || n > max) return null;
    return entier && !Number.isInteger(n) ? null : n;
  });
// `optional()` avant chaque transformation : une clé absente reste acceptée et prend sa valeur vide.
// Chaque élément a son propre `catch`, donc `parse` ne lève jamais d'erreur.
const liste = <T extends z.ZodType>(element: T, max: number) =>
  z.unknown().optional().transform((v) => (Array.isArray(v) ? v.slice(0, max) : []).map((x): z.output<T> => element.parse(x)));

/** Seuls les sites publics comptent comme source d'un repère : la base publique des médicaments, l'ANSM. */
export function sourceOfficielle(adresse: string): boolean {
  try {
    const u = new URL(adresse);
    return u.protocol === "https:" && (u.hostname.endsWith(".gouv.fr") || u.hostname === "ansm.sante.fr");
  } catch {
    return false;
  }
}

const schemaRepere = z
  .object({ intervalleH: nombre(0.5, 72), source: texte(500) })
  .nullable()
  .optional()
  .catch(null)
  .transform((r) => (r && r.intervalleH !== null && sourceOfficielle(r.source) ? { intervalleH: r.intervalleH, source: r.source } : null));

const schemaSubstance = z.object({ nom: texte(80), mg: nombre(0.001, 100_000) }).catch({ nom: "", mg: null });
const schemaMedicament = z
  .object({
    nom: texte(120),
    dose: texte(120),
    intervalleH: nombre(0, 72),
    max24h: nombre(0, 48, true),
    substances: liste(schemaSubstance, 10),
    consignes: texte(500),
    jours: nombre(1, 3650, true),
    fin: z.unknown().optional().transform((v) => {
      const f = typeof v === "string" ? v.trim() : "";
      return /^\d{4}-\d{2}-\d{2}$/.test(f) ? f : null;
    }),
    repere: schemaRepere,
  })
  .catch({ nom: "", dose: "", intervalleH: null, max24h: null, substances: [], consignes: "", jours: null, fin: null, repere: null });
const schemaCode = z.object({ medicaments: liste(schemaMedicament, MAX_MEDICAMENTS) });

/** Le préfixe du code : le reconnaître dans un texte collé, avec ce que l'IA a pu écrire autour. */
export const PREFIXE_CODE = "MEMEDOC";

function base64VersTexte(s: string): string {
  // base64url attendu ; une IA qui écrit du base64 classique (« + », « / », « = ») est lue aussi.
  const b64 = s.replace(/=+$/, "").replace(/-/g, "+").replace(/_/g, "/");
  return new TextDecoder().decode(Uint8Array.from(atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0)));
}

export function texteVersBase64url(s: string): string {
  const octets = new TextEncoder().encode(s);
  let bin = "";
  for (const o of octets) bin += String.fromCharCode(o);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/**
 * Lit un code collé. Renvoie null si le texte ne contient aucun code de Mémédoc.
 * Le code est trouvé même si la personne a copié la réponse entière de l'IA, avec les phrases autour.
 */
export function lireCode(colle: string): ResultatCode | null {
  const m = new RegExp(`${PREFIXE_CODE}(\\d+)-([A-Za-z0-9_+/=-]+)`, "i").exec(colle);
  if (!m) return null;
  if (m[1] !== "1") return { ok: false, raison: "Ce code vient d’une version plus récente de l’app : il faut d’abord la mettre à jour." };
  let brut: unknown;
  try {
    brut = JSON.parse(base64VersTexte(m[2]!));
  } catch {
    return { ok: false, raison: "Ce code est incomplet ou abîmé : il faut demander à l’IA de le refaire." };
  }
  const lu = schemaCode.safeParse(brut);
  if (!lu.success || lu.data.medicaments.length === 0) return { ok: false, raison: "Ce code ne contient aucun médicament." };
  const medicaments: MedicamentPropose[] = lu.data.medicaments
    .filter((x) => x.nom)
    // Un repère ne sert que si l'ordonnance n'écrit pas d'intervalle.
    .map((x) => ({ ...x, substances: x.substances.filter((sub) => sub.nom), repere: x.intervalleH === null ? x.repere : null }));
  return medicaments.length ? { ok: true, medicaments } : { ok: false, raison: "Ce code ne contient aucun médicament lisible." };
}

export function construireCode(medicaments: Partial<MedicamentPropose>[]): string {
  return `${PREFIXE_CODE}1-${texteVersBase64url(JSON.stringify({ medicaments }))}`;
}

/**
 * L'intervalle à proposer quand l'ordonnance n'en écrit pas (décision 43) : celui de la notice officielle,
 * sinon 24 h divisées par le maximum par jour, arrondi au dixième supérieur (le plus prudent).
 * Une recommandation affichée avec son origine : la personne la reprend elle-même, rien n'est rempli à sa place.
 */
export type IntervalleSuggere =
  | { origine: "notice"; heures: number; source: string }
  | { origine: "calcul"; heures: number; max24h: number };

export function intervalleSuggere(m: Pick<MedicamentPropose, "intervalleH" | "max24h" | "repere">): IntervalleSuggere | null {
  if (m.intervalleH !== null) return null;
  if (m.repere) return { origine: "notice", heures: m.repere.intervalleH, source: m.repere.source };
  if (m.max24h && m.max24h > 0) return { origine: "calcul", heures: Math.ceil((24 / m.max24h) * 10) / 10, max24h: m.max24h };
  return null;
}

/** Texte à copier dans l'IA de son choix (ChatGPT, Claude, Gemini, Mistral…), avec la photo de l'ordonnance. */
export function texteAssistant(): string {
  return `Je joins la photo de mon ordonnance. Recopie-la pour l’app « Mémédoc », sans rien deviner.

1. Pour chaque médicament prescrit, relève exactement ce qui est écrit : nom, dose par prise, intervalle minimum entre deux prises en heures, nombre maximum de prises par jour, consignes, durée du traitement en jours si elle est indiquée (« pendant 7 jours » donne 7), date de fin si elle est écrite. Si une valeur n’est pas écrite ou est illisible, mets null : ne propose JAMAIS de valeur toi-même dans ces champs, même courante.
2. Pour les substances actives et leur quantité en mg par prise, n’indique que ce qui figure sur l’ordonnance ; sinon laisse la liste vide.
3. Si l’ordonnance n’écrit pas d’intervalle pour un médicament, cherche sur Internet l’intervalle minimum entre deux prises indiqué par sa notice officielle, sur la base publique des médicaments (base-donnees-publique.medicaments.gouv.fr) ou le site de l’ANSM (ansm.sante.fr). Mets-le dans "repere" avec l’adresse exacte de la page, et laisse "intervalleH" à null. Si tu ne le trouves pas sur l’un de ces deux sites, mets "repere": null. Ce repère est une recommandation à confirmer avec le pharmacien, jamais une prescription.
4. Construis un objet JSON de cette forme :
{"medicaments":[{"nom":"…","dose":"…","intervalleH":null,"max24h":3,"substances":[{"nom":"Paracétamol","mg":300}],"consignes":"…","jours":7,"fin":"AAAA-MM-JJ","repere":{"intervalleH":6,"source":"https://base-donnees-publique.medicaments.gouv.fr/…"}}]}
5. Encode ce JSON en UTF-8 puis en base64url (sans « = » final). Écris d’abord la phrase « Copie ce code dans Mémédoc : », puis le code suivant SEUL dans un bloc de code, sur une seule ligne, sans espace.
${PREFIXE_CODE}1-<le texte encodé>
Ce code n’est PAS un lien et ne doit jamais le devenir : n’écris ni « http », ni « www », ni « # », ni adresse de site dans le bloc ou autour du code, et n’en fais jamais un lien cliquable.
6. Sous le bloc, liste en clair ce que tu as lu, signale tout ce qui était douteux ou illisible, et pour chaque repère trouvé, dis d’où il vient.`;
}
