#!/bin/sh
# Startup for the local Compose web service. No destructive DB commands here.
set -eu

fail() {
  echo "DockerGuard web configuration error: $1" >&2
  exit 1
}

case "${BETTER_AUTH_SECRET:-}" in
  "" | replace-with-*) fail "set BETTER_AUTH_SECRET to a random 32+ character value in .env" ;;
esac
[ "${#BETTER_AUTH_SECRET}" -ge 32 ] || fail "BETTER_AUTH_SECRET must be at least 32 characters"

# SCAN_UPLOAD_TOKEN remains a supported legacy alias for existing local setups.
if [ -z "${SCANNER_API_TOKEN:-}" ] && [ -z "${SCAN_UPLOAD_TOKEN:-}" ]; then
  fail "set SCANNER_API_TOKEN (or the legacy SCAN_UPLOAD_TOKEN) in .env"
fi
UPLOAD_TOKEN="${SCANNER_API_TOKEN:-${SCAN_UPLOAD_TOKEN:-}}"
case "$UPLOAD_TOKEN" in
  replace-with-*) fail "replace the placeholder SCANNER_API_TOKEN in .env" ;;
esac
[ "${#UPLOAD_TOKEN}" -ge 16 ] || fail "the scanner upload token must be at least 16 characters"

case "${DOCKERGUARD_SCANNER_TOKEN:-}" in
  "" | replace-with-*) fail "set SCANNER_SERVICE_TOKEN in .env (shared web/scanner token)" ;;
esac
[ "${#DOCKERGUARD_SCANNER_TOKEN}" -ge 16 ] || fail "SCANNER_SERVICE_TOKEN must be at least 16 characters"

# DATABASE_URL and DIRECT_URL are injected by Compose as postgresql:// service
# URLs. Prisma Migrate is production-safe: it applies pending migrations only.
echo "Applying Prisma migrations..."
node scripts/prisma.mjs migrate deploy

echo "Starting DockerGuard web on http://localhost:3000"
# No explicit --hostname: Next derives request.nextUrl.hostname from the
# browser's Host header, which the local-scan guard checks for loopback hosts.
exec npm run dev
