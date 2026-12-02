// Copie dans public/vendor les moteurs servis par l'app elle-même, jamais chargés depuis un CDN
// (hors ligne, et aucune requête vers un tiers) : le lecteur de codes-barres, et pour lire une
// ordonnance sans IA (décision 75), pdf.js et Tesseract avec le français.
import { copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const dossier = (paquet, depuis = require) => dirname(depuis.resolve(`${paquet}/package.json`));

mkdirSync("public/vendor/tesseract", { recursive: true });
copyFileSync("node_modules/zxing-wasm/dist/reader/zxing_reader.wasm", "public/vendor/zxing_reader.wasm");
// En « .js » : tout serveur le sert comme un script, alors que « .mjs » est parfois servi comme un fichier.
copyFileSync(join(dossier("pdfjs-dist"), "build/pdf.worker.min.mjs"), "public/vendor/pdf.worker.min.js");
copyFileSync(join(dossier("tesseract.js"), "dist/worker.min.js"), "public/vendor/tesseract/worker.min.js");
// Le cœur de Tesseract existe en plusieurs variantes : le navigateur prend celle qu'il sait faire tourner.
// Il vient avec tesseract.js : on le cherche depuis lui. Seules les variantes LSTM servent (OEM.LSTM_ONLY).
const coeur = dossier("tesseract.js-core", createRequire(require.resolve("tesseract.js/package.json")));
for (const f of readdirSync(coeur).filter((f) => /^tesseract-core.*lstm\.wasm\.js$/.test(f))) copyFileSync(join(coeur, f), `public/vendor/tesseract/${f}`);
copyFileSync(join(dossier("@tesseract.js-data/fra"), "4.0.0_best_int/fra.traineddata.gz"), "public/vendor/tesseract/fra.traineddata.gz");
console.log("moteurs copiés dans public/vendor");
