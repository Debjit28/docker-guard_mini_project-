export function DemoBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="mb-6 border-l-2 border-amber-500/70 bg-amber-500/5 px-4 py-3 text-sm text-slate-300"
    >
      <p className="font-medium text-amber-200">Demo data — not a real scan</p>
      <p className="mt-0.5 text-xs text-slate-400">{message}</p>
    </div>
  );
}

export function InfoBanner({ message }: { message: string }) {
  return (
    <div
      role="status"
      className="mb-6 border-l-2 border-slate-600 bg-slate-800/30 px-4 py-3 text-sm text-slate-300"
    >
      {message}
    </div>
  );
}
