# Local Compose runtime for the DockerGuard web application.
# Deliberately keeps devDependencies: the Compose stack runs `next dev` because
# the existing local-scan guard only activates in development mode.
FROM node:22-bookworm-slim

ENV NODE_ENV=development \
    NEXT_TELEMETRY_DISABLED=1

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
# Only runtime-writable directories need to be owned by the unprivileged user.
RUN npm run db:generate \
 && mkdir -p /app/.next /app/node_modules/.cache \
 && chown -R node:node /app/.next /app/node_modules/.cache

USER node
EXPOSE 3000

ENTRYPOINT ["sh", "/app/scripts/docker-entrypoint.sh"]
