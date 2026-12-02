import type { Metadata } from "next";
import { ContenuFaq } from "@/components/PagesInfo";
import { PAGES_INFO, pagePublique } from "@/lib/pagesInfo";
import { DonneesStructurees } from "@/components/public/DonneesStructurees";
import { PagePublique } from "@/components/public/Public";
import { QUESTIONS } from "@/lib/faq/questions";

export const metadata: Metadata = {
  alternates: { canonical: "/faq" },
  title: "Questions fréquentes sur Mémédoc, rappel de prises",
  description: "Installation, notifications, prises oubliées, paracétamol, proche aidant, données : les réponses sur Mémédoc, le pense-bête des médicaments et du quotidien.",
};

/** Questions fréquentes, lisibles par les moteurs de recherche (données structurées FAQPage). */
const DONNEES = {
  "@type": "FAQPage",
  mainEntity: QUESTIONS.map(({ q, r }) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: r.join(" ") } })),
};

export default function Page() {
  return (
    <PagePublique {...pagePublique(PAGES_INFO.faq)}>
      <DonneesStructurees donnees={DONNEES} />
      <ContenuFaq />
    </PagePublique>
  );
}
