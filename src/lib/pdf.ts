/**
 * Un tableau en PDF, fait sur le téléphone (jsPDF et jsPDF-AutoTable, chargés seulement au moment de l'export).
 * Il remplace l'impression du navigateur : dans l'app installée sur iPhone, window.print() ne fait rien.
 * Rien ne passe par nos serveurs ; le fichier part ensuite dans la feuille de partage ou se télécharge (partage.ts).
 */

/** Les polices de base du PDF ne connaissent que l'alphabet Windows-1252 : les espaces fines insécables de fr-FR deviennent des espaces insécables. */
const lisible = (t: string) => t.replace(/[  ]/g, " ");

export async function tableauPdf({ titre, sousTitre, lignes, pied }: { titre: string; sousTitre: string; lignes: string[][]; pied: string }): Promise<Blob> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import("jspdf"), import("jspdf-autotable")]);
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.setProperties({ title: titre, creator: "Mémédoc" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(lisible(titre), 14, 18);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(lisible(sousTitre), 14, 25);
  const [entete, ...corps] = lignes.map((l) => l.map(lisible));
  autoTable(doc, {
    head: [entete ?? []],
    body: corps,
    startY: 30,
    styles: { font: "helvetica", fontSize: 9, cellPadding: 1.8, overflow: "linebreak" },
    headStyles: { fillColor: [31, 122, 92], textColor: 255 },
    alternateRowStyles: { fillColor: [246, 243, 236] },
    margin: { left: 14, right: 14, bottom: 18 },
    didDrawPage: () => {
      doc.setFontSize(8);
      doc.setTextColor(110);
      doc.text(lisible(pied), 14, doc.internal.pageSize.getHeight() - 10, { maxWidth: doc.internal.pageSize.getWidth() - 28 });
    },
  });
  return doc.output("blob");
}
