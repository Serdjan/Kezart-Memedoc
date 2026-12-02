import { PERSO_PAR_DEFAUT, procheDe, type Perso } from "../personnalisation";

/**
 * Textes de l'interface en français, selon le tutoiement ou le vouvoiement choisi, et selon
 * qu'on note pour soi ou pour un proche. Ajouter en.ts avec les mêmes clés pour l'anglais.
 */
export const TITRE_LIMITES = "Ce qu’est Mémédoc, et ses limites";

export function dictionnaire(p: Perso) {
  const v = (tu: string, vous: string) => (p.vous ? vous : tu);
  const proche = procheDe(p);
  return {
  appNom: "Mémédoc",
  installerApp: v("Installer l’app sur ton téléphone", "Installer l’app sur votre téléphone"),
  titreLimites: TITRE_LIMITES,
  avertissementPermanent: v(
    "En cas de douleur non soulagée ou de doute, appelle ton médecin ou le 15.",
    "En cas de douleur non soulagée ou de doute, appelez votre médecin ou le 15.",
  ),
  pasDispositif: v(
    `Mémédoc est un pense-bête pour ne pas oublier ${proche ? "les" : "tes"} prises, pas un dispositif médical. Elle ne donne aucun conseil de dose : elle applique les valeurs que tu saisis à partir de ${proche ? "l’" : "ton "}ordonnance et, à défaut, un repère public (ANSM) qui reste une recommandation. Sans intervalle écrit sur l’ordonnance, elle en propose un, que tu reprends toi-même ou non.`,
    `Mémédoc est un pense-bête pour ne pas oublier ${proche ? "les" : "vos"} prises, pas un dispositif médical. Elle ne donne aucun conseil de dose : elle applique les valeurs que vous saisissez à partir de ${proche ? "l’" : "votre "}ordonnance et, à défaut, un repère public (ANSM) qui reste une recommandation. Sans intervalle écrit sur l’ordonnance, elle en propose un, que vous reprenez vous-même ou non.`,
  ),
  pasInfaillible:
    `Elle n’est pas infaillible : une erreur reste possible, et un rappel n’arrive que si les notifications sont autorisées et le téléphone allumé et connecté. Le détail est dans Réglages, « ${TITRE_LIMITES} ».`,
  onglets: { aujourdhui: "Aujourd’hui", historique: "Calendrier", rappels: "Mes rappels", reglages: "Réglages" },
  etat: { possible: "Possible selon les réglages", attendre: "Selon les réglages : à partir de {heure}", maximum: "Maximum du jour atteint", plafond: "Plafond atteint", repere: "Repère courant atteint", jamais: "Dose au-dessus du plafond" },
  carte: {
    pasEncore: "Pas encore de prise",
    tuPeux: proche
      ? `D’après les réglages, la prochaine prise de ${proche} est possible`
      : v("D’après tes réglages, la prochaine prise est possible", "D’après vos réglages, la prochaine prise est possible"),
    dans: "Selon les réglages, prochaine prise dans {duree}",
    derniere: "Dernière prise",
    ilYa: "Dernière prise, il\u00a0y\u00a0a\u00a0{duree}",
    aujourdhui: "Prises aujourd’hui",
    jaiPris: proche ? "Pris maintenant" : "J’ai pris maintenant",
    /** Dose qui varie, nombre prévu à cette heure (décision 83) : « J’ai pris 2 gélules maintenant ». */
    jaiPrisNombre: proche ? "Pris maintenant : {nombre}" : "J’ai pris {nombre} maintenant",
    pasAvant: proche
      ? "Prochaine prise d’après les réglages : {heure}"
      : v("Prochaine prise d’après tes réglages : {heure}", "Prochaine prise d’après vos réglages : {heure}"),
    confirmerTot: v("Déjà pris ? Appuie encore pour le noter", "Déjà pris ? Appuyez encore pour le noter"),
    autreHeure: "Autre heure",
    autreHeureNombre: "Autre heure ou autre nombre",
    enregistrerHeure: "Enregistrer à cette heure",
    noteQuandMeme: "Noter quand même",
    raison: { intervalle: "intervalle minimum", maximum: "maximum du jour", substance: "plafond de {substance}", ecart: "{duree} après {nom}" },
  },
  problemes: {
    intervalle: "Moins de {duree} avant ou après une autre prise de ce médicament.",
    ecart: "Moins de {duree} avant ou après une prise {deNom}, à espacer d’après les réglages.",
    maximum: "Ça ferait {nb} ce jour-là, pour un maximum de {max} par jour.",
    substance: "Ça ferait {total} mg de {substance} sur 24 h, pour un plafond de {plafond} mg.",
    futur: "Cette heure est dans le futur.",
    futurAide: v("Choisis une heure déjà passée.", "Choisissez une heure déjà passée."),
    titre: v("Attention, cette prise ne respecte pas tes réglages", "Attention, cette prise ne respecte pas vos réglages"),
    confirmer: proche ? "Elle a déjà eu lieu, la noter quand même" : "Je l’ai déjà prise, la noter quand même",
  },
  toast: { note: "noté à\u00a0{heure}", annuler: "Annuler", annulerLaPrise: "Annuler la prise", annule: "Prise annulée", erreur: v("Pas enregistré, réessaie.", "Pas enregistré, réessayez.") },
  historique: {
    titre: "Calendrier",
    supprimer: "Supprimer",
    horsRegle: "notée hors réglages",
    regles: { intervalle: "intervalle", maximum: "maximum", substance: "substance", ecart: "écart" },
    notePar: "notée par {nom}",
    exporter: "Exporter",
    exportCsv: "Tableau (Excel, Sheets)",
    exportPdf: "PDF pour le médecin",
    modifierHeure: "Changer l’heure",
    enregistrerHeure: "Enregistrer",
    heureModifiee: "Heure de la prise changée",
  },
  };
}

export type Dictionnaire = ReturnType<typeof dictionnaire>;

/** Remplace {cle} par la valeur correspondante. */
export function f(modele: string, vars: Record<string, string | number> = {}): string {
  return modele.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

/** Textes par défaut (tutoiement, pour soi), hors de l'interface React. */
export const t = dictionnaire(PERSO_PAR_DEFAUT);
