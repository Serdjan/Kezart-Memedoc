import type { Metadata } from "next";
import { ContenuConseils } from "@/components/PagesInfo";
import { PAGES_INFO, pagePublique } from "@/lib/pagesInfo";
import { DonneesStructurees } from "@/components/public/DonneesStructurees";
import { PagePublique } from "@/components/public/Public";
import { CONSEILS } from "@/lib/quotidien/conseils";

export const metadata: Metadata = {
  alternates: { canonical: "/conseils" },
  title: "Conseils de Mémé : se soulager sans médicament",
  description: "Mal de dos, entorse, rhume, mal de gorge, fortes chaleurs : les gestes simples des pages de Santé publique France et de sante.fr, avec quand consulter.",
};

/** Conseils sans médicament, lisibles par les moteurs de recherche (données structurées FAQPage). */
const DONNEES = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: CONSEILS.map(({ q, r }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r.join(" ") } })),
};

export default function Page() {
  return (
    <PagePublique {...pagePublique(PAGES_INFO.conseils)}>
      <DonneesStructurees donnees={DONNEES} />
      <ContenuConseils />
    </PagePublique>
  );
}
