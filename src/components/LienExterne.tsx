import { ExternalLink } from "lucide-react";

/** Lien vers une page d'un autre site, ouverte dans un nouvel onglet. */
export function LienExterne({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a className="app-lien-externe" href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ExternalLink size={16} aria-hidden="true" />
      <span className="sr-only">(nouvel onglet)</span>
    </a>
  );
}
