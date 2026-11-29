import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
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

export function uploadTokenConfigured(): boolean {
  const token = process.env.SCAN_UPLOAD_TOKEN ?? "";
  if (token.length < 16) return false;
  if (token.startsWith("replace-with-")) return false;
  return true;
}
