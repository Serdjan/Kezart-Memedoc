/**
 * Le téléphone des pages publiques : une seule pièce (rapport 9 × 19,5, bord et arrondi proportionnels),
 * dont seule la largeur change (--n, en pixels, dans le CSS). Il est décoratif : son écran est lu à côté.
 */
export function Telephone({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={["lp-tel", className].filter(Boolean).join(" ")} aria-hidden="true" inert>
      <div className="lp-tel-ecran">{children}</div>
    </div>
  );
}
