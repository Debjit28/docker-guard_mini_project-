export default function Loading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center text-center">
      <p className="text-sm text-slate-300">Loading reports…</p>
      <p className="mt-1 text-xs text-slate-500">Reading saved scan data.</p>
    </div>
  );
}
