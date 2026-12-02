/**
 * Les objectifs arrière d'un téléphone, et celui qui lit le mieux une boîte tenue à la main.
 * Un téléphone récent en a plusieurs (grand-angle, ultra grand-angle, téléobjectif) : le navigateur prend
 * parfois l'ultra grand-angle, trop dézoomé, ou le téléobjectif, trop zoomé et flou de près.
 */

export interface Objectif {
  id: string;
  libelle: string;
}

const AVANT = /front|avant|user|facetime|selfie/i;
const ARRIERE = /back|rear|arri[eè]re|environment/i;
/** Les caméras « virtuelles » de l'iPhone passent seules d'un objectif à l'autre, macro comprise : les meilleures de près. */
const VIRTUELLE = /triple|dual wide|double grand|triple/i;
const ULTRA = /ultra|0[.,]5/i;
const TELE = /tele|télé|zoom/i;

/** Les objectifs arrière, dans l'ordre où le téléphone les donne. Sans libellé lisible, toutes les caméras sauf l'avant. */
export function objectifsArriere(appareils: Pick<MediaDeviceInfo, "deviceId" | "kind" | "label">[]): Objectif[] {
  const cameras = appareils.filter((a) => a.kind === "videoinput" && a.deviceId);
  const arriere = cameras.filter((a) => ARRIERE.test(a.label));
  return (arriere.length ? arriere : cameras.filter((a) => !AVANT.test(a.label))).map((a) => ({ id: a.deviceId, libelle: a.label }));
}

function rang(o: Objectif): number {
  if (VIRTUELLE.test(o.libelle)) return 0;
  if (ULTRA.test(o.libelle)) return 3;
  if (TELE.test(o.libelle)) return 2;
  return 1;
}

/** L'objectif à ouvrir : celui que la personne a choisi la dernière fois s'il existe encore, sinon le meilleur de près. */
export function objectifParDefaut(objectifs: Objectif[], memorise: string | null): Objectif | null {
  const garde = objectifs.find((o) => o.id === memorise);
  if (garde) return garde;
  return [...objectifs].sort((a, b) => rang(a) - rang(b))[0] ?? null;
}

const CLE = "memedoc-objectif";
/** Le choix est propre à ce téléphone : il reste dans son navigateur, comme le thème. */
export function objectifMemorise(): string | null {
  try {
    return localStorage.getItem(CLE);
  } catch {
    return null;
  }
}
export function memoriserObjectif(id: string) {
  try {
    localStorage.setItem(CLE, id);
  } catch {
    // Navigation privée : le choix sera simplement redemandé.
  }
}
