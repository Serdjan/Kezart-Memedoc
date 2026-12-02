import type { ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";

export interface Ligne {
  cle: string;
  /** L'icône de la ligne, dans sa pastille ; ou `visuel` (la pastille d'une personne). */
  icone?: LucideIcon;
  visuel?: ReactNode;
  /** Nom complet pour le lecteur d'écran, quand le titre seul ne dit pas l'action. */
  libelle?: string;
  titre: string;
  /** Une ligne courte sous le titre (facultatif). */
  detail?: ReactNode;
  /** Une ligne ouvre une page de l'app (onClick) ou un lien (href), que onClick peut garder dans l'app. */
  onClick?: (e: React.MouseEvent) => void;
  href?: string;
  /** Un bouton qui fait plus qu'ouvrir une page (le scanner) : il reçoit le contenu de la ligne. */
  bouton?: (contenu: ReactNode) => ReactNode;
}

/**
 * La liste de lignes de l'app, la même partout (Réglages, ajout d'un médicament) : une carte, une ligne
 * de 56 px au moins par choix, son icône dans une pastille, son titre, un détail facultatif, un chevron.
 */
export function ListeLignes({ lignes, libelle, id, className = "" }: { lignes: Ligne[]; libelle?: string; id?: string; className?: string }) {
  return (
    <ul id={id} className={`app-reglages-liste ${className}`.trim()} aria-label={libelle}>
      {lignes.map((l) => {
        const Icone = l.icone;
        const contenu = (
          <>
            {Icone ? <Icone aria-hidden="true" className="app-reglages-icone" /> : l.visuel}
            <span className="app-ligne-texte">
              {l.titre}
              {l.detail && <small className="app-ligne-detail">{l.detail}</small>}
            </span>
            <ChevronRight aria-hidden="true" className="app-reglages-fleche" />
          </>
        );
        return (
          <li key={l.cle}>
            {l.bouton ? (
              l.bouton(contenu)
            ) : l.href ? (
              <a href={l.href} onClick={l.onClick}>{contenu}</a>
            ) : (
              <button type="button" onClick={l.onClick} aria-label={l.libelle}>
                {contenu}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
