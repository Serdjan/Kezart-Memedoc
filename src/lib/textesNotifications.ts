import type { Profil, TypeRappelFiche } from "./modele";
import { nomDansLesTextes, nomPersonne } from "./profils";

export type TonNotifications = "mamie" | "mamie-vous" | "sobre";

/**
 * Textes des notifications selon le ton choisi.
 * Garde-fou : une notification rappelle ce que disent les réglages saisis par la personne (« d'après
 * tes réglages, une nouvelle prise est possible ») ; elle ne donne jamais une permission, n'incite
 * jamais à en prendre (« si tu en as besoin ») et ne mentionne aucune dose.
 */
const TEXTES: Record<TonNotifications, Record<TypeRappelFiche, string>> = {
  mamie: {
    possible: "Coucou, c’est Mémé ! D’après tes réglages, une nouvelle prise est possible si tu en as besoin, mon petit.",
    relance: "Je repasse te voir : si tu as pris quelque chose, pense à le noter.",
    heure_fixe: "C’est l’heure que tu m’as demandée, mon petit.",
    plus_tard: "Me revoilà, comme promis ! D’après tes réglages, une nouvelle prise est possible si tu en as besoin.",
  },
  "mamie-vous": {
    possible: "Bonjour, c’est Mémé ! D’après vos réglages, une nouvelle prise est possible si vous en avez besoin.",
    relance: "Je repasse vous voir : si vous avez pris quelque chose, pensez à le noter.",
    heure_fixe: "C’est l’heure que vous m’avez demandée.",
    plus_tard: "Me revoilà, comme promis ! D’après vos réglages, une nouvelle prise est possible si vous en avez besoin.",
  },
  sobre: {
    possible: "Nouvelle prise possible selon tes réglages.",
    relance: "Prise possible selon tes réglages depuis un moment. Pense à noter si tu l’as prise.",
    heure_fixe: "Heure de ton rappel.",
    plus_tard: "Rappel : prise possible selon tes réglages.",
  },
};

/** Mode « je note pour un proche » : la notification parle du proche ({proche}). */
const TEXTES_PROCHE: Record<TonNotifications, Record<TypeRappelFiche, string>> = {
  mamie: {
    possible: "Coucou, c’est Mémé ! D’après les réglages, une nouvelle prise est possible pour {proche} en cas de besoin.",
    relance: "Je repasse te voir : si {proche} a pris quelque chose, pense à le noter.",
    heure_fixe: "C’est l’heure que tu m’as demandée pour {proche}.",
    plus_tard: "Me revoilà, comme promis ! D’après les réglages, une nouvelle prise est possible pour {proche} en cas de besoin.",
  },
  "mamie-vous": {
    possible: "Bonjour, c’est Mémé ! D’après les réglages, une nouvelle prise est possible pour {proche} en cas de besoin.",
    relance: "Je repasse vous voir : si {proche} a pris quelque chose, pensez à le noter.",
    heure_fixe: "C’est l’heure que vous m’avez demandée pour {proche}.",
    plus_tard: "Me revoilà, comme promis ! D’après les réglages, une nouvelle prise est possible pour {proche} en cas de besoin.",
  },
  sobre: {
    possible: "Nouvelle prise possible pour {proche} selon les réglages.",
    relance: "Prise possible pour {proche} selon les réglages, depuis un moment. Pense à la noter si elle a eu lieu.",
    heure_fixe: "Heure du rappel pour {proche}.",
    plus_tard: "Rappel : prise possible pour {proche} selon les réglages.",
  },
};

/**
 * Rappel libre (piqûre, soin, produit…) : la notification rappelle le rythme ou l'heure que la
 * personne a réglés, sans rien dire du geste lui-même ni de son utilité.
 */
