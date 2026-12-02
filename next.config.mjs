/** @type {import("next").NextConfig} */
const nextConfig = {
  // Site 100 % statique : aucune donnée ne passe par le serveur qui héberge l'app.
  output: "export",
  images: { unoptimized: true },
  reactStrictMode: true,
  // La date de construction sert de numéro de version, affiché dans Réglages.
  env: { NEXT_PUBLIC_VERSION: new Date().toISOString() },
};

export default nextConfig;
