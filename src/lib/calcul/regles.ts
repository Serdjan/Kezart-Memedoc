import {
  HEURE,
  JOUR,
  MINUTE,
  type DepassementSubstance,
  type EtatMedicament,
  type Instant,
  type Medicament,
  type PlafondSubstance,
  type Prise,
  type Probleme,
  type RaisonAttente,
} from "./types";
import { debutDuJour, debutDuLendemain, type Journee } from "./temps";

/** Prises non supprimées. */
export function prisesActives(prises: readonly Prise[]): Prise[] {
  return prises.filter((p) => !p.supprimeeA);
}

/** Nombre d'unités d'une prise (absent = 1). */
export const nombreDe = (p: Pick<Prise, "nombre">): number => (p.nombre && p.nombre > 0 ? p.nombre : 1);

/** Le plus petit nombre d'unités d'une prise de ce médicament : ce qu'une prochaine prise apporte au moins. */
export const nombreMinimum = (med: Pick<Medicament, "parPrise">): number => (med.parPrise && med.parPrise.de > 0 ? med.parPrise.de : 1);

/** Instants des prises d'un médicament, triés du plus ancien au plus récent. */
function instantsDe(medicamentId: string, prises: readonly Prise[]): Instant[] {
  return prisesActives(prises)
    .filter((p) => p.medicamentId === medicamentId)
    .map((p) => p.prisA)
    .sort((a, b) => a - b);
}

/**
 * Une prise compte dans la fenêtre glissante qui se termine à `fin`
 * si elle a eu lieu strictement après `fin - 24 h` et au plus tard à `fin`.
 * Une prise faite il y a exactement 24 h ne compte donc plus.
 * Seuls les plafonds de substances (repères en mg sur 24 h) se comptent ainsi ;
 * le maximum de prises d'un médicament se compte par journée, d'un début de journée au suivant (décisions 81 et 86).
 */
function dansFenetre(t: Instant, fin: Instant): boolean {
  return t > fin - JOUR && t <= fin;
}

/** Vrai si deux médicaments appartiennent à la même personne suivie. */
export function memePersonne(a: Pick<Medicament, "profilId">, b: Pick<Medicament, "profilId">): boolean {
  return (a.profilId ?? "") === (b.profilId ?? "");
}

/** Médicaments de la même personne que `med` : la seule base de tout cumul. */
function medicamentsDeLaPersonne(med: Medicament, medicaments: readonly Medicament[]): Map<string, Medicament> {
  return new Map(medicaments.filter((m) => memePersonne(m, med)).map((m) => [m.id, m]));
}

/**
 * Écarts à garder entre `med` et les autres médicaments actifs de la même personne. Un écart réglé
 * sur l'une ou l'autre fiche vaut dans les deux sens ; réglé des deux côtés, le plus long l'emporte.
 */
export function ecartsDe(med: Medicament, medicaments: readonly Medicament[]): { autre: Medicament; heures: number }[] {
  const res = new Map<string, { autre: Medicament; heures: number }>();
  for (const autre of medicaments) {
    if (autre.id === med.id || autre.statut === "termine" || !memePersonne(autre, med)) continue;
    const heures = Math.max(
      0,
      ...[...(med.espacerDe ?? []).filter((e) => e.medicamentId === autre.id), ...(autre.espacerDe ?? []).filter((e) => e.medicamentId === med.id)]
        .map((e) => e.heures)
        .filter((h) => Number.isFinite(h) && h > 0),
    );
    if (heures > 0) res.set(autre.id, { autre, heures });
  }
  return [...res.values()];
}

/** Quantité de la substance pour une unité de ce médicament (0 si absente ou inconnue). */
function quantite(med: Medicament | undefined, substanceId: string): number {
  if (!med) return 0;
  const s = med.substances.find((x) => x.substanceId === substanceId);
  return s?.quantiteMgParPrise ?? 0;
}

/**
 * Prochaine heure à laquelle une prise de `med` ne ferait dépasser
 * aucun plafond de substance, en ne considérant que les prises passées.
 * Renvoie `{ a: null }` si la dose d'une seule prise dépasse déjà un plafond.
 */
