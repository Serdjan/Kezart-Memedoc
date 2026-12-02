import { describe, expect, it } from "vitest";
import { codeDepuisTexte, codeDuFragment, lienInvitation, messageInvitation } from "./invitation";

describe("invitation à synchroniser", () => {
  const lien = lienInvitation("https://memedoc.fr", "ABCD2345");

  it("met le code dans le fragment, jamais dans ce qui part au serveur", () => {
    expect(lien).toBe("https://memedoc.fr/?app#rejoindre=ABCD-2345");
    expect(new URL(lien).search).toBe("?app");
  });

  it("retrouve le code d’un QR code, d’un lien collé ou d’un code tapé", () => {
    expect(codeDepuisTexte(lien)).toBe("ABCD2345");
    expect(codeDepuisTexte("abcd-2345")).toBe("ABCD2345");
    expect(codeDepuisTexte(`Ouvre ce lien : ${lien} merci`)).toBe("ABCD2345");
    expect(codeDepuisTexte("https://memedoc.fr/")).toBeNull();
    expect(codeDepuisTexte("ABC")).toBeNull();
  });

  it("ne lit que le fragment d’une invitation", () => {
    expect(codeDuFragment("#rejoindre=ABCD-2345")).toBe("ABCD2345");
    expect(codeDuFragment("#autre=xyz")).toBeNull();
  });

  it("donne le code en clair dans le message", () => {
    expect(messageInvitation("ABCD2345", lien, false)).toContain("ABCD-2345");
    expect(messageInvitation("ABCD2345", lien, true)).toContain("tapez ABCD-2345");
  });
});
