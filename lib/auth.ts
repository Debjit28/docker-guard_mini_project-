import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { getPrisma } from "@/lib/db";

const buildOnlySecret =
  process.env.NEXT_PHASE === "phase-production-build"
    ? "dockerguard-build-only-secret-not-for-runtime-1234567890"
    : undefined;

const origins = [
  process.env.BETTER_AUTH_URL,
  process.env.NEXT_PUBLIC_APP_URL,
  "http://localhost:3000",
].filter((value): value is string => Boolean(value));

export const auth = betterAuth({
  appName: "DockerGuard",
  baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
  secret: process.env.BETTER_AUTH_SECRET ?? buildOnlySecret,
  database: prismaAdapter(getPrisma(), { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
  },
  trustedOrigins: [...new Set(origins)],
});
