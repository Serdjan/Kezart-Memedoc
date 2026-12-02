import type { Metadata, Viewport } from "next";
import "@fontsource/atkinson-hyperlegible/400.css";
import "@fontsource/atkinson-hyperlegible/700.css";
import "@fontsource/jost/600.css";
import "@fontsource/fredoka/600.css";
import "./globals.css";
import { SerwistProvider } from "@serwist/next/react";
import { SITE_URL } from "@/lib/config";
import { BARRE_NAVIGATEUR, couleursBarre, SCRIPT_THEME } from "@/lib/theme";
import { ALT_IMAGE, DESCRIPTION, NOM } from "@/lib/presentation";

export const metadata: Metadata = {
  title: NOM,
  description: DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  openGraph: {
    type: "website",
    locale: "fr_FR",
    siteName: NOM,
    images: [{ url: "/partage.png", width: 1200, height: 630, alt: ALT_IMAGE }],
  },
  twitter: { card: "summary_large_image" },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: NOM, statusBarStyle: "default" },
  icons: { icon: "/icons/icone-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: couleursBarre(BARRE_NAVIGATEUR.app),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // data-theme (thème choisi) et data-scene (jour ou nuit de l'accueil) sont posés sur <html> avant le rendu : React ne doit pas s'en étonner.
  return (
    <html lang="fr" suppressHydrationWarning>
      <head>
        {/* Le thème choisi (clair ou sombre) s'applique avant le premier rendu : pas d'éclair blanc */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
      </head>
      <body>
        {/* Le service worker gêne le rechargement à chaud : seulement dans un build. */}
        <SerwistProvider swUrl="/sw.js" disable={process.env.NODE_ENV === "development"} reloadOnOnline={false}>
          {children}
        </SerwistProvider>
      </body>
    </html>
  );
}
