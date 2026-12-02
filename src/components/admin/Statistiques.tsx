"use client";

import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import { Download, KeyRound, LogOut, Plus, Trash } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  creerPasskey,
  ErreurAdmin,
  jetonEnregistre,
  lireEtat,
  lirePasskeys,
  lireStats,
  messageErreur,
  oublierSession,
  seConnecter,
  seDeconnecter,
  supprimerPasskey,
  type Passkey,
} from "@/lib/admin";
import { RELAIS_URL, UMAMI } from "@/lib/config";
import { COLONNES_CSV, derniersJours, serie, tuiles, versCsv, type Stats } from "@/lib/statistiques";
import { Graphique } from "./Graphique";

const NOMBRE = new Intl.NumberFormat("fr-FR");
const JOURS_GRAPHIQUE = 90;

/** Page des statistiques d'usage : connexion par passkey, puis des totaux anonymes. Tutoyée (administration). */
export function Statistiques() {
  // Rendu seulement dans le navigateur (voir StatistiquesClient) : la session de l'onglet se lit tout de suite.
  const [jeton, setJeton] = useState<string | null>(() => jetonEnregistre());
  const [inscriptionOuverte, setInscriptionOuverte] = useState<boolean | null>(null);
  const [erreur, setErreur] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [code, setCode] = useState("");
  const [nom, setNom] = useState("");

  useEffect(() => {
    lireEtat()
      .then((e) => setInscriptionOuverte(e.inscriptionOuverte))
      .catch((e: unknown) => setErreur(messageErreur(e)));
  }, []);

  // En sortant, on relit l'état : après le retrait de la dernière passkey, l'inscription par code rouvre.
  const sortir = useCallback(() => {
    oublierSession();
    setJeton(null);
    setInscriptionOuverte(null);
    lireEtat()
      .then((e) => setInscriptionOuverte(e.inscriptionOuverte))
      .catch((e: unknown) => setErreur(messageErreur(e)));
  }, []);

  const agir = async (f: () => Promise<void>) => {
    setErreur("");
    setOccupe(true);
    try {
      await f();
    } catch (e) {
      setErreur(messageErreur(e));
    } finally {
      setOccupe(false);
    }
  };

  if (!RELAIS_URL) return <p className="app-bandeau">Cette installation n’a pas de serveur de rappels&nbsp;: il n’y a pas de statistiques.</p>;
  if (jeton)
    return (
      <Tableau jeton={jeton} onSortie={sortir} />
    );

  const passkeyPossible = typeof window === "undefined" || browserSupportsWebAuthn();
  return (
    <section className="app-stats-connexion grid max-w-[560px] gap-4">
      {!passkeyPossible && <p className="app-bandeau app-attention">Ce navigateur ne sait pas utiliser les passkeys. Ouvre cette page dans Safari, Chrome, Edge ou Firefox à jour.</p>}
      {inscriptionOuverte === null && !erreur && <p aria-busy="true">Chargement…</p>}
      {inscriptionOuverte === false && (
        <>
          <p className="m-0">Connecte-toi avec la passkey de ton téléphone ou de ton ordinateur. Il n’y a pas de mot de passe.</p>
          <button type="button" className="app-principal justify-self-start" disabled={occupe || !passkeyPossible} onClick={() => agir(async () => setJeton(await seConnecter()))}>
            <KeyRound aria-hidden="true" className="size-5" />
            Me connecter avec ma passkey
          </button>
        </>
      )}
      {inscriptionOuverte && (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            void agir(async () => setJeton(await creerPasskey({ code, nom })));
          }}
        >
          <p className="m-0">
            Aucune passkey n’est encore enregistrée. Le code d’inscription est écrit dans le journal du serveur de rappels (Coolify, ressource
            memedoc-relais, onglet Logs). Il sert une seule fois et change au bout d’une heure.
          </p>
          <label>
            Code d’inscription
            <input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} required name="code" placeholder="ABCD-EFGH-JKMN" className="font-chiffres" />
          </label>
          <label>
            Nom de cette passkey
            <input name="nom-passkey" autoComplete="off" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Mon iPhone" maxLength={60} />
          </label>
          <button type="submit" className="app-principal justify-self-start" disabled={occupe || !passkeyPossible}>
            <KeyRound aria-hidden="true" className="size-5" />
            Créer ma passkey
          </button>
        </form>
      )}
      {erreur && <p className="app-bandeau app-arret" role="alert">{erreur}</p>}
    </section>
  );
}

