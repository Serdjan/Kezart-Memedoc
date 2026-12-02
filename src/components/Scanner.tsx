"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Flashlight, FlashlightOff, SwitchCamera, X } from "lucide-react";
import type { Cible } from "@/lib/import/scanner";
import { memoriserObjectif, objectifMemorise, objectifParDefaut, objectifsArriere, type Objectif } from "@/lib/import/objectifs";
import { useTon } from "./Ton";

/**
 * Ce que le scanner fait d'un code lu : `true` s'il est le bon (bip, vibration, le scanner se ferme),
 * un texte à afficher s'il est lu mais inutilisable (on continue de viser), `null` pour l'ignorer.
 */
export type LireCode = (texte: string) => Promise<true | string | null> | true | string | null;

/** Délai sans code lu avant de montrer l'aide. */
const AIDE_APRES_MS = 10_000;
/** Pause entre deux lectures : assez pour laisser respirer le téléphone, assez court pour paraître immédiat. */
const PAUSE_MS = 120;
/** Durée d'un message (« pas dans la base ») avant de revenir à la consigne. */
const MESSAGE_MS = 5_000;

let audio: AudioContext | null = null;

/** Prépare le bip pendant l'appui sur le bouton : iOS ne laisse jouer un son qu'après un geste de la personne. */
function preparerBip() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    audio = null;
  }
}

/** Le bip de caisse : court et aigu. Et une vibration, là où le navigateur la permet (pas sur iPhone). */
function bip() {
  navigator.vibrate?.(80);
  if (!audio) return;
  const osc = audio.createOscillator();
  const volume = audio.createGain();
  osc.frequency.value = 1800;
  volume.gain.setValueAtTime(0.25, audio.currentTime);
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.15);
  osc.connect(volume).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.15);
}

/**
 * Le seul bouton qui scanne, pour une boîte de médicament comme pour un QR code : il ouvre la caméra
 * dans l'app et lit en continu, sur le téléphone. Rien n'est photographié, gardé ni envoyé.
 */
export function BoutonScanner({ children, cible, consigne, autreChoix, apresAutreChoix, lire, className }: {
  children: ReactNode;
  cible: Cible;
  /** Ce qu'il faut viser, sous le cadre. */
  consigne: string;
  /** L'autre façon de faire, qui ferme le scanner : « Chercher par le nom », « Taper le code ». */
  autreChoix: string;
  /** Après « l'autre choix » : là où il se fait (le champ du nom, celui du code). Sinon on revient au bouton. */
  apresAutreChoix?: () => void;
  lire: LireCode;
  className?: string;
}) {
  const [ouvert, setOuvert] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={bouton}
        type="button"
        className={className}
        onClick={() => {
          preparerBip();
          setOuvert(true);
        }}
      >
        {children}
      </button>
      {ouvert &&
        createPortal(
          <EcranScanner
            cible={cible}
            consigne={consigne}
            autreChoix={autreChoix}
            lire={lire}
            onFermer={() => {
              setOuvert(false);
              bouton.current?.focus();
            }}
            onAutreChoix={() => {
              setOuvert(false);
              if (apresAutreChoix) apresAutreChoix();
              else bouton.current?.focus();
            }}
          />,
          document.body,
        )}
    </>
  );
}

type Etat = "demarrage" | "vise" | "refusee" | "sans-camera";

/** La partie de l'image vidéo qui est sous le cadre de visée (la vidéo remplit l'écran, rognée). */
function sousLeCadre(video: HTMLVideoElement, cadre: HTMLElement, toile: HTMLCanvasElement): ImageData | null {
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return null;
  const ecran = video.getBoundingClientRect();
  const zone = cadre.getBoundingClientRect();
  const echelle = Math.max(ecran.width / vw, ecran.height / vh);
  const decalageX = (ecran.width - vw * echelle) / 2;
  const decalageY = (ecran.height - vh * echelle) / 2;
  // Un peu de marge autour du cadre : un code à moitié dedans se lit quand même.
  const marge = zone.width * 0.15;
  const x = Math.max(0, (zone.left - ecran.left - decalageX - marge) / echelle);
  const y = Math.max(0, (zone.top - ecran.top - decalageY - marge) / echelle);
  const l = Math.min(vw - x, (zone.width + 2 * marge) / echelle);
  const h = Math.min(vh - y, (zone.height + 2 * marge) / echelle);
  if (l <= 0 || h <= 0) return null;
  toile.width = Math.round(l);
  toile.height = Math.round(h);
  const ctx = toile.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(video, x, y, l, h, 0, 0, toile.width, toile.height);
  return ctx.getImageData(0, 0, toile.width, toile.height);
}

