import { ChevronDown, type LucideIcon } from "lucide-react";

/** Titre d'un repli (`details.app-repli`) : une icône, le texte, et un chevron qui pivote à l'ouverture. */
export function TitreRepli({ icone: Icone, children }: { icone: LucideIcon; children: React.ReactNode }) {
  return (
    <summary className="app-titre-repli">
      <Icone aria-hidden="true" className="app-icone-ligne mt-0 text-accent" />
      <span className="flex-1">{children}</span>
      <ChevronDown aria-hidden="true" className="app-chevron size-5 flex-none text-discret" />
    </summary>
  );
}
