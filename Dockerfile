# Doxa Empire · production image (Next.js + PostgreSQL, Contabo)
FROM node:22-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

FROM node:22-slim AS prod-deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

FROM node:22-slim AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-slim AS run
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0 UPLOAD_DIR=/data/uploads
RUN groupadd -g 1001 doxa && useradd -u 1001 -g doxa -m doxa && mkdir -p /data/uploads && chown -R doxa:doxa /data
COPY --from=build --chown=doxa:doxa /app/.next/standalone ./
COPY --from=prod-deps --chown=doxa:doxa /app/node_modules ./node_modules
COPY --from=build --chown=doxa:doxa /app/.next/static ./.next/static
COPY --from=build --chown=doxa:doxa /app/public ./public
COPY --from=build --chown=doxa:doxa /app/db ./db
COPY --from=build --chown=doxa:doxa /app/scripts ./scripts
USER doxa
EXPOSE 3000
# Updates the database (safe to run every start), adds the first admin and the
# starting products only if missing, then starts the site.
CMD ["sh", "-c", "node scripts/migrate.mjs && node scripts/seed.mjs && exec node server.js"]
