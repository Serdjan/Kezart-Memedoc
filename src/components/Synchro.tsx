"use client";

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { RefreshCw, ScanLine } from "lucide-react";
import { db } from "@/lib/db";
import type { Pair, Profil } from "@/lib/modele";
import { libellePersonne } from "@/lib/profils";
import { replanifier } from "@/lib/rappels/client";
import { etatsLiens, synchroniserAvec, synchroniserMaintenant, type EtatLien } from "@/lib/sync/auto";
import { codeDepuisTexte, lienInvitation, messageInvitation, NOM_SYNCHRO } from "@/lib/sync/invitation";
import { dossiers, nomDuLien, nomsDe, parDossier } from "@/lib/sync/liens";
import { afficherCode, ErreurSync, normaliserCode, nouveauCode, synchroniser, type EtapeSync } from "@/lib/sync/pair";
import { partageDuLien } from "@/lib/sync/personnesPartagees";
import { sAbonnerAucun } from "@/lib/abonnement";
import { BoutonScanner } from "./Scanner";
import { CaseReglage } from "./CaseReglage";
import { CodeQR } from "./CodeQR";
import { TexteModifier } from "./TexteModifier";
import { EnvoyerTexte } from "./EnvoyerTexte";
import { useTon } from "./Ton";

/** Le téléphone qui invite attend son proche jusqu'à 10 minutes : le temps de lire un SMS et d'ouvrir l'app. */
const ATTENTE_INVITATION_MS = 10 * 60_000;

const TEXTES_ETAPE: Record<EtapeSync, string> = {
  attente: "En attente de l’autre téléphone…",
  connexion: "Connexion directe entre les deux téléphones…",
  echange: "Échange des rappels…",
  fini: "Terminé.",
};

/** Les erreurs de synchro, au tutoiement ou au vouvoiement choisi. */
const textesErreur = (v: (tu: string, vous: string) => string): Record<ErreurSync["raison"], string> => ({
  "relais-absent": "La synchronisation n’est pas configurée sur cette installation.",
  plein: "Deux téléphones sont déjà en train de se synchroniser avec ce code.",
  delai: `L’autre téléphone n’a pas répondu à temps. ${v("Recommence", "Recommencez")} avec un nouveau code.`,
  preuve: "Le code ne correspond pas. Par sécurité, rien n’a été échangé.",
  invalide: "Les données reçues de l’autre téléphone sont abîmées. Par sécurité, rien n’a été changé ici.",
  connexion: `Impossible de relier directement les deux téléphones sur ce réseau. ${v(
    "Essaie sur le même Wi-Fi, ou utilise le fichier de sauvegarde.",
    "Essayez sur le même Wi-Fi, ou utilisez le fichier de sauvegarde.",
  )}`,
  "adulte-requis": `Pour suivre un mineur, ce téléphone doit être celui d’un adulte : ${v(
    "indique ton âge dans Réglages, Personnes suivies",
    "indiquez votre âge dans Réglages, Personnes suivies",
  )}. Rien n’a été échangé.`,
  "autre-pas-adulte": "L’autre téléphone n’est pas celui d’un adulte : seul un parent peut se relier à ce téléphone. Rien n’a été échangé.",
});

interface PropsRelier {
  pairs: Pair[];
  estPatient: boolean;
  /** Personnes suivies visibles, et celle affichée (proposée par défaut quand on invite). */
  profils: Profil[];
  actifId: string;
  /** Code d'une invitation ouverte par un lien ou un QR code : la saisie s'ouvre, déjà remplie. */
  invitation?: string | null;
  oublierInvitation?: () => void;
  /**
   * Téléphone d'un mineur : le QR code pour son parent s'affiche tout de suite, et ce téléphone
   * envoie seulement « moi » (`actifId`). L'attente s'arrête quand on quitte l'écran.
   */
  pourParent?: boolean;
}

interface Props extends PropsRelier {
  cycles: boolean;
}