const TEXTES_LIBRE: Record<TonNotifications, Record<TypeRappelFiche, string>> = {
  mamie: {
    possible: "Coucou, c’est Mémé ! C’est l’heure que tu as réglée pour ce rappel, mon petit.",
    relance: "Je repasse te voir : si c’est fait, pense à le noter.",
    heure_fixe: "C’est l’heure que tu m’as demandée, mon petit.",
    plus_tard: "Me revoilà, comme promis ! C’est l’heure de ton rappel.",
  },
  "mamie-vous": {
    possible: "Bonjour, c’est Mémé ! C’est l’heure que vous avez réglée pour ce rappel.",
    relance: "Je repasse vous voir : si c’est fait, pensez à le noter.",
    heure_fixe: "C’est l’heure que vous m’avez demandée.",
    plus_tard: "Me revoilà, comme promis ! C’est l’heure de votre rappel.",
  },
  sobre: {
    possible: "Heure de ton rappel.",
    relance: "Rappel en attente. Pense à le noter quand c’est fait.",
    heure_fixe: "Heure de ton rappel.",
    plus_tard: "Rappel.",
  },
};

const TEXTES_LIBRE_PROCHE: Record<TonNotifications, Record<TypeRappelFiche, string>> = {
  mamie: {
    possible: "Coucou, c’est Mémé ! C’est l’heure que tu as réglée pour le rappel de {proche}.",
    relance: "Je repasse te voir : si c’est fait pour {proche}, pense à le noter.",
    heure_fixe: "C’est l’heure que tu m’as demandée pour {proche}.",
    plus_tard: "Me revoilà, comme promis ! C’est l’heure du rappel de {proche}.",
  },
  "mamie-vous": {
    possible: "Bonjour, c’est Mémé ! C’est l’heure que vous avez réglée pour le rappel de {proche}.",
    relance: "Je repasse vous voir : si c’est fait pour {proche}, pensez à le noter.",
    heure_fixe: "C’est l’heure que vous m’avez demandée pour {proche}.",
    plus_tard: "Me revoilà, comme promis ! C’est l’heure du rappel de {proche}.",
  },
  sobre: {
    possible: "Heure du rappel pour {proche}.",
    relance: "Rappel en attente pour {proche}. Pense à le noter quand c’est fait.",
    heure_fixe: "Heure du rappel pour {proche}.",
    plus_tard: "Rappel pour {proche}.",
  },
};

/**
 * Le prénom choisi remplace « mon petit » et s'ajoute au salut. Il ne passe pas par le relais :
 * le texte est composé par le service worker à partir d'IndexedDB, le relais n'envoie qu'un jeton.
 */
export function texteNotification(
  ton: TonNotifications | undefined,
  type: TypeRappelFiche,
  nomMedicament: string,
  surnom = "",
  proche = "",
  libre = false,
) {
  const p = proche.trim();
  const [seul, pourProche] = libre ? [TEXTES_LIBRE, TEXTES_LIBRE_PROCHE] : [TEXTES, TEXTES_PROCHE];
  const body = p ? pourProche[ton ?? "mamie"][type].replace("{proche}", p) : seul[ton ?? "mamie"][type];
  return { title: nomMedicament, body: avecSurnom(body, ton, surnom) };
}

function avecSurnom(body: string, ton: TonNotifications | undefined, surnom: string): string {
  const nom = surnom.trim();
  if (!nom || ton === "sobre") return body;
  return /, c’est Mémé/.test(body)
    ? body.replace(/^(Coucou|Bonjour), c’est Mémé/, `$1 ${nom}, c’est Mémé`).replace(", mon petit.", ".")
    : body.replace(", mon petit.", `, ${nom}.`);
}

/**
 * Rappel de cycle, la veille de la fourchette. Il s'affiche sur l'écran verrouillé : il ne parle
 * ni de règles ni de cycle, seulement du calendrier.
 *
 * Aucun texte ne nomme « Mémédoc » : iOS affiche déjà le nom de l'app au-dessus du groupe et ajoute
 * de lui-même une ligne « from Mémédoc » (en anglais, impossible à retirer) sous le titre.
 */
const TEXTES_CYCLE: Record<TonNotifications, { title: string; body: string }> = {
  mamie: { title: "Ton calendrier", body: "Coucou, c’est Mémé ! J’ai un petit mot pour toi, à ouvrir quand tu veux." },
  "mamie-vous": { title: "Votre calendrier", body: "Bonjour, c’est Mémé ! J’ai un petit mot pour vous, à ouvrir quand vous voulez." },
  sobre: { title: "Calendrier", body: "Un rappel t’attend dans ton calendrier." },
};

