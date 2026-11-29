import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
      <div>
        <p className="text-sm font-medium text-slate-200">Loading DockerGuard...</p>
        <p className="mt-1 text-xs text-slate-500">Reading saved scan reports.</p>
      </div>
    </div>
  );
}
