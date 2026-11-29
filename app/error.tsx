"use client";

import { AlertOctagon, RotateCcw } from "lucide-react";
import { useEffect } from "react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("DockerGuard page error:", error.message);
  }, [error]);

  return (
    <div className="panel mx-auto max-w-xl p-8 text-center">
      <AlertOctagon className="mx-auto h-10 w-10 text-rose-400" />
      <h1 className="mt-4 text-xl font-semibold text-white">Something went wrong</h1>
      <p className="mt-2 text-sm text-slate-400">
        The page could not be rendered. Check the terminal output, then try again.
      </p>
      <button type="button" onClick={reset} className="button-primary mx-auto mt-6">
        <RotateCcw className="h-4 w-4" />
        Try again
      </button>
    </div>
  );
}
