"use client";

import { useState } from "react";
import Image from "next/image";
import { CheckCircle2, Flame, Sparkles } from "lucide-react";

interface ComingSoonCoverProps {
  headline?: string;
  message?: string;
}

export function ComingSoonCover({ headline, message }: ComingSoonCoverProps) {
  const [firstName, setFirstName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [zone, setZone] = useState("NW");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ vipNumber: number; message: string } | null>(
    null
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!phone.trim() && !email.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: firstName,
          phone,
          email,
          preferred_zone: zone,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setResult({ vipNumber: data.vipNumber, message: data.message });
        setFirstName("");
        setPhone("");
        setEmail("");
      } else {
        setError(data.error || "Could not join waitlist. Please check your details.");
      }
    } catch {
      setError("Network error — please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#1F1D1B] px-4 py-12 text-[#F6F1E9]">
      <Image
        src="/images/hero-real-scale.jpg"
        alt="Nasim's Calgary"
        fill
        priority
        className="object-cover object-center opacity-25"
        sizes="100vw"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-[#2B3529]/85 via-[#1F1D1B]/85 to-[#1F1D1B]" />

      <div className="relative z-10 w-full max-w-xl text-center">
        {/* Animated Nasim's Wordmark with Warm Hearth Ember Aura & Subtle Gold Light Sweep */}
        <div className="relative mx-auto inline-flex items-center justify-center px-6 py-3">
          <div
            aria-hidden="true"
            className="nasims-ember-aura pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(201,150,59,0.42)_0%,rgba(200,90,50,0.22)_45%,transparent_72%)] blur-2xl"
          />
          <div className="nasims-wordmark-enter relative overflow-hidden rounded-2xl px-2 py-1">
            <Image
              src="/images/nasims-wordmark.png"
              alt="Nasim’s"
              width={230}
              height={70}
              priority
              className="relative z-10 h-14 w-auto object-contain drop-shadow-[0_6px_24px_rgba(201,150,59,0.28)] sm:h-16"
            />
            <span
              aria-hidden="true"
              className="nasims-gold-sweep pointer-events-none absolute inset-y-0 left-0 z-20 w-1/3 bg-gradient-to-r from-transparent via-[#E2B660]/35 to-transparent"
            />
          </div>
        </div>

        <div className="mt-5 inline-flex items-center gap-1.5 rounded-full border border-[#E2B660]/40 bg-[#2B3529]/80 px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-[#E2B660]">
          <Flame className="h-3.5 w-3.5 text-[#C85A32]" />
          Calgary’s Weekly Live-Fire High-Protein Drop
        </div>

        <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-[#F6F1E9] sm:text-5xl">
          {headline || "Launching Soon in Calgary."}
        </h1>

        <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[#F6F1E9]/85 sm:text-base">
          {message ||
            "We’re putting the finishing touches on our weekly high-protein menu and Saturday afternoon drop experience. Join the VIP Early-Access List to order 1 full hour before the public."}
        </p>

        {/* VIP Waitlist Capture Card */}
        <div className="mt-8 rounded-3xl border border-[#E2B660]/35 bg-[#2B3529]/95 p-6 text-left shadow-2xl backdrop-blur-md">
          {result ? (
            <div className="py-4 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#E2B660]" />
              <p className="mt-3 text-xs font-bold uppercase tracking-widest text-[#E2B660]">
                VIP Early Access Confirmed • #{result.vipNumber}
              </p>
              <h2 className="mt-1 text-xl font-bold">You’re on the Launch List!</h2>
              <p className="mt-2 text-sm text-[#F6F1E9]/80">{result.message}</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#E2B660]">
                <Sparkles className="h-4 w-4" />
                Get VIP Launch Access (1 Full Hour Early)
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="First Name"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3.5 py-3 text-sm text-[#F6F1E9] placeholder:text-[#F6F1E9]/45 outline-none focus:border-[#E2B660]"
                />
                <input
                  type="tel"
                  required
                  placeholder="Mobile (403) 555-0199"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3.5 py-3 text-sm text-[#F6F1E9] placeholder:text-[#F6F1E9]/45 outline-none focus:border-[#E2B660]"
                />
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  type="email"
                  required
                  placeholder="Email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3.5 py-3 text-sm text-[#F6F1E9] placeholder:text-[#F6F1E9]/45 outline-none focus:border-[#E2B660] sm:col-span-2"
                />
                <select
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  aria-label="Calgary Quadrant"
                  className="rounded-xl border border-[#F6F1E9]/15 bg-[#1F1D1B] px-3 py-3 text-sm text-[#F6F1E9] outline-none focus:border-[#E2B660]"
                >
                  <option value="NW">Calgary NW</option>
                  <option value="CENTRAL">Central</option>
                  <option value="SW">Calgary SW</option>
                  <option value="NE">Calgary NE</option>
                  <option value="SE">Calgary SE</option>
                </select>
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
                {submitting ? "Joining..." : "Notify Me When Nasim’s Launches"}
              </button>
            </form>
          )}
        </div>

        <p className="mt-6 text-xs text-[#F6F1E9]/60">
          Calgary, Alberta • Permitted Food Service •{" "}
          <a
            href="mailto:hello@nasims.ca"
            className="text-[#E2B660] underline underline-offset-4"
          >
            hello@nasims.ca
          </a>{" "}
          • Catering (15+):{" "}
          <a
            href="tel:+15874010456"
            className="text-[#E2B660] underline underline-offset-4"
          >
            587-401-0456
          </a>
        </p>
      </div>
    </main>
  );
}
