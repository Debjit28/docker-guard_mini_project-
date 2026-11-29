import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { authConfigured, databaseConfigured } from "@/lib/db";

export type AuthSession = Awaited<ReturnType<typeof auth.api.getSession>>;

export async function getSession(): Promise<AuthSession> {
  if (!databaseConfigured() || !authConfigured()) return null;

  try {
    return await auth.api.getSession({ headers: await headers() });
  } catch (error) {
    console.error("DockerGuard auth session check failed:", error instanceof Error ? error.message : error);
    return null;
  }
}

export async function requireSession(): Promise<AuthSession> {
  if (!databaseConfigured()) return null;

  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}
