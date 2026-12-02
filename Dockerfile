# App statique : construite puis servie par nginx. Aucune donnée ne passe par ce serveur.
FROM node:26.13.1-alpine AS build
WORKDIR /app
RUN npm install -g pnpm@12.23.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG NEXT_PUBLIC_RELAIS_URL
# Adresse publique du site (canonique, plan du site) ; vide : https://memedoc.fr.
ARG NEXT_PUBLIC_SITE_URL=""
ARG NEXT_PUBLIC_ICE_SERVERS="[]"
# Mentions légales de cette installation (qui la publie, qui l'héberge).
ARG NEXT_PUBLIC_EDITEUR_NOM=""
ARG NEXT_PUBLIC_EDITEUR_ADRESSE=""
ARG NEXT_PUBLIC_EDITEUR_CONTACT=""
ARG NEXT_PUBLIC_EDITEUR_SIRET=""
ARG NEXT_PUBLIC_EDITEUR_DIRECTEUR=""
ARG NEXT_PUBLIC_EDITEUR_DIRECTEUR_URL=""
ARG NEXT_PUBLIC_HEBERGEUR=""
# Mesure d'audience des pages publiques (Umami) ; vides, aucune mesure.
ARG NEXT_PUBLIC_UMAMI_SCRIPT=""
ARG NEXT_PUBLIC_UMAMI_SITE=""
ENV NEXT_PUBLIC_RELAIS_URL=$NEXT_PUBLIC_RELAIS_URL NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_ICE_SERVERS=$NEXT_PUBLIC_ICE_SERVERS \
    NEXT_PUBLIC_EDITEUR_NOM=$NEXT_PUBLIC_EDITEUR_NOM NEXT_PUBLIC_EDITEUR_ADRESSE=$NEXT_PUBLIC_EDITEUR_ADRESSE \
    NEXT_PUBLIC_EDITEUR_CONTACT=$NEXT_PUBLIC_EDITEUR_CONTACT NEXT_PUBLIC_EDITEUR_SIRET=$NEXT_PUBLIC_EDITEUR_SIRET \
    NEXT_PUBLIC_EDITEUR_DIRECTEUR=$NEXT_PUBLIC_EDITEUR_DIRECTEUR NEXT_PUBLIC_EDITEUR_DIRECTEUR_URL=$NEXT_PUBLIC_EDITEUR_DIRECTEUR_URL NEXT_PUBLIC_HEBERGEUR=$NEXT_PUBLIC_HEBERGEUR \
    NEXT_PUBLIC_UMAMI_SCRIPT=$NEXT_PUBLIC_UMAMI_SCRIPT NEXT_PUBLIC_UMAMI_SITE=$NEXT_PUBLIC_UMAMI_SITE
# Base des médicaments du jour, téléchargée à chaque construction. Si la BDPM ne répond pas,
# la base présente dans le dépôt sert.
RUN node scripts/bdpm.ts
RUN pnpm test && pnpm build
# En-têtes de sécurité (HSTS, CSP) avec les adresses du relais et d'Umami de cette construction.
RUN node scripts/en-tetes.mjs > en-tetes.conf

FROM nginx:1.30.8-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/en-tetes.conf /etc/nginx/snippets/en-tetes.conf
COPY --from=build /app/out /usr/share/nginx/html