function EcranScanner({ cible, consigne, autreChoix, lire, onFermer, onAutreChoix }: {
  cible: Cible;
  consigne: string;
  autreChoix: string;
  lire: LireCode;
  onFermer: () => void;
  onAutreChoix: () => void;
}) {
  const { v } = useTon();
  const video = useRef<HTMLVideoElement>(null);
  const cadre = useRef<HTMLDivElement>(null);
  const fermer = useRef<HTMLButtonElement>(null);
  const piste = useRef<MediaStreamTrack | null>(null);
  const [etat, setEtat] = useState<Etat>("demarrage");
  const [essai, setEssai] = useState(0);
  const [aide, setAide] = useState(false);
  const [message, setMessage] = useState("");
  const [lampe, setLampe] = useState<boolean | null>(null);
  /** Les objectifs arrière du téléphone, celui demandé (null : le navigateur choisit) et celui ouvert. */
  const [objectifs, setObjectifs] = useState<Objectif[]>([]);
  const [objectif, setObjectif] = useState<string | null>(objectifMemorise);
  const [ouvert, setOuvert] = useState<string | null>(null);
  // Les dernières fonctions reçues, sans relancer la caméra quand le parent se redessine.
  const rappels = useRef({ lire, onFermer });
  useEffect(() => {
    rappels.current = { lire, onFermer };
  });

  useEffect(() => {
    fermer.current?.focus();
    const echap = (e: KeyboardEvent) => e.key === "Escape" && rappels.current.onFermer();
    document.addEventListener("keydown", echap);
    return () => document.removeEventListener("keydown", echap);
  }, []);

  useEffect(() => {
    let arret = false;
    let flux: MediaStream | null = null;
    let effacer: ReturnType<typeof setTimeout> | undefined;
    const minuteur = setTimeout(() => setAide(true), AIDE_APRES_MS);
    const toile = document.createElement("canvas");

    (async () => {
      const { chargerLecteur, lireCodes } = await import("@/lib/import/scanner");
      void chargerLecteur();
      if (!navigator.mediaDevices?.getUserMedia) return setEtat("sans-camera");
      try {
        const taille = { width: { ideal: 1920 }, height: { ideal: 1080 } };
        flux = await navigator.mediaDevices
          .getUserMedia({ audio: false, video: objectif ? { deviceId: { exact: objectif }, ...taille } : { facingMode: { ideal: "environment" }, ...taille } })
          // Un objectif retenu qui n'existe plus (autre téléphone, mise à jour) : on laisse choisir le navigateur.
          .catch((e: unknown) => {
            if (!objectif || (e instanceof DOMException && e.name === "NotAllowedError")) throw e;
            return navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, ...taille } });
          });
      } catch (e) {
        const nom = e instanceof DOMException ? e.name : "";
        return setEtat(nom === "NotAllowedError" || nom === "SecurityError" ? "refusee" : "sans-camera");
      }
      if (arret || !video.current) return flux.getTracks().forEach((t) => t.stop());
      video.current.srcObject = flux;
      await video.current.play().catch(() => {});
      const p = flux.getVideoTracks()[0] ?? null;
      piste.current = p;
      // Les noms des objectifs ne se lisent qu'une fois la caméra autorisée.
      const liste = objectifsArriere(await navigator.mediaDevices.enumerateDevices().catch(() => []));
      if (arret) return;
      setObjectifs(liste);
      const actuel = p?.getSettings().deviceId ?? null;
      setOuvert(actuel);
      const meilleur = objectifParDefaut(liste, objectif);
      if (!objectif && meilleur && actuel && meilleur.id !== actuel) {
        // Le navigateur a ouvert un autre objectif que le meilleur de près (souvent l'ultra grand-angle) : on change.
        flux.getTracks().forEach((t) => t.stop());
        return setObjectif(meilleur.id);
      }
      const capacites = p?.getCapabilities?.() as (MediaTrackCapabilities & { torch?: boolean }) | undefined;
      if (capacites?.torch) setLampe(false);
      setEtat("vise");

      while (!arret) {
        const image = video.current && cadre.current ? sousLeCadre(video.current, cadre.current, toile) : null;
        const textes = image ? await lireCodes(image, cible).catch(() => []) : [];
        for (const texte of textes) {
          if (arret) return;
          const r = await rappels.current.lire(texte);
          if (r === true) {
            arret = true;
            bip();
            return rappels.current.onFermer();
          }
          if (r) {
            // Le message s'efface après quelques secondes : on revient à la consigne de visée.
            setMessage(r);
            clearTimeout(effacer);
            effacer = setTimeout(() => setMessage(""), MESSAGE_MS);
          }
        }
        await new Promise((fin) => setTimeout(fin, PAUSE_MS));
      }
    })();

    return () => {
      arret = true;
      clearTimeout(minuteur);
      clearTimeout(effacer);
      flux?.getTracks().forEach((t) => t.stop());
      piste.current = null;
    };
  }, [cible, essai, objectif]);

  /** Passe à l'objectif suivant, et le retient pour les prochains scans de ce téléphone. */
  function changerObjectif() {
    const i = objectifs.findIndex((o) => o.id === ouvert);
    const suivant = objectifs[(i + 1) % objectifs.length];
    if (!suivant) return;
    memoriserObjectif(suivant.id);
    setLampe(null);
    setObjectif(suivant.id);
  }
  const numero = objectifs.findIndex((o) => o.id === ouvert) + 1;

  async function basculerLampe() {
    const p = piste.current;
    if (!p || lampe === null) return;
    try {
      await p.applyConstraints({ advanced: [{ torch: !lampe } as MediaTrackConstraintSet] });
      setLampe(!lampe);
    } catch {
      setLampe(null);
    }
  }

  const titre = cible === "boite" ? "Scanner la boîte" : "Scanner le QR code";
  return (
    <div className="app-scanner" role="dialog" aria-modal="true" aria-label={titre}>
      <video ref={video} className="app-scanner-video" playsInline muted autoPlay aria-hidden="true" />
      <div className="app-scanner-haut">
        <button ref={fermer} type="button" className="app-scanner-rond" onClick={onFermer} aria-label="Fermer le scanner">
          <X aria-hidden="true" className="size-6" />
        </button>
        <p className="app-scanner-titre">{titre}</p>
        {lampe !== null ? (
          <button type="button" className="app-scanner-rond" onClick={() => void basculerLampe()} aria-pressed={lampe} aria-label="Lampe">
            {lampe ? <FlashlightOff aria-hidden="true" className="size-6" /> : <Flashlight aria-hidden="true" className="size-6" />}
          </button>
        ) : (
          <span className="size-12" aria-hidden="true" />
        )}
      </div>

      {etat === "refusee" || etat === "sans-camera" ? (
        <span aria-hidden="true" />
      ) : (
        <div ref={cadre} className="app-scanner-cadre" data-cible={cible} aria-hidden="true" />
      )}

      <div className="app-scanner-bas">
        {etat === "refusee" ? (
          <>
            <p role="alert">
              {v(
                "Mémédoc n’a pas accès à l’appareil photo. Autorise-le dans les réglages du téléphone (sur iPhone : Réglages, Apps, Safari, Appareil photo), puis réessaie.",
                "Mémédoc n’a pas accès à l’appareil photo. Autorisez-le dans les réglages du téléphone (sur iPhone : Réglages, Apps, Safari, Appareil photo), puis réessayez.",
              )}
            </p>
            <button type="button" className="app-principal" onClick={() => { setEtat("demarrage"); setEssai((n) => n + 1); }}>
              Réessayer
            </button>
          </>
        ) : etat === "sans-camera" ? (
          <p role="alert">{v("Aucun appareil photo n’est disponible sur cet appareil.", "Aucun appareil photo n’est disponible sur cet appareil.")}</p>
        ) : (
          <>
            <p role="status">{message || consigne}</p>
            {aide && !message && (
              <p className="app-scanner-aide">
                {v(
                  `Approche le code du cadre, avec de la lumière, et garde le téléphone immobile une seconde.${objectifs.length > 1 ? " Si l’image est floue, change d’objectif." : ""}`,
                  `Approchez le code du cadre, avec de la lumière, et gardez le téléphone immobile une seconde.${objectifs.length > 1 ? " Si l’image est floue, changez d’objectif." : ""}`,
                )}
              </p>
            )}
          </>
        )}
        {objectifs.length > 1 && etat === "vise" && (
          <button type="button" onClick={changerObjectif}>
            <SwitchCamera aria-hidden="true" className="size-5" />
            Changer d’objectif{numero > 0 ? ` (${numero} sur ${objectifs.length})` : ""}
          </button>
        )}
        <button type="button" onClick={onAutreChoix}>{autreChoix}</button>
      </div>
    </div>
  );
}
