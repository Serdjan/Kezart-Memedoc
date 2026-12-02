import { z } from "zod";
import type { Paquet } from "./appliquer";

/**
 * Ce qui arrive de l'autre téléphone se vérifie avant d'entrer dans la base : la forme de chaque
 * élément, des identifiants courts, des heures et des nombres finis, des listes bornées.
 * Les champs propres à chaque type passent tels quels (objets « ouverts ») : la fusion ne lit que ceux-ci.
 */
const id = z.string().min(1).max(100);
const instant = z.number().finite().nonnegative();
const texte = z.string().max(500);
const liste = <T extends z.ZodType>(schema: T, max: number) => z.array(schema).max(max);
const nombre = z.number().finite().nonnegative();

const medicament = z.looseObject({
  id,
  nom: texte,
  intervalleMinH: nombre,
  maxPar24h: nombre,
  substances: liste(z.looseObject({ substanceId: id }), 50),
  parPrise: z.object({ de: z.number().int().min(1).max(20), a: z.number().int().min(1).max(20) }).optional(),
  nombreAHeure: z.record(z.string().regex(/^\d{2}:\d{2}$/), z.number().int().min(1).max(20)).refine((x) => Object.keys(x).length <= 48).optional(),
  espacerDe: liste(z.object({ medicamentId: id, heures: z.number().finite().positive().max(72) }), 50).optional(),
  statut: z.string().max(20),
  profilId: id.optional(),
  modifieLe: instant,
  modifiePar: z.string().max(100),
  supprimeLe: instant.nullish(),
});
const prise = z.looseObject({ id, medicamentId: id, prisA: instant, nombre: z.number().int().min(1).max(20).optional(), supprimeeA: instant.nullish(), noteePar: z.string().max(100), noteeLe: instant });
const profil = z.looseObject({ id, prenom: texte, estMoi: z.boolean(), modifieLe: instant, modifiePar: z.string().max(100), supprimeLe: instant.nullish() });
const jour = z.looseObject({ profilId: z.string().max(100), jour: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

const paquet = z.object({
  medicaments: liste(medicament, 2_000),
  prises: liste(prise, 200_000),
  substances: liste(z.looseObject({ id, nom: texte }), 2_000),
  personnes: liste(z.looseObject({ id, nom: texte }), 200),
  plafonds: liste(z.looseObject({ substanceId: id, plafondMg24h: nombre, profilId: id.optional() }), 2_000),
  plafondsModifiesLe: instant,
  patientId: z.string().max(100),
  profils: liste(profil, 200).optional(),
  jours: liste(jour, 20_000).optional(),
});

const message = z.object({
  paquet,
  nom: z.string().max(100),
  reveil: z.string().max(200).optional(),
  /** Personne (`Reglages.moi.id`) de l'autre téléphone, et si elle est majeure (voir lib/gestion). */
  personne: z.string().max(100).optional(),
  adulte: z.boolean().optional(),
  /** Fiches dont l'autre téléphone veut savoir quand elles sont faites, avec leur jeton (décision 79). */
  prevenir: z.record(id, z.string().regex(/^[\w-]{8,64}$/)).refine((x) => Object.keys(x).length <= 100).optional(),
});

export interface MessageSync {
  paquet: Paquet;
  nom: string;
  reveil?: string;
  personne?: string;
  adulte?: boolean;
  prevenir?: Record<string, string>;
}

/** Lit le message reçu de l'autre téléphone ; `null` s'il n'a pas la forme attendue (rien n'est alors appliqué). */
export function lireMessageSync(texteRecu: string): MessageSync | null {
  try {
    const r = message.safeParse(JSON.parse(texteRecu));
    return r.success ? (r.data as unknown as MessageSync) : null;
  } catch {
    return null;
  }
}
