/**
 * Enregistre ou partage un fichier créé sur le téléphone.
 * Sur mobile, ouvre la feuille de partage (Fichiers / iCloud Drive, Google Drive, Sheets, e-mail…).
 * Sinon, téléchargement classique. Rien ne passe par nos serveurs.
 */
export async function partagerOuTelecharger(blob: Blob, nom: string, titre: string): Promise<"partage" | "telecharge" | "annule"> {
  const fichier = new File([blob], nom, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [fichier] })) {
    try {
      await nav.share({ files: [fichier], title: titre });
      return "partage";
    } catch (e) {
      if ((e as DOMException).name === "AbortError") return "annule";
      // Partage refusé par le navigateur : on télécharge à la place.
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return "telecharge";
}
