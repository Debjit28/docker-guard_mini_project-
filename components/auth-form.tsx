"use client";

import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { signIn, signUp } from "@/lib/auth-client";

type Mode = "signin" | "signup";

interface AuthFormProps {
  databaseReady: boolean;
  authReady: boolean;
}

export function AuthForm({ databaseReady, authReady }: AuthFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const ready = databaseReady && authReady;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!ready) {
      setError("Configure DATABASE_URL, BETTER_AUTH_SECRET and BETTER_AUTH_URL in .env first.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    setLoading(true);
    try {
      const result =
        mode === "signup"
          ? await signUp.email({ name, email, password })
          : await signIn.email({ email, password });

      if (result.error) {
        setError(result.error.message ?? "Authentication failed.");
        return;
      }

      setSuccess(mode === "signup" ? "Account created. Redirecting..." : "Signed in. Redirecting...");
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="panel mx-auto w-full max-w-md overflow-hidden">
      <div className="panel-header">
        <div>
          <h1 className="text-sm font-semibold text-slate-100">
            {mode === "signup" ? "Create account" : "Sign in"}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">DockerGuard access</p>
        </div>
      </div>

      <div className="p-5">
        {!ready && (
          <div className="mb-4 border-l-2 border-amber-500/70 bg-amber-500/5 px-3 py-2 text-xs text-slate-400">
            Authentication is not configured. Configure the database and auth variables to enable
            sign-in.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === "signup" && (
            <div>
              <label htmlFor="name" className="mb-1.5 block text-sm text-slate-300">
                Name
              </label>
              <input
                id="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                autoComplete="name"
                className="input-field"
                required
              />
            </div>
          )}

          <div>
            <label htmlFor="email" className="mb-1.5 block text-sm text-slate-300">
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="email"
              className="input-field"
              required
            />
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block text-sm text-slate-300">
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              minLength={8}
              className="input-field"
              required
            />
          </div>

          {error && (
            <p role="alert" className="border-l-2 border-rose-500/60 pl-3 text-sm text-rose-200">
              {error}
            </p>
          )}
          {success && (
            <p role="status" className="border-l-2 border-emerald-500/60 pl-3 text-sm text-emerald-200">
              {success}
            </p>
          )}

          <button type="submit" disabled={loading || !ready} className="button-primary w-full">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === "signup" ? "Create account" : "Sign in"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError("");
            setSuccess("");
          }}
          className="mt-4 w-full text-center text-xs font-medium text-accent hover:text-accent-hover"
        >
          {mode === "signin" ? "Need an account? Create one" : "Already have an account? Sign in"}
        </button>

        <Link href="/" className="mt-4 block text-center text-xs text-slate-500 hover:text-slate-300">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
