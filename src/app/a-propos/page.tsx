import type { Metadata } from "next";
import { ContenuAPropos } from "@/components/PagesInfo";
import { PAGES_INFO, pagePublique } from "@/lib/pagesInfo";
import { DonneesStructurees, pageDuSite } from "@/components/public/DonneesStructurees";
import { PagePublique } from "@/components/public/Public";

export const metadata: Metadata = {
  alternates: { canonical: "/a-propos" },
  title: "À propos de Mémédoc : son histoire et ses crédits",
  description: "Comment est née Mémédoc, pourquoi elle est gratuite, comment l’IA l’a codée, et la liste des logiciels libres qui la font tourner, avec leur licence.",
};

export default function Page() {
  return (
    <PagePublique {...pagePublique(PAGES_INFO.aPropos)}>
      <DonneesStructurees donnees={pageDuSite("À propos de Mémédoc", "/a-propos", "AboutPage")} />
      <ContenuAPropos />
    </PagePublique>
  );
}
