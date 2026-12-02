/**
 * La mise en route : ce qu'il reste à faire pour que l'app serve bien (l'installer, ajouter un premier
 * rappel, médicament ou geste du quotidien, activer les notifications). La sauvegarde vit seulement dans Réglages. Rien ne concerne les prises : aucune étape ne récompense
 * le fait de prendre un médicament, seulement le fait d'avoir bien réglé l'app.
 */
export type CleMiseEnRoute = "installer" | "rappel" | "parent" | "notifications";

export interface EtapeMiseEnRoute {
  cle: CleMiseEnRoute;
  fait: boolean;
}

export interface EtatMiseEnRoute {
  installee: boolean;
  /** Médicaments et rappels du quotidien de la personne, en cours ou non. */
  nbFiches: number;
  /** Faux si cette installation n'a pas de serveur de rappels : l'étape n'est alors pas proposée. */
  notificationsPossibles: boolean;
  notificationsActives: boolean;
  /**
   * Téléphone d'un mineur (décisions 38 et 77) : ses médicaments viennent de son parent, donc une étape
   * de plus, relier son téléphone (vrai une fois relié). `null` ou absent : pas d'étape « parent ».
   */
  parentRelie?: boolean | null;
}

export function etapesMiseEnRoute(e: EtatMiseEnRoute): EtapeMiseEnRoute[] {
  const etapes: EtapeMiseEnRoute[] = [
    { cle: "installer", fait: e.installee },
    ...(e.parentRelie == null ? [] : [{ cle: "parent" as const, fait: e.parentRelie }]),
    { cle: "rappel", fait: e.nbFiches > 0 },
  ];
  if (e.notificationsPossibles) etapes.push({ cle: "notifications", fait: e.notificationsActives });
  return etapes;
}

/** Nombre d'étapes faites, sur le total. */
export function avancement(etapes: readonly EtapeMiseEnRoute[]): { faites: number; total: number; fini: boolean } {
  const faites = etapes.filter((x) => x.fait).length;
  return { faites, total: etapes.length, fini: faites === etapes.length };
}
