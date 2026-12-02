import { expect, onglet, premierLancement, reglage, test } from "./aide";

test("S47 Envoyer Mémédoc à quelqu’un : un message prêt, avec le lien du site", async ({ page }) => {
  await premierLancement(page);
  await onglet(page, "Réglages");
  // La synchro est rangée avec les rappels, le partage de l'app a sa section.
  const rappels = page.getByRole("region", { name: "Rappels et proches" });
  await expect(rappels.getByRole("button", { name: "Un proche suit mes rappels" })).toBeVisible();
  const partager = page.getByRole("region", { name: "Partager", exact: true });
  await expect(partager.getByRole("button", { name: "Envoyer Mémédoc à quelqu’un" })).toBeVisible();

  await reglage(page, "Envoyer Mémédoc à quelqu’un");
  await expect(page.getByRole("heading", { level: 1, name: "Envoyer Mémédoc à quelqu’un" })).toBeVisible();
  await expect(page.getByText(/J’utilise Mémédoc .* https:\/\/memedoc\.fr$/)).toBeVisible();

  // Sans partage du téléphone (ordinateur), le message est copié et part par SMS ou par e-mail.
  await page.evaluate(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => undefined }, configurable: true });
  });
  await page.getByRole("button", { name: "Envoyer le message" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Copié" })).toBeVisible();
  const sms = page.getByRole("link", { name: "Par SMS" });
  await expect(sms).toHaveAttribute("href", /^sms:\?&body=J%E2%80%99utilise%20M%C3%A9m%C3%A9doc.*memedoc\.fr$/);
  await expect(page.getByRole("link", { name: "Par e-mail" })).toHaveAttribute("href", /^mailto:\?subject=M%C3%A9m%C3%A9doc&body=/);
});
