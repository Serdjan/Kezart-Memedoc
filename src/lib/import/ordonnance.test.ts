import { describe, expect, it } from "vitest";
import { construireCode, intervalleSuggere, lireCode, sourceOfficielle, texteAssistant } from "./ordonnance";

const b64 = (json: string) => btoa(String.fromCharCode(...new TextEncoder().encode(json)));

describe("code de l’ordonnance v1", () => {
  it("relit un code construit, accents compris", () => {
    const c = construireCode([
      { nom: "Lamaline", dose: "1 gélule", intervalleH: 6, max24h: 3, substances: [{ nom: "Paracétamol", mg: 300 }], consignes: "pendant un repas", fin: "2026-12-27" },
    ]);
    expect(c.startsWith("MEMEDOC1-")).toBe(true);
    // Rien qui ressemble à une adresse : ni point, ni deux-points, ni « # », ni « http ».
    expect(c).not.toMatch(/[.:#/]|http|www/i);
    expect(lireCode(c)).toEqual({
      ok: true,
      medicaments: [{ nom: "Lamaline", dose: "1 gélule", intervalleH: 6, max24h: 3, substances: [{ nom: "Paracétamol", mg: 300 }], consignes: "pendant un repas", jours: null, fin: "2026-12-27", repere: null }],
    });
  });

  it("trouve le code dans la réponse entière de l’IA, et lit aussi le base64 classique", () => {
    const c = construireCode([{ nom: "Doliprane" }]);
    expect(lireCode(`Copie ce code dans Mémédoc :\n\n\`\`\`\n${c}\n\`\`\`\n\nVoici ce que j’ai lu : Doliprane.`)).toMatchObject({ ok: true, medicaments: [{ nom: "Doliprane" }] });
    expect(lireCode(`  memedoc1-${c.slice(9)}  `)).toMatchObject({ ok: true });
    // « é » donne « +/ » et des « = » en base64 classique.
    expect(lireCode(`MEMEDOC1-${b64(JSON.stringify({ medicaments: [{ nom: "Kétoprofène é" }] }))}`)).toMatchObject({ ok: true, medicaments: [{ nom: "Kétoprofène é" }] });
  });

  it("garde null pour les valeurs absentes ou hors limites, sans rien inventer", () => {
    const r = lireCode(construireCode([{ nom: "Acupan", intervalleH: null, max24h: 999 as number }]));
    expect(r?.ok && r.medicaments[0]).toMatchObject({ nom: "Acupan", intervalleH: null, max24h: null, dose: "", substances: [], jours: null, fin: null });
  });

  it("écarte les éléments illisibles sans rejeter tout le code", () => {
    const brut = { medicaments: ["texte", null, { nom: "Lamaline", substances: "x", intervalleH: "6", max24h: 2.5 }, { nom: 42 }] };
    const r = lireCode(`MEMEDOC1-${b64(JSON.stringify(brut))}`);
    expect(r).toMatchObject({ ok: true, medicaments: [{ nom: "Lamaline", substances: [], intervalleH: 6, max24h: null }] });
    expect(r?.ok && r.medicaments).toHaveLength(1);
  });

  it("ignore un texte sans code, refuse une version inconnue ou un code abîmé", () => {
    expect(lireCode("https://memedoc.fr/")).toBeNull();
    expect(lireCode("Copie ce code dans Mémédoc")).toBeNull();
    expect(lireCode("MEMEDOC2-abc")).toMatchObject({ ok: false });
    expect(lireCode("MEMEDOC1-bm9uLWpzb24")).toMatchObject({ ok: false });
  });

  it("le texte pour l’IA demande un code à copier, jamais un lien, et interdit de deviner", () => {
    const t = texteAssistant();
    expect(t).toContain("ne propose JAMAIS de valeur toi-même");
    expect(t).toContain("MEMEDOC1-<le texte encodé>");
    expect(t).toContain("bloc de code");
    expect(t).toContain("Copie ce code dans Mémédoc");
    expect(t).toContain("n’est PAS un lien");
    expect(t).not.toMatch(/https:\/\/memedoc|#import|Claude|ChatGPT/);
  });

  it("garde le repère de la notice seulement sans intervalle écrit et avec une source publique", () => {
    const officiel = "https://base-donnees-publique.medicaments.gouv.fr/extrait.php?specid=1";
    const r = lireCode(construireCode([
      { nom: "A", intervalleH: null, repere: { intervalleH: 6, source: officiel } },
      { nom: "B", intervalleH: null, repere: { intervalleH: 6, source: "https://doctissimo.fr/x" } },
      { nom: "C", intervalleH: 4, repere: { intervalleH: 6, source: officiel } },
      { nom: "D", intervalleH: null, repere: "6 h" as never },
    ]));
    expect(r?.ok && r.medicaments.map((m) => m.repere)).toEqual([{ intervalleH: 6, source: officiel }, null, null, null]);
  });

  it("reconnaît les sources officielles", () => {
    expect(sourceOfficielle("https://ansm.sante.fr/dossiers")).toBe(true);
    expect(sourceOfficielle("http://base-donnees-publique.medicaments.gouv.fr/")).toBe(false);
    expect(sourceOfficielle("https://gouv.fr.exemple.com/")).toBe(false);
    expect(sourceOfficielle("pas une adresse")).toBe(false);
  });

  it("propose l’intervalle : ordonnance, puis notice, puis 24 h divisées par le maximum", () => {
    const source = "https://ansm.sante.fr/x";
    expect(intervalleSuggere({ intervalleH: 4, max24h: 3, repere: null })).toBeNull();
    expect(intervalleSuggere({ intervalleH: null, max24h: 3, repere: { intervalleH: 6, source } })).toEqual({ origine: "notice", heures: 6, source });
    expect(intervalleSuggere({ intervalleH: null, max24h: 3, repere: null })).toEqual({ origine: "calcul", heures: 8, max24h: 3 });
    expect(intervalleSuggere({ intervalleH: null, max24h: 7, repere: null })).toEqual({ origine: "calcul", heures: 3.5, max24h: 7 });
    expect(intervalleSuggere({ intervalleH: null, max24h: null, repere: null })).toBeNull();
    expect(intervalleSuggere({ intervalleH: null, max24h: 0, repere: null })).toBeNull();
  });
});
