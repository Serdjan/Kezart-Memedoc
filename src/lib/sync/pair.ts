import { ICE_SERVERS, RELAIS_URL } from "../config";
import { db, lireReglages } from "../db";
import { appliquerPaquet, paquetLocal } from "./appliquer";
import { lireMessageSync, type MessageSync } from "./schema";
import { replanifier } from "../rappels/client";
import { jeton } from "../rappels/jetons";
import { apresEchange, partageDuLien, personnesAEnvoyer } from "./personnesPartagees";
import { refusMineur, type RefusMineur } from "../gestion";
import { adulteDuTelephone, profilsVisibles } from "../profils";

/**
 * Synchronisation pair-à-pair (WebRTC).
 *
 * - Le relais ne sert qu'à la mise en relation : il fait passer l'offre et la réponse
 *   WebRTC (adresses réseau) entre les deux téléphones d'une même « salle », en mémoire.
 * - La salle est un hash du code : le relais ne connaît pas le code.
 * - Les données passent directement d'un téléphone à l'autre, chiffrées par WebRTC (DTLS).
 * - Une preuve HMAC fondée sur le code et les empreintes DTLS des deux côtés garantit
 *   qu'aucun intermédiaire (y compris le relais) ne s'est glissé dans la connexion.
 */

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // sans 0/O, 1/I/L
const TAILLE_MORCEAU = 16_000;
/** Au plus 4 000 morceaux, soit 64 Mo : bien plus que des années de prises. */
const MAX_MORCEAUX = 4_000;

export function nouveauCode(): string {
  const v = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(v, (x) => ALPHABET[x % ALPHABET.length]).join("");
}
export const afficherCode = (c: string) => `${c.slice(0, 4)}-${c.slice(4)}`;
export const normaliserCode = (s: string) =>
  s.toUpperCase().replace(/O/g, "0").replace(/[IL]/g, "1").replace(/[^0-9A-Z]/g, "");

const hex = (b: ArrayBuffer) => Array.from(new Uint8Array(b), (x) => x.toString(16).padStart(2, "0")).join("");

async function salleDe(code: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`mes-prises:salle:${code}`))).slice(0, 32);
}

async function preuve(code: string, sdpA: string, sdpB: string): Promise<string> {
  const fp = (sdp: string) => /a=fingerprint:\S+ (\S+)/.exec(sdp)?.[1] ?? "";
  const donnees = [fp(sdpA), fp(sdpB)].sort().join("|");
  const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(code), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", cle, new TextEncoder().encode(`mes-prises:preuve:${donnees}`)));
}

function attendreIce(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((ok) => {
    const fin = () => {
      if (pc.iceGatheringState === "complete") ok();
    };
    pc.addEventListener("icegatheringstatechange", fin);
    setTimeout(ok, 8000); // on part avec les candidats déjà trouvés
  });
}

export type EtapeSync = "attente" | "connexion" | "echange" | "fini";

export interface ResultatSync {
  recues: number;
  autre: string;
  /** Identifiant du lien (la salle), pour retrouver ce que chaque téléphone a envoyé. */
  lienId: string;
}

export class ErreurSync extends Error {
  constructor(public raison: "relais-absent" | "plein" | "delai" | "preuve" | "connexion" | "invalide" | RefusMineur) {
    super(raison);
  }
}

/**
 * Lance une synchronisation. Les deux téléphones appellent cette fonction avec le même code,
 * à peu près en même temps (le premier attend le second jusqu'à 2 minutes).
 */
