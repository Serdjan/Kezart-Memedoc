import { EDITEUR, SITE_URL } from "@/lib/config";

/** Données structurées schema.org d'une page publique, lues par les moteurs de recherche et les assistants. */
export function DonneesStructurees({ donnees }: { donnees: Record<string, unknown> }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...donnees }) }} />;
}

/** L'éditeur de cette installation, tel que le disent les mentions légales. */
export const EDITEUR_SCHEMA = { "@type": "Organization", name: EDITEUR.nom || "Mémédoc", url: EDITEUR.directeurUrl || SITE_URL };

/** Une page d'information du site : son nom, son adresse, et à qui elle appartient. */
export function pageDuSite(nom: string, chemin: string, type = "WebPage") {
  return {
    "@type": type,
    name: nom,
    url: `${SITE_URL}${chemin}`,
    inLanguage: "fr-FR",
    isPartOf: { "@type": "WebSite", name: "Mémédoc", url: SITE_URL },
    publisher: EDITEUR_SCHEMA,
  };
}
