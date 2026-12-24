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
  Info,
  Mail,
  PackageCheck,
  Phone,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { DropConfig, MenuCategory, MenuItem, PickupSlot } from "@/lib/types";
import { downloadDropCalendarReminder } from "@/lib/calendarIcs";
import { getEffectiveStoreState } from "@/lib/dropWindow";
import { resolveMacrosForChoice } from "@/lib/nutrition";
import { CountdownPill } from "./CountdownPill";
import { CartEntry, CheckoutDrawer } from "./CheckoutDrawer";

interface LandingClientProps {
  initialDrop: DropConfig;
  initialMenu: MenuItem[];
  initialSlots: PickupSlot[];
  initialWaitlistCount: number;
  initialVipToken?: string;
}

function buildFaqs(weeklyBoxCap: number, startingPerPerson: string) {
  return [
    {
      q: "How many people does each box feed?",
      a: `Every Bowl and Baked Rigatoni tray feeds 2 generously (51g–54g protein per person), and our huge 10×18 Crispy Square Pan Pizza easily feeds 4 — priced from $${startingPerPerson} per person and built for couples, families, or high-protein meal prep.`,
    },
    {
      q: "Is your beef and chicken Halal?",
      a: "Yes — Halal-certified Alberta beef and chicken are available on every meat dish. Each meat card is marked Halal Available, and you can also leave a Halal confirmation note at checkout.",
    },
    {
      q: "Why is ordering open for 48 hours (Wed Noon – Fri Noon)?",
      a: `We cook strictly to order in a single ${weeklyBoxCap}-box batch. Menu previews go out Tuesday at 6:00 PM MST, VIP members get 1-hour early access Wednesday at 11:00 AM MST, and public ordering runs Wednesday 12:00 PM – Friday 12:00 PM MST so we can source fresh cuts Friday afternoon and fire everything fresh Saturday morning.`,
    },
    {
      q: "Which Saturday pickup wave should I pick — Lunch or Dinner?",
      a: "Wave 1 (12:30 PM – 2:30 PM) is built for Saturday lunch and post-workout fuel. Wave 2 (4:30 PM – 6:30 PM) is ideal for Saturday family dinner or Sunday meal prep. Every savory dish leaves our kitchen 100% fully cooked and served hot (≥ 60°C), while tiramisu and sauces are packed chilled (≤ 4°C).",
    },
    {
      q: "What is your cancellation & late-pickup policy?",
      a: "Orders cancelled more than 24 hours before Saturday pickup are refundable (minus non-refundable card processing fees). Within 24 hours, orders are non-refundable because ingredients are already sourced and prepped. Running more than 15 minutes late? Call or text 587-401-0456 and we’ll hold your bag safely.",
    },
    {
      q: "Are you AHS permitted and food-safety certified?",
      a: "100%. All meals are prepared fresh Saturday morning in a permitted Calgary commercial kitchen by an Alberta Certified Food Handler, hot-held and sealed at ≥ 60°C in strict compliance with AHS Food Regulation AR 31/2006.",
    },
  ];
}