function prochaineSelonSubstances(
  med: Medicament,
  tousMedicaments: readonly Medicament[],
  prises: readonly Prise[],
  plafonds: readonly PlafondSubstance[],
  maintenant: Instant,
): { a: Instant | null; substanceId: string | null } {
  const parId = medicamentsDeLaPersonne(med, tousMedicaments);
  let resultat: Instant = maintenant;
  let bloquante: string | null = null;

  for (const plafond of plafonds.filter((x) => memePersonne(x, med))) {
    // La prochaine prise apporte au moins son plus petit nombre d'unités.
    const dose = quantite(med, plafond.substanceId) * nombreMinimum(med);
    if (dose <= 0) continue;
    if (dose > plafond.plafondMg24h) return { a: null, substanceId: plafond.substanceId };

    // Apports de cette substance dans la fenêtre, du plus ancien au plus récent.
    const apports = prisesActives(prises)
      .filter((p) => dansFenetre(p.prisA, maintenant))
      .map((p) => ({ t: p.prisA, mg: quantite(parId.get(p.medicamentId), plafond.substanceId) * nombreDe(p) }))
      .filter((x) => x.mg > 0)
      .sort((a, b) => a.t - b.t);

    let total = apports.reduce((s, x) => s + x.mg, 0);
    let a = maintenant;
    // On fait « sortir » les plus anciennes jusqu'à ce que la prise tienne sous le plafond.
    for (const x of apports) {
      if (total + dose <= plafond.plafondMg24h) break;
      total -= x.mg;
      a = x.t + JOUR;
    }
    if (a > resultat) {
      resultat = a;
      bloquante = plafond.substanceId;
    }
  }
  return { a: resultat, substanceId: bloquante };
}

/**
 * État d'un médicament à l'instant `maintenant`.
 *
 * Prochaine prise possible = la plus tardive de :
 *  - dernière prise + intervalle minimum ;
 *  - dernière prise d'un médicament à espacer + l'écart réglé ;
 *  - si le maximum du jour est atteint, le début de la journée suivante (le compte repart à zéro, l'intervalle compte toujours) ;
 *  - l'heure où la prise ne ferait plus dépasser aucun plafond de substance.
 */
export function etatMedicament(
  med: Medicament,
  prises: readonly Prise[],
  maintenant: Instant,
  options: {
    /** Fuseau et heure de début de la journée : ils disent quand le compte repart à zéro. */
    journee: Journee;
    tousMedicaments?: readonly Medicament[];
    plafonds?: readonly PlafondSubstance[];
  },
): EtatMedicament {
  const tous = options.tousMedicaments ?? [med];
  const plafonds = options.plafonds ?? [];

  const instants = instantsDe(med.id, prises).filter((t) => t <= maintenant);
  const derniere = instants.length ? instants[instants.length - 1]! : null;
  const debut = debutDuJour(maintenant, options.journee);
  // Unités prises aujourd'hui : une prise de 2 gélules en compte 2.
  const nbAujourdhui = prisesActives(prises)
    .filter((p) => p.medicamentId === med.id && p.prisA >= debut && p.prisA <= maintenant)
    .reduce((s, p) => s + nombreDe(p), 0);

  const candidats: { a: Instant; raison: RaisonAttente }[] = [];
  if (derniere !== null && med.intervalleMinH > 0) {
    candidats.push({ a: derniere + med.intervalleMinH * HEURE, raison: "intervalle" });
  }
  // Atteint quand même la plus petite prise ferait dépasser le maximum du jour.
  const maxAtteint = med.maxPar24h > 0 && nbAujourdhui + nombreMinimum(med) > med.maxPar24h;
  if (maxAtteint) candidats.push({ a: debutDuLendemain(maintenant, options.journee), raison: "maximum" });

  // Écart avec un autre médicament : sa dernière prise passée + l'écart réglé.
  const ecarts: { a: Instant; avec: EtatMedicament["ecartAvec"] }[] = [];
  for (const { autre, heures } of ecartsDe(med, tous)) {
    const siennes = instantsDe(autre.id, prises).filter((t) => t <= maintenant);
    if (siennes.length) ecarts.push({ a: siennes[siennes.length - 1]! + heures * HEURE, avec: { medicamentId: autre.id, nom: autre.nom, heures } });
  }
  const pireEcart = ecarts.reduce<(typeof ecarts)[number] | null>((p, e) => (!p || e.a > p.a ? e : p), null);
  if (pireEcart) candidats.push({ a: pireEcart.a, raison: "ecart" });

  const sub = prochaineSelonSubstances(med, tous, prises, plafonds, maintenant);

  if (sub.a === null) {
    return {
      derniere,
      nbAujourdhui,
      prochaine: null,
      possibleMaintenant: false,
      possibleDepuis: null,
      maxAtteint,
      raison: "substance",
      substanceBloquante: sub.substanceId,
      ecartAvec: null,
    };
  }
  candidats.push({ a: sub.a, raison: "substance" });

  // La plus tardive l'emporte ; à égalité, l'ordre intervalle > maximum > écart > substance.
  let retenu: { a: Instant; raison: RaisonAttente } = { a: -Infinity, raison: "intervalle" };
  for (const c of candidats) if (c.a > retenu.a) retenu = c;

  const possibleMaintenant = retenu.a <= maintenant;
  // Sans blocage de substance, le candidat « substance » vaut `maintenant` par défaut : on l'ignore ici.
  const reels = candidats.filter((c) => c.raison !== "substance" || sub.substanceId !== null);
  const possibleDepuis =
    possibleMaintenant && derniere !== null && reels.length ? Math.max(...reels.map((c) => c.a)) : null;
  return {
    derniere,
    nbAujourdhui,
    prochaine: possibleMaintenant ? maintenant : retenu.a,
    possibleMaintenant,
    possibleDepuis,
    maxAtteint,
    raison: possibleMaintenant ? null : retenu.raison,
    substanceBloquante: !possibleMaintenant && retenu.raison === "substance" ? sub.substanceId : null,
    ecartAvec: !possibleMaintenant && retenu.raison === "ecart" ? pireEcart!.avec : null,
  };
}

