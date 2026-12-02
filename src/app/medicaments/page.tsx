import type { Metadata } from "next";
import { ContenuMedicaments } from "@/components/PagesInfo";
import { PAGES_INFO, pagePublique } from "@/lib/pagesInfo";
import { DonneesStructurees, pageDuSite } from "@/components/public/DonneesStructurees";
import { PagePublique } from "@/components/public/Public";
import { URL_BDPM } from "@/lib/bdpm/construire";

export const metadata: Metadata = {
  alternates: { canonical: "/medicaments" },
  title: "Base des médicaments de Mémédoc : nom, forme et substances",
  description: "Cherchez un médicament dans la base de Mémédoc, copie de la base publique officielle : nom, forme, substances actives et codes-barres.",
};

export default function Page() {
  return (
    <PagePublique {...pagePublique(PAGES_INFO.medicaments)}>
      <DonneesStructurees
        donnees={{
          ...pageDuSite("Base des médicaments de Mémédoc", "/medicaments"),
          isBasedOn: { "@type": "Dataset", name: "Base de données publique des médicaments", url: URL_BDPM, license: "https://www.etalab.gouv.fr/licence-ouverte-open-licence/" },
        }}
      />
      <ContenuMedicaments />
    </PagePublique>
  );
}