export function LandingClient({
  initialDrop,
  initialMenu,
  initialSlots,
  initialWaitlistCount,
  initialVipToken,
}: LandingClientProps) {
  const [drop, setDrop] = useState<DropConfig>(initialDrop);
  const [menu, setMenu] = useState<MenuItem[]>(initialMenu);
  const [slots, setSlots] = useState<PickupSlot[]>(initialSlots);
  const [waitlistCount, setWaitlistCount] = useState<number>(initialWaitlistCount);
  const hasVipPass = Boolean(initialVipToken);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const windowInfo = useMemo(
    () => getEffectiveStoreState(drop, nowMs, { vipEarlyAccess: hasVipPass }),
    [drop, nowMs, hasVipPass]
  );
  const isLive = windowInfo.isAcceptingOrders;
  const isUpcoming = windowInfo.state === "UPCOMING";
  const isSoldOut = windowInfo.state === "SOLD_OUT";
  const isVipEarlyWindow = windowInfo.isVipEarlyWindow;
  const activeServiceLabel = windowInfo.serviceDateLabel;

  const [categoryFilter, setCategoryFilter] = useState<"ALL" | MenuCategory>("ALL");
  const [proteinChoiceBySku, setProteinChoiceBySku] = useState<Record<string, string>>(
    () => {
      const map: Record<string, string> = {};
      initialMenu.forEach((m) => {
        if (m.protein_choices?.[0]) {
          map[m.sku] = m.protein_choices[0];
        }
      });
      return map;
    }
  );

  const [openDetailsSku, setOpenDetailsSku] = useState<string | null>(null);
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
  const [wlError, setWlError] = useState<string | null>(null);
  const [wlResult, setWlResult] = useState<{
    vipNumber: number;
    message: string;
  } | null>(null);
  const [paidOrderBanner, setPaidOrderBanner] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const ord = sp.get("order");
    const paid = sp.get("paid");
    if (ord && paid === "1") {
      setPaidOrderBanner(ord);
      sp.delete("order");
      sp.delete("paid");
      const nextUrl = sp.toString()
        ? `${window.location.pathname}?${sp.toString()}`
        : window.location.pathname;
      window.history.replaceState({}, "", nextUrl);
    }
  }, []);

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

  const weeklyBoxCap = Math.max(1, drop.weekly_box_cap || 60);
  const startingPerPerson = useMemo(() => {
    const mains = menu.filter((m) => m.category === "MAIN_BOX" && m.is_active);
    if (!mains.length) return "10.50";
    const lowest = Math.min(
      ...mains.map((m) => m.base_price / Math.max(1, m.servings_per_box))
    );
    return lowest.toFixed(2);
  }, [menu]);
  const FAQS = useMemo(
    () => buildFaqs(weeklyBoxCap, startingPerPerson),
    [weeklyBoxCap, startingPerPerson]
  );

  const { remainingMainBoxes, totalMainCapacity } = useMemo(() => {
    const activeMains = menu.filter((m) => m.category === "MAIN_BOX");
    const totalSold = activeMains.reduce((sum, m) => sum + Math.max(0, m.sold_qty), 0);
    const sumSkuCaps = activeMains.reduce((sum, m) => sum + Math.max(0, m.initial_cap), 0);
    const sumSkuRem = activeMains.reduce(
      (sum, m) => sum + Math.max(0, m.initial_cap - m.sold_qty),
      0
    );
    const masterRem = Math.max(0, weeklyBoxCap - totalSold);
    return {
      totalMainCapacity: Math.min(weeklyBoxCap, sumSkuCaps),
      remainingMainBoxes: Math.min(masterRem, sumSkuRem),
    };
  }, [menu, weeklyBoxCap]);

  const claimedPct =
    totalMainCapacity > 0
      ? Math.round(((totalMainCapacity - remainingMainBoxes) / totalMainCapacity) * 100)
      : 0;

  // Honest status pill: never show fake urgency when ordering is closed!
  const headerStatusLabel = isUpcoming
    ? "Opens Wed 12:00 PM MST"
    : isSoldOut || remainingMainBoxes === 0
    ? "This Week Sold Out"
    : !isLive
    ? "Next Drop Wed 12:00 PM"
    : remainingMainBoxes < 10
    ? "Less than 10 boxes left"
    : `${remainingMainBoxes} boxes open`;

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
    (sum, c) =>
      sum + resolveMacrosForChoice(c.item, c.protein_choice).protein_grams * c.quantity,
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
    setCart((prev) => {
      const target = prev.find((c) => c.key === key);
      if (!target) return prev;
      if (delta > 0) {
        const currentMainBoxes = prev
          .filter((c) => c.item.category === "MAIN_BOX")
          .reduce((sum, c) => sum + c.quantity, 0);
        if (target.item.category === "MAIN_BOX" && currentMainBoxes + delta > maxBoxesPerOrder) {
          setCapNotice(
            `Limit ${maxBoxesPerOrder} main boxes per order so more Calgary households can grab this week's batch.`
          );
          setTimeout(() => setCapNotice(null), 4000);
          return prev;
        }
        const skuTotalInCart = prev
          .filter((c) => c.item.sku === target.item.sku)
          .reduce((sum, c) => sum + c.quantity, 0);
        const skuLeft = Math.max(0, target.item.initial_cap - target.item.sold_qty);
        const effectiveLeft =
          target.item.category === "MAIN_BOX"
            ? Math.min(skuLeft, remainingMainBoxes)
            : skuLeft;
        if (skuTotalInCart + delta > effectiveLeft) {
          setCapNotice(`Only ${effectiveLeft} left for ${target.item.name} in this batch.`);
          setTimeout(() => setCapNotice(null), 4000);
          return prev;
        }
      }
      return prev
        .map((c) => (c.key === key ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0);
    });
  }

  async function handleWaitlistSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!wlPhone.trim() && !wlEmail.trim()) return;
    setWlSubmitting(true);
    setWlResult(null);
    setWlError(null);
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
      } else {
        setWlError(data.error || "Could not join the VIP list. Please check your details.");
      }
    } catch {
      setWlError("Network error — please try again.");
    } finally {
      setWlSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#2B3529] text-[#F6F1E9] pb-24 sm:pb-0">
      {/* POST-SQUARE PAYMENT CONFIRMATION BANNER */}
      {paidOrderBanner && (
        <div className="border-b border-emerald-400/30 bg-emerald-900/95 px-4 py-3 text-center text-xs font-semibold text-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              Payment received! Order <strong>{paidOrderBanner}</strong> is confirmed — check your
              inbox for your receipt from <strong>orders@nasims.ca</strong>.
            </span>
            <button
              type="button"
              onClick={() => setPaidOrderBanner(null)}
              className="rounded-lg bg-white/15 px-2.5 py-1 text-[11px] font-bold hover:bg-white/25"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* VIP 1-HOUR EARLY ACCESS ACTIVE RIBBON */}
      {hasVipPass && (
        <div className="border-b border-[#E2B660]/40 bg-[#C9963B] px-4 py-2 text-center text-xs font-extrabold text-[#1F1D1B]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            {isVipEarlyWindow
              ? "VIP 1-Hour Early Access UNLOCKED — Ordering Live Now Before Public Noon Release!"
              : isUpcoming
              ? "VIP Pass Recognized — Your Private Ordering Unlocks 1 Hour Early (Wed 11:00 AM MST)!"
              : "VIP Pass Active — Welcome Back to Nasim’s Calgary!"}
          </span>
        </div>
      )}

      {/* SLIM CATERING / TEAM ORDER UTILITY BAR */}
      <div className="border-b border-[#F6F1E9]/10 bg-[#1F1D1B] px-4 py-2 text-center text-xs text-[#F6F1E9]/85">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#E2B660]">
            <Users className="h-3.5 w-3.5" />
            Feeding 15+ (Teams, Gyms, Office or Family)?
          </span>
          <a
            href="tel:+15874010456"
            className="inline-flex items-center gap-1 font-bold text-[#F6F1E9] underline decoration-[#E2B660]/60 underline-offset-2 hover:text-[#E2B660]"
          >
            <Phone className="h-3 w-3" />
            587-401-0456
          </a>
          <span className="text-[#F6F1E9]/30">•</span>
          <a
            href="mailto:hello@nasims.ca?subject=Nasim's%20Calgary%20Catering%20Inquiry%20(15%2B%20Guests)"
            className="inline-flex items-center gap-1 font-bold text-[#F6F1E9] underline decoration-[#E2B660]/60 underline-offset-2 hover:text-[#E2B660]"
          >
            <Mail className="h-3 w-3" />
            Book Catering → hello@nasims.ca
          </a>
        </div>
      </div>

      {/* STICKY CLEAN TOP BAR */}
      <header className="sticky top-0 z-40 border-b border-[#F6F1E9]/10 bg-[#2B3529]/95 backdrop-blur-md">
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

          <nav className="hidden items-center gap-6 text-sm font-medium text-[#F6F1E9]/85 md:flex">
            <a href="#menu" className="transition hover:text-[#E2B660]">
              Menu
            </a>
            <a href="#the-kitchen" className="transition hover:text-[#E2B660]">
              The Kitchen
            </a>
            <a href="#pickup-delivery" className="transition hover:text-[#E2B660]">
              Pickup & Delivery
            </a>
            <a href="#vip-list" className="transition hover:text-[#E2B660]">
              VIP List
            </a>
            <a href="#catering" className="font-semibold text-[#E2B660] transition hover:text-white">
              Catering (15+)
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#E2B660]/30 bg-[#1F1D1B]/60 px-3 py-1.5 text-xs font-semibold tabular-nums text-[#E2B660] lg:inline-flex">
              <span
                className={`h-2 w-2 rounded-full ${
                  isLive ? "animate-pulse bg-emerald-400" : "bg-[#C85A32]"
                }`}
              />
              {headerStatusLabel}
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

      {/* SECTION 1: REAL-SCALE HERO */}
      <section className="relative overflow-hidden bg-[#1F1D1B] py-14 sm:py-24">
        <Image
          src="/images/hero-real-scale.jpg"
          alt="Nasim's Calgary high-protein Saturday boxes in real takeout containers"
          fill
          priority
          className="object-cover object-center opacity-50"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1F1D1B] via-[#1F1D1B]/65 to-[#2B3529]/55" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#1F1D1B]/95 via-[#1F1D1B]/72 to-transparent" />

        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl space-y-6">
            <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#E2B660]/35 bg-[#1F1D1B]/80 px-3.5 py-1.5 text-xs font-semibold text-[#E2B660] backdrop-blur-sm">
              <Flame className="h-3.5 w-3.5 text-[#C85A32]" />
              <span>
                Calgary Family Kitchen • {activeServiceLabel} Drop • Strictly {weeklyBoxCap} Boxes
              </span>
            </div>

            <h1 className="text-4xl font-extrabold leading-[1.08] tracking-tight text-[#F6F1E9] sm:text-6xl">
              Protein First. Real Cuts.
              <br />
              <span className="text-[#E2B660]">Cooked Fresh Saturday.</span>
            </h1>

            <p className="max-w-xl text-base leading-relaxed text-[#F6F1E9]/90 sm:text-lg">
              Shareable boxes (feeding 2–4) packed with{" "}
              <strong className="font-semibold text-white">102g–112g of clean protein</strong>{" "}
              starting at <strong className="font-semibold text-white">${startingPerPerson} / person</strong>.
              Pre-order during our <strong className="font-semibold text-white">48-hour window</strong>{" "}
              (Wed Noon – Fri Noon MST; VIPs Wed 11 AM) and pick up Saturday in our{" "}
              <strong className="font-semibold text-white">Lunch (12:30–2:30 PM)</strong> or{" "}
              <strong className="font-semibold text-white">Dinner (4:30–6:30 PM)</strong> wave.
            </p>

            {/* Countdown + Honest Status */}
            <div className="space-y-3">
              <CountdownPill
                targetIso={
                  isLive
                    ? windowInfo.closesAtIso
                    : hasVipPass
                    ? windowInfo.vipOpensAtIso
                    : windowInfo.opensAtIso
                }
                fallbackDay={isLive ? "FRI" : "WED"}
                labelPrefix={
                  isVipEarlyWindow
                    ? "VIP EARLY ACCESS OPEN • PUBLIC OPENS AT NOON"
                    : isLive
                    ? "48-HR WINDOW CLOSES FRI 12:00 PM MST"
                    : hasVipPass
                    ? "YOUR VIP 1-HR EARLY ACCESS OPENS WED 11:00 AM MST"
                    : "NEXT 48-HR DROP OPENS WED 12:00 PM MST"
                }
              />

              {isLive ? (
                <div className="max-w-md rounded-2xl border border-[#F6F1E9]/15 bg-[#1F1D1B]/85 p-3.5 backdrop-blur-md">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-[#F6F1E9]/85">
                      {activeServiceLabel} Batch Availability
                    </span>
                    <span className="font-bold text-[#E2B660] tabular-nums">
                      {remainingMainBoxes === 0
                        ? "Sold Out"
                        : remainingMainBoxes < 10
                        ? "Less than 10 boxes left"
                        : `${remainingMainBoxes} of ${totalMainCapacity} boxes open`}
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-[#3D4A3A]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#C9963B] to-[#C85A32]"
                      style={{ width: `${Math.max(8, claimedPct)}%` }}
                    />
                  </div>
                  <p className="mt-2 text-[11px] text-[#F6F1E9]/70">
                    Limit {maxBoxesPerOrder} main boxes per order • Locks Friday at noon MST or
                    when sold out.
                  </p>
                </div>
              ) : (
                <div className="max-w-lg rounded-2xl border border-[#E2B660]/40 bg-[#1F1D1B]/85 p-4 backdrop-blur-md">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#E2B660]">
                    {isSoldOut
                      ? `${activeServiceLabel} Batch Sold Out`
                      : isUpcoming
                      ? `Pre-Ordering for ${activeServiceLabel} Opens Wed 12:00 PM MST`
                      : "This Week’s 48-Hour Window Has Closed"}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#F6F1E9]/85">
                    Preview the full menu, macros, and pricing below right now. Join the VIP list
                    for Tuesday 6 PM menu drops and{" "}
                    <strong className="text-white">Wednesday 11:00 AM early access</strong>.
                  </p>
                </div>
              )}
            </div>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {isLive ? (
                <a
                  href="#menu"
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#C85A32] px-7 py-4 text-base font-bold text-[#F6F1E9] shadow-xl shadow-[#C85A32]/25 transition hover:bg-[#A94724]"
                >
                  Order {activeServiceLabel}’s Batch
                  <ArrowDown className="h-4 w-4" />
                </a>
              ) : (
                <a
                  href="#vip-list"
                  className="inline-flex items-center gap-2 rounded-2xl bg-[#C85A32] px-7 py-4 text-base font-bold text-[#F6F1E9] shadow-xl shadow-[#C85A32]/25 transition hover:bg-[#A94724]"
                >
                  <BellRing className="h-4 w-4" />
                  Join VIP List (Wed 11 AM Access)
                </a>
              )}
              <button
                type="button"
                onClick={() =>
                  downloadDropCalendarReminder(windowInfo.opensAtIso, drop.title)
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

            {/* Honest Trust Strip */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs font-medium text-[#F6F1E9]/85">
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-emerald-400" />
                Halal Alberta Beef & Chicken Available
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#E2B660]" />
                From ${startingPerPerson} / Person (Feeds 2–4)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Check className="h-4 w-4 text-[#E2B660]" />
                AHS Permitted Commercial Kitchen
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: 3-STEP WEEKLY CADENCE */}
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
                  48-Hour Pre-Order Window
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[#F6F1E9]/80">
                  Menu preview drops <strong>Tue 6 PM</strong>. VIPs order{" "}
                  <strong>Wed 11 AM</strong>; public opens <strong>Wed 12 PM – Fri 12 PM</strong>{" "}
                  (capped at {weeklyBoxCap} boxes).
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
                <p className="mt-1 text-sm leading-relaxed text-[#F6F1E9]/80">
                  Fresh cuts sourced Friday afternoon. Mom, Dad, and I fire everything Saturday
                  morning in our permitted Calgary commercial kitchen.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 rounded-2xl border border-[#F6F1E9]/10 bg-[#2B3529] p-5">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#F6F1E9] text-sm font-extrabold text-[#1F1D1B]">
                3
              </div>
              <div>
                <h2 className="text-base font-bold text-[#F6F1E9]">
                  Two Saturday Pickup Waves
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[#F6F1E9]/80">
                  Choose <strong>Lunch / Post-Workout (12:30–2:30 PM)</strong>,{" "}
                  <strong>Dinner / Meal Prep (4:30–6:30 PM)</strong>, or Calgary T2/T3 delivery.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 3: FOCUSED 7-SKU LAUNCH MENU (EXACT MACRO MATH, PER-PERSON ANCHOR, HALAL & ALLERGENS) */}
      <section id="menu" className="bg-[#2B3529] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-[#E2B660]">
                {activeServiceLabel} Menu • Focused Small-Batch Lineup
              </p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#F6F1E9] sm:text-4xl">
                3 Hot Mains. Mom’s Dessert. Real Macros.
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#F6F1E9]/80 sm:text-base">
                Generous shareable boxes feeding 2–4 people (from{" "}
                <strong className="text-white">${startingPerPerson} / person</strong>) and every calorie count is
                verified against exact macro math (<span className="tabular-nums">4P + 4C + 9F</span>).
              </p>
            </div>

            {/* Category Tabs */}
            <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
              {(
                [
                  { id: "ALL", label: `Full Menu (${menu.length})` },
                  { id: "MAIN_BOX", label: "3 Hot Mains" },
                  { id: "DESSERT", label: "Mom’s Dessert" },
                  { id: "ADD_ON", label: "Fantasy Bread, Protein & Dip" },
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
              const skuRemaining = Math.max(0, item.initial_cap - item.sold_qty);
              const remaining =
                item.category === "MAIN_BOX"
                  ? Math.min(skuRemaining, remainingMainBoxes)
                  : skuRemaining;
              const soldOut = remaining === 0;
              const perPersonPrice = item.base_price / Math.max(1, item.servings_per_box);
              const selectedProtein = item.protein_choices
                ? proteinChoiceBySku[item.sku] || item.protein_choices[0]
                : undefined;
              const activeMacros = resolveMacrosForChoice(item, selectedProtein);
              const wasJustAdded = justAddedSku === item.sku;
              const detailsOpen = openDetailsSku === item.sku;

              // Honest stock badge: ONLY shown while ordering is LIVE!
              const liveStockBadge = !isLive
                ? null
                : soldOut
                ? { text: "Sold Out", cls: "bg-[#1F1D1B]/90 text-[#F6F1E9]/75" }
                : remaining <= 5
                ? { text: `Only ${remaining} left`, cls: "bg-[#C85A32] text-white" }
                : remaining < 10
                ? { text: "Less than 10 left", cls: "bg-[#C9963B] text-[#1F1D1B]" }
                : null;

              return (
                <article
                  key={item.id}
                  className="group flex flex-col overflow-hidden rounded-3xl border border-[#1F1D1B]/15 bg-[#F6F1E9] text-[#1F1D1B] shadow-xl transition duration-200 hover:shadow-2xl"
                >
                  {/* Authentic Window-Lit Photo */}
                  <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#1F1D1B]">
                    <Image
                      src={item.image_url}
                      alt={item.name}
                      fill
                      className={`object-cover transition duration-500 group-hover:scale-[1.03] ${
                        isLive && soldOut ? "grayscale opacity-60" : ""
                      }`}
                      sizes="(max-width: 768px) 100vw, 560px"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1F1D1B]/65 via-transparent to-transparent" />

                    {/* Top-Left Badges: Oversized First-Sight Protein + Halal Available */}
                    <div className="absolute left-3.5 top-3.5 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-baseline gap-1.5 rounded-full border border-[#1F1D1B]/15 bg-[#E2B660] px-3.5 py-1.5 text-[#1F1D1B] shadow-lg tabular-nums">
                        <span className="text-base font-black leading-none tracking-tight sm:text-lg">
                          {activeMacros.protein_grams}g
                        </span>
                        <span className="text-[11px] font-extrabold uppercase tracking-wider">
                          Protein
                        </span>
                        <span className="text-xs font-bold opacity-80">
                          • Feeds {item.servings_per_box}
                        </span>
                      </span>
                      {item.halal_available && (
                        <span className="inline-flex items-center rounded-full bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-md">
                          Halal Available
                        </span>
                      )}
                    </div>

                    {/* Top-Right Honest Stock Badge (Hidden when ordering is closed!) */}
                    {liveStockBadge && (
                      <div className="absolute right-3.5 top-3.5">
                        <span
                          className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold tabular-nums shadow-sm ${liveStockBadge.cls}`}
                        >
                          {liveStockBadge.text}
                        </span>
                      </div>
                    )}

                    {/* Bottom-Left Serving Style Badge */}
                    {item.serving_style && (
                      <div className="absolute bottom-3 left-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold backdrop-blur-sm ${
                            item.serving_style.toLowerCase().includes("chilled")
                              ? "bg-[#1F1D1B]/85 text-sky-200 border border-sky-300/30"
                              : "bg-[#1F1D1B]/85 text-[#F6F1E9]"
                          }`}
                        >
                          {item.serving_style.toLowerCase().includes("chilled") ? (
                            <span className="h-2 w-2 rounded-full bg-sky-300" />
                          ) : (
                            <Flame className="h-3 w-3 text-[#E2B660]" />
                          )}
                          {item.serving_style}
                        </span>
                      </div>
                    )}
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
                        {/* Price + Per-Person Anchor */}
                        <div className="shrink-0 text-right tabular-nums">
                          <span className="block text-2xl font-extrabold leading-none text-[#1F1D1B]">
                            ${item.base_price}
                          </span>
                          <span className="mt-1 inline-block rounded-md bg-[#2B3529]/10 px-1.5 py-0.5 text-[11px] font-bold text-[#2B3529]">
                            ${perPersonPrice.toFixed(2)} /{" "}
                            {item.sku === "NSM-07" ? "cup" : "person"}
                          </span>
                        </div>
                      </div>

                      <p className="mt-2.5 text-sm leading-relaxed text-[#3D3935]">
                        {item.description}
                      </p>

                      {/* Verified Macro Row (4P + 4C + 9F) — Updates Live by Selected Protein */}
                      <div className="mt-4 flex flex-wrap items-center gap-x-3.5 gap-y-1 rounded-xl bg-[#FCF9F4] px-3.5 py-2 text-xs font-medium text-[#3D3935] tabular-nums">
                        <span>
                          <strong className="text-[#C85A32]">{activeMacros.protein_grams}g</strong> Protein
                        </span>
                        <span>•</span>
                        <span>
                          <strong>{activeMacros.carbs_grams}g</strong> Carbs
                        </span>
                        <span>•</span>
                        <span>
                          <strong>{activeMacros.fat_grams}g</strong> Fat
                        </span>
                        <span>•</span>
                        <span>
                          <strong>{activeMacros.calories.toLocaleString()}</strong> kcal
                        </span>
                      </div>
                    </div>

                    <div className="mt-5 space-y-3">
                      {/* Inline Protein Selector */}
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
                                  disabled={isLive && soldOut}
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
                        disabled={(isLive && soldOut) || !isLive}
                        onClick={() => handleQuickAdd(item)}
                        className={`flex w-full items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-bold transition disabled:cursor-not-allowed disabled:bg-[#6A645E]/30 disabled:text-[#3D3935] ${
                          wasJustAdded
                            ? "bg-[#2B3529] text-[#E2B660]"
                            : "bg-[#C85A32] text-[#F6F1E9] hover:bg-[#A94724]"
                        }`}
                      >
                        {isLive && soldOut ? (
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

                      {/* Collapsible Allergens & Heating Guide */}
                      <button
                        type="button"
                        onClick={() =>
                          setOpenDetailsSku(detailsOpen ? null : item.sku)
                        }
                        className="flex w-full items-center justify-center gap-1.5 text-xs font-semibold text-[#6A645E] transition hover:text-[#1F1D1B]"
                      >
                        <Info className="h-3.5 w-3.5" />
                        <span>
                          {detailsOpen
                            ? "Hide allergens & heating guide"
                            : "Allergens, packaging & heating guide"}
                        </span>
                        <ChevronDown
                          className={`h-3.5 w-3.5 transition ${
                            detailsOpen ? "rotate-180" : ""
                          }`}
                        />
                      </button>
                      {detailsOpen && (
                        <div className="space-y-1.5 rounded-xl bg-[#FCF9F4] p-3.5 text-xs leading-relaxed text-[#3D3935]">
                          {item.allergens && (
                            <p>
                              <strong className="text-[#1F1D1B]">Allergens:</strong>{" "}
                              {item.allergens}
                            </p>
                          )}
                          <p>
                            <strong className="text-[#1F1D1B]">Packaging:</strong>{" "}
                            {item.vessel_label}
                          </p>
                          <p>
                            <strong className="text-[#1F1D1B]">Heating / Prep:</strong>{" "}
                            {item.reheating_instructions}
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

      {/* SECTION 4: "THE KITCHEN" — REAL CALGARY FAMILY STORY (MOM & DAD PORTRAIT) */}
      <section
        id="the-kitchen"
        className="border-t border-[#F6F1E9]/10 bg-[#232B21] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid items-center gap-8 rounded-3xl border border-[#F6F1E9]/10 bg-[#2B3529] p-6 sm:p-10 lg:grid-cols-12">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#1F1D1B] shadow-2xl lg:col-span-6">
              <Image
                src="/images/the-kitchen-family.jpg"
                alt="Mom and Dad in the Nasim's Calgary kitchen holding warm blistered fantasy bread"
                fill
                className="object-cover object-center"
                sizes="(max-width: 1024px) 100vw, 540px"
              />
            </div>

            <div className="space-y-4 lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E2B660]/15 px-3 py-1 text-xs font-bold uppercase tracking-wider text-[#E2B660]">
                The Kitchen
              </span>
              <h2 className="text-3xl font-extrabold tracking-tight text-[#F6F1E9] sm:text-4xl">
                One Family. One Permitted Kitchen. Zero Shortcuts.
              </h2>
              <p className="text-sm leading-relaxed text-[#F6F1E9]/85 sm:text-base">
                No venture-backed ghost kitchen and no mystery factory trays, just our family
                cooking side by side in a permitted Calgary commercial kitchen every Saturday
                morning. Together, we hand-craft the warm blistered fantasy breads and our
                signature lighter espresso tiramisu, tend the live-fire grill, and pull every huge
                18&quot; Detroit-style pizza and baked rigatoni pan straight from the oven. Every
                box goes out hot, honest, and portioned like we’re feeding our own table.
              </p>
              <div className="flex flex-wrap gap-3 pt-2 text-xs font-semibold text-[#E2B660]">
                <span className="rounded-xl bg-[#1F1D1B]/60 px-3 py-2">
                  Alberta Certified Food Handler
                </span>
                <span className="rounded-xl bg-[#1F1D1B]/60 px-3 py-2">
                  AHS Permitted (AR 31/2006)
                </span>
                <span className="rounded-xl bg-[#1F1D1B]/60 px-3 py-2">
                  Halal Beef & Chicken Available
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 5: COMPLIANT SATURDAY HANDOFF (DUAL PICKUP WAVES + CALGARY ZONE DELIVERY) */}
      <section
        id="pickup-delivery"
        className="bg-[#F6F1E9] py-16 text-[#1F1D1B] sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-widest text-[#C85A32]">
              Saturday Pickup Waves & Delivery
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">
              Two Clean Ways to Get Your Batch Hot
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#3D3935] sm:text-base">
              Pick the Saturday wave that matches your schedule —{" "}
              <strong>Lunch / Post-Workout (12:30–2:30 PM)</strong> or{" "}
              <strong>Dinner / Sunday Meal Prep (4:30–6:30 PM)</strong> — or let us deliver
              straight to your door across Calgary.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {/* Option 1: Permitted Commercial Kitchen Pickup */}
            <div className="rounded-3xl border border-[#1F1D1B]/12 bg-[#FCF9F4] p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2B3529] text-[#E2B660]">
                  <Clock className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-[#2B3529]/10 px-3 py-1 text-xs font-bold text-[#2B3529]">
                  FREE PICKUP
                </span>
              </div>
              <h3 className="mt-5 text-xl font-bold">
                Permitted Calgary Commercial Kitchen Pickup
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#3D3935]">
                Convenient pickup at <strong>{drop.pickup_location_label}</strong>. Choose
                between two dedicated Saturday waves so your food never sits:
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <div className="rounded-xl bg-[#F6F1E9] p-3 text-xs">
                  <p className="font-bold text-[#2B3529]">Wave 1 • Lunch / Post-Workout</p>
                  <p className="mt-0.5 font-semibold text-[#3D3935] tabular-nums">
                    12:30 PM – 2:30 PM
                  </p>
                </div>
                <div className="rounded-xl bg-[#F6F1E9] p-3 text-xs">
                  <p className="font-bold text-[#2B3529]">Wave 2 • Dinner / Meal Prep</p>
                  <p className="mt-0.5 font-semibold text-[#3D3935] tabular-nums">
                    4:30 PM – 6:30 PM
                  </p>
                </div>
              </div>
            </div>

            {/* Option 2: Calgary Zone Delivery */}
            <div className="rounded-3xl border border-[#1F1D1B]/12 bg-[#FCF9F4] p-6 sm:p-7">
              <div className="flex items-center justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2B3529] text-[#E2B660]">
                  <Truck className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-[#C9963B]/20 px-3 py-1 text-xs font-bold text-[#7A5413]">
                  ${drop.flat_delivery_fee} Flat • Free ${drop.free_delivery_threshold}+
                </span>
              </div>
              <h3 className="mt-5 text-xl font-bold">Calgary Zone-Batched Delivery</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#3D3935]">
                Direct Saturday drop-off across Calgary <strong>T2 & T3</strong> postal codes.
                Strictly capped at <strong>{drop.max_delivery_stops} route stops per drop</strong> so every insulated bag
                arrives hot — with a live text ETA 20 minutes before arrival.
              </p>
              <p className="mt-4 rounded-xl bg-[#F6F1E9] p-3 text-xs font-medium text-[#3D3935]">
                Order ${drop.free_delivery_threshold}+ (e.g., two main boxes + Mom’s tiramisu) and Saturday delivery is{" "}
                <strong>automatically FREE</strong>.
              </p>
            </div>
          </div>

          {/* 3 Plain-English Quality Pillars (No Jargon, No Seed-Oil Trap!) */}
          <div className="mt-12 grid gap-4 border-t border-[#1F1D1B]/10 pt-10 sm:grid-cols-3">
            <div className="flex items-start gap-3">
              <UtensilsCrossed className="mt-0.5 h-5 w-5 shrink-0 text-[#C85A32]" />
              <div>
                <h4 className="text-sm font-bold">Protein first. Real cuts. Zero fillers.</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#3D3935]">
                  Generous portions of AAA Alberta beef, saffron chicken, and whipped ricotta
                  — verified to exact macro math.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#C85A32]" />
              <div>
                <h4 className="text-sm font-bold">Built to Travel Crisp & Hot</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#3D3935]">
                  Crispy tahdig travels in a dry sleeve, baked rigatoni stays bubbling in foil
                  pans, and fully baked square pan pies travel hot in vented boxes — with quick
                  reheating tips included for leftovers.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#C85A32]" />
              <div>
                <h4 className="text-sm font-bold">AHS Permitted Commercial Kitchen</h4>
                <p className="mt-1 text-xs leading-relaxed text-[#3D3935]">
                  Prepared by an Alberta Certified Food Handler under AHS Food Regulation AR
                  31/2006; hot dishes held and sealed ≥ 60°C.
                </p>
              </div>
            </div>
          </div>

          {/* CATERING & TEAM ORDERS CALLOUT */}
          <div
            id="catering"
            className="mt-12 flex flex-col justify-between gap-6 rounded-3xl border border-[#2B3529]/15 bg-[#2B3529] p-6 text-[#F6F1E9] sm:flex-row sm:items-center sm:p-8"
          >
            <div className="max-w-xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#E2B660]">
                Calgary Catering & Group Trays
              </p>
              <h3 className="mt-1 text-2xl font-extrabold">
                Feeding 15+? Book Nasim’s Catering.
              </h3>
              <p className="mt-1.5 text-sm text-[#F6F1E9]/80">
                Corporate lunches, hockey & gym teams, and Calgary family gatherings — full trays
                of Charred Beef & Saffron Chicken, Baked Rigatoni, Fantasy Bread, and Tiramisu (Halal
                available).
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <a
                href="tel:+15874010456"
                className="inline-flex items-center gap-2 rounded-xl bg-[#E2B660] px-5 py-3 text-sm font-bold text-[#1F1D1B] transition hover:bg-[#C9963B]"
              >
                <Phone className="h-4 w-4" />
                Call 587-401-0456
              </a>
              <a
                href="mailto:hello@nasims.ca?subject=Nasim's%20Calgary%20Catering%20Inquiry%20(15%2B%20Guests)"
                className="inline-flex items-center gap-2 rounded-xl border border-[#F6F1E9]/25 bg-[#1F1D1B]/60 px-5 py-3 text-sm font-bold text-[#F6F1E9] transition hover:border-[#E2B660]"
              >
                <Mail className="h-4 w-4 text-[#E2B660]" />
                hello@nasims.ca
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 6: HONEST VIP EARLY-ACCESS WAITLIST (TUESDAY 6 PM PREVIEW + WED 11 AM EARLY ACCESS) */}
      <section id="vip-list" className="bg-[#2B3529] py-16 sm:py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="rounded-3xl border border-[#E2B660]/35 bg-[#1F1D1B] p-6 sm:p-10">
            <div className="grid items-center gap-8 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-6">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C9963B]/20 px-3 py-1 text-xs font-bold text-[#E2B660]">
                  <Sparkles className="h-3.5 w-3.5" />
                  {waitlistCount >= 15
                    ? `1-Hour Early VIP Access • ${waitlistCount} Calgarians On List`
                    : "VIP Early Access — Order 1 Hour Before Public Release"}
                </span>
                <h2 className="text-3xl font-extrabold tracking-tight text-[#F6F1E9] sm:text-4xl">
                  Get the Menu Tuesday & Order First Wednesday
                </h2>
                <p className="text-sm leading-relaxed text-[#F6F1E9]/80 sm:text-base">
                  Because we cap every weekly batch at {weeklyBoxCap} boxes, popular dishes fill up fast. VIP
                  members get our weekly menu preview{" "}
                  <strong className="text-white">Tuesday at 6:00 PM MST</strong> and the private
                  ordering link <strong className="text-white">Wednesday at 11:00 AM MST</strong> —
                  a full hour before public ordering opens at noon.
                </p>
                <ul className="space-y-1.5 pt-1 text-xs text-[#F6F1E9]/75">
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#E2B660]" />
                    Weekly menu preview every Tuesday at 6:00 PM MST
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#E2B660]" />
                    First pick of Saturday Lunch (12:30–2:30 PM) & Dinner (4:30–6:30 PM) slots
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="h-4 w-4 text-[#E2B660]" />
                    Zero spam • Unsubscribe anytime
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
                          downloadDropCalendarReminder(windowInfo.opensAtIso, drop.title)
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
                    {wlError && (
                      <div className="rounded-xl border border-[#C85A32] bg-[#C85A32]/15 px-3.5 py-2.5 text-xs font-semibold text-[#F6F1E9]">
                        {wlError}
                      </div>
                    )}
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

      {/* CLEAN PUBLIC FOOTER */}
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
              Calgary, Alberta • Family-Run High-Protein Saturday Food Drop. AHS Permitted
              Commercial Food Service (AR 31/2006). Halal beef & chicken available.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
            <a
              href="tel:+15874010456"
              className="font-bold text-[#E2B660] transition hover:text-white"
            >
              Catering (15+): 587-401-0456
            </a>
            <span className="text-[#F6F1E9]/25">•</span>
            <a
              href="mailto:hello@nasims.ca"
              className="text-[#F6F1E9]/85 transition hover:text-[#E2B660]"
            >
              hello@nasims.ca
            </a>
            <span className="text-[#F6F1E9]/25">•</span>
            <span className="text-[#F6F1E9]/60">© {new Date().getFullYear()} Nasim’s Calgary</span>
          </div>
        </div>
      </footer>

      {/* STICKY FLOATING CHECKOUT BAR */}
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
                <p className="text-sm font-bold">View Your Saturday Box</p>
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

      {/* SLIDE-OVER CHECKOUT DRAWER */}
      <CheckoutDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        drop={drop}
        serviceDateLabel={activeServiceLabel}
        slots={slots}
        cart={cart}
        vipToken={initialVipToken}
        onUpdateQty={updateCartQty}
        onClearCart={() => setCart([])}
        onOrderComplete={refreshLiveDrop}
      />
    </div>
  );
}
