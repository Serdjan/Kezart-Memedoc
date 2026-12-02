"use client";

import dynamic from "next/dynamic";

/** La page des statistiques ne se rend que dans le navigateur : elle dépend de la session de l'onglet. */
export const StatistiquesClient = dynamic(() => import("./Statistiques").then((m) => m.Statistiques), {
  ssr: false,
  loading: () => <p aria-busy="true">Chargement…</p>,
});
