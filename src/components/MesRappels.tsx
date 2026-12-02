"use client";

import type { ReactNode } from "react";
import { doseEnTexte } from "@/lib/dose";
import { Bell, CalendarHeart, GlassWater, Pill, Plus, type LucideIcon } from "lucide-react";
import { estLibre, type MedicamentLocal } from "@/lib/modele";
import { periodeEnTexte } from "@/lib/periode";
import { plaquetteEnTexte, rythmeEnTexte } from "@/lib/rythme";
import { basculerSuivi, LIBELLES_SUIVIS, ORDRE_SUIVIS, suivisActifs, type Suivi, type Suivis } from "@/lib/suivis";
import { ecrireReglages } from "@/lib/db";
import { replanifier } from "@/lib/rappels/client";
import { AjouterMedicament } from "./ImportOrdonnance";
import { RelierParent } from "./RelierParent";
import { SousOnglets } from "./SousOnglets";
import { IdeesRappels } from "./IdeesRappels";
import { ListeLignes } from "./ListeLignes";
import { useTon } from "./Ton";

interface Props {
  suivis: Suivis;
  /** Sous-onglet affiché. */
  suivi: Suivi;
  setSuivi: (s: Suivi) => void;
  fiches: MedicamentLocal[];
  ouvrir: (m: MedicamentLocal) => void;
  /** Nouvelle fiche ; pour un rappel, `ideeId` la remplit avec une idée du quotidien. */
  nouveau: (genre: "medicament" | "rappel", ideeId?: string) => void;
  /** Contenu du sous-onglet Cycles (fourni par le suivi des cycles). */
  cycles?: ReactNode;
  /** Faux pour un mineur : ses médicaments viennent du téléphone de son parent (voir lib/gestion). */
  ajoutMedicament: boolean;
  /** Ouvre la page « J’ai une ordonnance ». */
  ordonnance: () => void;
  /** « Réglé par Sarah » ou « Ajouté par Jeanne », et si la fiche se modifie ici. */
  mention: (m: MedicamentLocal) => Mention;
}

type Mention = { lectureSeule: boolean; texte: string | null };

/**
 * Onglet « Mes rappels » : un sous-onglet par suivi choisi, et seulement ceux-là.
 * Avec un seul suivi, sa liste s'affiche directement, sans barre.
 */
export function MesRappels({ suivis, suivi, setSuivi, fiches, ouvrir, nouveau, cycles, ajoutMedicament, ordonnance, mention }: Props) {
  const { v, perso } = useTon();
  const proche = perso.proche.trim();
  const actifs = suivisActifs(suivis).filter((s) => s !== "cycles" || cycles);
  const courant = actifs.includes(suivi) ? suivi : actifs[0]!;
  const medicaments = fiches.filter((m) => !estLibre(m));
  const autres = fiches.filter((m) => estLibre(m));

  const contenu: Record<Suivi, ReactNode> = {
    medicaments: (
      <>
        <ListeFiches fiches={medicaments} vide="Aucun médicament pour l’instant." ouvrir={ouvrir} mention={mention} />
        {ajoutMedicament ? (
          <AjouterMedicament aLaMain={() => nouveau("medicament")} ordonnance={ordonnance} />
        ) : (
          <RelierParent />
        )}
      </>
    ),
    cycles,
    rappels: (
      <>
        <h2 className="app-rubrique">
          <Bell aria-hidden="true" className="size-5 flex-none text-accent" />
          {v("Tes rappels", "Vos rappels")}
        </h2>
        <ListeFiches
          fiches={autres}
          vide={v(
            "Tu n’as pas encore de rappel ici. Une habitude, un soin, une piqûre : tu décris le geste et tu choisis le rythme.",
            "Vous n’avez pas encore de rappel ici. Une habitude, un soin, une piqûre : vous décrivez le geste et vous choisissez le rythme.",
          )}
          ouvrir={ouvrir}
          mention={mention}
        />
        <button type="button" className="app-principal" onClick={() => nouveau("rappel")}>Ajouter un rappel</button>
        <IdeesRappels fiches={autres} ajouter={(idee) => nouveau("rappel", idee.id)} />
      </>
    ),
  };

  return (
    <>
      <h1>{proche ? `Rappels de ${proche}` : "Mes rappels"}</h1>
      <SousOnglets
        libelle="Type de rappel"
        valeur={courant}
        onChange={setSuivi}
        onglets={actifs.map((s) => ({ valeur: s, libelle: LIBELLES_SUIVIS[s].court, contenu: <div className="grid gap-3">{contenu[s]}</div> }))}
      />
      <AjouterUnSuivi suivis={suivis} proposes={ORDRE_SUIVIS.filter((s) => !suivis[s] && s !== "cycles")} ouvrir={setSuivi} />
    </>
  );
}

