# Slotzi RGS: the round server, operator API, back office and game clients in one image.
#
#   docker build -t slotzi-rgs .
#   docker run -p 8080:8080 -e DATABASE_URL=postgres://… -e ADMIN_PASSWORD=… slotzi-rgs
#
# The certified maths (games/<id>/build: books + lookup tables with their sha256)
# are release artefacts, never regenerated here: they are copied from the build
# context, and the server refuses any lookup table that does not match its hash.

FROM node:24-slim AS build
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages ./packages
COPY apps ./apps
COPY games ./games
COPY tools ./tools
# the operator SDK and API docs are packed into the site by the build
COPY sdk ./sdk
COPY docs ./docs
RUN npm ci
# production front end: games never fall back to the in-browser platform
ENV VITE_RGS_ONLY=1 VITE_CONFIG_NATIVE_IGNORE_WARNING=true
RUN bash tools/platform/build.sh
# the slots' maths (lookup tables and books, from each game's spec): not kept in git, so built here. The seeds are fixed,
# so every build gives the same tables (the PAR sheets match). About 90 seconds.
RUN for d in games/*/; do if [ -f "$d/spec.ts" ]; then npx tsx packages/math/src/cli/build.ts "$d" || exit 1; fi; done
# every game's books unpacked now, so a new deploy never makes a player's first spin wait for it
RUN npx tsx tools/platform/unpack-books.ts games /app/books-cache

FROM node:24-slim
WORKDIR /app
ENV NODE_ENV=production PORT=8080 DATA_DIR=/data WEB_DIR=/app/apps/web/dist GAMES_DIR=/app/games MOCK_OPERATOR=off BOOKS_CACHE=/app/books-cache
COPY --from=build /app/package.json /app/package-lock.json /app/tsconfig.base.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/packages ./packages
COPY --from=build /app/apps/server ./apps/server
COPY --from=build /app/apps/web/dist ./apps/web/dist
COPY --from=build /app/apps/web/public/catalogue.json ./apps/web/public/catalogue.json
COPY --from=build /app/games ./games
COPY --from=build --chown=node:node /app/books-cache ./books-cache
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD node -e "fetch('http://localhost:'+process.env.PORT+'/api/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["npx", "tsx", "apps/server/src/main.ts"]