function Tuile({ titre, valeur, detail }: { titre: string; valeur: number; detail?: string }) {
  return (
    <div className="app-stats-tuile grid content-start gap-1 rounded-xl border border-trait bg-surface px-4 py-3">
      <dt className="text-[0.95rem] text-discret">{titre}</dt>
      <dd className="m-0 font-chiffres text-[2rem] leading-tight font-bold">{NOMBRE.format(valeur)}</dd>
      {detail && <dd className="m-0 text-[0.9rem] text-discret">{detail}</dd>}
    </div>
  );
}

function Tableau({ jeton, onSortie }: { jeton: string; onSortie: () => void }) {
  const [stats, setStats] = useState<Stats | null>(null);
  const [passkeys, setPasskeys] = useState<Passkey[]>([]);
  const [erreur, setErreur] = useState("");
  const [nouveauNom, setNouveauNom] = useState("");
  const [aRetirer, setARetirer] = useState<string | null>(null);

  const [version, setVersion] = useState(0);
  const charger = () => setVersion((v) => v + 1);
  useEffect(() => {
    Promise.all([lireStats(jeton), lirePasskeys(jeton)])
      .then(([s, p]) => {
        setStats(s);
        setPasskeys(p);
      })
      .catch((e: unknown) => {
        if (e instanceof ErreurAdmin && e.statut === 401) return onSortie();
        setErreur(messageErreur(e));
      });
  }, [jeton, onSortie, version]);

  const aujourdhui = useMemo(() => new Date(), []);
  const jours = useMemo(() => derniersJours(aujourdhui, JOURS_GRAPHIQUE), [aujourdhui]);
  const t = stats && tuiles(stats, aujourdhui);
  const ouvertures = useMemo(() => (stats ? serie(stats, "actif_jour", jours) : []), [stats, jours]);
  const installations = useMemo(() => (stats ? serie(stats, "installation", jours) : []), [stats, jours]);
  const joursTableau = useMemo(() => (stats ? [...new Set(stats.compteurs.map((l) => l.jour))].sort().reverse() : []), [stats]);

  const telecharger = () => {
    if (!stats) return;
    const url = URL.createObjectURL(new Blob(["﻿", versCsv(stats)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `memedoc-statistiques-${jours.at(-1)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="app-stats-tableau grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="app-actions">
        <button type="button" onClick={telecharger} disabled={!stats}>
          <Download aria-hidden="true" className="size-5" />
          Télécharger en CSV
        </button>
        {UMAMI.script && (
          <a className="app-stats-lien inline-flex min-h-11 items-center underline" href={new URL(UMAMI.script).origin} target="_blank" rel="noopener noreferrer">
            Visites du site (Umami)
          </a>
        )}
        <button
          type="button"
          onClick={async () => {
            await seDeconnecter(jeton);
            onSortie();
          }}
        >
          <LogOut aria-hidden="true" className="size-5" />
          Me déconnecter
        </button>
      </div>
      {erreur && <p className="app-bandeau app-arret" role="alert">{erreur}</p>}
      {!t ? (
        !erreur && <p aria-busy="true">Chargement…</p>
      ) : (
        <>
          <dl className="app-stats-tuiles m-0 grid grid-cols-2 gap-3 lg:grid-cols-3">
            <Tuile titre="Installations" valeur={t.installations} detail={`dont ${NOMBRE.format(t.installations30j)} sur 30 jours`} />
            <Tuile titre="Utilisateurs aujourd’hui" valeur={t.actifsAujourdhui} />
            <Tuile titre="Utilisateurs cette semaine" valeur={t.actifsSemaine} detail="depuis lundi" />
            <Tuile titre="Utilisateurs ce mois-ci" valeur={t.actifsMois} />
            <Tuile titre="Téléphones avec des rappels" valeur={t.appareilsAvecRappels} detail="en ce moment" />
            <Tuile titre="Désinstallations probables" valeur={t.desinscriptions30j} detail="sur 30 jours" />
          </dl>
          <p className="app-note">
            Un utilisateur est un téléphone qui a ouvert l’app installée. Chaque chiffre est un total anonyme : le serveur ne sait pas quel
            téléphone l’a envoyé. Une réinstallation compte comme une nouvelle installation.
          </p>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
            <Graphique titre={`Utilisateurs par jour, ${JOURS_GRAPHIQUE} derniers jours`} jours={jours} valeurs={ouvertures} forme="courbe" unite="utilisateurs" />
            <Graphique titre={`Installations par jour, ${JOURS_GRAPHIQUE} derniers jours`} jours={jours} valeurs={installations} forme="barres" unite="installations" />
          </div>
          <details className="app-repli">
            <summary className="app-titre-repli">Les chiffres jour par jour</summary>
            <div className="app-stats-defile overflow-x-auto">
              <table className="app-stats-table w-full border-collapse text-[0.95rem]">
                <thead>
                  <tr>
                    <th scope="col">Jour</th>
                    {COLONNES_CSV.map(([n, titre]) => (
                      <th key={n} scope="col">{titre}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {joursTableau.map((j) => (
                    <tr key={j}>
                      <th scope="row">{j}</th>
                      {COLONNES_CSV.map(([n]) => (
                        <td key={n}>{NOMBRE.format(serie(stats!, n, [j])[0] ?? 0)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {!joursTableau.length && <p className="app-note">Rien n’a encore été compté.</p>}
            </div>
          </details>
        </>
      )}

      <fieldset className="max-w-[560px]">
        <legend>Passkeys qui ouvrent cette page</legend>
        <ul className="app-stats-passkeys m-0 grid list-none gap-2 p-0">
          {passkeys.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong>{p.nom}</strong>{" "}
                <span className="text-discret">ajoutée le {new Date(p.creeeLe).toLocaleDateString("fr-FR")}</span>
              </span>
              {aRetirer === p.id ? (
                <span className="flex gap-2">
                  <button
                    type="button"
                    className="app-danger"
                    onClick={async () => {
                      try {
                        await supprimerPasskey(jeton, p.id);
                        setARetirer(null);
                        if (passkeys.length === 1) return onSortie();
                        charger();
                      } catch (e) {
                        setErreur(messageErreur(e));
                      }
                    }}
                  >
                    Oui, la retirer
                  </button>
                  <button type="button" onClick={() => setARetirer(null)}>Annuler</button>
                </span>
              ) : (
                <button type="button" className="app-danger" onClick={() => setARetirer(p.id)} aria-label={`Retirer ${p.nom}`}>
                  <Trash aria-hidden="true" className="size-5" />
                  Retirer
                </button>
              )}
            </li>
          ))}
        </ul>
        {aRetirer && passkeys.length === 1 && (
          <p className="app-bandeau app-attention">C’est la dernière passkey : sans elle, il faudra un nouveau code d’inscription, lu dans le journal du serveur.</p>
        )}
        <form
          className="grid gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            setErreur("");
            try {
              await creerPasskey({ nom: nouveauNom, jeton });
              setNouveauNom("");
              charger();
            } catch (err) {
              setErreur(messageErreur(err));
            }
          }}
        >
          <label>
            Ajouter une passkey (un autre téléphone, un autre ordinateur)
            <input value={nouveauNom} onChange={(e) => setNouveauNom(e.target.value)} name="nom-nouvelle-passkey" autoComplete="off" placeholder="Ordinateur du bureau…" maxLength={60} />
          </label>
          <button type="submit" className="justify-self-start">
            <Plus aria-hidden="true" className="size-5" />
            Ajouter cette passkey
          </button>
        </form>
      </fieldset>
    </div>
  );
}
