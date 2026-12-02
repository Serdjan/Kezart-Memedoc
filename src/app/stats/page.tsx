import type { Metadata } from "next";
import { StatistiquesClient } from "@/components/admin/StatistiquesClient";
import { EnTetePublic } from "@/components/public/Public";

export const metadata: Metadata = {
  title: "Statistiques de Mémédoc",
  robots: { index: false, follow: false },
};

/** Page réservée à l'éditeur : statistiques d'usage anonymes, ouverte par passkey. Aucune mesure d'audience ici. */
export default function Page() {
  return (
    // .lp-page porte les jetons publics : sans elle, l'en-tête partagé perd ses boutons.
    <div className="lp-page lp-cadre">
      <EnTetePublic />
      <main className="grid grid-cols-[minmax(0,1fr)] gap-5 pt-[var(--espace-32)] pb-[var(--espace-64)]">
        <h1>Statistiques</h1>
        <StatistiquesClient />
      </main>
    </div>
  );
}
