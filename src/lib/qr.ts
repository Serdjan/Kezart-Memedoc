import { encode } from "uqr";

/** Le chemin SVG d'un QR code : un carré par module noir, avec la marge de 4 modules de la norme. */
export function cheminQR(texte: string): { taille: number; d: string; modules: boolean[][] } {
  const { data, size } = encode(texte, { ecc: "M", border: 4 });
  let d = "";
  data.forEach((ligne, y) => ligne.forEach((noir, x) => { if (noir) d += `M${x} ${y}h1v1h-1z`; }));
  return { taille: size, d, modules: data };
}
