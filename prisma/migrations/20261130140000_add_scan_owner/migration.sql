-- Associate real scans with the authenticated user who created them.
-- The column stays nullable so pre-existing unowned scans are preserved as
-- legacy/service records; they are excluded from all user-scoped queries.
-- No ownership is guessed or backfilled here.
ALTER TABLE "Scan" ADD COLUMN "userId" TEXT;

ALTER TABLE "Scan"
  ADD CONSTRAINT "Scan_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "user"("id")
  ON DELETE CASCADE ON UPDATE CASCADE;

-- Supports the dashboard/history queries, which filter by owner and order by
-- scannedAt. The leading column also serves user-only lookups.
CREATE INDEX "Scan_userId_scannedAt_idx" ON "Scan"("userId", "scannedAt" DESC);
