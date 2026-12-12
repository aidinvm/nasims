"use client";

import { useCallback, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDownRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  Flame,
  MapPin,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import { DropConfig, MenuCategory, MenuItem, PickupSlot } from "@/lib/types";
import { CountdownPill } from "./CountdownPill";
import { ItemModifierModal } from "./ItemModifierModal";
import { CartEntry, CheckoutDrawer } from "./CheckoutDrawer";

interface LandingClientProps {
  initialDrop: DropConfig;
  initialMenu: MenuItem[];
  initialSlots: PickupSlot[];
  initialWaitlistCount: number;
}

export function LandingClient({
  initialDrop,
  initialMenu,
  initialSlots,
  initialWaitlistCount,
}: LandingClientProps) {
  const [drop, setDrop] = useState<DropConfig>(initialDrop);
  const [menu, setMenu] = useState<MenuItem[]>(initialMenu);
  const [slots, setSlots] = useState<PickupSlot[]>(initialSlots);
  const [waitlistCount, setWaitlistCount] = useState<number>(initialWaitlistCount);

  // Subtle preview mode override so the owner can test both WAITLIST and LIVE views
  const [previewOverride, setPreviewOverride] = useState<"AUTO" | "LIVE" | "WAITLIST">("AUTO");
  const effectiveStatus =
    previewOverride === "AUTO" ? drop.status : previewOverride;
  const isLive = effectiveStatus === "LIVE";

  const [categoryFilter, setCategoryFilter] = useState<"ALL" | MenuCategory>("ALL");
  const [activeModalItem, setActiveModalItem] = useState<MenuItem | null>(null);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Waitlist form state
  const [wlPhone, setWlPhone] = useState("");
  const [wlEmail, setWlEmail] = useState("");
  const [wlZone, setWlZone] = useState("NW");
  const [wlSubmitting, setWlSubmitting] = useState(false);
  const [wlSuccess, setWlSuccess] = useState<string | null>(null);

  const refreshLiveDrop = useCallback(async () => {
    try {
      const res = await fetch("/api/drop", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setDrop(data.drop);
      setMenu(data.menu);
      setSlots(data.slots);
      setWaitlistCount(data.waitlistCount);
    } catch {
      // ignore transient refresh failure
    }
  }, []);

  const remainingMainBoxes = useMemo(
    () =>
      menu
        .filter((m) => m.category === "MAIN_BOX")
        .reduce((sum, m) => sum + Math.max(0, m.initial_cap - m.sold_qty), 0),
    [menu]
  );

  const totalMainCapacity = useMemo(
    () =>
      menu
        .filter((m) => m.category === "MAIN_BOX")
        .reduce((sum, m) => sum + m.initial_cap, 0),
    [menu]
  );

  const claimedPct =
    totalMainCapacity > 0
      ? Math.round(((totalMainCapacity - remainingMainBoxes) / totalMainCapacity) * 100)
      : 0;

  const filteredMenu = useMemo(() => {
    if (categoryFilter === "ALL") return menu;
    return menu.filter((m) => m.category === categoryFilter);
  }, [menu, categoryFilter]);

  const cartItemCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const cartTotalProtein = cart.reduce(
    (sum, c) => sum + c.item.protein_grams * c.quantity,
    0
  );

  function addItemToCart(
    item: MenuItem,
    modifiers: Record<string, string>,
    upsell?: MenuItem
  ) {
    setCart((prev) => {
      const next = [...prev];
      const pushOrInc = (target: MenuItem, mods: Record<string, string>) => {
        const key = `${target.sku}::${JSON.stringify(mods)}`;
        const existing = next.find((e) => e.key === key);
        if (existing) {
          existing.quantity += 1;
        } else {
          next.push({
            key,
            item: target,
            quantity: 1,
            selected_modifiers: mods,
          });
        }
      };
      pushOrInc(item, modifiers);
      if (upsell) {
        pushOrInc(upsell, {});
      }
      return next;
    });
    setDrawerOpen(true);
  }

  function updateCartQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  }

  async function handleWaitlistSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!wlPhone.trim() && !wlEmail.trim()) return;
    setWlSubmitting(true);
    setWlSuccess(null);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          phone: wlPhone,
          email: wlEmail,
          preferred_zone: wlZone,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setWlSuccess(data.message);
        setWaitlistCount(data.totalWaitlist);
        setWlPhone("");
        setWlEmail("");
      }
    } finally {
      setWlSubmitting(false);
    }
  }

  const upsellForActiveModal = activeModalItem?.recommended_upsell_sku
    ? menu.find((m) => m.sku === activeModalItem.recommended_upsell_sku)
    : undefined;

  return (
    <div className="min-h-screen bg-[#3D4A3A] text-[#F5EFE6]">
      {/* STICKY GLASSMORPHIC TOP BAR (64px) */}
      <header className="sticky top-0 z-40 h-16 border-b border-[#F5EFE6]/10 bg-[#3D4A3A]/85 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5" aria-label="Nasim's Home">
            <Image
              src="/images/nasims-wordmark.png"
              alt="Nasim’s"
              width={132}
              height={40}
              priority
              className="h-8 w-auto object-contain sm:h-9"
            />
          </Link>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* Live Drop Status Pill */}
            <div className="hidden items-center gap-2 rounded-full border border-[#F5EFE6]/15 bg-[#242220]/70 px-3.5 py-1.5 sm:flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  isLive
                    ? "animate-pulse bg-[#C9963B]"
                    : "bg-[#C85A32]"
                }`}
              />
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#F5EFE6]">
                {isLive
                  ? `DROP LIVE • ${remainingMainBoxes} BOXES LEFT`
                  : "NEXT DROP: THU 12:00 PM MST"}
              </span>
            </div>

            {/* Cart Trigger */}
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="relative flex items-center gap-2 rounded-full bg-[#C85A32] px-3.5 py-2 text-xs font-semibold text-[#F5EFE6] shadow-md transition hover:bg-[#A94724] sm:px-4"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">Box</span>
              {cartItemCount > 0 ? (
                <span className="rounded-full bg-[#242220] px-2 py-0.5 font-mono text-[11px] font-bold text-[#C9963B]">
                  {cartItemCount} • {cartTotalProtein}g
                </span>
              ) : (
                <span className="font-mono text-[11px] opacity-85">0</span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* SECTION 1: FULL-BLEED HERO & LIVE DROP STATE BANNER */}
      <section className="relative flex min-h-[88svh] items-end overflow-hidden bg-[#242220] pb-12 pt-16 sm:items-center sm:pb-16">
        <Image
          src="/images/hero-feast.jpg"
          alt="Nasim's live-fire AAA Alberta sirloin, sourdough square pan pie, and saffron tahdig kabab bowl"
          fill
          priority
          className="object-cover object-center opacity-75"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#242220] via-[#242220]/65 to-[#3D4A3A]/45" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#242220]/90 via-[#242220]/45 to-transparent" />

        <div className="relative z-10 mx-auto w-full max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl space-y-6">
            {/* Eyebrow */}
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9963B]/40 bg-[#242220]/70 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#C9963B] backdrop-blur-sm">
                <Flame className="h-3.5 w-3.5 text-[#C85A32]" />
                CALGARY WEEKEND DROP • LIMITED BATCH
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F5EFE6]/15 bg-[#3D4A3A]/80 px-3 py-1 font-mono text-[11px] text-[#F5EFE6] sm:hidden">
                {isLive
                  ? `LIVE • ${remainingMainBoxes} LEFT`
                  : "THU 12:00 PM MST"}
              </span>
            </div>

            {/* Fraunces Headline */}
            <h1 className="font-serif text-4xl font-bold leading-[1.05] tracking-[-0.02em] text-[#F5EFE6] sm:text-6xl">
              Live-Fire Protein.
              <br />
              <span className="text-[#C9963B]">Hearth-Baked Craft.</span>
            </h1>

            {/* Work Sans Subheadline */}
            <p className="max-w-xl text-base leading-relaxed text-[#F5EFE6]/85 sm:text-lg">
              Generous 2-person shareable boxes engineered for{" "}
              <strong className="font-semibold text-[#F5EFE6]">
                95g–115g of clean protein
              </strong>
              . Pre-order Thursday at noon. Pick up hot Saturday evening in Calgary.
            </p>

            {/* Countdown */}
            <div>
              <CountdownPill
                targetIso={isLive ? drop.drop_closes_at : drop.drop_opens_at}
                labelPrefix={
                  isLive
                    ? "DROP CLOSES FRI 8:00 PM MST"
                    : "NEXT DROP OPENS THU 12:00 PM MST"
                }
              />
            </div>

            {/* Dynamic Primary CTA */}
            {isLive ? (
              <div className="space-y-4 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href="#menu"
                    className="inline-flex items-center gap-2 rounded-2xl bg-[#C85A32] px-7 py-4 text-base font-semibold text-[#F5EFE6] shadow-xl shadow-[#C85A32]/25 transition hover:bg-[#A94724]"
                  >
                    Claim Your Saturday Box
                    <ArrowDownRight className="h-5 w-5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="inline-flex items-center gap-2 rounded-2xl border border-[#F5EFE6]/25 bg-[#242220]/60 px-5 py-4 font-mono text-xs font-bold uppercase tracking-wider text-[#F5EFE6] backdrop-blur-sm transition hover:bg-[#242220]/90"
                  >
                    View Saturday Slots
                    <ChevronRight className="h-4 w-4 text-[#C9963B]" />
                  </button>
                </div>

                {/* Live Batch Capacity Meter */}
                <div className="max-w-md rounded-2xl border border-[#F5EFE6]/15 bg-[#242220]/70 p-3.5 backdrop-blur-md">
                  <div className="flex items-center justify-between font-mono text-[11px]">
                    <span className="uppercase tracking-wider text-[#F5EFE6]/80">
                      {drop.title}
                    </span>
                    <span className="font-bold text-[#C9963B]">
                      {remainingMainBoxes} of {totalMainCapacity} boxes left
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#3D4A3A]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#C9963B] to-[#C85A32]"
                      style={{ width: `${claimedPct}%` }}
                    />
                  </div>
                </div>
              </div>
            ) : (
              /* WAITLIST MODE INLINE CAPTURE */
              <form
                onSubmit={handleWaitlistSubmit}
                className="max-w-xl rounded-2xl border border-[#F5EFE6]/15 bg-[#242220]/80 p-4 backdrop-blur-md"
              >
                <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#C9963B]">
                  Get the 12:00 PM Thursday SMS & One-Tap Drop Link ({waitlistCount} Calgarians waiting)
                </p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  <input
                    type="tel"
                    placeholder="Mobile (403) 555-0199"
                    value={wlPhone}
                    onChange={(e) => setWlPhone(e.target.value)}
                    className="rounded-xl border border-[#F5EFE6]/20 bg-[#3D4A3A]/60 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#F5EFE6]/50 outline-none focus:border-[#C9963B]"
                  />
                  <input
                    type="email"
                    placeholder="Email address"
                    value={wlEmail}
                    onChange={(e) => setWlEmail(e.target.value)}
                    className="rounded-xl border border-[#F5EFE6]/20 bg-[#3D4A3A]/60 px-3.5 py-2.5 text-sm text-[#F5EFE6] placeholder:text-[#F5EFE6]/50 outline-none focus:border-[#C9963B]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={wlSubmitting}
                  className="mt-3 w-full rounded-xl bg-[#C85A32] py-3.5 text-sm font-semibold text-[#F5EFE6] transition hover:bg-[#A94724] disabled:opacity-60"
                >
                  {wlSubmitting ? "Joining..." : "Join Thursday VIP Drop List"}
                </button>
                {wlSuccess && (
                  <p className="mt-2.5 flex items-center gap-1.5 text-xs font-medium text-[#C9963B]">
                    <CheckCircle2 className="h-4 w-4" />
                    {wlSuccess}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      </section>

      {/* ZERO-TOUCH DROP CADENCE STRIP + SUBTLE STATE PREVIEW BAR */}
      <div className="border-y border-[#F5EFE6]/10 bg-[#2E392C]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-3 sm:gap-8">
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-bold text-[#C9963B]">01</span>
              <span className="text-xs text-[#F5EFE6]/90">
                <strong>Thu 12:00 PM</strong> — Drop opens to VIP list
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-bold text-[#C9963B]">02</span>
              <span className="text-xs text-[#F5EFE6]/90">
                <strong>Fri 8:00 PM</strong> — Ordering locks & batch preps
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-xs font-bold text-[#C9963B]">03</span>
              <span className="text-xs text-[#F5EFE6]/90">
                <strong>Sat 4:45 PM+</strong> — Hot curbside or zone delivery
              </span>
            </div>
          </div>

          {/* Interactive State-Machine Preview Toggle */}
          <div className="flex items-center gap-1.5 rounded-full border border-[#F5EFE6]/15 bg-[#242220]/50 p-1">
            <span className="px-2 font-mono text-[10px] uppercase tracking-wider text-[#F5EFE6]/60">
              Preview:
            </span>
            <button
              type="button"
              onClick={() => setPreviewOverride("LIVE")}
              className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase transition ${
                isLive
                  ? "bg-[#C9963B] text-[#242220]"
                  : "text-[#F5EFE6]/70 hover:text-[#F5EFE6]"
              }`}
            >
              Drop Live
            </button>
            <button
              type="button"
              onClick={() => setPreviewOverride("WAITLIST")}
              className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-bold uppercase transition ${
                !isLive
                  ? "bg-[#C85A32] text-[#F5EFE6]"
                  : "text-[#F5EFE6]/70 hover:text-[#F5EFE6]"
              }`}
            >
              Waitlist
            </button>
          </div>
        </div>
      </div>

      {/* SECTION 2: THE SHAREABLE HIGH-PROTEIN MENU GRID */}
      <section id="menu" className="grain-overlay py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#C9963B]">
                {drop.service_date_label} • Small-Batch Menu
              </p>
              <h2 className="mt-2 font-serif text-3xl font-bold tracking-[-0.02em] text-[#F5EFE6] sm:text-5xl">
                Shareable High-Protein Boxes
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#F5EFE6]/80 sm:text-base">
                Every main box is portioned for two hungry adults and engineered to deliver{" "}
                <span className="font-mono font-bold text-[#C9963B]">95g–115g</span> of clean,
                live-fire protein with zero seed oils.
              </p>
            </div>

            {/* Category Filter Pills */}
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {(
                [
                  { id: "ALL", label: "Full Menu (8)" },
                  { id: "MAIN_BOX", label: "Main Boxes (5)" },
                  { id: "ADD_ON", label: "Sourdough & Add-Ons" },
                  { id: "DESSERT", label: "Protein Dessert" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`shrink-0 rounded-full px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider transition ${
                    categoryFilter === tab.id
                      ? "bg-[#F5EFE6] text-[#242220]"
                      : "border border-[#F5EFE6]/20 bg-[#2E392C]/60 text-[#F5EFE6]/85 hover:border-[#C9963B]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Editorial Warm Cream Cards */}
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {filteredMenu.map((item) => {
              const remaining = Math.max(0, item.initial_cap - item.sold_qty);
              const soldOut = remaining === 0;
              return (
                <article
                  key={item.id}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-[#242220]/25 bg-[#F5EFE6] text-[#242220] shadow-xl transition duration-300 hover:-translate-y-0.5 hover:shadow-2xl"
                >
                  {/* Dish Image */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#242220]">
                    <Image
                      src={item.image_url}
                      alt={item.name}
                      fill
                      className={`object-cover transition duration-500 group-hover:scale-[1.03] ${
                        soldOut ? "grayscale opacity-60" : ""
                      }`}
                      sizes="(max-width: 768px) 100vw, 560px"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#242220]/65 via-transparent to-transparent" />

                    {/* Top-left Macro Pill */}
                    <div className="absolute left-3.5 top-3.5">
                      <span className="inline-flex items-center rounded-full bg-[#C9963B] px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-[#242220] shadow-md">
                        {item.protein_grams}G PROTEIN • FEEDS {item.servings_per_box}
                      </span>
                    </div>

                    {/* Top-right Stock Badge */}
                    <div className="absolute right-3.5 top-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-1 font-mono text-[11px] font-bold backdrop-blur-md ${
                          soldOut
                            ? "bg-[#242220]/90 text-[#F5EFE6]/70"
                            : remaining <= 5
                            ? "bg-[#C85A32] text-[#F5EFE6]"
                            : "bg-[#242220]/80 text-[#F5EFE6]"
                        }`}
                      >
                        {soldOut ? "SOLD OUT" : `${remaining} left in batch`}
                      </span>
                    </div>

                    {/* Bottom Vessel Tag */}
                    <div className="absolute bottom-3 left-3.5">
                      <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#F5EFE6]/90">
                        {item.sku} • {item.vessel_label}
                      </span>
                    </div>
                  </div>

                  {/* Card Content */}
                  <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#C85A32]">
                            {item.tagline}
                          </p>
                          <h3 className="mt-1 font-serif text-2xl font-bold tracking-[-0.02em] text-[#242220]">
                            {item.name}
                          </h3>
                        </div>
                        <span className="shrink-0 font-mono text-2xl font-bold text-[#242220]">
                          ${item.base_price}
                        </span>
                      </div>

                      <p className="mt-3 text-sm leading-relaxed text-[#3B3835]">
                        {item.description}
                      </p>
                    </div>

                    <div className="mt-5 space-y-4">
                      {/* Macro Micro-Grid */}
                      <div className="flex items-center justify-between rounded-xl border border-[#242220]/10 bg-[#FAF6F0] px-3.5 py-2 font-mono text-[11px] text-[#3B3835]">
                        <span>
                          <strong className="text-[#C85A32]">{item.protein_grams}g</strong> P
                        </span>
                        <span>
                          <strong>{item.carbs_grams}g</strong> C
                        </span>
                        <span>
                          <strong>{item.fat_grams}g</strong> F
                        </span>
                        <span>
                          <strong>{item.calories}</strong> kcal
                        </span>
                      </div>

                      {/* Action Button */}
                      <button
                        type="button"
                        disabled={soldOut}
                        onClick={() => setActiveModalItem(item)}
                        className="flex w-full items-center justify-between rounded-2xl bg-[#3D4A3A] px-4 py-3.5 text-sm font-semibold text-[#F5EFE6] transition hover:bg-[#2E392C] disabled:cursor-not-allowed disabled:bg-[#6E6862]/40 disabled:text-[#6E6862]"
                      >
                        <span>
                          {soldOut
                            ? "Sold Out for This Batch"
                            : isLive
                            ? item.modifiers?.length
                              ? "Customize & Add to Box"
                              : "Quick-Add to Saturday Box"
                            : "Inspect Macros & Reheating"}
                        </span>
                        <span className="font-mono text-xs text-[#C9963B]">
                          {soldOut ? "0 left" : `+$${item.base_price} CAD`}
                        </span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 3: SATURDAY HANDOFF & FULFILLMENT GUARDRAILS */}
      <section className="bg-[#F5EFE6] py-16 text-[#242220] sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#C85A32]">
              Calgary Handoff Logistics
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold tracking-[-0.02em] sm:text-4xl">
              Three Frictionless Ways to Get Your Batch Hot
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#3B3835] sm:text-base">
              Every slot and delivery stop is guarded in real time so your food comes straight off
              the deck oven — never sitting under heat lamps.
            </p>
          </div>

          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {/* Tier 1 */}
            <div className="rounded-3xl border border-[#242220]/12 bg-[#FAF6F0] p-6">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#3D4A3A] text-[#C9963B]">
                  <Clock className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-[#3D4A3A]/10 px-3 py-1 font-mono text-[11px] font-bold text-[#3D4A3A]">
                  TIER 1 • FREE
                </span>
              </div>
              <h3 className="mt-5 font-serif text-xl font-bold">
                Commissary Curbside Pickup
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#3B3835]">
                Book a 15-minute arrival window (4:45, 5:00, 5:15, or 5:30 PM), capped at 8–10
                orders per slot. Text <strong>HERE</strong> when you pull in for a 20-second hot
                handoff.
              </p>
            </div>

            {/* Tier 2 */}
            <div className="rounded-3xl border border-[#242220]/12 bg-[#FAF6F0] p-6">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#3D4A3A] text-[#C9963B]">
                  <Truck className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-[#C9963B]/20 px-3 py-1 font-mono text-[11px] font-bold text-[#8C631C]">
                  $7 FLAT • FREE $75+
                </span>
              </div>
              <h3 className="mt-5 font-serif text-xl font-bold">
                Calgary Zone-Batched Delivery
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#3B3835]">
                Validates Calgary <strong>T2 & T3</strong> postal codes instantly. Strictly capped
                at 15 route stops per drop so every thermal bag arrives piping hot.
              </p>
            </div>

            {/* Tier 3 */}
            <div className="rounded-3xl border border-[#C9963B]/40 bg-[#C9963B]/10 p-6">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#242220] text-[#C9963B]">
                  <MapPin className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-[#242220] px-3 py-1 font-mono text-[11px] font-bold text-[#C9963B]">
                  5 CARS MAX
                </span>
              </div>
              <h3 className="mt-5 font-serif text-xl font-bold">
                NW Calgary VIP Express
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#3B3835]">
                An unlockable NW Calgary express pickup strictly capped at{" "}
                <strong>5 vehicles/drop</strong> in full compliance with City of Calgary Bylaw{" "}
                <span className="font-mono text-xs">1P2007</span>. Auto-hides once claimed.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 4: CRAFT, MACROS & REHEATING ASSURANCE (3 PILLARS) */}
      <section className="border-t border-[#F5EFE6]/10 bg-[#3D4A3A] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-bold uppercase tracking-[0.18em] text-[#C9963B]">
              Culinary Engineering & Compliance
            </p>
            <h2 className="mt-2 font-serif text-3xl font-bold tracking-[-0.02em] text-[#F5EFE6] sm:text-4xl">
              Built for Real Protein, Crisp Transit & Alberta Standards
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            <div className="rounded-3xl border border-[#F5EFE6]/12 bg-[#2E392C] p-6">
              <UtensilsCrossed className="h-6 w-6 text-[#C9963B]" />
              <p className="mt-4 font-mono text-[11px] uppercase tracking-wider text-[#C9963B]">
                Pillar 01
              </p>
              <h3 className="mt-1 font-serif text-2xl font-bold">
                55/45 Protein-First Ratio
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#F5EFE6]/80">
                Whipped Skyr & ricotta bases, 90/10 lean sirloin koobideh, and hand-trimmed AAA
                Alberta cuts deliver <strong>45g–58g protein per serving</strong> without heavy
                seed oils or filler starches.
              </p>
            </div>

            <div className="rounded-3xl border border-[#F5EFE6]/12 bg-[#2E392C] p-6">
              <PackageCheck className="h-6 w-6 text-[#C9963B]" />
              <p className="mt-4 font-mono text-[11px] uppercase tracking-wider text-[#C9963B]">
                Pillar 02
              </p>
              <h3 className="mt-1 font-serif text-2xl font-bold">
                Engineered for Transit
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#F5EFE6]/80">
                Steam-vented clamshells keep rosemary frites crisp, wide kraft bowls preserve
                golden saffron tahdig snap, and 48-hour par-baked sourdough crusts finish
                crackling in 4 minutes at home.
              </p>
            </div>

            <div className="rounded-3xl border border-[#F5EFE6]/12 bg-[#2E392C] p-6">
              <ShieldCheck className="h-6 w-6 text-[#C9963B]" />
              <p className="mt-4 font-mono text-[11px] uppercase tracking-wider text-[#C9963B]">
                Pillar 03
              </p>
              <h3 className="mt-1 font-serif text-2xl font-bold">
                AHS Permitted & Batch-Crafted
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#F5EFE6]/80">
                Prepared fresh Saturday afternoon by an{" "}
                <strong>Alberta Certified Food Handler</strong> in a permitted Calgary commercial
                commissary, held and sealed at <strong>≥ 60°C</strong> per AHS{" "}
                <span className="font-mono text-xs">AR 31/2006</span>.
              </p>
            </div>
          </div>

          {/* BOTTOM VIP WAITLIST BANNER */}
          <div className="mt-14 rounded-3xl border border-[#C9963B]/30 bg-[#242220] p-6 sm:p-10">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase tracking-wider text-[#C9963B]">
                  <Sparkles className="h-4 w-4" />
                  Never Miss Thursday Noon
                </span>
                <h3 className="mt-2 font-serif text-2xl font-bold text-[#F5EFE6] sm:text-3xl">
                  Get First Dibs Before Boxes Sell Out
                </h3>
                <p className="mt-2 text-sm text-[#F5EFE6]/75">
                  One text every Thursday at 12:00 PM MST with that weekend’s menu and your
                  direct checkout link. Zero spam, unsubscribe anytime.
                </p>
              </div>
              <form
                onSubmit={handleWaitlistSubmit}
                className="space-y-3 lg:col-span-6"
              >
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    type="tel"
                    placeholder="Mobile (403) 555-0199"
                    value={wlPhone}
                    onChange={(e) => setWlPhone(e.target.value)}
                    className="rounded-xl border border-[#F5EFE6]/15 bg-[#3D4A3A]/50 px-4 py-3 text-sm text-[#F5EFE6] placeholder:text-[#F5EFE6]/45 outline-none focus:border-[#C9963B]"
                  />
                  <input
                    type="email"
                    placeholder="Email address"
                    value={wlEmail}
                    onChange={(e) => setWlEmail(e.target.value)}
                    className="rounded-xl border border-[#F5EFE6]/15 bg-[#3D4A3A]/50 px-4 py-3 text-sm text-[#F5EFE6] placeholder:text-[#F5EFE6]/45 outline-none focus:border-[#C9963B]"
                  />
                </div>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <select
                    value={wlZone}
                    onChange={(e) => setWlZone(e.target.value)}
                    aria-label="Preferred Calgary Zone"
                    className="rounded-xl border border-[#F5EFE6]/15 bg-[#3D4A3A]/50 px-3.5 py-3 font-mono text-xs text-[#F5EFE6] outline-none focus:border-[#C9963B]"
                  >
                    <option value="NW">Calgary NW</option>
                    <option value="CENTRAL">Central / Inner City</option>
                    <option value="SW">Calgary SW</option>
                    <option value="NE">Calgary NE</option>
                    <option value="SE">Calgary SE</option>
                  </select>
                  <button
                    type="submit"
                    disabled={wlSubmitting}
                    className="flex-1 rounded-xl bg-[#C85A32] px-6 py-3 text-sm font-semibold text-[#F5EFE6] transition hover:bg-[#A94724] disabled:opacity-60"
                  >
                    {wlSubmitting ? "Adding you..." : "Join Thursday VIP Drop List"}
                  </button>
                </div>
                {wlSuccess && (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#C9963B]">
                    <CheckCircle2 className="h-4 w-4" />
                    {wlSuccess}
                  </p>
                )}
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* EDITORIAL FOOTER */}
      <footer className="border-t border-[#F5EFE6]/10 bg-[#242220] py-12 text-[#F5EFE6]/75">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-8 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="space-y-3">
            <Image
              src="/images/nasims-wordmark.png"
              alt="Nasim’s"
              width={120}
              height={36}
              className="h-7 w-auto object-contain"
            />
            <p className="max-w-md text-xs leading-relaxed text-[#F5EFE6]/65">
              Calgary, Alberta • Weekly Live-Fire High-Protein Drop. AHS Food Safety{" "}
              <span className="font-mono">AR 31/2006</span> & City of Calgary Bylaw{" "}
              <span className="font-mono">1P2007</span> compliant.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 font-mono text-xs">
            <a
              href="mailto:hello@nasims.ca"
              className="text-[#F5EFE6]/80 transition hover:text-[#C9963B]"
            >
              hello@nasims.ca
            </a>
            <span className="text-[#F5EFE6]/25">•</span>
            <Link
              href="/admin"
              className="rounded-lg border border-[#F5EFE6]/15 px-3 py-1.5 text-[#C9963B] transition hover:border-[#C9963B] hover:bg-[#C9963B]/10"
            >
              Operator /admin →
            </Link>
          </div>
        </div>
      </footer>

      {/* ITEM MODIFIER & UPSELL MODAL */}
      {activeModalItem && (
        <ItemModifierModal
          item={activeModalItem}
          upsellItem={upsellForActiveModal}
          isLive={isLive}
          onClose={() => setActiveModalItem(null)}
          onAddToCart={addItemToCart}
        />
      )}

      {/* SLIDE-OVER CART & CHECKOUT DRAWER */}
      <CheckoutDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        drop={drop}
        slots={slots}
        cart={cart}
        onUpdateQty={updateCartQty}
        onClearCart={() => setCart([])}
        onOrderComplete={refreshLiveDrop}
      />
    </div>
  );
}