export function texteRappelCycle(ton: TonNotifications | undefined, surnom = "") {
  const t = TEXTES_CYCLE[ton ?? "mamie"];
  return { title: t.title, body: avecSurnom(t.body, ton, surnom) };
}

/**
 * Le téléphone reçoit un rappel qu'il ne connaît plus (supprimé ou recalculé entre-temps).
 * iOS exige d'afficher quelque chose à chaque push : on renvoie vers l'app, sans rien affirmer.
 */
const TEXTES_GENERIQUES: Record<TonNotifications, { title: string; body: string }> = {
  mamie: { title: "Tes rappels", body: "Coucou, c’est Mémé ! Ouvre l’app pour voir tes prochains rappels." },
  "mamie-vous": { title: "Vos rappels", body: "Bonjour, c’est Mémé ! Ouvrez l’app pour voir vos prochains rappels." },
  sobre: { title: "Rappels", body: "Ouvre l’app pour voir tes prochains rappels." },
};

export function texteGenerique(ton: TonNotifications | undefined, surnom = "") {
  const t = TEXTES_GENERIQUES[ton ?? "mamie"];
  return { title: t.title, body: avecSurnom(t.body, ton, surnom) };
}

/** Un proche a appuyé sur « Synchroniser » : son téléphone attend celui-ci. Aucune donnée de santé. */
export function texteReveil(ton: TonNotifications | undefined, nom: string) {
  return {
    title: `${nom} veut se synchroniser`,
    body:
      ton === "mamie-vous"
        ? "Ouvrez l’app : vos deux téléphones se mettent à jour tout seuls."
        : "Ouvre l’app : vos deux téléphones se mettent à jour tout seuls.",
  };
}

/**
 * Une personne suivie vient de faire une fiche dont ce téléphone a demandé à être prévenu (décision 79).
 * Un fait, sans bravo ni reproche : jamais une incitation à prendre. Le nom vient de la base locale.
 */
export function texteFait(prenom: string, nomFiche: string, libre: boolean) {
  return {
    title: `${prenom} · ${nomFiche}`,
    body: libre ? `${prenom} l’a fait.` : `${prenom} a noté une prise.`,
  };
}

/**
 * Notification d'un rappel pour une personne suivie. Dès que le téléphone suit plusieurs personnes,
 * le titre commence par son prénom (« Léo · Doliprane ») ; le texte parle d'elle par son prénom,
 * sauf pour la personne qui tient le téléphone.
 */
export function notificationPour(o: {
  ton: TonNotifications | undefined;
  type: TypeRappelFiche;
  nomMedicament: string;
  surnom?: string;
  profil: Pick<Profil, "estMoi" | "prenom"> | undefined;
  plusieurs: boolean;
  libre?: boolean;
}) {
  const t = texteNotification(o.ton, o.type, o.nomMedicament, o.surnom, o.profil ? nomDansLesTextes(o.profil) : "", o.libre);
  const prenom = o.profil && nomPersonne(o.profil);
  return o.plusieurs && prenom ? { ...t, title: `${prenom} · ${o.nomMedicament}` } : t;
}

/** Noms de plusieurs fiches dans un titre : « Levothyrox et Kardegic », « A, B et C ». */
export function nomsEnListe(noms: readonly string[]): string {
  return noms.length > 1 ? `${noms.slice(0, -1).join(", ")} et ${noms[noms.length - 1]}` : (noms[0] ?? "");
}

/** Confirmation affichée après « J'ai pris » depuis une notification. */
export function confirmationPrise(libre: boolean, profil: Pick<Profil, "estMoi" | "prenom"> | undefined, plusieurs: boolean, nbPrises = 1): string {
  const base = libre ? "C’est noté" : nbPrises > 1 ? "Prises notées" : "Prise notée";
  const nom = profil && plusieurs ? (nomDansLesTextes(profil) || "") : "";
  return nom ? `${base} pour ${nom}` : base;
}
