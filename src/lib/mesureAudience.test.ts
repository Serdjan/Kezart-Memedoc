import { describe, expect, it } from "vitest";
import { nettoyerEnvoi } from "./mesureAudience";

describe("envoi à Umami", () => {
  it("retire paramètres et fragment de l'adresse", () => {
    expect(nettoyerEnvoi("event", { url: "/faq?utm_source=x#rejoindre=abc" })).toMatchObject({ url: "/faq" });
    expect(nettoyerEnvoi("event", { url: "https://memedoc.fr/?med=doliprane" })).toMatchObject({ url: "https://memedoc.fr/" });
  });

  it("réduit la provenance au domaine", () => {
    expect(nettoyerEnvoi("event", { referrer: "https://www.google.com/search?q=doliprane" })).toMatchObject({ referrer: "https://www.google.com/" });
    expect(nettoyerEnvoi("event", { referrer: "pas une adresse" })).toMatchObject({ referrer: "" });
  });

  it("n'envoie ni la taille d'écran ni les erreurs", () => {
    expect(nettoyerEnvoi("event", { screen: "1920x1080", url: "/" })).not.toHaveProperty("screen");
    expect(nettoyerEnvoi("error", { url: "/" })).toBe(false);
  });
});
