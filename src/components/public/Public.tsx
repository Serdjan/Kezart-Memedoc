import Image from "next/image";
import Link from "next/link";
import "./jetons.css";
import "./public.css";
import type { Perso } from "@/lib/personnalisation";
import { BasculeTheme } from "./BasculeTheme";
import { LienPage } from "./LienPage";
import { MesureAudience } from "./MesureAudience";
import { FournisseurTon } from "../Ton";

/** Les pages publiques vouvoient leurs visiteurs. */
export const PERSO_PUBLIC: Perso = { vous: true, surnom: "", vocabulaire: "medicaments", proche: "" };

/** Adresse de l'app : le paramètre « app » ouvre directement l'application au lieu de la page d'accueil. */
export const ADRESSE_APP = "/?app";

/** En-tête des pages publiques : la marque à gauche ; à droite les questions, le thème clair ou sombre et l'installation.
 * À rendre dans un élément .lp-page, qui porte les jetons publics (voir jetons.css). */
export function EnTetePublic() {
  return (
    <header className="lp-entete">
      <Link href="/" className="lp-marque">
        <Image src="/icons/icone-192.png" alt="" width={32} height={32} priority />
        <span translate="no">Mémédoc</span>
      </Link>
      <nav className="lp-entete-liens" aria-label="Navigation principale">
        <LienPage href="/faq" className="lp-lien lp-lien-discret">Questions fréquentes</LienPage>
        <BasculeTheme />
        <BoutonInstaller court />
      </nav>
    </header>
  );
}

/** Pied des pages publiques : questions fréquentes, conseils, base des médicaments, à propos, confidentialité, mentions légales, et la mesure d’audience. */
export function PiedPublic() {
  return (
    <footer className="lp-pied">
      <nav aria-label="Pages d’information">
        <ul>
          <li><LienPage href="/faq">Questions fréquentes</LienPage></li>
          <li><LienPage href="/conseils">Conseils de Mémé</LienPage></li>
          <li><LienPage href="/medicaments">Base des médicaments</LienPage></li>
          <li><LienPage href="/a-propos">À propos</LienPage></li>
          <li><LienPage href="/confidentialite">Confidentialité</LienPage></li>
          <li><LienPage href="/mentions-legales">Mentions légales et limites</LienPage></li>
        </ul>
      </nav>
      <p>Mémédoc est un logiciel libre, sous licence AGPL-3.0. Aucun cookie, des statistiques anonymes.</p>
      {/* Chaque page publique a ce pied : la mesure d'audience se charge avec lui, jamais dans l'app. */}
      <MesureAudience />
    </footer>
  );
}

/**
 * Le bouton qui mène à l'app : il dit ce qui se passe ensuite, l'installation.
 * `court` : la version de l'en-tête. Toujours le même bouton vert, sur chaque page.
 */
export function BoutonInstaller({ court = false }: { court?: boolean }) {
  const classes = ["lp-bouton", "lp-bouton-installer", "lp-bouton-principal", court ? "lp-bouton-court" : ""];
  return (
    <a href={ADRESSE_APP} className={classes.filter(Boolean).join(" ")} data-umami-event="installer">
      {court ? "Installer" : "Installer Mémédoc sur mon téléphone"}
    </a>
  );
}

/** Gabarit des pages publiques (questions fréquentes, confidentialité, mentions) : une colonne lisible. */
export function PagePublique({ titre, chapo, installer = true, children }: { titre: string; chapo: string; /** Le bouton d'installation en fin de page (pas sur la page introuvable). */ installer?: boolean; children: React.ReactNode }) {
  return (
    <div className="lp-page lp-cadre">
      <EnTetePublic />
      <main className="lp-document">
        <h1>{titre}</h1>
        <p className="lp-chapo">{chapo}</p>
        {/* Les pages publiques vouvoient : les textes écrits pour l'app et le site prennent ici leur version vouvoyée. */}
        <FournisseurTon perso={PERSO_PUBLIC}>{children}</FournisseurTon>
        {installer && <p className="lp-fin"><BoutonInstaller /></p>}
      </main>
      <PiedPublic />
    </div>
  );
}
