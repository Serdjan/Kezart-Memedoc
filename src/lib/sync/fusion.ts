import type { Instant, Medicament, Prise } from "../calcul/types";

/**
 * Fusion de deux copies locales (patient et proche) après une synchronisation
 * pair-à-pair. Fonction pure, symétrique : fusionner(a, b) = fusionner(b, a).
 *
 * - Prises : union par identifiant (UUID créé sur l'appareil), donc jamais de doublon.
 *   Une prise ne se modifie pas ; seule la suppression se propage, et elle gagne
 *   toujours (la date de suppression la plus ancienne est gardée).
 * - Médicaments : la version modifiée le plus récemment gagne, champ entier.
 */

export interface PriseSync extends Prise {
  /** Identifiant local de la personne qui a noté la prise (patient ou proche). */
  noteePar: string;
}

export interface MedicamentSync extends Medicament {
  modifieLe: Instant;
  /** Appareil auteur de la modification, pour départager deux modifications simultanées. */
  modifiePar: string;
  supprimeLe?: Instant | null;
}

export interface Copie {
  medicaments: MedicamentSync[];
  prises: PriseSync[];
}

export interface ResultatFusion extends Copie {
  /** Ce que chaque côté a reçu, pour afficher « 3 prises ajoutées ». */
  nouveautes: { pourA: number; pourB: number };
  /** Identifiants présents des deux côtés avec un contenu différent (hors suppression). */
  conflits: string[];
}

function minNonNul(a?: Instant | null, b?: Instant | null): Instant | null {
  if (a == null) return b ?? null;
  if (b == null) return a;
  return Math.min(a, b);
}

function memesDonneesPrise(a: PriseSync, b: PriseSync): boolean {
  return a.medicamentId === b.medicamentId && a.prisA === b.prisA && a.noteePar === b.noteePar;
}

export function fusionnerPrises(a: readonly PriseSync[], b: readonly PriseSync[]) {
  const parId = new Map<string, PriseSync>();
  const conflits: string[] = [];
  for (const p of a) parId.set(p.id, { ...p });
  for (const p of b) {
    const x = parId.get(p.id);
    if (!x) {
      parId.set(p.id, { ...p });
      continue;
    }
    if (!memesDonneesPrise(x, p)) conflits.push(p.id);
    x.supprimeeA = minNonNul(x.supprimeeA, p.supprimeeA);
  }
  return { prises: [...parId.values()].sort((x, y) => x.prisA - y.prisA || x.id.localeCompare(y.id)), conflits };
}

function plusRecent(a: MedicamentSync, b: MedicamentSync): MedicamentSync {
  if (a.modifieLe !== b.modifieLe) return a.modifieLe > b.modifieLe ? a : b;
  return a.modifiePar >= b.modifiePar ? a : b; // départage déterministe
}

export function fusionnerMedicaments(a: readonly MedicamentSync[], b: readonly MedicamentSync[]): MedicamentSync[] {
  const parId = new Map<string, MedicamentSync>();
  for (const m of [...a, ...b]) {
    const x = parId.get(m.id);
    parId.set(m.id, x ? { ...plusRecent(x, m) } : { ...m });
  }
  return [...parId.values()].sort((x, y) => x.id.localeCompare(y.id));
}

function empreinte(c: Copie): Set<string> {
  return new Set([
    ...c.prises.map((p) => `p:${p.id}:${p.supprimeeA ?? ""}`),
    ...c.medicaments.map((m) => `m:${m.id}:${m.modifieLe}:${m.modifiePar}`),
  ]);
}

export function fusionner(a: Copie, b: Copie): ResultatFusion {
  const { prises, conflits } = fusionnerPrises(a.prises, b.prises);
  const resultat: Copie = { medicaments: fusionnerMedicaments(a.medicaments, b.medicaments), prises };
  const r = empreinte(resultat);
  const ea = empreinte(a);
  const eb = empreinte(b);
  return {
    ...resultat,
    conflits,
    nouveautes: {
      pourA: [...r].filter((k) => !ea.has(k)).length,
      pourB: [...r].filter((k) => !eb.has(k)).length,
    },
  };
}
