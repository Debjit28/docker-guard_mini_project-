import type { Metadata } from "next";
import { Github, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { AuthControls } from "@/components/auth-controls";
import { Sidebar } from "@/components/sidebar";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "DockerGuard | Image Security Dashboard",
    template: "%s | DockerGuard",
  },
  description:
    "A beginner-friendly Docker image vulnerability dashboard powered by Trivy, Next.js, Prisma and Neon PostgreSQL.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <div className="flex min-h-screen">
          <Sidebar />
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="border-b border-slate-800/80 px-4 py-2 lg:hidden">
              <AuthControls />
            </div>
            <div className="hidden h-16 items-center justify-between border-b border-slate-800/80 px-8 lg:flex">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                Dashboard online
              </div>
              <div className="flex items-center gap-3 text-xs text-slate-500">
                <span>Trivy scanner · local execution</span>
                <span className="h-4 w-px bg-slate-800" />
                <AuthControls />
                <Link
                  href="/scanner"
                  className="inline-flex items-center gap-1 text-slate-400 hover:text-cyan-300"
                >
                  <Github className="h-4 w-4" />
                  Setup guide
                </Link>
              </div>
            </div>

            <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
              {children}
            </main>

            <footer className="border-t border-slate-800/80 px-6 py-4 text-center text-xs text-slate-600">
              <ShieldCheck className="mr-1 inline h-3.5 w-3.5" />
              DockerGuard · Sample data is always labelled DEMO
            </footer>
          </div>
        </div>
      </body>
    </html>
  );
}
