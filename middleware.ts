import { NextResponse, type NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { databaseConfigured, getPrisma } from "@/lib/db";

export const config = {
  runtime: "nodejs",
  // Only user-facing pages whose data is private. API routes and /login keep
  // their existing handling.
  matcher: ["/", "/history", "/scans/:id"],
};

/**
 * Runs before page rendering so signed-out visitors get a real redirect and
 * users requesting someone else's report get a real 404 (rather than a
 * streamed client-side redirect). Page-level checks remain as a second layer.
 */
export async function middleware(request: NextRequest) {
  // Demo mode has no database and deliberately stays browsable without login.
  if (!databaseConfigured()) return NextResponse.next();

  let session: Awaited<ReturnType<typeof auth.api.getSession>> = null;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch (error) {
    console.error("DockerGuard middleware auth check failed:", error instanceof Error ? error.message : error);
  }
  if (!session) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const match = request.nextUrl.pathname.match(/^\/scans\/([^/]+)$/);
  if (match) {
    const id = decodeURIComponent(match[1]);
    // Sample reports are in-memory demo data, clearly labelled as such.
    if (!id.startsWith("demo-")) {
      let owned: { id: string } | null = null;
      try {
        owned = await getPrisma().scan.findFirst({
          where: { id, userId: session.user.id },
          select: { id: true },
        });
      } catch (error) {
        console.error("DockerGuard middleware report check failed:", error instanceof Error ? error.message : error);
        return new NextResponse(null, { status: 503, headers: { "Cache-Control": "no-store" } });
      }
      if (!owned) {
        // Same response for a foreign ID and a missing ID: no existence leak.
        return new NextResponse(null, { status: 404, headers: { "Cache-Control": "no-store" } });
      }
    }
  }

  return NextResponse.next();
}
