import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  description: string;
  children?: ReactNode;
}

export function PageHeader({ eyebrow, title, description, children }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-slate-800 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <span className="sr-only">{eyebrow}</span>
        <h1 className="text-xl font-semibold tracking-tight text-slate-100 sm:text-2xl">{title}</h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">{description}</p>
      </div>
      {children}
    </div>
  );
}
