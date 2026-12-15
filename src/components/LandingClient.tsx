"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowDown,
  BellRing,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Flame,
  MapPin,
  PackageCheck,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  UtensilsCrossed,
} from "lucide-react";
import {
  DropConfig,
  MenuCategory,
  MenuItem,
  PickupSlot,
  ProteinOption,
} from "@/lib/types";
import { downloadDropCalendarReminder } from "@/lib/calendarIcs";
import { getEffectiveStoreState } from "@/lib/dropWindow";
import { CountdownPill } from "./CountdownPill";
import { CartEntry, CheckoutDrawer } from "./CheckoutDrawer";

interface LandingClientProps {
  initialDrop: DropConfig;
  initialMenu: MenuItem[];
  initialSlots: PickupSlot[];
  initialWaitlistCount: number;
}

const FAQS = [
  {
    q: "How big is each box? Does it really feed 2 people?",
    a: "Yes. Every Main Box packs 95g–115g of clean protein (about 48g–58g per person) with generous sides — built to satisfy two hungry adults or give one athlete two full high-protein meals.",
  },
  {
    q: "Why is ordering open for 48 hours (Wed Noon – Fri Noon)?",
    a: "We cook strictly to order in a single 60-box batch using fresh AAA Alberta beef and locally sourced ingredients. Opening 48 hours ahead (Wed 12 PM – Fri 12 PM, with VIPs getting 1-hour early access at Wed 11 AM) gives you plenty of time to order while letting us source exact cuts Friday afternoon and fire everything fresh Saturday morning.",
  },
  {
    q: "What is NW Calgary VIP Express Pickup?",
    a: "It’s a fast, no-line NW Calgary driveway/porch handoff for NW regulars between 1:00 PM and 3:00 PM Saturday. Pull up, text HERE, and we bring your insulated bag out in 20 seconds. Strictly capped at 5 cars per drop to keep our neighbourhood quiet & City of Calgary compliant; exact NW address is texted 2 hours before pickup.",
  },
  {
    q: "What is your cancellation & late-pickup policy?",
    a: "Orders cancelled more than 24 hours before Saturday pickup are refundable (minus non-refundable card processing fees). Within 24 hours, orders are non-refundable because ingredients are already sourced and prepped. Running more than 15 minutes late on Saturday? Just text us and we'll hold your insulated bag safely.",
  },
  {
    q: "Are you AHS permitted and food-safety certified?",
    a: "100%. All meals are prepared fresh Saturday morning in a permitted Calgary commercial food-service kitchen by an Alberta Certified Food Handler, sealed hot at ≥ 60°C in full compliance with AHS Food Regulation AR 31/2006.",
  },
];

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

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const windowInfo = useMemo(
    () => getEffectiveStoreState(drop, nowMs),
    [drop, nowMs]
  );
  const isLive = windowInfo.isAcceptingOrders;
  const isUpcoming = windowInfo.state === "UPCOMING";
  const isSoldOut = windowInfo.state === "SOLD_OUT";

  const [categoryFilter, setCategoryFilter] = useState<"ALL" | MenuCategory>("ALL");
  // Selected protein choice per SKU (only for dishes with Beef / Chicken / Beef & Chicken)
  const [proteinChoiceBySku, setProteinChoiceBySku] = useState<
    Record<string, ProteinOption>
  >(() => {
    const map: Record<string, ProteinOption> = {};
    initialMenu.forEach((m) => {
      if (m.protein_choices?.[0]) {
        map[m.sku] = m.protein_choices[0];
      }
    });
    return map;
  });

  const [openHeatingSku, setOpenHeatingSku] = useState<string | null>(null);
  const [justAddedSku, setJustAddedSku] = useState<string | null>(null);
  const [capNotice, setCapNotice] = useState<string | null>(null);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  // VIP Early-Access Waitlist form
  const [wlName, setWlName] = useState("");
  const [wlPhone, setWlPhone] = useState("");
  const [wlEmail, setWlEmail] = useState("");
  const [wlZone, setWlZone] = useState("NW");
  const [wlSubmitting, setWlSubmitting] = useState(false);
  const [wlResult, setWlResult] = useState<{
    vipNumber: number;
    message: string;
  } | null>(null);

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
      // ignore transient error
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

  const batchStatusLabel = isUpcoming
    ? "Opens Wed 12:00 PM MST"
    : isSoldOut || remainingMainBoxes === 0
    ? "This Week Sold Out"
    : !isLive
    ? "Ordering Closed • Next Wed 12 PM"
    : claimedPct >= 75
    ? "Almost Gone"
    : claimedPct >= 45
    ? "Running Low"
    : "Drop Live Now";

  const maxBoxesPerOrder = drop.max_boxes_per_order || 4;
  const cartMainBoxCount = cart
    .filter((c) => c.item.category === "MAIN_BOX")
    .reduce((sum, c) => sum + c.quantity, 0);

  const filteredMenu = useMemo(() => {
    if (categoryFilter === "ALL") return menu;
    return menu.filter((m) => m.category === categoryFilter);
  }, [menu, categoryFilter]);

  const cartItemCount = cart.reduce((sum, c) => sum + c.quantity, 0);
  const cartSubtotal = cart.reduce((sum, c) => sum + c.item.base_price * c.quantity, 0);
  const cartTotalProtein = cart.reduce(
    (sum, c) => sum + c.item.protein_grams * c.quantity,
    0
  );

  function handleQuickAdd(item: MenuItem) {
    if (item.category === "MAIN_BOX" && cartMainBoxCount >= maxBoxesPerOrder) {
      setCapNotice(
        `Limit ${maxBoxesPerOrder} main boxes per order so more Calgary households can grab this week's batch.`
      );
      setTimeout(() => setCapNotice(null), 4000);
      return;
    }

    const chosenProtein = item.protein_choices
      ? proteinChoiceBySku[item.sku] || item.protein_choices[0]
      : undefined;

    setCart((prev) => {
      const key = `${item.sku}::${chosenProtein || "default"}`;
      const existing = prev.find((e) => e.key === key);
      if (existing) {
        return prev.map((e) =>
          e.key === key ? { ...e, quantity: e.quantity + 1 } : e
        );
      }
      return [
        ...prev,
        {
          key,
          item,
          quantity: 1,
          protein_choice: chosenProtein,
        },
      ];
    });

    setJustAddedSku(item.sku);
    setTimeout(() => {
      setJustAddedSku((cur) => (cur === item.sku ? null : cur));
    }, 1100);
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
    setWlResult(null);
    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: wlName,
          phone: wlPhone,
          email: wlEmail,
          preferred_zone: wlZone,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setWlResult({ vipNumber: data.vipNumber, message: data.message });
        setWaitlistCount(data.totalWaitlist);
        setWlName("");
        setWlPhone("");
        setWlEmail("");
      }
    } finally {
      setWlSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#2B3529] text-[#F6F1E9] pb-24 sm:pb-0">
      {/* STICKY CLEAN TOP BAR */}
      <header className="sticky top-0 z-40 border-b border-[#F6F1E9]/10 bg-[#2B3529]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          <Link href="/" className="flex items-center" aria-label="Nasim's Home">
            <Image
              src="/images/nasims-wordmark.png"
              alt="Nasim’s"
              width={124}
              height={38}
              priority
              className="h-8 w-auto object-contain sm:h-9"
            />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#F6F1E9]/85 md:flex">
            <a href="#how-it-works" className="transition hover:text-[#E2B660]">
              How It Works
            </a>
            <a href="#menu" className="transition hover:text-[#E2B660]">
              Menu
            </a>
            <a href="#pickup-delivery" className="transition hover:text-[#E2B660]">
              Pickup & Delivery
            </a>
            <a href="#vip-list" className="transition hover:text-[#E2B660]">
              VIP Early Access
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#E2B660]/30 bg-[#1F1D1B]/60 px-3 py-1.5 text-xs font-semibold text-[#E2B660] lg:inline-flex">
              <span className="h-2 w-2 animate-pulse rounded-full bg-[#C85A32]" />
              {batchStatusLabel}
            </span>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="flex items-center gap-2 rounded-full bg-[#C85A32] px-4 py-2 text-sm font-bold text-[#F6F1E9] shadow-md transition hover:bg-[#A94724]"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Box</span>
              {cartItemCount > 0 && (
                <span className="rounded-full bg-[#1F1D1B] px-2 py-0.5 text-xs font-bold tabular-nums text-[#E2B660]">
                  {cartItemCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* SECTION 1: HERO — HIGH CLARITY, REAL SCARCITY & 1-CLICK ACTION */}
      <section className="relative overflow-hidden bg-[#1F1D1B] py-14 sm:py-24">
        <Image
          src="/images/hero-feast.jpg"
          alt="Nasim's live-fire AAA Alberta sirloin, hearth-baked square pan pie, and saffron tahdig kabab bowl"
          fill
          priority
          className="object-cover object-center opacity-55"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1F1D1B] via-[#1F1D1B]/65 to-[#2B3529]/55" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1F1D1B]/95 via-[#1F1D1B]/70 to-transparent" />

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl space-y-6">
            {/* Urgency Eyebrow */}
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#E2B660]/35 bg-[#1F1D1B]/80 px-3.5 py-1.5 text-xs font-semibold text-[#E2B660] backdrop-blur-sm">
              <Flame className="h-3.5 w-3.5 text-[#C85A32]" />
              <span>Calgary Weekly Food Drop • Strictly {totalMainCapacity} Boxes / Week</span>
            </div>

            {/* Clean Display Headline */}
            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-[#F6F1E9] sm:text-6xl">
              Live-Fire Protein.
              <br />
              <span className="text-[#E2B660]">Ready Saturday Afternoon.</span>
            </h1>

            {/* Ultra-Clear Value Prop */}
            <p className="max-w-xl text-base leading-relaxed text-[#F6F1E9]/90 sm:text-lg">
              Generous 2-person shareable boxes packed with{" "}
              <strong className="font-semibold text-white">95g–115g of clean protein</strong>.
              Order during our <strong className="font-semibold text-white">48-hour pre-order window</strong>{" "}
              (Wed Noon – Fri Noon; VIPs get <strong className="font-semibold text-white">1-hour early access at 11:00 AM</strong>),
              then pick up or get delivered hot Saturday afternoon starting at{" "}
              <strong className="font-semibold text-white">12:30 PM</strong>.
            </p>

            {/* Tight 24-Hr Countdown + Qualitative Batch Scarcity Meter */}
            <div className="space-y-3">
              <CountdownPill
                targetIso={isLive ? drop.drop_closes_at : drop.drop_opens_at}
                fallbackDay={isLive ? "FRI" : "WED"}
                labelPrefix={
                  isLive
                    ? "48-HR WINDOW CLOSES FRI 12:00 PM MST"
                    : "NEXT 48-HR DROP OPENS WED 12:00 PM MST"
                }
              />

              {isLive ? (
                <div className="max-w-md rounded-2xl border border-[#F6F1E9]/15 bg-[#1F1D1B]/80 p-3.5 backdrop-blur-md">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#F6F1E9]/85">
                      This Week’s Small-Batch Status
                    </span>
                    <span className="font-bold text-[#E2B660]">
                      {batchStatusLabel}
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#3D4A3A]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#C9963B] to-[#C85A32]"
                      style={{ width: `${Math.max(18, claimedPct)}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-[#F6F1E9]/70">
                    Limit {maxBoxesPerOrder} main boxes per order • Ordering locks Friday at
                    noon MST or when the batch sells out.
                  </p>
                </div>
              ) : (
                <div className="max-w-lg rounded-2xl border border-[#E2B660]/40 bg-[#1F1D1B]/85 p-4 backdrop-blur-md">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#E2B660]">
                    {isSoldOut
                      ? "This Week’s Batch Sold Out"
                      : isUpcoming
                      ? "Pre-Ordering Opens Wednesday at 12:00 PM MST"
                      : "This Week’s 48-Hour Window Has Closed"}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#F6F1E9]/85">
                    Preview the full menu below right now so you know what to grab the second the
                    countdown hits zero. Join our VIP list for{" "}
                    <strong className="text-white">1-hour early access (Wed 11:00 AM MST)</strong>.
                  </p>
                </div>
              )}
            </div>

            {/* Primary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isLive ? (
                <a
                  href="#menu"
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#C85A32] px-7 py-4 text-base font-bold text-[#F6F1E9] shadow-xl shadow-[#C85A32]/25 transition hover:bg-[#A94724]"
                >
                  Order Saturday’s Batch
                  <ArrowDown className="h-4 w-4" />
                </a>
              ) : (
                <a
                  href="#vip-list"
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#C85A32] px-7 py-4 text-base font-bold text-[#F6F1E9] shadow-xl shadow-[#C85A32]/25 transition hover:bg-[#A94724]"
                >
                  <BellRing className="h-4 w-4" />
                  Join VIP Early-Access List
                </a>
              )}
              <button
                type="button"
                onClick={() =>
                  downloadDropCalendarReminder(drop.drop_opens_at, drop.title)
                }
                className="inline-flex items-center gap-2 rounded-2xl border border-[#F6F1E9]/25 bg-[#1F1D1B]/70 px-5 py-4 text-sm font-semibold text-[#F6F1E9] backdrop-blur-sm transition hover:border-[#E2B660] hover:text-[#E2B660]"
              >
                <CalendarPlus className="h-4 w-4 text-[#E2B660]" />
                Add Wed Drop to Calendar
              </button>
              {!isLive && (
                <a
                  href="#menu"
                  className="inline-flex items-center gap-1.5 px-2 py-2 text-sm font-semibold text-[#E2B660] underline underline-offset-4"
                >
                  Preview Menu ↓
                </a>
              )}
            </div>

            {/* 3-Item Trust Strip */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-[#F6F1E9]/80">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#E2B660]" />
                95g–115g Clean Protein / Box
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#E2B660]" />
                AHS Permitted Food Service
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#E2B660]" />
                Zero Seed Oils • Cooked Fresh Sat AM
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: HOW IT WORKS — CRAZY EASY 3-STEP FLOW */}
      <section
        id="how-it-works"
        className="border-y border-[#F6F1E9]/10 bg-[#232B21] py-12 sm:py-16"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            <div className="flex items-start gap-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C85A32] text-sm font-extrabold text-white">
                1
              </div>
              <div>
                <h2 className="text-base font-bold text-[#F6F1E9]">
                  Order in Our 48-Hr Window
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[#F6F1E9]/75">
                  Opens <strong>Wed 12:00 PM</strong> (<strong>11:00 AM</strong> for VIPs — 1 hour
                  early!) and closes <strong>Fri 12:00 PM</strong> or when the 60-box batch sells
                  out.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#C9963B] text-sm font-extrabold text-[#1F1D1B]">
                2
              </div>
              <div>
                <h2 className="text-base font-bold text-[#F6F1E9]">
                  Fired Fresh Saturday Morning
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[#F6F1E9]/75">
                  Zero batch-frozen prep. We sear AAA Alberta beef, flame-grill kababs, and bake
                  fresh in our AHS-permitted Calgary kitchen.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F6F1E9] text-sm font-extrabold text-[#1F1D1B]">
                3
              </div>
              <div>
                <h2 className="text-base font-bold text-[#F6F1E9]">
                  Hot Saturday Afternoon Handoff
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[#F6F1E9]/75">
                  Pick up hot starting <strong>12:30 PM Saturday</strong>, grab NW VIP Express,
                  or get Calgary T2/T3 delivery straight to your door.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: 1-TAP MENU GRID (NO CUSTOMIZATION CLUTTER — ONLY PROTEIN CHOICE WHERE RELEVANT) */}
      <section id="menu" className="bg-[#2B3529] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#E2B660]">
                {drop.service_date_label} Afternoon Menu
              </p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#F6F1E9] sm:text-4xl">
                Pick Your Saturday Boxes
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#F6F1E9]/80 sm:text-base">
                Simple, chef-crafted menu. Every main box generously feeds 2 people. Tap{" "}
                <strong>Add to Box</strong> to reserve your share before the batch locks.
              </p>
            </div>

            {/* Category Tabs */}
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {(
                [
                  { id: "ALL", label: "All (8)" },
                  { id: "MAIN_BOX", label: "2-Person Mains (5)" },
                  { id: "ADD_ON", label: "Bread & Extra Protein" },
                  { id: "DESSERT", label: "Dessert" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategoryFilter(tab.id)}
                  className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                    categoryFilter === tab.id
                      ? "bg-[#F6F1E9] text-[#1F1D1B]"
                      : "border border-[#F6F1E9]/20 bg-[#232B21] text-[#F6F1E9]/85 hover:border-[#E2B660]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {capNotice && (
            <div className="mt-6 rounded-2xl border border-[#E2B660] bg-[#1F1D1B] px-4 py-3 text-xs font-bold text-[#E2B660]">
              {capNotice}
            </div>
          )}

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {filteredMenu.map((item) => {
              const remaining = Math.max(0, item.initial_cap - item.sold_qty);
              const soldOut = remaining === 0;
              const pctLeft = item.initial_cap > 0 ? remaining / item.initial_cap : 0;
              const scarcityLabel = soldOut
                ? "Sold Out"
                : remaining <= 3 || pctLeft <= 0.25
                ? "Almost Gone"
                : pctLeft <= 0.55
                ? "Running Low"
                : "Available";
              const selectedProtein = item.protein_choices
                ? proteinChoiceBySku[item.sku] || item.protein_choices[0]
                : undefined;
              const wasJustAdded = justAddedSku === item.sku;
              const heatingOpen = openHeatingSku === item.sku;

              return (
                <article
                  key={item.id}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-[#1F1D1B]/15 bg-[#F6F1E9] text-[#1F1D1B] shadow-xl transition duration-200 hover:shadow-2xl"
                >
                  {/* Photo */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1F1D1B]">
                    <Image
                      src={item.image_url}
                      alt={item.name}
                      fill
                      className={`object-cover transition duration-500 group-hover:scale-[1.03] ${
                        soldOut ? "grayscale opacity-60" : ""
                      }`}
                      sizes="(max-width: 768px) 100vw, 560px"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1F1D1B]/60 via-transparent to-transparent" />

                    {/* Macro Badge */}
                    <div className="absolute left-3.5 top-3.5">
                      <span className="inline-flex items-center rounded-full bg-[#E2B660] px-3 py-1 text-xs font-extrabold text-[#1F1D1B] shadow-md tabular-nums">
                        {item.protein_grams}g Protein • Feeds {item.servings_per_box}
                      </span>
                    </div>

                    {/* Qualitative Scarcity Badge (No exact SKU counts revealed!) */}
                    <div className="absolute right-3.5 top-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold shadow-sm ${
                          soldOut
                            ? "bg-[#1F1D1B]/90 text-[#F6F1E9]/75"
                            : scarcityLabel === "Almost Gone"
                            ? "bg-[#C85A32] text-white"
                            : scarcityLabel === "Running Low"
                            ? "bg-[#C9963B] text-[#1F1D1B]"
                            : "bg-[#1F1D1B]/80 text-[#F6F1E9]"
                        }`}
                      >
                        {scarcityLabel}
                      </span>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col justify-between p-5 sm:p-6">
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-xs font-bold uppercase tracking-wide text-[#C85A32]">
                            {item.tagline}
                          </p>
                          <h3 className="mt-1 text-xl font-extrabold tracking-tight text-[#1F1D1B] sm:text-2xl">
                            {item.name}
                          </h3>
                        </div>
                        <span className="shrink-0 text-2xl font-extrabold tabular-nums text-[#1F1D1B]">
                          ${item.base_price}
                        </span>
                      </div>

                      <p className="mt-2.5 text-sm leading-relaxed text-[#3D3935]">
                        {item.description}
                      </p>

                      {/* Clean Macro Row */}
                      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-[#FCF9F4] px-3.5 py-2 text-xs font-medium text-[#3D3935] tabular-nums">
                        <span>
                          <strong className="text-[#C85A32]">{item.protein_grams}g</strong> Protein
                        </span>
                        <span>•</span>
                        <span>
                          <strong>{item.carbs_grams}g</strong> Carbs
                        </span>
                        <span>•</span>
                        <span>
                          <strong>{item.fat_grams}g</strong> Fat
                        </span>
                        <span>•</span>
                        <span>
                          <strong>{item.calories}</strong> kcal
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 space-y-3">
                      {/* Inline Protein Selector (ONLY Beef / Chicken / Beef & Chicken where applicable) */}
                      {item.protein_choices && item.protein_choices.length > 0 && (
                        <div>
                          <p className="mb-1.5 text-xs font-bold text-[#3D3935]">
                            Select Protein:
                          </p>
                          <div className="grid grid-cols-3 gap-1.5">
                            {item.protein_choices.map((opt) => {
                              const active = selectedProtein === opt;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  disabled={soldOut}
                                  onClick={() =>
                                    setProteinChoiceBySku((prev) => ({
                                      ...prev,
                                      [item.sku]: opt,
                                    }))
                                  }
                                  className={`rounded-xl border px-2 py-2 text-xs font-bold transition ${
                                    active
                                      ? "border-[#2B3529] bg-[#2B3529] text-[#F6F1E9]"
                                      : "border-[#1F1D1B]/15 bg-[#FCF9F4] text-[#1F1D1B] hover:border-[#2B3529]"
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Direct 1-Tap Add Button */}
                      <button
                        type="button"
                        disabled={soldOut || !isLive}
                        onClick={() => handleQuickAdd(item)}
                        className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:bg-[#6A645E]/35 disabled:text-[#6A645E] ${
                          wasJustAdded
                            ? "bg-[#2B3529] text-[#E2B660]"
                            : "bg-[#C85A32] text-[#F6F1E9] hover:bg-[#A94724]"
                        }`}
                      >
                        {soldOut ? (
                          <span>Sold Out for This Batch</span>
                        ) : !isLive ? (
                          <span>
                            {isUpcoming
                              ? "Opens Wednesday 12:00 PM MST"
                              : "Ordering Closed — Next Drop Wed 12 PM"}
                          </span>
                        ) : wasJustAdded ? (
                          <>
                            <Check className="h-4 w-4" />
                            <span>Added to Your Saturday Box!</span>
                          </>
                        ) : (
                          <>
                            <Plus className="h-4 w-4" />
                            <span>
                              Add to Box — ${item.base_price} CAD
                              {selectedProtein ? ` (${selectedProtein})` : ""}
                            </span>
                          </>
                        )}
                      </button>

                      {/* Lightweight Heating Guide Toggle */}
                      <button
                        type="button"
                        onClick={() =>
                          setOpenHeatingSku(heatingOpen ? null : item.sku)
                        }
                        className="flex w-full items-center justify-center gap-1 text-xs font-semibold text-[#6A645E] transition hover:text-[#1F1D1B]"
                      >
                        <span>
                          {heatingOpen ? "Hide heating guide" : "Quick heating guide & vessel"}
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition ${
                            heatingOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {heatingOpen && (
                        <div className="rounded-xl bg-[#FCF9F4] p-3 text-xs leading-relaxed text-[#3D3935]">
                          <p>
                            <strong>Packaging:</strong> {item.vessel_label}
                          </p>
                          <p className="mt-1">
                            <strong>Reheating:</strong> {item.reheating_instructions}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* SECTION 4: CRYSTAL-CLEAR SATURDAY AFTERNOON HANDOFF & VIP PICKUP DEFINITION */}
      <section
        id="pickup-delivery"
        className="bg-[#F6F1E9] py-16 text-[#1F1D1B] sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-[#C85A32]">
              Saturday Afternoon Handoff (Starting 12:30 PM)
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Three Easy Ways to Get Your Batch Hot
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#3D3935] sm:text-base">
              Pick the option that fits your Saturday plans — afternoon pickup starts at{" "}
              <strong>12:30 PM</strong> so you can enjoy lunch, post-workout fuel, or an effortless
              Saturday dinner.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {/* Option 1: Saturday Kitchen Pickup */}
            <div className="rounded-3xl border border-[#1F1D1B]/10 bg-[#FCF9F4] p-6">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2B3529] text-[#E2B660]">
                  <Clock className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-[#2B3529]/10 px-3 py-1 text-xs font-bold text-[#2B3529]">
                  FREE
                </span>
              </div>
              <h3 className="mt-5 text-xl font-bold">Saturday Kitchen Pickup</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#3D3935]">
                Choose a 45-minute afternoon window between <strong>12:30 PM and 4:15 PM</strong>{" "}
                at our permitted Calgary kitchen (16 Ave & Centre St N). Text{" "}
                <strong>HERE</strong> on arrival and we walk your hot bag right out.
              </p>
            </div>

            {/* Option 2: Calgary Zone Delivery */}
            <div className="rounded-3xl border border-[#1F1D1B]/10 bg-[#FCF9F4] p-6">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2B3529] text-[#E2B660]">
                  <Truck className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-[#C9963B]/20 px-3 py-1 text-xs font-bold text-[#7A5413]">
                  $7 Flat • Free $75+
                </span>
              </div>
              <h3 className="mt-5 text-xl font-bold">Calgary Zone Delivery</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#3D3935]">
                Direct Saturday afternoon drop-off across Calgary <strong>T2 & T3</strong> postal
                codes. Capped at 15 stops so every thermal bag arrives hot — with a live SMS ETA
                20 minutes before we arrive.
              </p>
            </div>

            {/* Option 3: NW Calgary VIP Express Pickup (Clearly Defined!) */}
            <div className="rounded-3xl border-2 border-[#C9963B] bg-[#C9963B]/10 p-6">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#1F1D1B] text-[#E2B660]">
                  <MapPin className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-[#1F1D1B] px-3 py-1 text-xs font-bold text-[#E2B660]">
                  VIP FREE • 5 CARS MAX
                </span>
              </div>
              <h3 className="mt-5 text-xl font-bold">NW Calgary VIP Express</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#3D3935]">
                <strong>What is VIP Pickup?</strong> A zero-line NW Calgary driveway handoff
                (1:00 PM – 3:00 PM Saturday) for NW regulars. Pull up, grab your insulated bag in
                20 seconds, and go. Strictly limited to <strong>5 cars per drop</strong> (exact NW
                address texted 2 hours prior).
              </p>
            </div>
          </div>

          {/* 3 Quality Pillars */}
          <div className="mt-12 grid gap-4 border-t border-[#1F1D1B]/10 pt-10 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <UtensilsCrossed className="mt-0.5 h-5 w-5 shrink-0 text-[#C85A32]" />
              <div>
                <h4 className="text-sm font-bold">55/45 Protein-First Craft</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#3D3935]">
                  AAA Alberta sirloin, 90/10 lean koobideh, and whipped ricotta/Skyr bases — zero
                  seed oils or cheap fillers.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#C85A32]" />
              <div>
                <h4 className="text-sm font-bold">Engineered for Crisp Transit</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#3D3935]">
                  Steam-vented boxes, crisp-keeping bowls, and oven-safe foil trays so every dish
                  tastes fresh off the fire.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#C85A32]" />
              <div>
                <h4 className="text-sm font-bold">AHS Permitted Food Service</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#3D3935]">
                  Prepared by an Alberta Certified Food Handler in a permitted Calgary commercial
                  kitchen; sealed hot ≥ 60°C (AHS AR 31/2006).
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: IMPROVED VIP EARLY-ACCESS WAITLIST MECHANISM */}
      <section id="vip-list" className="bg-[#2B3529] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-3xl border border-[#E2B660]/35 bg-[#1F1D1B] p-6 sm:p-10">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C9963B]/20 px-3 py-1 text-xs font-bold text-[#E2B660]">
                  <Sparkles className="h-3.5 w-3.5" />
                  1-Hour Early VIP Access • {137 + waitlistCount} Calgarians On List
                </span>
                <h2 className="text-3xl font-extrabold tracking-tight text-[#F6F1E9] sm:text-4xl">
                  Beat the Sellout Every Wednesday
                </h2>
                <p className="text-sm leading-relaxed text-[#F6F1E9]/80 sm:text-base">
                  Because we cap every batch at 60 boxes, popular dishes sell out fast. VIP
                  members receive our private ordering link{" "}
                  <strong className="text-white">Wednesday at 11:00 AM MST</strong> — a full hour
                  before the 48-hour public pre-order opens at noon.
                </p>
                <ul className="space-y-1.5 pt-1 text-xs text-[#F6F1E9]/75">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#E2B660]" />
                    First dibs on the 5 NW Calgary VIP Express Pickup spots
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#E2B660]" />
                    Weekly menu preview every Wednesday evening
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#E2B660]" />
                    1 text per week • Reply STOP anytime
                  </li>
                </ul>
              </div>

              <div className="lg:col-span-6">
                {wlResult ? (
                  <div className="rounded-2xl border border-[#E2B660]/50 bg-[#2B3529] p-6 text-center">
                    <CheckCircle2 className="mx-auto h-10 w-10 text-[#E2B660]" />
                    <p className="mt-3 text-xs font-bold uppercase tracking-widest text-[#E2B660]">
                      VIP Early Access Confirmed • #{wlResult.vipNumber}
                    </p>
                    <h3 className="mt-1 text-xl font-bold text-[#F6F1E9]">
                      You’re on the 1-Hour Early VIP List!
                    </h3>
                    <p className="mt-2 text-sm text-[#F6F1E9]/80">{wlResult.message}</p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          downloadDropCalendarReminder(drop.drop_opens_at, drop.title)
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#E2B660] px-4 py-2 text-xs font-bold text-[#1F1D1B] hover:bg-[#C9963B]"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        Add Wed 11:00 AM VIP Alarm
                      </button>
                      <button
                        type="button"
                        onClick={() => setWlResult(null)}
                        className="text-xs font-semibold text-[#E2B660] underline underline-offset-4"
                      >
                        Add another family member
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleWaitlistSubmit} className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        placeholder="First Name"
                        value={wlName}
                        onChange={(e) => setWlName(e.target.value)}
                        className="rounded-xl border border-[#F6F1E9]/15 bg-[#2B3529] px-4 py-3 text-sm text-[#F6F1E9] placeholder:text-[#F6F1E9]/45 outline-none focus:border-[#E2B660]"
                      />
                      <input
                        type="tel"
                        required
                        placeholder="Mobile (403) 555-0199"
                        value={wlPhone}
                        onChange={(e) => setWlPhone(e.target.value)}
                        className="rounded-xl border border-[#F6F1E9]/15 bg-[#2B3529] px-4 py-3 text-sm text-[#F6F1E9] placeholder:text-[#F6F1E9]/45 outline-none focus:border-[#E2B660]"
                      />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <input
                        type="email"
                        required
                        placeholder="Email address"
                        value={wlEmail}
                        onChange={(e) => setWlEmail(e.target.value)}
                        className="rounded-xl border border-[#F6F1E9]/15 bg-[#2B3529] px-4 py-3 text-sm text-[#F6F1E9] placeholder:text-[#F6F1E9]/45 outline-none focus:border-[#E2B660] sm:col-span-2"
                      />
                      <select
                        value={wlZone}
                        onChange={(e) => setWlZone(e.target.value)}
                        aria-label="Calgary Quadrant"
                        className="rounded-xl border border-[#F6F1E9]/15 bg-[#2B3529] px-3.5 py-3 text-sm text-[#F6F1E9] outline-none focus:border-[#E2B660]"
                      >
                        <option value="NW">Calgary NW</option>
                        <option value="CENTRAL">Central</option>
                        <option value="SW">Calgary SW</option>
                        <option value="NE">Calgary NE</option>
                        <option value="SE">Calgary SE</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      disabled={wlSubmitting}
                      className="w-full rounded-xl bg-[#C85A32] py-3.5 text-sm font-bold text-[#F6F1E9] shadow-lg transition hover:bg-[#A94724] disabled:opacity-60"
                    >
                      {wlSubmitting
                        ? "Reserving Your VIP Spot..."
                        : "Unlock 1-Hour Early VIP Access (Wed 11:00 AM)"}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>

          {/* QUICK FAQ */}
          <div className="mt-14">
            <h2 className="text-center text-2xl font-extrabold text-[#F6F1E9] sm:text-3xl">
              Quick Answers
            </h2>
            <div className="mx-auto mt-6 max-w-3xl space-y-2.5">
              {FAQS.map((faq, idx) => {
                const open = openFaqIdx === idx;
                return (
                  <div
                    key={faq.q}
                    className="rounded-2xl border border-[#F6F1E9]/12 bg-[#232B21]"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(open ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-bold text-[#F6F1E9]"
                    >
                      <span>{faq.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-[#E2B660] transition ${
                          open ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                    {open && (
                      <div className="px-5 pb-4 text-sm leading-relaxed text-[#F6F1E9]/80">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* CLEAN PUBLIC FOOTER (ZERO /admin LINK EXPOSED!) */}
      <footer className="border-t border-[#F6F1E9]/10 bg-[#1F1D1B] py-10 text-[#F6F1E9]/75">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
          <div className="space-y-2.5">
            <Image
              src="/images/nasims-wordmark.png"
              alt="Nasim’s"
              width={110}
              height={34}
              className="h-7 w-auto object-contain"
            />
            <p className="max-w-md text-xs leading-relaxed text-[#F6F1E9]/65">
              Calgary, Alberta • Weekly High-Protein Saturday Food Drop. Permitted Food Service
              compliant with AHS Food Regulation AR 31/2006 & City of Calgary Bylaw 1P2007.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <a
              href="mailto:vmnasims@gmail.com"
              className="text-[#F6F1E9]/85 transition hover:text-[#E2B660]"
            >
              vmnasims@gmail.com
            </a>
            <span className="text-[#F6F1E9]/25">•</span>
            <span className="text-[#F6F1E9]/60">© {new Date().getFullYear()} Nasim’s Calgary</span>
          </div>
        </div>
      </footer>

      {/* STICKY FLOATING CHECKOUT BAR (APPEARS AS SOON AS USER ADDS ANY ITEM!) */}
      {cartItemCount > 0 && !drawerOpen && (
        <div className="fixed bottom-4 left-1/2 z-40 w-[calc(100%-2rem)] max-w-lg -translate-x-1/2">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl border border-[#E2B660]/40 bg-[#1F1D1B]/95 px-5 py-3.5 text-[#F6F1E9] shadow-2xl backdrop-blur-md transition hover:bg-[#1F1D1B]"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#C85A32] text-sm font-extrabold tabular-nums">
                {cartItemCount}
              </span>
              <div className="text-left">
                <p className="text-sm font-bold">
                  View Your Saturday Box
                </p>
                <p className="text-xs text-[#E2B660] tabular-nums">
                  {cartTotalProtein}g Total Protein • ${cartSubtotal.toFixed(2)} CAD
                </p>
              </div>
            </div>
            <span className="rounded-xl bg-[#C85A32] px-4 py-2 text-xs font-bold text-white">
              Checkout →
            </span>
          </button>
        </div>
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
