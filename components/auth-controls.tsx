"use client";

import { LogOut, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "@/lib/auth-client";

export function AuthControls() {
  const router = useRouter();
  const { data, isPending } = useSession();

  if (isPending) {
    return <span className="text-xs text-slate-500">Checking session...</span>;
  }

  if (!data) {
    return (
      <Link href="/login" className="button-secondary py-1.5 text-xs">
        <UserRound className="h-3.5 w-3.5" />
        Sign in
      </Link>
    );
  }

  async function handleSignOut() {
    await signOut();
    router.refresh();
  }

  return (
    <div className="flex items-center gap-2">
      <span className="max-w-[180px] truncate text-xs text-slate-400" title={data?.user.email ?? ""}>
        {data?.user.email}
      </span>
      <button type="button" onClick={() => void handleSignOut()} className="button-secondary py-1.5 text-xs">
        <LogOut className="h-3.5 w-3.5" />
        Sign out
      </button>
    </div>
  );
}
