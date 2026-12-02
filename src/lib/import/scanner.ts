/**
 * Lecture des codes filmés par le scanner, entièrement sur le téléphone : l'image ne quitte jamais l'appareil.
 * Le moteur (zxing-wasm) est servi par l'app elle-même : il marche hors ligne et n'appelle aucun service tiers.
 */

/** Ce que le scanner cherche : la boîte d'un médicament ou le QR code d'une invitation à synchroniser. */
export type Cible = "boite" | "qr";

const FORMATS = {
  // Data Matrix des boîtes récentes, EAN-13 et code 128 des plus anciennes.
  boite: ["DataMatrix", "EAN13", "Code128"],
  qr: ["QRCode"],
} as const;

let pret: Promise<typeof import("zxing-wasm/reader")> | null = null;

/** Charge le moteur une seule fois, dès l'ouverture du scanner, pour que la première image soit lue sans attendre. */
export function chargerLecteur() {
  pret ??= import("zxing-wasm/reader").then((zxing) => {
    zxing.prepareZXingModule({
      overrides: {
        locateFile: (chemin: string, prefixe: string) => (chemin.endsWith(".wasm") ? "/vendor/zxing_reader.wasm" : prefixe + chemin),
      },
    });
    return zxing;
  });
  return pret;
}

/** Les textes des codes visibles sur une image de la caméra. */
export async function lireCodes(image: ImageData, cible: Cible): Promise<string[]> {
  const { readBarcodes } = await chargerLecteur();
  const res = await readBarcodes(image, { formats: [...FORMATS[cible]], tryHarder: true, maxNumberOfSymbols: 2 });
  return res.map((r) => r.text);
}
