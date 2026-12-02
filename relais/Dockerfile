FROM node:26.13.1-alpine
WORKDIR /app
RUN npm install -g pnpm@12.23.0
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile --prod
COPY server.mjs compteurs.mjs admin.mjs ./
ENV NODE_ENV=production PORT=8787 DB_PATH=/data/relais.sqlite
# Le serveur tourne en utilisateur « node » : il doit pouvoir écrire sa base dans /data.
RUN mkdir -p /data && chown node:node /data
VOLUME /data
EXPOSE 8787
USER node
CMD ["node", "--no-warnings", "server.mjs"]
