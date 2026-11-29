import { AlertTriangle, Info } from "lucide-react";

export function DemoBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-200"
    >
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
      <div>
        <p className="font-semibold">Demo data — not a real scan</p>
        <p className="mt-0.5 text-amber-200/80">{message}</p>
      </div>
    </div>
  );
}

export function InfoBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="mb-6 flex items-start gap-3 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-100"
    >
      <Info className="mt-0.5 h-5 w-5 shrink-0" />
      <p>{message}</p>
    </div>
  );
}
