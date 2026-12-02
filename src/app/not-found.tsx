import type { Metadata } from "next";
import Link from "next/link";
import { PagePublique } from "@/components/public/Public";

export const metadata: Metadata = {
  title: "Page introuvable : Mémédoc",
  robots: { index: false },
};

/** Adresse inconnue : servie en 404, avec un chemin vers l'accueil et les questions fréquentes. */
export default function NotFound() {
  return (
    <PagePublique installer={false} titre="Page introuvable" chapo="Cette adresse ne mène à aucune page de Mémédoc. Elle a peut-être été mal recopiée.">
      <p className="lp-fin lp-actions-fin">
        <Link href="/" className="lp-bouton lp-bouton-principal">Revenir à l’accueil</Link>
        <Link href="/faq" className="underline">Chercher dans les questions fréquentes</Link>
      </p>
    </PagePublique>
  );
}
