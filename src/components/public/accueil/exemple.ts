import { heure } from "@/lib/format";
import type { MedicamentLocal, PriseLocale } from "@/lib/modele";

/** L'ordonnance d'exemple des pages publiques : un Doliprane pris à 08:12, une prise possible dès 14:12. */
export const FUSEAU = "Europe/Paris";
export const MAINTENANT = Date.parse("2026-11-29T13:12:00Z");
export const DERNIERE = Date.parse("2026-11-29T07:12:00Z");

export const EXEMPLE: MedicamentLocal = {
  id: "apercu",
  nom: "Doliprane 1000 mg",
  formeDose: "1 comprimé",
  intervalleMinH: 6,
  maxPar24h: 3,
  substances: [],
  statut: "actif",
  consignes: "",
  dateFin: null,
  modeNotification: "quand_possible",
  heuresFixes: [],
  relance: false,
  modifieLe: DERNIERE,
  modifiePar: "apercu",
};

export const PRISES: PriseLocale[] = [
  { id: "apercu-1", medicamentId: "apercu", prisA: DERNIERE, noteePar: "apercu", noteeLe: DERNIERE, origine: "app", horsRegle: [] },
];

/** Les heures de l'exemple, écrites comme dans l'app. */
export const HEURES_EXEMPLE = { derniere: heure(DERNIERE, FUSEAU), prochaine: heure(MAINTENANT, FUSEAU) };