/**
 * Réglages, « Un proche suit mes rappels » (NOM_SYNCHRO) : les téléphones liés, rangés par dossier, et de quoi en relier un.
 * Les téléphones liés se mettent à jour tout seuls quand les deux apps sont ouvertes (voir sync/auto).
 */
export function Synchro({ cycles, ...relier }: Props) {
  const { v } = useTon();
  const { pairs, profils } = relier;
  const [aModifier, setAModifier] = useState<Pair | null>(null);

  return (
    <fieldset id="synchro" className="scroll-mt-4">
      <legend>{NOM_SYNCHRO}</legend>
      <p className="app-note">
        {v(
          "Relie ton téléphone à celui d’un proche. Dès que vos deux apps sont ouvertes en même temps, elles se mettent à jour toutes seules, directement entre les deux téléphones. Rien n’est gardé sur un serveur.",
          "Reliez votre téléphone à celui d’un proche. Dès que vos deux apps sont ouvertes en même temps, elles se mettent à jour toutes seules, directement entre les deux téléphones. Rien n’est gardé sur un serveur.",
        )}
      </p>
      {cycles && (
        <CaseReglage
          cle="partagerCycles"
          libelle="Partager aussi le suivi des cycles"
          note="Décoché, les jours de règles, les symptômes et les notes restent sur ce téléphone. Les deux téléphones doivent cocher la case."
        />
      )}
      {aModifier ? (
        <ModifierLien key={aModifier.id} pair={aModifier} profils={profils} tousLesDossiers={dossiers(pairs)} onFermer={() => setAModifier(null)} />
      ) : (
        <>
          {pairs.length > 0 && <ListeLiens pairs={pairs} profils={profils} onModifier={setAModifier} />}
          <RelierTelephone {...relier} />
        </>
      )}
    </fieldset>
  );
}

/**
 * Relier ce téléphone à celui d'un proche : inviter (QR code, code, « Envoyer le code ») ou rejoindre
 * (scanner, lien reçu, code tapé). Le même composant sert dans Réglages et dans « Ajouter une personne ».
 */
