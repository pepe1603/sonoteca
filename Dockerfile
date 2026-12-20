FROM node:24-bookworm-slim AS build
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++
WORKDIR /app
COPY package.json package-lock.json nuxt.config.ts ./
RUN npm ci
COPY . .
RUN npm run build \
  && npx esbuild docker/migrate.mjs --bundle --platform=node --format=esm --external:better-sqlite3 --outfile=.output/server/migrate.mjs \
  && cp docker/reset-password.mjs .output/server/reset-password.mjs

FROM node:24-bookworm-slim
ENV NODE_ENV=production MUSIC_PLAYER_DB=/data/music-player.db ARTWORK_DIR=/data/artwork LIBRARY_ROOTS=/music
WORKDIR /app
COPY --from=build /app/.output ./.output
COPY server/database/migrations ./migrations
RUN mkdir /data /music && chown node:node /data /music
USER node
EXPOSE 3000
CMD ["sh", "-c", "node .output/server/migrate.mjs && exec node .output/server/index.mjs"]
