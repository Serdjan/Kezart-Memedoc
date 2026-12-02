import type { Metadata } from "next";
import { TexteLimites, TexteMentions } from "@/components/Confidentialite";
import { DonneesStructurees, pageDuSite } from "@/components/public/DonneesStructurees";
import { PagePublique, PERSO_PUBLIC } from "@/components/public/Public";
import { dictionnaire } from "@/lib/i18n/fr";

export const metadata: Metadata = {
  alternates: { canonical: "/mentions-legales" },
  title: "Mentions légales et limites de Mémédoc",
  description: "Qui publie Mémédoc, qui l’héberge, et ce que l’app fait et ne fait pas : un pense-bête pour vos prises, pas un dispositif médical.",
};

export default function Page() {
  return (
    <PagePublique titre="Mentions légales et limites" chapo="Mémédoc est un pense-bête pour ne pas oublier vos médicaments, vos gestes du quotidien, vos soins et votre cycle. Voici ce qu’elle fait, ce qu’elle ne fait pas, et qui la publie.">
      <DonneesStructurees donnees={pageDuSite("Mentions légales de Mémédoc", "/mentions-legales")} />
      <h2 id="limites">{dictionnaire(PERSO_PUBLIC).titreLimites}</h2>
      <TexteLimites />
      <h2>Mentions légales</h2>
      <TexteMentions />
    </PagePublique>
  );
}
