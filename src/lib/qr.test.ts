import { describe, expect, it } from "vitest";
import { readBarcodes } from "zxing-wasm/reader";
import { cheminQR } from "./qr";

/** Dessine le code en pixels (4 px par module) pour le relire comme le ferait un téléphone. */
function enImage(modules: boolean[][]) {
  const echelle = 4;
  const cote = modules.length * echelle;
  const data = new Uint8ClampedArray(cote * cote * 4);
  for (let y = 0; y < cote; y++)
    for (let x = 0; x < cote; x++) {
      const v = modules[Math.floor(y / echelle)]![Math.floor(x / echelle)] ? 0 : 255;
      data.set([v, v, v, 255], (y * cote + x) * 4);
    }
  return { data, width: cote, height: cote, colorSpace: "srgb" as const };
}

describe("cheminQR", () => {
  it("se relit avec l'adresse exacte, lien de notification compris", async () => {
    for (const adresse of ["https://memedoc.fr/?app", "https://memedoc.fr/?med=0f3c2a"]) {
      const { modules, d, taille } = cheminQR(adresse);
      expect(d.length).toBeGreaterThan(0);
      expect(taille).toBe(modules.length);
      const [lu] = await readBarcodes(enImage(modules) as unknown as ImageData, { formats: ["QRCode"] });
      expect(lu?.text).toBe(adresse);
    }
  });
});
