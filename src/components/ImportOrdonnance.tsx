"use client";

import { useState } from "react";
import { lireDose } from "@/lib/dose";
import { FileText, FileUp, PencilLine, ScanBarcode } from "lucide-react";
import { ListeLignes } from "./ListeLignes";
import { BoutonFichier } from "./BoutonFichier";
import { chargerMedicaments, medicamentDuMot } from "@/lib/bdpm/recherche";
import { analyserOrdonnance } from "@/lib/import/lecture-locale";
import { lireTexteOrdonnance } from "@/lib/import/lecture-fichier";
import { useTon } from "./Ton";
import { db } from "@/lib/db";
import { idSubstance } from "@/lib/format";
import type { MedicamentPropose } from "@/lib/import/ordonnance";
import { intervalleSuggere, lireCode, texteAssistant } from "@/lib/import/ordonnance";
import { lireMax, RepereIntervalle } from "./RepereIntervalle";
import { enregistrerMedicament } from "@/lib/actions";
import { nouveauMedicament } from "./EditeurMedicament";
import { ouvrirAvecFiche, ScannerBoite } from "./ChoixMedicament";
import { CaseSansFin, ChampNombreJours, lireNombreJours, useAujourdhui } from "./ChoixPeriode";
import { dureeEnJours, finDepuisDuree } from "@/lib/periode";

interface Ligne extends MedicamentPropose {
  intervalleSaisi: string;
  maxSaisi: string;
  joursSaisi: string;
  sansFin: boolean;
  verifie: boolean;
  garder: boolean;
}

