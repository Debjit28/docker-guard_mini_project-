"use client";

import { History, LayoutDashboard, ScanLine } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/scanner", label: "Scanner", icon: ScanLine },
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
      <aside className="hidden w-56 shrink-0 border-r border-slate-800 bg-ink-900 lg:flex lg:flex-col">
        <div className="flex h-14 items-center border-b border-slate-800 px-5">
          <Link href="/" className="text-base font-semibold tracking-tight text-slate-100">
            DockerGuard
          </Link>
        </div>

        <nav className="flex-1 px-3 py-4" aria-label="Main navigation">
          <ul className="space-y-0.5">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-sm border-l-2 px-3 py-2 text-sm transition ${
                      active
                        ? "border-accent bg-slate-800/60 text-slate-100"
                        : "border-transparent text-slate-400 hover:bg-slate-800/40 hover:text-slate-100"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>

      <header className="sticky top-0 z-30 border-b border-slate-800 bg-ink-950/95 backdrop-blur lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/" className="text-sm font-semibold text-slate-100">
            DockerGuard
          </Link>
          <nav className="flex items-center gap-1" aria-label="Main navigation">
            {navigation.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-sm p-2 ${
                    active ? "bg-slate-800 text-accent" : "text-slate-400 hover:text-slate-100"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
    </>
  );
}
