/**
 * Extrait le code CIP13 d'un code-barres de boîte de médicament.
 * - Data Matrix GS1 (boîtes récentes) : identifiant (01) suivi d'un GTIN-14 « 0 + CIP13 ».
 * - EAN-13 / code 128 (boîtes plus anciennes) : le CIP13 commence par 34009.
 */
export function cipDepuisCode(texte: string): string | null {
  const s = texte.trim().replace(/^\][A-Za-z]\d/, ""); // préfixe d'identification de symbologie
  const gtin = /^01(\d{14})/.exec(s) ?? /\x1d01(\d{14})/.exec(s) ?? /\(01\)(\d{14})/.exec(s);
  if (gtin && gtin[1]!.startsWith("034009")) return gtin[1]!.slice(1);
  const ean = /^34009\d{8}$/.exec(s);
  return ean ? ean[0] : null;
}
