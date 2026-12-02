"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ScanBarcode, SearchCheck } from "lucide-react";
import { EDITEUR } from "@/lib/config";
import { chargerMedicaments, chercherMedicaments, courrielManquant, ficheDuCode, type Fiche, type IndexMedicaments } from "@/lib/bdpm/recherche";
import { useTon } from "./Ton";
import { DetailFiche } from "./Medicaments";
import { TitreRepli } from "./Repli";
import { BoutonScanner } from "./Scanner";

/** Le médicament choisi dans la base : son nom, sa forme et ses substances remplissent la fiche. */
export type ResultatBase = Fiche;

/**
 * Boîte scannée depuis Aujourd'hui ou Mes rappels, avant que la fiche s'ouvre :
 * la fiche du nouveau médicament la reprend dès son ouverture, une seule fois.
 */
let ficheEnAttente: Fiche | null = null;
export const ouvrirAvecFiche = (f: Fiche) => {
  ficheEnAttente = f;
};
export function prendreFicheEnAttente(): Fiche | null {
  const f = ficheEnAttente;
  ficheEnAttente = null;
  return f;
}

/** Le nom de la base en deux parties pour l'affichage : « DOLIPRANE 1000 mg » et « comprimé ». */
function enDeuxLignes(f: Fiche): [string, string] {
  const i = f.nom.lastIndexOf(", ");
  return i > 0 ? [f.nom.slice(0, i), f.nom.slice(i + 2)] : [f.nom, f.forme];
}

/** Le bouton « Scanner la boîte » : le scanner en direct, puis le médicament trouvé dans la base embarquée. */
export function ScannerBoite({ onFiche, chercherParLeNom, className, icone = true, children = "Scanner la boîte" }: {
  onFiche: (f: Fiche) => void;
  /** « Chercher par le nom » dans le scanner : où mène ce choix (le champ du nom, la fiche à la main). */
  chercherParLeNom?: () => void;
  className?: string;
  /** Faux quand le contenu porte déjà son icône (une ligne de liste). */
  icone?: boolean;
  children?: ReactNode;
}) {
  const { v } = useTon();
  return (
    <BoutonScanner
      cible="boite"
      className={className}
      consigne={v("Vise le petit carré ou le code-barres de la boîte.", "Visez le petit carré ou le code-barres de la boîte.")}
      autreChoix="Chercher par le nom"
      apresAutreChoix={chercherParLeNom}
      lire={async (texte) => {
        const r = await ficheDuCode(texte).catch(() => null);
        if (r === "inconnu") return v("Cette boîte n’est pas dans la base publique. Cherche le médicament par son nom.", "Cette boîte n’est pas dans la base publique. Cherchez le médicament par son nom.");
        if (!r) return null;
        onFiche(r);
        return true;
      }}
    >
      {icone && <ScanBarcode aria-hidden="true" className="size-6" />}
      {children}
    </BoutonScanner>
  );
}

/**
 * « Quel médicament ? » : scanner la boîte, ou taper le nom. Le même champ cherche dans la base et
 * garde le nom tapé quand rien ne convient. Un médicament choisi s'affiche dans une seule carte.
 */
export function ChoixMedicament({ nom, fiche, onNom, onChoix, onChanger }: {
  nom: string;
  /** Le médicament choisi dans la base, ou null tant que rien n'est choisi. */
  fiche: Fiche | null;
  onNom: (nom: string) => void;
  onChoix: (f: Fiche) => void;
  onChanger: () => void;
}) {
  const { v } = useTon();
  const [base, setBase] = useState<IndexMedicaments | null>(null);
  const [erreur, setErreur] = useState(false);
  const champ = useRef<HTMLInputElement>(null);

  useEffect(() => {
    chargerMedicaments().then(setBase, () => setErreur(true));
  }, []);

  const suggestions = useMemo(
    () => (base && !fiche && nom.trim().length >= 2 ? chercherMedicaments(base, nom).slice(0, 5).map((r) => r.fiche) : []),
    [base, fiche, nom],
  );

  // La source de la liste ; sous le médicament choisi, de quoi le comparer à sa fiche officielle sans quitter la fiche.
  const source = (
    <div className="app-source">
      <p className="app-note">
        Base publique des médicaments (ANSM, HAS, CNAM){base ? `, à jour du ${new Date(base.miseAJour).toLocaleDateString("fr-FR")}` : ""}. Licence Ouverte.
      </p>
      {fiche && base && (
        <details className="app-repli">
          <TitreRepli icone={SearchCheck}>Vérifier ou signaler une erreur</TitreRepli>
          <div className="app-detail-fiche">
            <DetailFiche fiche={fiche} miseAJour={base.miseAJour} />
          </div>
        </details>
      )}
    </div>
  );

  if (fiche) {
    const [titre, forme] = enDeuxLignes(fiche);
    return (
      <div className="grid gap-3">
        <div className="app-medicament-choisi">
          <p className="m-0 min-w-0">
            <strong className="block">{titre}</strong>
            <span className="block text-discret">{forme}</span>
          </p>
          <button type="button" className="flex-none" onClick={onChanger}>Changer</button>
        </div>
        <p className="app-bandeau">
          Nom, forme et substances remplis depuis la base. <strong>L’intervalle et le maximum restent à saisir d’après l’ordonnance.</strong>
        </p>
        {source}
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      <ScannerBoite onFiche={onChoix} chercherParLeNom={() => champ.current?.focus()} className="app-principal w-full" />
      <p className="app-ou">ou</p>
      <div className="grid gap-0">
        <label className="app-champ-cherche">
          Nom du médicament
          <input
            ref={champ}
            value={nom}
            placeholder="ex. Doliprane"
            autoComplete="off"
            enterKeyHint="next"
            onChange={(e) => onNom(e.target.value)}
            onFocus={(e) => {
              // Sur un téléphone, le clavier et la barre du bas cachent les suggestions : le champ remonte.
              const libelle = e.currentTarget.closest("label");
              if (matchMedia("(max-width: 599px)").matches) setTimeout(() => libelle?.scrollIntoView({ block: "start", behavior: "smooth" }), 250);
            }}
          />
        </label>
        {suggestions.length > 0 && (
          <ul className="app-liste-choix app-trouves" aria-label="Médicaments de la base">
            {suggestions.map((f) => {
              const [titre, forme] = enDeuxLignes(f);
              return (
                <li key={f.cis}>
                  <button type="button" onClick={() => onChoix(f)}>
                    <span className="min-w-0">
                      <strong className="block">{titre}</strong>
                      <span className="block text-[0.92rem] text-discret">{forme}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {base && !suggestions.length && nom.trim().length >= 2 && (
        <p className="app-note">
          {v("Ce nom n’est pas dans la base : il sera gardé tel que tu l’as tapé.", "Ce nom n’est pas dans la base : il sera gardé tel que vous l’avez tapé.")}
          {EDITEUR.contact && (
            <>
              {" Il est vendu en pharmacie ? "}
              <a href={courrielManquant(EDITEUR.contact, nom.trim(), base.miseAJour)} className="underline">{v("Écris-nous", "Écrivez-nous")}</a>.
            </>
          )}
        </p>
      )}
      {erreur && <p className="app-note">{v("La base n’est pas disponible pour l’instant. Tape le nom, il sera gardé tel quel.", "La base n’est pas disponible pour l’instant. Tapez le nom, il sera gardé tel quel.")}</p>}
      {source}
    </div>
  );
}
