"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "@/lib/auth-client";

export function AuthControls() {
  const router = useRouter();
  const { data, isPending } = useSession();

  if (isPending) {
    return <span className="text-xs text-slate-500">Checking session…</span>;
  }

  if (!data) {
    return (
      <Link href="/login" className="text-xs font-medium text-slate-300 hover:text-white">
        Sign in
      </Link>
    );
  }

  async function handleSignOut() {
    await signOut();
    router.refresh();
  }

  return (
    <div className="flex items-center gap-3">
      <span className="max-w-[180px] truncate text-xs text-slate-500" title={data?.user.email ?? ""}>
        {data?.user.email}
      </span>
      <button
        type="button"
        onClick={() => void handleSignOut()}
        className="text-xs font-medium text-slate-400 hover:text-white"
      >
        Sign out
      </button>
    </div>
  );
}