/** Écran de vérification ligne par ligne des médicaments lus par l'IA. Rien n'est enregistré sans validation. */
export function ImportOrdonnance({ medicaments, onFini }: { medicaments: MedicamentPropose[]; onFini: (n: number) => void }) {
  const aujourdhui = useAujourdhui();
  const surLeTelephone = medicaments.some((m) => m.lu);
  const [lignes, setLignes] = useState<Ligne[]>(
    medicaments.map((m) => ({
      ...m,
      intervalleSaisi: m.intervalleH?.toString() ?? "",
      maxSaisi: m.max24h?.toString() ?? "",
      joursSaisi: String(m.jours ?? (m.fin && m.fin >= aujourdhui ? dureeEnJours(aujourdhui, m.fin) : "")),
      sansFin: false,
      verifie: false,
      garder: true,
    })),
  );
  const [erreur, setErreur] = useState("");
  const { v } = useTon();
  const maj = (i: number, x: Partial<Ligne>) => setLignes(lignes.map((l, j) => (j === i ? { ...l, ...x } : l)));

  async function enregistrer() {
    const gardees = lignes.filter((l) => l.garder);
    for (const l of gardees) {
      const iv = Number(l.intervalleSaisi.replace(",", "."));
      const mx = Number(l.maxSaisi);
      if (l.intervalleSaisi === "" || !Number.isFinite(iv) || iv < 0 || l.maxSaisi === "" || !Number.isInteger(mx) || mx < 0)
        return setErreur(`${l.nom} : ${v("indique", "indiquez")} l’intervalle et le maximum (0 s’il n’y en a pas).`);
      if (!l.sansFin && !lireNombreJours(l.joursSaisi))
        return setErreur(`${l.nom} : ${v("indique", "indiquez")} combien de jours dure le traitement (souvent écrit sur l’ordonnance), ou ${v("coche", "cochez")} « Sans date de fin ».`);
      if (!l.verifie) return setErreur(`${l.nom} : ${v("coche", "cochez")} la case après avoir vérifié sur l’ordonnance.`);
    }
    for (const l of gardees) {
      const substances = [];
      for (const s of l.substances) {
        const id = idSubstance(s.nom);
        await db.substances.put({ id, nom: s.nom });
        substances.push({ substanceId: id, quantiteMgParPrise: s.mg });
      }
      await enregistrerMedicament({
        ...nouveauMedicament(),
        nom: l.nom,
        // « 1 à 2 gélules » lu par l'IA devient une unité et son nombre par prise (décision 83).
        ...(() => {
          const lue = lireDose(l.dose);
          return lue ? { unite: lue.unite, parPrise: { de: lue.de, a: lue.a }, formeDose: l.dose } : { formeDose: l.dose };
        })(),
        intervalleMinH: Number(l.intervalleSaisi.replace(",", ".")),
        maxPar24h: Number(l.maxSaisi),
        substances,
        consignes: l.consignes,
        dateDebut: aujourdhui,
        dateFin: l.sansFin ? null : finDepuisDuree(aujourdhui, lireNombreJours(l.joursSaisi)!),
      });
    }
    onFini(gardees.length);
  }

  return (
    <>
      <h1>Vérifier l’ordonnance lue</h1>
      <div className="app-bandeau app-attention">
        <strong>
          {surLeTelephone
            ? "Ces informations ont été lues sur le téléphone, sans IA, et peuvent contenir des erreurs."
            : "Ces informations ont été lues par une IA et peuvent contenir des erreurs."}
        </strong>
        <span>
          {v(
            "Compare chaque ligne avec l’ordonnance avant d’enregistrer. En cas de doute, demande au pharmacien.",
            "Comparez chaque ligne avec l’ordonnance avant d’enregistrer. En cas de doute, demandez au pharmacien.",
          )}
        </span>
      </div>
      {lignes.map((l, i) => (
        <fieldset key={i} className={`app-carte ${l.garder ? "" : "opacity-60"}`}>
          <legend>{l.nom}</legend>
          {l.lu && (
            <figure className="app-lu">
              <figcaption>Lu sur l’ordonnance</figcaption>
              <blockquote>{l.lu}</blockquote>
            </figure>
          )}
          <label className="app-case">
            <input type="checkbox" checked={l.garder} onChange={(e) => maj(i, { garder: e.target.checked })} />
            Ajouter ce médicament
          </label>
          {l.garder && (
            <>
              <label>
                Nom
                <input value={l.nom} onChange={(e) => maj(i, { nom: e.target.value })} />
              </label>
              <label>
                Dose par prise
                <input value={l.dose} onChange={(e) => maj(i, { dose: e.target.value })} />
              </label>
              <div className="app-deux-colonnes">
                <label>
                  Intervalle minimum (heures)
                  <input inputMode="decimal" value={l.intervalleSaisi} onChange={(e) => maj(i, { intervalleSaisi: e.target.value })} />
                </label>
                <label>
                  Maximum par jour
                  {l.max24h === null && <span className="app-aide">Non lu : à saisir</span>}
                  <input inputMode="numeric" value={l.maxSaisi} onChange={(e) => maj(i, { maxSaisi: e.target.value })} />
                </label>
              </div>
              {(() => {
                const suggestion = intervalleSuggere({ ...l, max24h: lireMax(l.maxSaisi) });
                return suggestion && <RepereIntervalle avant="Intervalle pas écrit sur l’ordonnance." suggestion={suggestion} reprendre={() => maj(i, { intervalleSaisi: String(suggestion.heures) })} />;
              })()}
              {l.substances.length > 0 && (
                <p className="app-note">
                  Substances : {l.substances.map((s) => `${s.nom}${s.mg ? ` ${s.mg} mg` : ""}`).join(", ")}
                </p>
              )}
              <label>
                Consignes
                <textarea rows={2} value={l.consignes} onChange={(e) => maj(i, { consignes: e.target.value })} />
              </label>
              {!l.sansFin && <ChampNombreJours objet="traitement" valeur={l.joursSaisi} onChange={(joursSaisi) => maj(i, { joursSaisi })} />}
              <CaseSansFin objet="traitement" valeur={l.sansFin} onChange={(sansFin) => maj(i, { sansFin })} />
              <label className="app-case">
                <input type="checkbox" checked={l.verifie} onChange={(e) => maj(i, { verifie: e.target.checked })} />
                J’ai vérifié cette ligne sur l’ordonnance.
              </label>
            </>
          )}
        </fieldset>
      ))}
      {erreur && <p className="app-bandeau app-arret" role="alert">{erreur}</p>}
      <div className="app-actions">
        <button type="button" className="app-principal flex-1" onClick={() => { setErreur(""); void enregistrer(); }}>
          Enregistrer
        </button>
        <button type="button" onClick={() => onFini(0)}>Ne rien ajouter</button>
      </div>
    </>
  );
}

/**
 * Les façons d'ajouter un médicament, dans cet ordre partout (Aujourd'hui, Mes rappels), en lignes de liste :
 * scanner la boîte (base publique), l'écrire soi-même, ou partir de l'ordonnance (lue par l'IA de la personne).
 * Le scan ouvre la fiche à la main, déjà remplie depuis la base.
 */
