import { generateKeyPairSync } from "node:crypto";
import { defineConfig, devices } from "@playwright/test";

/** Clés VAPID jetables, pour lancer le relais pendant les scénarios. */
function clesVapid() {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwkPub = publicKey.export({ format: "jwk" });
  const jwkPriv = privateKey.export({ format: "jwk" });
  const b64 = (s: string) => Buffer.from(s, "base64url");
  const pub = Buffer.concat([Buffer.from([4]), b64(jwkPub.x!), b64(jwkPub.y!)]).toString("base64url");
  return { VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: jwkPriv.d! };
}

// Chromium déjà installé sur la machine (session cloud), sinon celui de Playwright.
const executablePath = process.env.PLAYWRIGHT_CHROMIUM ?? undefined;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  use: {
    baseURL: "http://localhost:4173",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: executablePath ? { executablePath } : {},
  },
  projects: [
    { name: "ordinateur", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "téléphone", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
  ],
  webServer: [
    {
      // Base repartie de zéro à chaque lancement : la passkey du scénario S21 s'y inscrit avec le code de test.
      command: "rm -f relais/data/scenarios.sqlite* && node relais/server.mjs",
      url: "http://localhost:8788/sante",
      env: { ...clesVapid(), PORT: "8788", DB_PATH: "./relais/data/scenarios.sqlite", APP_ORIGIN: "http://localhost:4173", LIMITE_PAR_MINUTE: "100000", SERVICES_PUSH_EN_PLUS: "push.exemple.test", CODE_INSCRIPTION_TEST: "TEST-CODE-0001" },
      reuseExistingServer: !process.env.CI,
    },
    {
      command: "pnpm build && node e2e/serveur.mjs",
      url: "http://localhost:4173",
      env: { NEXT_PUBLIC_RELAIS_URL: "http://localhost:8788", NEXT_PUBLIC_ICE_SERVERS: '[{"urls":"stun:stun.example.org:3478"}]',
        NEXT_PUBLIC_UMAMI_SCRIPT: "http://localhost:4173/umami-test/script.js",
        NEXT_PUBLIC_UMAMI_SITE: "00000000-0000-4000-8000-000000000000",
        // Adresse de contact jetable : les liens « écrivez-nous » (base des médicaments) s'affichent.
        NEXT_PUBLIC_EDITEUR_CONTACT: "contact@example.org",
      },
      timeout: 240_000,
      reuseExistingServer: !process.env.CI,
    },
  ],
});
