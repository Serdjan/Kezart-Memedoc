import type { Metadata, Viewport } from "next";
import { Porte } from "@/components/Porte";
import { Landing } from "@/components/public/Landing";
import { DonneesStructurees, EDITEUR_SCHEMA } from "@/components/public/DonneesStructurees";
import { SITE_URL } from "@/lib/config";
import { ACCROCHE, DESCRIPTION, NOM } from "@/lib/presentation";
import { BARRE_NAVIGATEUR, couleursBarre } from "@/lib/theme";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  title: `${NOM} ${ACCROCHE}`,
  description: DESCRIPTION,
};

/** La barre du navigateur prend la couleur du mur de la scène, de jour comme de nuit. */
export const viewport: Viewport = {
  themeColor: couleursBarre(BARRE_NAVIGATEUR.accueil),
};

/** L'app elle-même : une application web gratuite, en français, publiée par l'éditeur de cette installation. */
const APPLICATION = {
  "@type": "WebApplication",
  name: NOM,
  url: SITE_URL,
  description: metadata.description,
  applicationCategory: "HealthApplication",
  operatingSystem: "iOS, Android, navigateur web",
  inLanguage: "fr-FR",
  isAccessibleForFree: true,
  offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" },
  publisher: EDITEUR_SCHEMA,
};

export default function Page() {
  return (
    <>
      <DonneesStructurees donnees={APPLICATION} />
      <Porte>
        <Landing />
      </Porte>
    </>
  );
}
