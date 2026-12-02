"use client";

import { useState } from "react";
import type { Profil } from "@/lib/modele";
import { TRANCHES_AGE, type TrancheAge } from "@/lib/personnalisation";
import { ajouterPersonne, modifierPersonne, restaurerPersonne, supprimerPersonne, type ResultatPersonne } from "@/lib/personnesSuivies";
import { formatPoids, nomPersonne, POIDS_MAX_KG } from "@/lib/profils";
import { annoncerSuppression, ConfirmerSuppression } from "./Suppression";
import { afficherToast } from "./Toast";
import { useTon } from "./Ton";

interface Props {
  onFermer: () => void;
  /** Personne à modifier ; absente pour en ajouter une. */
  profil?: Profil;
  /** Proposer « c'est moi » à l'ajout (aucune personne « moi » sur ce téléphone). */
  proposerMoi?: boolean;
}

/** Les champs d'une personne suivie : prénom et âge, poids facultatif. Affiché dans l'écran d'une personne. */
export function FichePersonne({ onFermer, profil, proposerMoi = false }: Props) {
  const { v } = useTon();
  const [prenom, setPrenom] = useState(profil?.prenom ?? "");
  const [age, setAge] = useState<TrancheAge | null>(profil?.age ?? null);
  const [poids, setPoids] = useState(profil?.poidsKg != null ? String(profil.poidsKg).replace(".", ",") : "");
  const [estMoi, setEstMoi] = useState(false);
  const [erreur, setErreur] = useState("");

  const messages: Record<Exclude<ResultatPersonne, { ok: true }>["raison"], string> = {
    "prenom-vide": v("Donne un prénom ou un surnom.", "Donnez un prénom ou un surnom."),
    poids: `Le poids s’écrit en kilos, par exemple 12,5 (jusqu’à ${POIDS_MAX_KG} kg). ${v("Laisse", "Laissez")} vide pour ne pas le noter.`,
    "adulte-requis": v(
      "Un enfant se suit depuis le téléphone d’un adulte, qui gère son suivi. Indique d’abord dans ta propre fiche que tu es majeur ou majeure.",
      "Un enfant se suit depuis le téléphone d’un adulte, qui gère son suivi. Indiquez d’abord dans votre propre fiche que vous êtes majeur ou majeure.",
    ),
    "mineur-seul": v(
      "Avant 18 ans, ce téléphone est le tien : tu n’y ajoutes personne d’autre. Tu peux le relier à celui de ton parent.",
      "Avant 18 ans, ce téléphone est le vôtre : vous n’y ajoutez personne d’autre. Vous pouvez le relier à celui de votre parent.",
    ),
    "gere-des-enfants": v(
      "Tu gères le suivi d’un enfant sur ce téléphone : ta fiche reste celle d’un adulte.",
      "Vous gérez le suivi d’un enfant sur ce téléphone : votre fiche reste celle d’un adulte.",
    ),
  };

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!age) return setErreur(v("Choisis l’âge.", "Choisissez l’âge."));
    const champs = { prenom, age, poids, estMoi };
    const r = profil ? await modifierPersonne(profil.id, champs) : await ajouterPersonne(champs);
    if (!r.ok) return setErreur(messages[r.raison]);
    afficherToast(
      profil
        ? { texte: `Fiche de ${r.profil.prenom} enregistrée.` }
        : { texte: v(`Fiche de ${r.profil.prenom} créée. Tu vois maintenant ses rappels.`, `Fiche de ${r.profil.prenom} créée. Vous voyez maintenant ses rappels.`) },
    );
    onFermer();
  };

  return (
      <form className="app-formulaire" onSubmit={(e) => void enregistrer(e)} noValidate>
        {!profil && (
          <p className="app-note">
            {v(
              "Tu notes ses prises sur ce téléphone, par exemple pour un enfant. Tu pourras les partager avec un autre téléphone plus tard, si tu veux.",
              "Vous notez ses prises sur ce téléphone, par exemple pour un enfant. Vous pourrez les partager avec un autre téléphone plus tard, si vous le souhaitez.",
            )}
          </p>
        )}
        <label>
          Prénom ou surnom
          <input name="prenom" value={prenom} onChange={(e) => setPrenom(e.target.value)} autoComplete="off" enterKeyHint="next" required />
        </label>
        {proposerMoi && !profil && (
          <label className="app-case">
            <input type="checkbox" checked={estMoi} onChange={(e) => setEstMoi(e.target.checked)} />
            {v("C’est moi : je tiens ce téléphone", "C’est moi : je tiens ce téléphone")}
          </label>
        )}
        <label>
          Âge
          <span className="app-aide">Avant 18 ans, les médicaments s’ajoutent depuis le téléphone d’un adulte. L’âge reste sur ce téléphone et ne change aucun calcul.</span>
          <select value={age ?? ""} onChange={(e) => setAge((e.target.value || null) as TrancheAge | null)} required>
            <option value="" disabled>Choisir</option>
            {TRANCHES_AGE.map((a) => <option key={a.valeur} value={a.valeur}>{a.libelle}</option>)}
          </select>
        </label>
        <label>
          Poids en kg (facultatif)
          <span className="app-aide">
            {v(
              "Reste sur ce téléphone et ne sert à aucun calcul. Il s’affiche quand tu recopies la dose de la notice qui correspond à ce poids.",
              "Reste sur ce téléphone et ne sert à aucun calcul. Il s’affiche quand vous recopiez la dose de la notice qui correspond à ce poids.",
            )}
          </span>
          <input name="poids" value={poids} onChange={(e) => setPoids(e.target.value)} inputMode="decimal" autoComplete="off" placeholder="Par exemple 12,5" />
        </label>
        {profil?.poidsKg != null && profil.poidsNoteLe != null && (
          <p className="app-note">
            Noté : {formatPoids(profil.poidsKg)} le {new Date(profil.poidsNoteLe).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}.
          </p>
        )}
        {erreur && <p className="app-bandeau app-attention" role="alert">{erreur}</p>}
        <div className="app-actions">
          <button type="submit" className="app-principal">Enregistrer</button>
          <button type="button" onClick={onFermer}>Annuler</button>
        </div>
        {/* Retirer une personne se fait dans sa fiche, en bas, comme pour un médicament. */}
        {profil && !profil.estMoi && (
          <ConfirmerSuppression
            nom={`${nomPersonne(profil)} et ses rappels`}
            consequence={v(
              "Ses médicaments et ses rappels seront supprimés de ce téléphone. Fais une sauvegarde avant si tu veux les garder.",
              "Ses médicaments et ses rappels seront supprimés de ce téléphone. Faites une sauvegarde avant si vous voulez les garder.",
            )}
            onConfirme={async () => {
              const quand = await supprimerPersonne(profil.id);
              onFermer();
              if (quand !== null) annoncerSuppression(`${nomPersonne(profil)} et ses rappels supprimés.`, () => restaurerPersonne(profil.id, quand));
            }}
          />
        )}
      </form>
  );
}
