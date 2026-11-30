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
RUN npm run db:generate && chown -R node:node /app

USER node
EXPOSE 3000

ENTRYPOINT ["sh", "/app/scripts/docker-entrypoint.sh"]