/**
 * Vérifie une prise candidate à l'instant `a` (maintenant, ou plus tôt pour
 * une prise oubliée notée a posteriori) par rapport à toutes les autres prises.
 * Le maximum se compte sur la journée de la prise, prises plus récentes comprises.
 * Pour les plafonds de substances, toutes les fenêtres de 24 h qui contiennent la prise
 * sont vérifiées, y compris celles qui contiennent des prises plus récentes.
 *
 * Renvoie la liste des problèmes. Liste vide = la prise respecte les réglages.
 */
export function verifierPrise(
  candidat: { medicamentId: string; a: Instant; nombre?: number },
  medicaments: readonly Medicament[],
  prises: readonly Prise[],
  plafonds: readonly PlafondSubstance[],
  maintenant: Instant,
  journee: Journee,
): Probleme[] {
  const problemes: Probleme[] = [];
  const med = medicaments.find((m) => m.id === candidat.medicamentId);
  if (!med) throw new Error(`Médicament inconnu : ${candidat.medicamentId}`);
  const T = candidat.a;
  const nombre = nombreDe(candidat);

  // Tolérance d'une minute pour l'horloge de l'appareil.
  if (T > maintenant + MINUTE) problemes.push({ type: "futur" });

  const actives = prisesActives(prises);
  const miennes = actives.filter((p) => p.medicamentId === med.id);

  // 1. Intervalle avec la prise la plus proche, avant ou après.
  if (med.intervalleMinH > 0) {
    const ecartMin = med.intervalleMinH * HEURE;
    let pire: { id: string; ecart: number } | null = null;
    for (const p of miennes) {
      const ecart = Math.abs(p.prisA - T);
      if (ecart < ecartMin && (!pire || ecart < pire.ecart)) pire = { id: p.id, ecart };
    }
    if (pire) problemes.push({ type: "intervalle", avecPriseId: pire.id, ecartMs: pire.ecart });
  }

  // 1 bis. Écart avec les médicaments à espacer : leur prise la plus proche, avant ou après.
  for (const { autre, heures } of ecartsDe(med, medicaments)) {
    let pire: { id: string; ecart: number } | null = null;
    for (const p of actives.filter((x) => x.medicamentId === autre.id)) {
      const ecart = Math.abs(p.prisA - T);
      if (ecart < heures * HEURE && (!pire || ecart < pire.ecart)) pire = { id: p.id, ecart };
    }
    if (pire) problemes.push({ type: "ecart", avecMedicamentId: autre.id, nom: autre.nom, heures, avecPriseId: pire.id, ecartMs: pire.ecart });
  }

  // 2. Maximum de la journée de la prise.
  if (med.maxPar24h > 0) {
    const debut = debutDuJour(T, journee);
    const fin = debutDuLendemain(T, journee);
    const nb = nombre + miennes.filter((p) => p.prisA >= debut && p.prisA < fin).reduce((x, p) => x + nombreDe(p), 0);
    if (nb > med.maxPar24h) problemes.push({ type: "maximum", nbDansLaJournee: nb, max: med.maxPar24h });
  }

  // Fins de fenêtres à examiner pour les substances : T, et chaque prise dans les 24 h qui suivent T.
  const fins = [T, ...actives.map((p) => p.prisA).filter((t) => t > T && t < T + JOUR)];

  // 3. Plafonds de substances, tous les médicaments de la même personne confondus.
  const parId = medicamentsDeLaPersonne(med, medicaments);
  for (const plafond of plafonds.filter((x) => memePersonne(x, med))) {
    const dose = quantite(med, plafond.substanceId) * nombre;
    if (dose <= 0) continue;
    let pire = 0;
    for (const fin of fins) {
      const total =
        dose +
        actives
          .filter((p) => dansFenetre(p.prisA, fin))
          .reduce((s, p) => s + quantite(parId.get(p.medicamentId), plafond.substanceId) * nombreDe(p), 0);
      pire = Math.max(pire, total);
    }
    if (pire > plafond.plafondMg24h) {
      problemes.push({ type: "substance", substanceId: plafond.substanceId, totalMg: pire, plafondMg: plafond.plafondMg24h });
    }
  }

  return problemes;
}

