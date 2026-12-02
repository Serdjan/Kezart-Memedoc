import { cheminQR } from "@/lib/qr";

/**
 * Un QR code à scanner avec l'appareil photo du téléphone. Toujours noir sur blanc, même en thème sombre :
 * certains lecteurs ne lisent pas un code inversé.
 */
export function CodeQR({ texte, legende }: { texte: string; legende: string }) {
  const { taille, d } = cheminQR(texte);
  return (
    <svg className="app-qr" viewBox={`0 0 ${taille} ${taille}`} role="img" aria-label={legende} shapeRendering="crispEdges">
      <rect width={taille} height={taille} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}