const ICONES_SUIVIS: Record<Suivi, LucideIcon> = { medicaments: Pill, cycles: CalendarHeart, rappels: GlassWater };

/**
 * Ce que la personne n'a pas encore choisi de suivre, à ajouter d'ici sans passer par les Réglages :
 * le choix ajoute son sous-onglet et l'ouvre. Le cycle n'y est jamais proposé (décision 61) :
 * il ne se choisit qu'au premier lancement ou dans Réglages, pour ne pas le proposer à qui n'est pas concerné.
 */
function AjouterUnSuivi({ suivis, proposes, ouvrir }: { suivis: Suivis; proposes: Suivi[]; ouvrir: (s: Suivi) => void }) {
  if (!proposes.length) return null;
  const ajouter = async (s: Suivi) => {
    await ecrireReglages({ suivis: basculerSuivi(suivis, s) });
    ouvrir(s);
    await replanifier();
  };
  return (
    <section className="app-ajout-suivi" aria-labelledby="titre-ajout-suivi">
      <h2 id="titre-ajout-suivi" className="app-rubrique">
        <Plus aria-hidden="true" className="size-5 flex-none text-accent" />
        Me rappeler aussi
      </h2>
      {proposes.map((s) => {
        const Icone = ICONES_SUIVIS[s];
        return (
          <button key={s} type="button" className="app-bouton" onClick={() => void ajouter(s)}>
            <Icone aria-hidden="true" className="size-5 flex-none" />
            {LIBELLES_SUIVIS[s].long}
          </button>
        );
      })}
    </section>
  );
}

/** Liste des fiches (médicaments ou rappels libres), chacune ouvre son formulaire. Les terminées sont rangées à part, repliées. */
function ListeFiches({ fiches, vide, ouvrir, mention }: { fiches: MedicamentLocal[]; vide: string; ouvrir: (m: MedicamentLocal) => void; mention: (m: MedicamentLocal) => Mention }) {
  const enCours = fiches.filter((m) => m.statut !== "termine");
  const terminees = fiches.filter((m) => m.statut === "termine");
  return (
    <>
      {enCours.length ? <Lignes fiches={enCours} ouvrir={ouvrir} mention={mention} /> : <p className="app-vide">{vide}</p>}
      {terminees.length > 0 && (
        <details className="app-repli app-termines">
          <summary>Terminés ({terminees.length})</summary>
          <Lignes fiches={terminees} ouvrir={ouvrir} mention={mention} />
        </details>
      )}
    </>
  );
}

function Lignes({ fiches, ouvrir, mention }: { fiches: MedicamentLocal[]; ouvrir: (m: MedicamentLocal) => void; mention: (m: MedicamentLocal) => Mention }) {
  return (
    <ListeLignes
      lignes={fiches.map((m) => {
        const { lectureSeule, texte } = mention(m);
        const libre = estLibre(m);
        const detail = [
          libre ? rythmeEnTexte(m) : doseEnTexte(m),
          !libre && m.modeNotification === "heure_fixe" && m.plaquette ? plaquetteEnTexte(m.plaquette) : "",
          m.statut === "pause" ? "notifications en pause" : "",
          m.dateDebut || m.dateFin ? periodeEnTexte(m.dateDebut, m.dateFin) : "",
        ].filter(Boolean).join("\u00a0· ");
        return {
          cle: m.id,
          icone: libre ? GlassWater : Pill,
          titre: m.nom,
          // Le nom lu : tout ce que montre la ligne, puis ce que fait le toucher.
          libelle: `${[m.nom, detail, texte].filter(Boolean).join(" ")}. ${lectureSeule ? "Voir" : "Modifier"}`,
          detail: (
            <>
              {detail}
              {texte && <span className="block">{texte}</span>}
            </>
          ),
          onClick: () => ouvrir(m),
        };
      })}
    />
  );
}