export function RelierTelephone({ pairs, estPatient, profils, actifId, invitation, oublierInvitation, pourParent = false }: PropsRelier) {
  const { v, perso } = useTon();
  const origine = useSyncExternalStore(sAbonnerAucun, () => window.location.origin, () => "");
  const cadre = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<"repos" | "inviter" | "afficher" | "saisir">(invitation ? "saisir" : pourParent ? "afficher" : "repos");
  const [envoyes, setEnvoyes] = useState<string[]>(pourParent ? [actifId] : []);
  const [code, setCode] = useState(() => (pourParent ? nouveauCode() : ""));
  const [saisie, setSaisie] = useState(invitation ? afficherCode(invitation) : "");
  const [etape, setEtape] = useState<EtapeSync | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null);
  const abandon = useRef<AbortController | null>(null);
  const champCode = useRef<HTMLInputElement>(null);

  // Une invitation arrive (lien ou QR code) : la saisie s'ouvre, remplie, et vient à l'écran.
  const [invitationVue, setInvitationVue] = useState(invitation ?? null);
  if ((invitation ?? null) !== invitationVue) {
    setInvitationVue(invitation ?? null);
    if (invitation) {
      setSaisie(afficherCode(invitation));
      setEnvoyes([]);
      setMode("saisir");
    }
  }
  useEffect(() => {
    if (!invitation) return;
    cadre.current?.scrollIntoView({ block: "start" });
    oublierInvitation?.();
  }, [invitation, oublierInvitation]);

  // Téléphone d'un mineur : l'invitation part dès l'affichage, et s'arrête quand on quitte l'écran.
  const inviterParent = useEffectEvent(() => void lier(code, false));
  useEffect(() => {
    if (!pourParent) return;
    inviterParent();
    return () => abandon.current?.abort();
  }, [pourParent]);

  /** Premier échange avec un nouveau téléphone. Celui qui invite attend jusqu'à 10 minutes. */
  async function lier(c: string, aide: boolean) {
    // Code d'un lien déjà connu : sa synchro automatique s'en charge.
    const connu = pairs.find((p) => p.code === c);
    if (connu) {
      synchroniserMaintenant(connu.id);
      setMode("repos");
      return;
    }
    setMessage(null);
    const arret = new AbortController();
    abandon.current = arret;
    const limite = Date.now() + ATTENTE_INVITATION_MS;
    try {
      for (;;) {
        try {
          const r = await synchroniser(c, { aide, profils: envoyes, onEtape: setEtape, signal: arret.signal });
          const lien = await db.pairs.get(r.lienId);
          const nom = lien ? nomDuLien(lien, await db.profils.toArray()) : r.autre;
          const recus = lien ? nomsDe(lien.recus, await db.profils.toArray()) : "personne";
          setMessage({
            ok: true,
            texte: pourParent
              ? `Ce téléphone est relié à ${nom}. ${nom} ${v("peut maintenant ajouter tes médicaments depuis son téléphone : ils arriveront ici tout seuls.", "peut maintenant ajouter vos médicaments depuis son téléphone : ils arriveront ici tout seuls.")}`
              : `Ce téléphone est relié à ${nom}. ${v("Tu as reçu", "Vous avez reçu")} : ${recus}. ${v("Tu as envoyé", "Vous avez envoyé")} : ${nomsDe(envoyes, profils)}.`,
          });
          return;
        } catch (e) {
          // Le relais ferme une salle vide au bout de 2 minutes : celui qui invite en rouvre une.
          if (!aide && e instanceof ErreurSync && e.raison === "delai" && Date.now() < limite) continue;
          throw e;
        }
      }
    } catch (e) {
      if (!arret.signal.aborted)
        setMessage({ ok: false, texte: e instanceof ErreurSync ? textesErreur(v)[e.raison] : "La synchronisation a échoué." });
    } finally {
      // Une attente arrêtée puis relancée (on revient sur l'écran) ne referme pas la nouvelle.
      if (abandon.current === arret) {
        setEtape(null);
        setMode("repos");
      }
    }
  }

  /** Un QR code lu par le scanner : s'il porte une invitation, la liaison part aussitôt. */
  function lireQR(texte: string) {
    const c = codeDepuisTexte(texte);
    if (!c) return v("Ce QR code n’est pas une invitation Mémédoc. Vise celui affiché sur l’autre téléphone.", "Ce QR code n’est pas une invitation Mémédoc. Visez celui affiché sur l’autre téléphone.");
    setSaisie(afficherCode(c));
    void lier(c, true);
    return true as const;
  }

  /** Nouveau code, affiché en QR code, et l'attente de l'autre téléphone commence. */
  function afficherQR() {
    const c = nouveauCode();
    setCode(c);
    setMessage(null);
    setMode("afficher");
    void lier(c, false);
  }

  const enCours = etape !== null;
  const lien = code && origine ? lienInvitation(origine, code) : "";

  return (
    <div ref={cadre} className="grid scroll-mt-4 gap-3">
      {message && <p className={`app-bandeau${message.ok ? "" : " app-attention"}`} role="status">{message.texte}</p>}

      {enCours && (
        <div className="app-bandeau" role="status" aria-live="polite">
          {TEXTES_ETAPE[etape]}
          {mode === "afficher" && (
            <div className="app-invitation">
              {lien && <CodeQR texte={lien} legende="QR code à scanner avec l’autre téléphone" />}
              <p className="app-note">
                {v(
                  `Sur l’autre téléphone : Réglages, « ${NOM_SYNCHRO} », « J’ai un code », puis scanne ce QR code ou tape le code.`,
                  `Sur l’autre téléphone : Réglages, « ${NOM_SYNCHRO} », « J’ai un code », puis scannez ce QR code ou tapez le code.`,
                )}
              </p>
              <div className="app-code" aria-label="Code à donner">{afficherCode(code)}</div>
              {lien && <EnvoyerTexte titre="Mémédoc" texte={messageInvitation(code, lien, perso.vous)}>Envoyer le code</EnvoyerTexte>}
            </div>
          )}
          <button type="button" onClick={() => abandon.current?.abort()}>Arrêter</button>
        </div>
      )}

      {!enCours && mode === "repos" && pourParent && !message?.ok && (
        <div className="app-actions">
          <button
            type="button"
            className="app-principal"
            onClick={afficherQR}
          >
            Afficher le QR code
          </button>
        </div>
      )}

      {!enCours && mode === "repos" && !pourParent && (
        <div className="app-actions">
          <button
            type="button"
            onClick={() => {
              setEnvoyes([actifId]);
              setMessage(null);
              setMode("inviter");
            }}
          >
            {estPatient ? "Inviter un proche" : "Afficher un code"}
          </button>
          <button
            type="button"
            onClick={() => {
              setEnvoyes([]);
              setMessage(null);
              setMode("saisir");
            }}
          >
            J’ai un code
          </button>
        </div>
      )}

      {!enCours && mode === "inviter" && (
        <div className="grid gap-3">
          <ChoixEnvoi profils={profils} choisis={envoyes} onChange={setEnvoyes} />
          <div className="app-actions">
            <button
              type="button"
              className="app-principal"
              onClick={afficherQR}
            >
              Afficher le QR code
            </button>
            <button type="button" onClick={() => setMode("repos")}>Annuler</button>
          </div>
        </div>
      )}

      {!enCours && mode === "saisir" && (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            const c = normaliserCode(saisie);
            if (c.length === 8) void lier(c, true);
          }}
        >
          <BoutonScanner
            cible="qr"
            consigne={v("Vise le QR code affiché sur l’autre téléphone.", "Visez le QR code affiché sur l’autre téléphone.")}
            autreChoix="Taper le code"
            apresAutreChoix={() => champCode.current?.focus()}
            lire={lireQR}
            className="justify-self-start"
          >
            <ScanLine aria-hidden="true" className="size-5" />
            Scanner le QR code
          </BoutonScanner>
          <label className="app-champ-code">
            Ou le code affiché sur l’autre téléphone
            <input
              ref={champCode}
              value={saisie}
              onChange={(e) => setSaisie(e.target.value)}
              placeholder="ABCD-2345"
              autoCapitalize="characters"
              autoComplete="off"
              className="app-saisie-code font-chiffres text-[1.3rem]"
            />
          </label>
          <ChoixEnvoi profils={profils} choisis={envoyes} onChange={setEnvoyes} />
          <div className="app-actions">
            <button type="submit" className="app-principal">Se relier</button>
            <button type="button" onClick={() => setMode("repos")}>Annuler</button>
          </div>
        </form>
      )}

    </div>
  );
}



