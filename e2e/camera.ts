import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { prepareZXingModule, writeBarcode } from "zxing-wasm/writer";

/**
 * Une fausse caméra pour les scénarios : Chromium filme en boucle une image fixe (fichier .y4m) où l'on a
 * dessiné un vrai code, Data Matrix d'une boîte ou QR code d'une invitation. Le scanner de l'app la lit
 * comme il lirait la caméra d'un téléphone.
 */
const LARGEUR = 640;
const HAUTEUR = 480;

prepareZXingModule({ overrides: { wasmBinary: readFileSync("node_modules/zxing-wasm/dist/writer/zxing_writer.wasm").buffer as ArrayBuffer } });

/** Écrit le film d'un code et renvoie son chemin. */
export async function filmer(texte: string, format: "DataMatrix" | "QRCode" | "EAN13", nom: string): Promise<string> {
  const { symbol, error } = await writeBarcode(texte, { format, scale: 1, withQuietZones: false });
  if (error) throw new Error(error);
  // Un code en deux dimensions fait environ 130 pixels de large ; un code-barres (95 barres) garde 1 pixel par barre.
  const taille = format === "EAN13" ? 1 : Math.max(3, Math.floor(130 / symbol.width));
  const luminance = new Uint8Array(LARGEUR * HAUTEUR).fill(235);
  const x0 = Math.floor((LARGEUR - symbol.width * taille) / 2);
  const y0 = Math.floor((HAUTEUR - symbol.height * taille) / 2);
  for (let y = 0; y < symbol.height * taille; y++)
    for (let x = 0; x < symbol.width * taille; x++)
      if (symbol.data[Math.floor(y / taille) * symbol.width + Math.floor(x / taille)] === 0) luminance[(y0 + y) * LARGEUR + x0 + x] = 16;
  const couleur = new Uint8Array((LARGEUR / 2) * (HAUTEUR / 2) * 2).fill(128);
  const dossier = join("test-results", "cameras");
  mkdirSync(dossier, { recursive: true });
  const fichier = join(dossier, `${nom}.y4m`);
  writeFileSync(fichier, Buffer.concat([Buffer.from(`YUV4MPEG2 W${LARGEUR} H${HAUTEUR} F10:1 Ip A1:1 C420jpeg\nFRAME\n`), luminance, couleur]));
  return fichier;
}

/** Les options de Chromium pour filmer ce fichier sans demander l'autorisation. */
export const optionsCamera = (fichier: string) => [
  "--use-fake-ui-for-media-stream",
  "--use-fake-device-for-media-stream",
  `--use-file-for-fake-video-capture=${fichier}`,
];

/** Le premier code-barres de la base embarquée et le nom de son médicament. */
export function boiteConnue(): { cip: string; nom: string } {
  const base = JSON.parse(readFileSync("public/bdpm/medicaments.json", "utf8")) as { cip13: Record<string, string>; medicaments: { c: string; n: string }[] };
  const [cip, cis] = Object.entries(base.cip13).find(([, cis]) => base.medicaments.some((m) => m.c === cis))!;
  return { cip, nom: base.medicaments.find((m) => m.c === cis)!.n };
}

/** Un code de boîte française (34009…) qui n'est pas dans la base. */
export function boiteInconnue(): string {
  const base = JSON.parse(readFileSync("public/bdpm/medicaments.json", "utf8")) as { cip13: Record<string, string> };
  for (let n = 99_999_999; ; n--) {
    const cip = `34009${n}`;
    if (!base.cip13[cip]) return cip;
  }
}
