"use client";

import dynamic from "next/dynamic";
import { useSyncExternalStore } from "react";
import { sAbonnerAucun } from "@/lib/abonnement";

/** L'app ne se charge que si on l'ouvre : la page d'accueil reste légère. */
const App = dynamic(() => import("./App").then((m) => m.App), {
  ssr: false,
  loading: () => <main className="app-page" aria-busy="true"><p>Chargement…</p></main>,
});


/**
 * Faut-il ouvrir l'app plutôt que la page d'accueil ? Oui dans l'app installée, après le bouton d'installation
 * (« /?app ») ou depuis une notification (« /?carte=… »).
 */
export function ouvrirApp(): boolean {
  const installee = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const q = new URLSearchParams(window.location.search);
  return installee || q.has("app") || q.has("carte");
}

/** Page d'accueil pour un visiteur, application pour tout le reste. */
export function Porte({ children }: { children: React.ReactNode }) {
  const app = useSyncExternalStore(sAbonnerAucun, ouvrirApp, () => false);
  return app ? <App /> : <>{children}</>;
}
