import type { Metadata } from "next";
import { TexteDonnees } from "@/components/Confidentialite";
import { DonneesStructurees, pageDuSite } from "@/components/public/DonneesStructurees";
import { PagePublique } from "@/components/public/Public";

export const metadata: Metadata = {
  alternates: { canonical: "/confidentialite" },
  title: "Confidentialité de Mémédoc : tout reste sur votre téléphone",
  description: "Ce que Mémédoc enregistre, où et combien de temps : médicaments et prises sur votre téléphone, rien sur un serveur, aucun cookie.",
};

export default function Page() {
  return (
    <PagePublique titre="Confidentialité" chapo="Mémédoc enregistre vos médicaments et vos prises sur votre téléphone, et sur ceux que vous reliez, jamais sur un serveur.">
      <DonneesStructurees donnees={pageDuSite("Confidentialité de Mémédoc", "/confidentialite")} />
      <TexteDonnees />
    </PagePublique>
  );
}
