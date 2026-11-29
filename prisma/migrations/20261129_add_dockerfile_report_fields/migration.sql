-- Optional metadata for Dockerfile-originated scans.
ALTER TABLE "Scan" ADD COLUMN "projectName" TEXT;
ALTER TABLE "Scan" ADD COLUMN "configFindings" JSONB;