/**
 * Cumul de chaque substance sur les 24 h glissantes qui finissent à `maintenant`,
 * pour une seule personne suivie (`profilId`, absent = la première personne du téléphone).
 */
export function cumulSubstances24h(
  medicaments: readonly Medicament[],
  prises: readonly Prise[],
  maintenant: Instant,
  profilId?: string,
): Map<string, number> {
  const parId = new Map(medicaments.filter((m) => memePersonne(m, { profilId })).map((m) => [m.id, m]));
  const cumul = new Map<string, number>();
  for (const p of prisesActives(prises)) {
    if (!dansFenetre(p.prisA, maintenant)) continue;
    const med = parId.get(p.medicamentId);
    for (const s of med?.substances ?? []) {
      if (s.quantiteMgParPrise == null) continue;
      cumul.set(s.substanceId, (cumul.get(s.substanceId) ?? 0) + s.quantiteMgParPrise * nombreDe(p));
    }
  }
  return cumul;
}

/** Dépassements actuels (sans prise candidate), pour un bandeau d'alerte, personne par personne. */
export function depassementsActuels(
  medicaments: readonly Medicament[],
  prises: readonly Prise[],
  plafonds: readonly PlafondSubstance[],
  maintenant: Instant,
): DepassementSubstance[] {
  const profils = [...new Set(medicaments.map((m) => m.profilId ?? ""))];
  return profils.flatMap((profil) => {
    const profilId = profil || undefined;
    const cumul = cumulSubstances24h(medicaments, prises, maintenant, profilId);
    return plafonds
      .filter((p) => memePersonne(p, { profilId }))
      .map((p) => ({ substanceId: p.substanceId, totalMg: cumul.get(p.substanceId) ?? 0, plafondMg: p.plafondMg24h, ...(profilId ? { profilId } : {}) }))
      .filter((d) => d.totalMg > d.plafondMg);
  });
}

/**
 * Médicaments actifs triés par prochaine prise possible
 * (possibles maintenant d'abord, « jamais possible » en dernier).
 */
export function trierParProchaine(
  medicaments: readonly Medicament[],
  prises: readonly Prise[],
  plafonds: readonly PlafondSubstance[],
  maintenant: Instant,
  journee: Journee,
): { medicament: Medicament; etat: EtatMedicament }[] {
  return medicaments
    .filter((m) => m.statut !== "termine")
    .map((m) => ({ medicament: m, etat: etatMedicament(m, prises, maintenant, { journee, tousMedicaments: medicaments, plafonds }) }))
    .sort((a, b) => (a.etat.prochaine ?? Infinity) - (b.etat.prochaine ?? Infinity) || a.medicament.nom.localeCompare(b.medicament.nom, "fr"));
}
