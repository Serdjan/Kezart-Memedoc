import credits from "@/lib/credits.json";

/** Les groupes de librairies, dans l'ordre d'affichage. */
const GROUPES = [
  { id: "app", titre: "Dans l’app" },
  { id: "relais", titre: "Dans le relais des notifications" },
  { id: "fabrication", titre: "Pour la fabriquer et la tester" },
] as const;

/** Les noms et rôles viennent des paquets : leurs apostrophes droites deviennent typographiques à l'affichage. */
const typo = (texte: string) => texte.replace(/'/g, "’");

/**
 * La liste des librairies, lue dans src/lib/credits.json (écrit par `pnpm credits` depuis
 * node_modules) : nom, version, licence, auteur et rôle de chacune.
 */
export function Credits() {
  return (
    <>
      <p>
        Mémédoc repose sur {credits.length} librairies libres, citées ici avec leur version et leur licence. Les librairies
        qu’elles utilisent à leur tour ne sont pas listées une à une.
      </p>
      {GROUPES.map((g) => (
        <section key={g.id} aria-labelledby={`credits-${g.id}`} className="grid gap-3">
          <h3 id={`credits-${g.id}`} className="m-0">{g.titre}</h3>
          <ul className="lp-credits">
            {credits.filter((c) => c.groupe === g.id).map((c) => (
              <li key={c.paquet}>
                <a href={c.lien}>{c.nom}</a>
                <span className="lp-credits-meta">
                  Version {c.version}, licence {c.licence}{c.auteur && `, par ${typo(c.auteur)}`}
                </span>
                {c.role && <span>{typo(c.role)}</span>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
