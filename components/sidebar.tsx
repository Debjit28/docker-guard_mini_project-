"use client";

import { History, LayoutDashboard, ScanLine, ShieldCheck, TerminalSquare } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/scanner", label: "Image Scanner", icon: ScanLine },
  { href: "/history", label: "Scan History", icon: History },
];

export function Sidebar() {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === "/history") return pathname === "/history" || pathname.startsWith("/scans/");
    return pathname === href;
  };

  return (
    <>
      <aside className="hidden w-72 shrink-0 border-r border-slate-800/80 bg-ink-900/70 lg:flex lg:flex-col">
        <div className="flex h-20 items-center gap-3 border-b border-slate-800/80 px-6">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-300">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-base font-semibold tracking-tight text-white">DockerGuard</p>
            <p className="text-xs text-slate-500">Image security dashboard</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-4 py-6" aria-label="Main navigation">
          {navigation.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-cyan-500/10 text-cyan-300 ring-1 ring-inset ring-cyan-500/30"
                    : "text-slate-400 hover:bg-slate-800/60 hover:text-white"
                }`}
              >
                <Icon className="h-5 w-5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="m-4 rounded-xl border border-slate-800 bg-ink-950/70 p-4">
          <div className="mb-2 flex items-center gap-2 text-sm font-medium text-slate-200">
            <TerminalSquare className="h-4 w-4 text-cyan-400" />
            Local scanner
          </div>
          <p className="text-xs leading-relaxed text-slate-500">
            Trivy runs on your machine, not on Vercel. Uploads use a secret bearer token.
          </p>
          <Link
            href="/scanner"
            className="mt-3 inline-block text-xs font-semibold text-cyan-400 hover:text-cyan-300"
          >
            View setup steps →
          </Link>
        </div>

        <div className="border-t border-slate-800/80 px-6 py-4 text-xs text-slate-500">
          DockerGuard · v1.0.0
        </div>
      </aside>

      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-ink-950/95 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-cyan-400" />
            <span className="font-semibold text-white">DockerGuard</span>
          </Link>
          <div className="flex gap-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  aria-current={isActive(item.href) ? "page" : undefined}
                  className={`rounded-lg p-2 ${
                    isActive(item.href)
                      ? "bg-cyan-500/15 text-cyan-300"
                      : "text-slate-400 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </Link>
              );
            })}
          </div>
        </div>
      </header>
    </>
  );
}