export async function synchroniser(
  code: string,
  options: {
    aide?: boolean;
    /** Personnes de ce téléphone à envoyer à un nouveau téléphone (sinon celles déjà choisies pour lui). */
    profils?: string[];
    onEtape?: (e: EtapeSync) => void;
    signal?: AbortSignal;
  } = {},
): Promise<ResultatSync> {
  if (!RELAIS_URL) throw new ErreurSync("relais-absent");
  const salle = await salleDe(code);
  const ws = new WebSocket(`${RELAIS_URL.replace(/^http/, "ws")}/v1/signal?salle=${salle}`);
  const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
  options.onEtape?.("attente");

  const fermer = () => {
    try { ws.close(); } catch { /* déjà fermé */ }
    try { pc.close(); } catch { /* déjà fermé */ }
  };

  return new Promise<ResultatSync>((resoudre, rejeter) => {
    let fini = false;
    const echec = (e: Error) => {
      if (fini) return;
      fini = true;
      clearTimeout(delai);
      fermer();
      rejeter(e);
    };
    const delai = setTimeout(() => echec(new ErreurSync("delai")), 150_000);
    // « Arrêter » : fermer ne suffit pas, la promesse doit finir aussi, sinon l'écran attend jusqu'au délai.
    const arreter = () => echec(new DOMException("Synchronisation arrêtée", "AbortError"));
    if (options.signal?.aborted) arreter();
    else options.signal?.addEventListener("abort", arreter, { once: true });
    const reussite = (r: ResultatSync) => {
      if (fini) return;
      fini = true;
      clearTimeout(delai);
      options.onEtape?.("fini");
      setTimeout(fermer, 500);
      resoudre(r);
    };

    const envoyerSignal = (d: unknown) => ws.readyState === WebSocket.OPEN && ws.send(JSON.stringify({ type: "relai", data: d }));

    // --- Canal de données ---------------------------------------------------------
    const brancher = (dc: RTCDataChannel) => {
      let morceaux: string[] = [];
      let recu: MessageSync | null = null;
      let envoyesIci: string[] = [];
      let monReveil = "";
      let jeSuisFini = false;
      let autreFini = false;
      let recues = 0;

      const terminer = () => {
        if (jeSuisFini && autreFini && recu) reussite({ recues, autre: recu.nom || "l’autre téléphone", lienId: salle });
      };

      dc.onopen = async () => {
        options.onEtape?.("echange");
        const p = await preuve(code, pc.localDescription!.sdp, pc.remoteDescription!.sdp);
        dc.send(JSON.stringify({ type: "preuve", v: p }));
      };
      dc.onmessage = async (ev) => {
        const m = JSON.parse(ev.data as string) as
          | { type: "preuve"; v: string }
          | { type: "morceau"; i: number; n: number; d: string }
          | { type: "fini" }
          | { type: "refus"; raison: RefusMineur };
        if (m.type === "preuve") {
          const attendue = await preuve(code, pc.localDescription!.sdp, pc.remoteDescription!.sdp);
          if (m.v !== attendue) return echec(new ErreurSync("preuve"));
          const r = await lireReglages();
          const existant = await db.pairs.get(salle);
          const partage = partageDuLien(existant, r.patientId);
          const envoyes = personnesAEnvoyer(options.profils ? { ...partage, envoyes: options.profils } : partage);
          monReveil = existant?.monReveil ?? jeton();
          envoyesIci = envoyes;
          const adulte = Boolean(adulteDuTelephone(await db.profils.toArray()));
          const texte = JSON.stringify({ paquet: await paquetLocal(envoyes), nom: r.moi.nom, reveil: monReveil, personne: r.moi.id, adulte, prevenir: existant?.prevenirMoi ?? {} } satisfies MessageSync);
          const n = Math.ceil(texte.length / TAILLE_MORCEAU);
          for (let i = 0; i < n; i++) {
            dc.send(JSON.stringify({ type: "morceau", i, n, d: texte.slice(i * TAILLE_MORCEAU, (i + 1) * TAILLE_MORCEAU) }));
          }
        } else if (m.type === "morceau") {
          // Des morceaux bornés : un téléphone ne peut pas en annoncer des milliers ni en placer hors de la liste.
          if (!Number.isInteger(m.n) || !Number.isInteger(m.i) || m.n < 1 || m.n > MAX_MORCEAUX || m.i < 0 || m.i >= m.n || typeof m.d !== "string")
            return echec(new ErreurSync("invalide"));
          morceaux[m.i] = m.d;
          if (morceaux.filter((x) => x !== undefined).length === m.n) {
            recu = lireMessageSync(morceaux.join(""));
            morceaux = [];
            if (!recu) return echec(new ErreurSync("invalide"));
            const existant = await db.pairs.get(salle);
            // Un mineur ne se relie qu'au téléphone d'un adulte : les deux téléphones refusent ensemble, avant tout changement.
            const locaux = await db.profils.toArray();
            const moi = profilsVisibles(locaux).find((p) => p.estMoi);
            const refus = refusMineur({
              recus: recu.paquet.profils ?? [],
              locauxIds: new Set(locaux.map((p) => p.id)),
              jeSuisAdulte: Boolean(adulteDuTelephone(locaux)),
              jEnvoieMoiMineur: Boolean(moi && moi.age === "moins-18" && envoyesIci.includes(moi.id)),
              autreAdulte: recu.adulte === true,
              nouveauLien: !existant,
            });
            if (refus) {
              // L'autre téléphone l'apprend aussi, même s'il n'a pas fini de lire ce paquet-ci.
              dc.send(JSON.stringify({ type: "refus", raison: refus }));
              setTimeout(() => echec(new ErreurSync(refus)), 500); // le temps que le message parte
              return;
            }
            recues = await appliquerPaquet(recu.paquet, { adopterPatient: options.aide });
            const r = await lireReglages();
            const avant = partageDuLien(existant, r.patientId);
            const { envoyes, recus } = apresEchange(
              options.profils ? { ...avant, envoyes: options.profils } : avant,
              (recu.paquet.profils ?? []).map((p) => p.id),
            );
            await db.pairs.put({
              ...existant,
              id: salle,
              nom: recu.nom || existant?.nom || "",
              code,
              derniereSyncLe: Date.now(),
              envoyes,
              recus,
              profilsPartages: undefined,
              monReveil: monReveil || existant?.monReveil,
              reveilAutre: typeof recu.reveil === "string" ? recu.reveil : existant?.reveilAutre,
              autrePersonneId: recu.personne ?? existant?.autrePersonneId,
              // Ce que l'autre téléphone demande aujourd'hui remplace ce qu'il demandait avant.
              prevenirAutre: recu.prevenir ?? existant?.prevenirAutre,
            });
            // Le relais apprend le jeton de réveil de ce lien.
            if (!existant?.monReveil) void replanifier();
            jeSuisFini = true;
            dc.send(JSON.stringify({ type: "fini" }));
            terminer();
          }
        } else if (m.type === "refus") {
          echec(new ErreurSync(m.raison === "adulte-requis" ? "autre-pas-adulte" : "adulte-requis"));
        } else if (m.type === "fini") {
          autreFini = true;
          terminer();
        }
      };
    };

    pc.ondatachannel = (ev) => brancher(ev.channel);
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "failed") echec(new ErreurSync("connexion"));
    };

    // --- Mise en relation ---------------------------------------------------------
    ws.onerror = () => echec(new ErreurSync("connexion"));
    // Le relais ferme une salle restée sans second téléphone : l'attente est finie, on peut en rouvrir une.
    let relie = false;
    ws.onclose = () => {
      if (!relie) echec(new ErreurSync("delai"));
    };
    ws.onmessage = async (ev) => {
      const m = JSON.parse(ev.data as string) as
        | { type: "pret"; initiateur: boolean }
        | { type: "plein" }
        | { type: "relai"; data: RTCSessionDescriptionInit };
      if (m.type === "plein") return echec(new ErreurSync("plein"));
      if (m.type === "pret") {
        relie = true;
        options.onEtape?.("connexion");
        if (m.initiateur) {
          brancher(pc.createDataChannel("sync", { ordered: true }));
          await pc.setLocalDescription(await pc.createOffer());
          await attendreIce(pc);
          envoyerSignal(pc.localDescription);
        }
      } else if (m.type === "relai") {
        await pc.setRemoteDescription(m.data);
        if (m.data.type === "offer") {
          await pc.setLocalDescription(await pc.createAnswer());
          await attendreIce(pc);
          envoyerSignal(pc.localDescription);
          setTimeout(() => ws.close(), 3000);
        }
        // La connexion directe est établie : le relais n'est plus utile.
        if (m.data.type === "answer") setTimeout(() => ws.close(), 1000);
      }
    };
  });
}
