import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl border-l-2 border-slate-700 px-4 py-8">
      <h1 className="text-xl font-semibold text-slate-100">Report not found</h1>
      <p className="mt-2 text-sm text-slate-400">
        That scan ID does not exist, or the database is not configured.
      </p>
      <Link href="/" className="button-primary mt-6 inline-flex">
        Back to dashboard
      </Link>
    </div>
  );
}
