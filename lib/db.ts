import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    // Prisma's client engine talks to PostgreSQL through pg. This avoids shipping
    // a platform-specific Rust engine on NixOS and on Vercel. An empty string is
    // only possible in demo mode, where no queries are made.
    const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL ?? "" });
    globalForPrisma.prisma = new PrismaClient({
      adapter,
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }

  return globalForPrisma.prisma;
}

export function databaseConfigured(): boolean {
  const url = process.env.DATABASE_URL ?? "";
  if (!url.startsWith("postgresql://")) return false;
  if (url.includes("USER:PASSWORD@HOST")) return false;
  return true;
}

export function authConfigured(): boolean {
  const secret = process.env.BETTER_AUTH_SECRET ?? "";
  const url = process.env.BETTER_AUTH_URL ?? "";
  return secret.length >= 32 && !secret.startsWith("replace-with-") && url.startsWith("http");
}

export function scannerApiToken(): string {
  // SCAN_UPLOAD_TOKEN is accepted as a legacy alias for existing local setups.
  return process.env.SCANNER_API_TOKEN ?? process.env.SCAN_UPLOAD_TOKEN ?? "";
}

export function uploadTokenConfigured(): boolean {
  const token = scannerApiToken();
  if (token.length < 16) return false;
  if (token.startsWith("replace-with-")) return false;
  return true;
}