export function AjouterMedicament({ aLaMain, ordonnance }: { aLaMain: () => void; ordonnance: () => void }) {
  const { v } = useTon();
  return (
    <ListeLignes
      id={ID_AJOUTER_MEDICAMENT}
      libelle="Ajouter un médicament"
      lignes={[
        {
          cle: "scanner",
          icone: ScanBarcode,
          titre: "Scanner la boîte",
          bouton: (contenu) => (
            <ScannerBoite icone={false} onFiche={(f) => { ouvrirAvecFiche(f); aLaMain(); }} chercherParLeNom={aLaMain}>
              {contenu}
            </ScannerBoite>
          ),
        },
        { cle: "main", icone: PencilLine, titre: "Ajouter un médicament", detail: v("Tu écris son nom", "Vous écrivez son nom"), onClick: aLaMain },
        { cle: "ordonnance", icone: FileText, titre: "J’ai une ordonnance", detail: "Une photo ou un PDF", onClick: ordonnance },
      ]}
    />
  );
}

export const ID_AJOUTER_MEDICAMENT = "ajouter-medicament";

/** Ouvre l'écran de vérification avec les médicaments lus dans le code. */
export type Importer = (medicaments: MedicamentPropose[]) => void;

/**
 * La page « J'ai une ordonnance » : d'abord la lecture sur le téléphone, sans IA (décision 85), puis,
 * en quatre phrases, ce qui part où, le texte à copier pour l'IA de la personne et le champ qui reçoit
 * le code qu'elle renvoie.
 */
export function LireOrdonnance({ importer, aLaMain }: { importer: Importer; aLaMain: () => void }) {
  const { v } = useTon();
  const [copie, setCopie] = useState<"non" | "oui" | "refusee">("non");
  const texte = texteAssistant();
  return (
    <>
      <h1>Lire mon ordonnance</h1>
      <LireSurLeTelephone importer={importer} aLaMain={aLaMain} />
      <section className="app-carte" aria-labelledby="titre-avec-ia">
        <h2 id="titre-avec-ia" className="mt-0">{v("Avec ton IA", "Avec votre IA")}</h2>
        <p className="m-0">
          {v(
            "Mémédoc lit l’ordonnance avec ton IA : ChatGPT, Gemini, Claude, Mistral… La version gratuite suffit.",
            "Mémédoc lit l’ordonnance avec votre IA : ChatGPT, Gemini, Claude, Mistral… La version gratuite suffit.",
          )}
        </p>
        <ul className="app-points-cles">
          <li>{v("La photo part chez ton IA, jamais chez Mémédoc.", "La photo part chez votre IA, jamais chez Mémédoc.")}</li>
          <li>{v("Tu peux supprimer la conversation ensuite.", "Vous pouvez supprimer la conversation ensuite.")}</li>
          <li>{v("Tu vérifies chaque médicament avant de l’ajouter.", "Vous vérifiez chaque médicament avant de l’ajouter.")}</li>
        </ul>
      </section>
      <section className="app-carte" aria-labelledby="titre-etapes-ordonnance">
        <h2 id="titre-etapes-ordonnance" className="mt-0">En trois gestes</h2>
        <ol className="app-etapes">
          <li>{v("Copie le texte pour l’IA.", "Copiez le texte pour l’IA.")}</li>
          <li>{v("Colle-le dans ton IA, avec une photo de l’ordonnance.", "Collez-le dans votre IA, avec une photo de l’ordonnance.")}</li>
          <li>{v("Colle ici le code qu’elle te donne.", "Collez ici le code qu’elle vous donne.")}</li>
        </ol>
        <button
          type="button"
          className="app-principal"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(texte);
              setCopie("oui");
              setTimeout(() => setCopie("non"), 4000);
            } catch {
              setCopie("refusee");
            }
          }}
        >
          {copie === "oui" ? "Texte copié" : "Copier le texte pour l’IA"}
        </button>
        {/* Le texte ne s'affiche que si le téléphone refuse la copie : il reste alors à sélectionner. */}
        {copie === "refusee" && (
          <textarea readOnly rows={8} value={texte} aria-label="Texte à donner à l’IA" className="app-texte-assistant text-[0.85rem]" />
        )}
        <CollerCode importer={importer} />
      </section>
    </>
  );
}

/**
 * Première voie (décisions 75 et 85) : l'ordonnance lue sur le téléphone, sans IA. Le texte d'un PDF ou d'une photo
 * est lu sur l'appareil, puis des règles simples y retrouvent les médicaments de la base embarquée.
 */
