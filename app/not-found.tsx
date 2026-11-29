import { FileQuestion, Home } from "lucide-react";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="panel mx-auto max-w-xl p-8 text-center">
      <FileQuestion className="mx-auto h-10 w-10 text-cyan-400" />
      <h1 className="mt-4 text-xl font-semibold text-white">Report not found</h1>
      <p className="mt-2 text-sm text-slate-400">
        That scan ID does not exist, or the database is not configured.
      </p>
      <Link href="/" className="button-primary mx-auto mt-6">
        <Home className="h-4 w-4" />
        Back to dashboard
      </Link>
    </div>
  );
}