/** Les personnes de ce téléphone à envoyer. Aucune cochée : ce téléphone reçoit seulement. */
function ChoixEnvoi({ profils, choisis, onChange }: { profils: Profil[]; choisis: string[]; onChange: (ids: string[]) => void }) {
  const { v } = useTon();
  return (
    <fieldset className="app-partage-personnes">
      <legend>{v("Ce que tu envoies", "Ce que vous envoyez")}</legend>
      <p className="app-note">
        {choisis.length
          ? "Seules les personnes cochées partent sur l’autre téléphone."
          : v("Rien de coché : tu reçois seulement, sans rien envoyer.", "Rien de coché : vous recevez seulement, sans rien envoyer.")}
      </p>
      {profils.map((p) => (
        <label key={p.id} className="app-case">
          <input
            type="checkbox"
            checked={choisis.includes(p.id)}
            onChange={(e) => onChange(e.target.checked ? [...choisis, p.id] : choisis.filter((x) => x !== p.id))}
          />
          {libellePersonne(p)}
        </label>
      ))}
    </fieldset>
  );
}

const TEXTES_ETAT: Partial<Record<EtatLien["etape"], string>> = {
  connexion: "Connexion…",
  echange: "Mise à jour en cours…",
  fini: "À jour.",
  erreur: "Pas de connexion pour l’instant. Nouvel essai dans un instant.",
};

