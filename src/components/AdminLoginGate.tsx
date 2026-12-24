"use client";

import { useState } from "react";
import Image from "next/image";
import { Lock, ShieldCheck } from "lucide-react";

export function AdminLoginGate() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials.");
      } else {
        window.location.reload();
      }
    } catch {
      setError("Network error while signing in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#1F1D1B] px-4 text-[#F6F1E9]">
      <div className="w-full max-w-md rounded-3xl border border-[#F6F1E9]/10 bg-[#2B3529] p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <Image
            src="/images/nasims-wordmark.png"
            alt="Nasim’s"
            width={130}
            height={40}
            className="h-8 w-auto"
          />
          <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#1F1D1B]/70 px-3 py-1 text-xs font-semibold text-[#E2B660]">
            <Lock className="h-3.5 w-3.5" />
            Protected Operator Portal
          </div>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight">
            Sign In to Nasim’s Ops
          </h1>
          <p className="mt-1 text-xs text-[#F6F1E9]/70">
            Authorized kitchen & operations credentials required.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="text-xs font-semibold text-[#F6F1E9]/85">
              Operator Email
            </label>
            <input
              type="email"
              required
              autoComplete="username"
              placeholder="operator@nasims.ca"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-4 py-3 text-sm text-[#F6F1E9] placeholder:text-[#F6F1E9]/35 outline-none focus:border-[#E2B660]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#F6F1E9]/85">
              Password
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="••••••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-4 py-3 text-sm text-[#F6F1E9] placeholder:text-[#F6F1E9]/35 outline-none focus:border-[#E2B660]"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#C85A32] bg-[#C85A32]/15 px-3.5 py-2.5 text-xs font-semibold text-[#F6F1E9]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-[#C85A32] py-3.5 text-sm font-bold text-[#F6F1E9] shadow-lg transition hover:bg-[#A94724] disabled:opacity-60"
          >
            {submitting ? "Verifying..." : "Sign In"}
          </button>
        </form>

        <p className="mt-6 flex items-center justify-center gap-1.5 text-center text-[11px] text-[#F6F1E9]/55">
          <ShieldCheck className="h-3.5 w-3.5 text-[#E2B660]" />
          Signed HttpOnly session • All /api/admin endpoints locked
        </p>
      </div>
    </div>
  );
}