function LireSurLeTelephone({ importer, aLaMain }: { importer: Importer; aLaMain: () => void }) {
  const { v } = useTon();
  const [etat, setEtat] = useState<{ lecture: number } | { erreur: string } | null>(null);

  async function lire(fichier: File) {
    setEtat({ lecture: 0 });
    try {
      const [texte, index] = await Promise.all([lireTexteOrdonnance(fichier, (p) => setEtat({ lecture: p })), chargerMedicaments()]);
      const lus = analyserOrdonnance(texte, (mot) => medicamentDuMot(index, mot));
      if (lus.length) {
        setEtat(null);
        importer(lus);
      } else {
        setEtat({
          erreur: texte.trim()
            ? v("Aucun médicament reconnu. Essaie une photo plus nette, à plat et bien éclairée, ou passe par ton IA.", "Aucun médicament reconnu. Essayez une photo plus nette, à plat et bien éclairée, ou passez par votre IA.")
            : v("Aucun texte trouvé dans ce fichier. Essaie une photo de l’ordonnance, ou passe par ton IA.", "Aucun texte trouvé dans ce fichier. Essayez une photo de l’ordonnance, ou passez par votre IA."),
        });
      }
    } catch (e) {
      console.error("lecture de l’ordonnance", e);
      setEtat({ erreur: v("Le fichier n’a pas pu être lu. Essaie une autre photo, ou passe par ton IA.", "Le fichier n’a pas pu être lu. Essayez une autre photo, ou passez par votre IA.") });
    }
  }

  return (
    <section className="app-carte" aria-labelledby="titre-sans-ia">
      <h2 id="titre-sans-ia" className="mt-0">Sans IA, sur le téléphone</h2>
      <p className="app-note">
        Pour une ordonnance imprimée ou en PDF : rien ne sort du téléphone. Une écriture à la main se lit mal.
      </p>
      {etat && "lecture" in etat ? (
        <p className="app-note" role="status">Lecture de l’ordonnance… {Math.round(etat.lecture * 100)} %</p>
      ) : (
        <BoutonFichier accept="application/pdf,image/*" onFichier={(f) => void lire(f)}>
          <FileUp aria-hidden="true" className="size-5" />
          Choisir la photo ou le PDF
        </BoutonFichier>
      )}
      {etat && "erreur" in etat && <p className="app-bandeau app-arret" role="alert">{etat.erreur}</p>}
      <button type="button" className="app-lien-bouton justify-self-start" onClick={aLaMain}>
        {v("Ou ajoute-les à la main", "Ou ajoutez-les à la main")}
      </button>
    </section>
  );
}

/**
 * Le code de l'IA se colle ici. Collé entier, il ouvre aussitôt l'écran de vérification ;
 * « Importer le code » fait de même pour qui cherche un bouton. Un texte sans code de Mémédoc,
 * ou un code abîmé, est expliqué sous le champ.
 */
function CollerCode({ importer }: { importer: Importer }) {
  const { v } = useTon();
  const [valeur, setValeur] = useState("");
  const lu = valeur.trim() ? lireCode(valeur) : null;
  const erreur = !valeur.trim()
    ? ""
    : !lu
      ? v("Ce texte n’est pas un code de Mémédoc. Copie le code entier donné par l’IA, celui qui commence par MEMEDOC.", "Ce texte n’est pas un code de Mémédoc. Copiez le code entier donné par l’IA, celui qui commence par MEMEDOC.")
      : lu.ok
        ? ""
        : lu.raison;
  const essayer = (texte: string) => {
    const r = lireCode(texte);
    if (!r?.ok) return false;
    setValeur("");
    importer(r.medicaments);
    return true;
  };
  return (
    <form
      className="grid gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        essayer(valeur);
      }}
    >
      <label htmlFor="code-assistant">{v("Colle le code de l’IA", "Collez le code de l’IA")}</label>
      <input
        id="code-assistant"
        type="text"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="go"
        value={valeur}
        onChange={(e) => {
          if (!essayer(e.target.value)) setValeur(e.target.value);
        }}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={erreur ? "code-assistant-erreur" : undefined}
      />
      {erreur && <p id="code-assistant-erreur" className="app-note" role="alert">{erreur}</p>}
      <button type="submit" disabled={!valeur.trim()}>Importer le code</button>
    </form>
  );
}