/** Les téléphones liés, rangés par dossier. */
function ListeLiens({ pairs, profils, onModifier }: { pairs: Pair[]; profils: Profil[]; onModifier: (p: Pair) => void }) {
  return (
    <div className="grid gap-3">
      {parDossier(pairs).map(({ dossier, liens }) => (
        <section key={dossier} className="grid gap-2" aria-label={dossier || "Téléphones liés"}>
          {dossier && <h3 className="m-0 text-base">{dossier}</h3>}
          <ul className="app-personnes">
            {liens.map((p) => <LigneLien key={p.id} pair={p} profils={profils} onModifier={() => onModifier(p)} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

/** Ce que dit l'app juste après « Synchroniser » (ligne d'un lien, menu du haut d'un mineur). */
export function texteSynchroLancee(v: (tu: string, vous: string) => string, nom: string): string {
  return v(
    `Une notification part vers ${nom} (si ses notifications sont activées). Garde l’app ouverte : la mise à jour se fait dès que l’autre app s’ouvre.`,
    `Une notification part vers ${nom} (si ses notifications sont activées). Gardez l’app ouverte : la mise à jour se fait dès que l’autre app s’ouvre.`,
  );
}

function LigneLien({ pair, profils, onModifier }: { pair: Pair; profils: Profil[]; onModifier: () => void }) {
  const { v } = useTon();
  const etat = useSyncExternalStore(etatsLiens.abonner, () => etatsLiens.lire(pair.id), () => undefined);
  const [prevenu, setPrevenu] = useState(false);
  const nom = nomDuLien(pair, profils);
  const { envoyes, recus } = partageDuLien(pair, "");
  const quand = pair.derniereSyncLe
    ? `À jour ${new Date(pair.derniereSyncLe).toLocaleString("fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}`
    : "Jamais synchronisé";
  const texteEtat = (etat && TEXTES_ETAT[etat.etape]) ?? quand;

  return (
    <li>
      <div className="app-personne-qui">
        <div className="app-personne-nom">{nom}</div>
        <div className="app-meta" role="status">{texteEtat}</div>
        <div className="app-meta">
          {v("Tu reçois", "Vous recevez")} : {nomsDe(recus, profils)} · {v("Tu envoies", "Vous envoyez")} : {nomsDe(envoyes, profils)}
        </div>
        {prevenu && (
          <div className="app-meta" role="status">
            {v(
              `Une notification part vers ${nom} (si ses notifications sont activées). Garde l’app ouverte : la mise à jour se fait dès que l’autre app s’ouvre.`,
              `Une notification part vers ${nom} (si ses notifications sont activées). Gardez l’app ouverte : la mise à jour se fait dès que l’autre app s’ouvre.`,
            )}
          </div>
        )}
      </div>
      <div className="app-personne-actions">
        <button
          type="button"
          onClick={() => {
            synchroniserAvec(pair);
            setPrevenu(true);
          }}
          aria-label={`Synchroniser avec ${nom}`}
        >
          <RefreshCw aria-hidden="true" size={18} /> Synchroniser
        </button>
        <button type="button" onClick={onModifier} aria-label={`Modifier le lien avec ${nom}`}>
          <TexteModifier />
        </button>
      </div>
    </li>
  );
}

/** Ce que ce téléphone envoie, le dossier où ranger le lien, ou le retrait du lien. */
function ModifierLien({ pair, profils, tousLesDossiers, onFermer }: { pair: Pair; profils: Profil[]; tousLesDossiers: string[]; onFermer: () => void }) {
  const { v } = useTon();
  const partage = partageDuLien(pair, "");
  const nom = nomDuLien(pair, profils);
  // Seules les personnes de ce téléphone se choisissent : celles reçues reviennent toujours à l'autre.
  const miennes = profils.filter((p) => !partage.recus.includes(p.id));
  const [envoyes, setEnvoyes] = useState(partage.envoyes);
  const [dossier, setDossier] = useState(pair.dossier ?? "");
  const [gere, setGere] = useState(pair.gere ?? false);
  const [retirer, setRetirer] = useState(false);
  const moi = profils.find((p) => p.estMoi);
  const envoieMoi = Boolean(moi && envoyes.includes(moi.id));

  return (
    <section className="app-carte grid gap-3" aria-labelledby="titre-lien">
      <h3 id="titre-lien" className="m-0">{retirer ? `Retirer le lien avec ${nom} ?` : `Lien avec ${nom}`}</h3>
      {retirer ? (
        <div className="grid gap-3">
          <p>
            {v(
              "Vos deux téléphones ne se mettront plus à jour. Ce qui est déjà sur ce téléphone y reste : tu peux retirer une personne dans Personnes suivies.",
              "Vos deux téléphones ne se mettront plus à jour. Ce qui est déjà sur ce téléphone y reste : vous pouvez retirer une personne dans Personnes suivies.",
            )}
          </p>
          <div className="app-actions">
            <button
              type="button"
              className="app-danger"
              onClick={async () => {
                await db.pairs.delete(pair.id);
                void replanifier(); // le relais oublie le jeton de réveil de ce lien
                onFermer();
              }}
            >
              Retirer le lien
            </button>
            <button type="button" onClick={() => setRetirer(false)}>Annuler</button>
          </div>
        </div>
      ) : (
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            await db.pairs.update(pair.id, { envoyes, profilsPartages: undefined, dossier: dossier.trim() || undefined, gere: envoieMoi && gere });
            onFermer();
          }}
        >
          <ChoixEnvoi profils={miennes} choisis={envoyes} onChange={setEnvoyes} />
          {partage.envoyes.some((id) => !envoyes.includes(id)) && (
            <p className="app-note">Une personne décochée n’est plus mise à jour sur l’autre téléphone, mais ce qu’il a déjà reçu y reste.</p>
          )}
          {envoieMoi && moi?.age === "moins-18" && (
            <p className="app-note">{v(`${nom} ajoute et règle tes médicaments depuis son téléphone.`, `${nom} ajoute et règle vos médicaments depuis son téléphone.`)}</p>
          )}
          {envoieMoi && moi?.age !== "moins-18" && (
            <label className="app-case">
              <input type="checkbox" checked={gere} onChange={(e) => setGere(e.target.checked)} />
              <span className="grid gap-0.5">
                <span>Laisser {nom} gérer mes médicaments</span>
                <span className="app-aide">
                  {v(
                    `Les fiches que ${nom} ajoute ne se modifient plus ici. Tu peux toujours ajouter les tiennes, et décocher quand tu veux.`,
                    `Les fiches que ${nom} ajoute ne se modifient plus ici. Vous pouvez toujours ajouter les vôtres, et décocher quand vous voulez.`,
                  )}
                </span>
              </span>
            </label>
          )}
          <label>
            Dossier (facultatif)
            <input value={dossier} onChange={(e) => setDossier(e.target.value)} list="dossiers-liens" placeholder="ex. Famille 1" autoComplete="off" />
            <datalist id="dossiers-liens">
              {tousLesDossiers.map((d) => <option key={d} value={d} />)}
            </datalist>
          </label>
          <p className="app-note">
            {v(
              "Le dossier sert seulement à ranger tes liens. Il reste sur ce téléphone : ton proche ne le voit pas.",
              "Le dossier sert seulement à ranger vos liens. Il reste sur ce téléphone : votre proche ne le voit pas.",
            )}
          </p>
          <div className="app-actions">
            <button type="submit" className="app-principal">Enregistrer</button>
            <button type="button" onClick={onFermer}>Annuler</button>
            <button type="button" className="app-danger" onClick={() => setRetirer(true)}>Retirer le lien</button>
          </div>
        </form>
      )}
    </section>
  );
}
