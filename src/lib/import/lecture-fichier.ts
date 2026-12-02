/*
 * Le texte d'une ordonnance, lu sur le téléphone (décision 75) : un PDF par pdf.js, une photo par
 * Tesseract en français. Les deux moteurs sont servis par l'app (public/vendor, copiés au build),
 * chargés seulement quand la personne choisit un fichier, puis gardés hors ligne par le service worker.
 * Rien ne quitte l'appareil.
 */

const VENDOR = "/vendor";

/** Les lignes d'un PDF, dans l'ordre de la page. Un PDF scanné (une image sans texte) en rend zéro. */
async function textePdf(fichier: File): Promise<string> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = `${VENDOR}/pdf.worker.min.js`;
  const tache = pdfjs.getDocument({ data: new Uint8Array(await fichier.arrayBuffer()) });
  const doc = await tache.promise;
  const lignes: string[] = [];
  for (let n = 1; n <= Math.min(doc.numPages, 5); n++) {
    const contenu = await (await doc.getPage(n)).getTextContent();
    let ligne = "";
    for (const item of contenu.items) {
      if (!("str" in item)) continue;
      ligne += item.str;
      if (item.hasEOL) {
        lignes.push(ligne);
        ligne = "";
      }
    }
    if (ligne) lignes.push(ligne);
  }
  // Le lecteur et son worker sont libérés : ils ne servent qu'à cette lecture.
  await tache.destroy();
  return lignes.join("\n");
}

/** Le texte d'une photo, lu en français. `progres` reçoit l'avancée, de 0 à 1. */
async function textePhoto(fichier: File, progres: (p: number) => void): Promise<string> {
  const { createWorker, OEM } = await import("tesseract.js");
  const worker = await createWorker("fra", OEM.LSTM_ONLY, {
    workerPath: `${VENDOR}/tesseract/worker.min.js`,
    corePath: `${VENDOR}/tesseract`,
    langPath: `${VENDOR}/tesseract`,
    workerBlobURL: false,
    logger: (m: { status: string; progress: number }) => {
      if (m.status === "recognizing text") progres(m.progress);
    },
  });
  try {
    const { data } = await worker.recognize(fichier);
    return data.text;
  } finally {
    await worker.terminate();
  }
}

/** Le texte d'une ordonnance en PDF ou en photo. */
export async function lireTexteOrdonnance(fichier: File, progres: (p: number) => void = () => {}): Promise<string> {
  const pdf = fichier.type === "application/pdf" || /\.pdf$/i.test(fichier.name);
  return pdf ? textePdf(fichier) : textePhoto(fichier, progres);
}
