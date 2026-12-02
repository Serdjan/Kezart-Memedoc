"use client";

import { Download, FileUp } from "lucide-react";
import { useState } from "react";
import { BoutonFichier } from "./BoutonFichier";
import { nombre } from "@/lib/format";
import { restaurer, telechargerSauvegarde } from "@/lib/sauvegarde";
import { afficherToast } from "./Toast";
import { useTon } from "./Ton";

/** Enregistrer ou restaurer une sauvegarde chiffrée, dans Réglages. */
export function BlocSauvegarde() {
  const { v } = useTon();
  const [mdp, setMdp] = useState("");
  const [msg, setMsg] = useState("");
  const [fichier, setFichier] = useState<File | null>(null);
  /** Le chiffrement prend une ou deux secondes : le bouton le dit, et ne se relance pas. */
  const [occupe, setOccupe] = useState<"enregistrer" | "restaurer" | null>(null);
  return (
    <>
      <label>
        Mot de passe de la sauvegarde
        <span className="app-aide">Sans lui, le fichier ne peut pas être ouvert. Il n’est gardé nulle part.</span>
        <input type="password" value={mdp} onChange={(e) => setMdp(e.target.value)} autoComplete="new-password" />
      </label>
      <div className="grid justify-items-start gap-2">
        <button
          type="button"
          disabled={mdp.length < 6 || occupe !== null}
          aria-busy={occupe === "enregistrer"}
          onClick={async () => {
            setOccupe("enregistrer");
            try {
              await telechargerSauvegarde(mdp);
              setMsg("Sauvegarde téléchargée.");
            } finally {
              setOccupe(null);
            }
          }}
        >
          <Download aria-hidden="true" size={20} /> {occupe === "enregistrer" ? "Chiffrement de la sauvegarde…" : "Enregistrer une sauvegarde"}
        </button>
        <span className="app-aide text-[0.88rem] text-discret">
          {mdp.length < 6
            ? v("Choisis d’abord un mot de passe de 6 caractères au moins.", "Choisissez d’abord un mot de passe de 6 caractères au moins.")
            : v("Le téléphone te propose où la garder : Fichiers, iCloud Drive, Google Drive…", "Le téléphone vous propose où la garder : Fichiers, iCloud Drive, Google Drive…")}
        </span>
      </div>
      <h3 className="mb-0">Restaurer une sauvegarde</h3>
      <div className="app-ligne">
        <BoutonFichier accept=".memedoc,.mesprises,application/json" onFichier={setFichier}>
          <FileUp aria-hidden="true" size={20} /> {fichier ? "Choisir un autre fichier" : "Choisir le fichier"}
          <span className="sr-only"> de sauvegarde à restaurer</span>
        </BoutonFichier>
        {fichier && <span className="app-note min-w-0 [overflow-wrap:anywhere]">{fichier.name}</span>}
      </div>
      <button
        type="button"
        className="justify-self-start"
        disabled={!fichier || mdp.length < 6 || occupe !== null}
        aria-busy={occupe === "restaurer"}
        onClick={async () => {
          setOccupe("restaurer");
          try {
            const n = await restaurer(await fichier!.text(), mdp);
            setMsg("");
            // Un toast plutôt que le bandeau : la restauration peut changer de personne suivie, et l'écran avec.
            afficherToast({ texte: n ? `Sauvegarde restaurée : ${nombre(n, "nouveauté", "nouveautés")}. Les prises déjà présentes n’ont pas été dupliquées.` : "Sauvegarde restaurée : tout était déjà sur ce téléphone." });
          } catch {
            setMsg(v("Impossible d’ouvrir ce fichier. Vérifie le mot de passe.", "Impossible d’ouvrir ce fichier. Vérifiez le mot de passe."));
          } finally {
            setOccupe(null);
          }
        }}
      >
        {occupe === "restaurer" ? "Restauration…" : "Restaurer"}
      </button>
      {msg && <p className="app-bandeau" role="status">{msg}</p>}
    </>
  );
}
