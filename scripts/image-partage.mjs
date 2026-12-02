// Fabrique public/partage.png (1200 × 630), l'image montrée quand on partage un lien vers Mémédoc.
// Ses textes viennent de src/lib/presentation.ts. Lancer après un changement de mascotte ou de texte :
// node scripts/image-partage.mjs
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { ACCROCHE, CE_QU_ELLE_RAPPELLE, NOM } from "../src/lib/presentation.ts";

const racine = join(import.meta.dirname, "..");
const enBase64 = (chemin) => readFileSync(join(racine, chemin)).toString("base64");
const police = enBase64("node_modules/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2");
const mamie = enBase64("public/mascotte/joyeuse.webp");

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: A; font-weight: 700; src: url(data:font/woff2;base64,${police}) format("woff2"); }
body { margin: 0; width: 1200px; height: 630px; display: flex; align-items: center; gap: 48px; padding: 0 72px; box-sizing: border-box;
  background: #f3f6f4; color: #17221d; font-family: A, sans-serif; }
img { width: 420px; height: 420px; object-fit: contain; flex: none; }
h1 { font-size: 64px; line-height: 1.1; margin: 0 0 28px; }
h1 span { display: block; font-size: 92px; color: #1f7a5c; }
p { font-size: 36px; line-height: 1.3; margin: 0; text-wrap: balance; }
</style><div><h1><span>${NOM}</span>${ACCROCHE}</h1><p>${CE_QU_ELLE_RAPPELLE}</p></div><img src="data:image/webp;base64,${mamie}" alt="">`;

const navigateur = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await navigateur.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(racine, "public/partage.png") });
await navigateur.close();
