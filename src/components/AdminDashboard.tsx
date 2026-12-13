"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Bell,
  CheckCircle2,
  ChefHat,
  CopyPlus,
  CreditCard,
  Flame,
  LogOut,
  MapPin,
  Navigation,
  Package,
  Power,
  Receipt,
  RefreshCw,
  Send,
  Sliders,
  Sparkles,
  Truck,
} from "lucide-react";
import {
  DropConfig,
  DropStatus,
  FeedbackEntry,
  KitchenStatus,
  MenuItem,
  Order,
  PickupSlot,
  WaitlistSubscriber,
} from "@/lib/types";
import { CANADIAN_PAYMENT_GATEWAYS } from "@/lib/payments";

interface AdminSnapshot {
  drop: DropConfig;
  menu: MenuItem[];
  slots: PickupSlot[];
  orders: Order[];
  waitlist: WaitlistSubscriber[];
  feedback: FeedbackEntry[];
  telemetry: {
    grossRevenue: number;
    aov: number;
    aovTarget: number;
    paidOrderCount: number;
    totalProteinKg: number;
    remainingMainBoxes: number;
  };
  prepTotals: Record<string, number>;
  packagingCounts: Record<string, number>;
}

type AdminTab =
  | "drops"
  | "menu"
  | "kitchen"
  | "orders"
  | "logistics"
  | "marketing";

const KITCHEN_FLOW: KitchenStatus[] = [
  "QUEUED",
  "PREPPING",
  "IN_OVEN",
  "PACKED",
  "HANDED_OFF",
];

export function AdminDashboard() {
  const [data, setData] = useState<AdminSnapshot | null>(null);
  const [tab, setTab] = useState<AdminTab>("drops");
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const loadSnapshot = useCallback(async () => {
    const res = await fetch("/api/admin", { cache: "no-store" });
    if (res.status === 401) {
      window.location.reload();
      return;
    }
    if (res.ok) {
      setData(await res.json());
    }
  }, []);

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    window.location.reload();
  }

  useEffect(() => {
    loadSnapshot();
  }, [loadSnapshot]);

  async function runAction(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        setData(await res.json());
        setToast(successMsg);
        setTimeout(() => setToast(null), 3500);
      }
    } finally {
      setBusy(false);
    }
  }

  const deliveryOrders = useMemo(() => {
    if (!data) return [];
    const zoneOrder: Record<string, number> = {
      NW: 1,
      NE: 2,
      CENTRAL: 3,
      SW: 4,
      SE: 5,
    };
    return data.orders
      .filter((o) => o.fulfillment_type === "ZONE_DELIVERY" && o.payment_status === "PAID")
      .sort(
        (a, b) =>
          (zoneOrder[a.delivery_zone || "CENTRAL"] || 9) -
          (zoneOrder[b.delivery_zone || "CENTRAL"] || 9)
      );
  }, [data]);

  const curbsideOrders = useMemo(() => {
    if (!data) return [];
    return data.orders.filter(
      (o) => o.fulfillment_type !== "ZONE_DELIVERY" && o.payment_status === "PAID"
    );
  }, [data]);

  const googleMapsRouteUrl = useMemo(() => {
    if (!deliveryOrders.length) return "#";
    const origin = encodeURIComponent("16 Ave NW & Centre St N, Calgary, AB");
    const stops = deliveryOrders
      .map((o) => encodeURIComponent(`${o.delivery_address}, Calgary, AB`))
      .join("/");
    return `https://www.google.com/maps/dir/${origin}/${stops}`;
  }, [deliveryOrders]);

  if (!data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#242220] text-[#F5EFE6]">
        <div className="flex items-center gap-3 font-mono text-xs uppercase tracking-widest text-[#C9963B]">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Loading Nasim’s Agentic Command Center...
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#242220] text-[#F5EFE6]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#F5EFE6]/10 bg-[#2E392C]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F5EFE6]/15 bg-[#242220]/50 text-[#F5EFE6] transition hover:border-[#C9963B]"
              title="Back to Storefront"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Image
              src="/images/nasims-wordmark.png"
              alt="Nasim's"
              width={100}
              height={30}
              className="h-6 w-auto"
            />
            <span className="hidden rounded-full bg-[#C9963B]/20 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#C9963B] sm:inline">
              Agentic /admin
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 font-mono text-[11px] font-bold uppercase ${
                data.drop.status === "LIVE"
                  ? "bg-[#C9963B] text-[#242220]"
                  : "bg-[#C85A32] text-[#F5EFE6]"
              }`}
            >
              {data.drop.status}
            </span>
            <button
              type="button"
              onClick={loadSnapshot}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F5EFE6]/15 bg-[#242220]/40 text-[#F5EFE6] hover:border-[#C9963B]"
              title="Refresh Live Telemetry"
            >
              <RefreshCw className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[#F5EFE6]/15 bg-[#242220]/40 px-3 text-xs font-semibold text-[#F5EFE6] hover:border-[#C85A32] hover:text-[#C85A32]"
              title="Sign Out"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>

        {/* 6-Module Navigation Tabs (One-thumb mobile swipeable) */}
        <div className="no-scrollbar mx-auto flex max-w-7xl gap-1.5 overflow-x-auto px-4 pb-3 sm:px-6">
          {(
            [
              { id: "drops", label: "Drop Command", icon: Power },
              { id: "kitchen", label: "Kitchen Prep", icon: ChefHat },
              { id: "logistics", label: "Curbside & Routes", icon: Truck },
              { id: "orders", label: "Orders & Receipts", icon: Receipt },
              { id: "menu", label: "Menu & Macros", icon: Sliders },
              { id: "marketing", label: "Waitlist & SMS", icon: Bell },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 font-mono text-xs font-bold transition ${
                  active
                    ? "bg-[#F5EFE6] text-[#242220]"
                    : "bg-[#242220]/40 text-[#F5EFE6]/80 hover:bg-[#242220]/70"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-2xl border border-[#C9963B] bg-[#2E392C] px-4 py-3 font-mono text-xs font-bold text-[#F5EFE6] shadow-2xl">
          <CheckCircle2 className="h-4 w-4 text-[#C9963B]" />
          {toast}
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {/* MODULE 1: AUTONOMOUS DROP COMMAND CENTER */}
        {tab === "drops" && (
          <div className="space-y-6">
            {/* Telemetry KPIs */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#F5EFE6]/65">
                  Gross Revenue (CAD)
                </p>
                <p className="mt-2 font-mono text-3xl font-bold text-[#C9963B]">
                  ${data.telemetry.grossRevenue.toFixed(2)}
                </p>
                <p className="mt-1 text-xs text-[#F5EFE6]/70">
                  {data.telemetry.paidOrderCount} paid orders
                </p>
              </div>
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#F5EFE6]/65">
                  Average Order Value
                </p>
                <p className="mt-2 font-mono text-3xl font-bold text-[#F5EFE6]">
                  ${data.telemetry.aov.toFixed(2)}
                </p>
                <p className="mt-1 text-xs text-[#C9963B]">
                  Target: ${data.telemetry.aovTarget}+ CAD
                </p>
              </div>
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#F5EFE6]/65">
                  Remaining Main Boxes
                </p>
                <p className="mt-2 font-mono text-3xl font-bold text-[#F5EFE6]">
                  {data.telemetry.remainingMainBoxes}
                </p>
                <p className="mt-1 text-xs text-[#F5EFE6]/70">
                  Across 5 live-fire main SKUs
                </p>
              </div>
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-5">
                <p className="font-mono text-[11px] uppercase tracking-wider text-[#F5EFE6]/65">
                  Protein Engineered
                </p>
                <p className="mt-2 font-mono text-3xl font-bold text-[#C85A32]">
                  {data.telemetry.totalProteinKg} kg
                </p>
                <p className="mt-1 text-xs text-[#F5EFE6]/70">
                  Waitlist: {data.waitlist.length} subscribers
                </p>
              </div>
            </div>

            {/* State Machine Controls & Kill Switch */}
            <div className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-xl font-bold">
                    Drop State & Emergency Kill-Switch
                  </h2>
                  <Flame className="h-5 w-5 text-[#C85A32]" />
                </div>
                <p className="mt-1 text-xs text-[#F5EFE6]/70">
                  {data.drop.title} • {data.drop.service_date_label}
                </p>

                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {(["WAITLIST", "LIVE", "SOLD_OUT", "CLOSED"] as DropStatus[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          runAction(
                            { action: "SET_DROP_STATUS", status: st },
                            `Drop status switched to ${st}`
                          )
                        }
                        className={`rounded-xl py-2.5 font-mono text-xs font-bold transition ${
                          data.drop.status === st
                            ? "bg-[#C9963B] text-[#242220]"
                            : "border border-[#F5EFE6]/15 bg-[#242220]/50 text-[#F5EFE6] hover:border-[#C9963B]"
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    runAction(
                      { action: "CLONE_NEXT_DROP" },
                      "Cloned menu & slots for next Thursday 12:00 PM MST!"
                    )
                  }
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#C85A32] py-3 text-sm font-semibold text-[#F5EFE6] transition hover:bg-[#A94724]"
                >
                  <CopyPlus className="h-4 w-4" />
                  One-Click: Clone & Schedule Next Week’s Drop
                </button>
              </div>

              {/* Slot Utilization & Bylaw 1P2007 Guardrail */}
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-5">
                <h2 className="font-serif text-xl font-bold">
                  Saturday Slot & Bylaw Guardrails
                </h2>
                <div className="mt-4 space-y-2.5">
                  {data.slots.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-xl bg-[#242220]/50 px-3.5 py-2.5 font-mono text-xs"
                    >
                      <span>
                        {s.label}{" "}
                        {s.tier === "VIP_NW_EXPRESS" && (
                          <span className="ml-1 rounded bg-[#C9963B]/20 px-1.5 py-0.5 text-[10px] text-[#C9963B]">
                            BYLAW 5-CAR CAP
                          </span>
                        )}
                      </span>
                      <span className="font-bold text-[#C9963B]">
                        {s.booked_count} / {s.max_capacity}
                      </span>
                    </div>
                  ))}
                  <div className="flex items-center justify-between rounded-xl bg-[#242220]/50 px-3.5 py-2.5 font-mono text-xs">
                    <span>Calgary Zone Delivery Stops (T2/T3)</span>
                    <span className="font-bold text-[#C9963B]">
                      {data.drop.booked_delivery_stops} / {data.drop.max_delivery_stops}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Gateway Readiness Panel */}
            <div className="rounded-2xl border border-[#C9963B]/30 bg-[#2E392C] p-5">
              <div className="flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-[#C9963B]" />
                <h2 className="font-serif text-xl font-bold">
                  Canadian Payment Gateway Adapter
                </h2>
              </div>
              <p className="mt-1 text-xs text-[#F5EFE6]/75">
                Active mode:{" "}
                <strong className="font-mono text-[#C9963B]">
                  {data.drop.active_payment_provider}
                </strong>
                . Select a gateway to stage once API credentials are connected.
              </p>
              <div className="mt-4 grid gap-3 md:grid-cols-2 lg:grid-cols-4">
                {CANADIAN_PAYMENT_GATEWAYS.map((gw) => (
                  <button
                    key={gw.id}
                    type="button"
                    onClick={() =>
                      runAction(
                        { action: "SET_PAYMENT_PROVIDER", provider: gw.id },
                        `Staged ${gw.name} as target payment gateway`
                      )
                    }
                    className={`rounded-xl border p-3.5 text-left transition ${
                      data.drop.active_payment_provider === gw.id
                        ? "border-[#C9963B] bg-[#C9963B]/15"
                        : "border-[#F5EFE6]/10 bg-[#242220]/50 hover:border-[#C9963B]/50"
                    }`}
                  >
                    <p className="font-mono text-[10px] font-bold uppercase text-[#C9963B]">
                      {gw.badge}
                    </p>
                    <p className="mt-1 font-serif text-sm font-bold">{gw.name}</p>
                    <p className="mt-1 text-[11px] text-[#F5EFE6]/75">
                      {gw.onlineRateSummary}
                    </p>
                    <p className="mt-2 font-mono text-[11px] font-bold text-[#F5EFE6]">
                      ~$65 order fee: ${gw.effectiveFeeOn65OrderCad.toFixed(2)} CAD
                    </p>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* MODULE 2: FULL MENU & MACRO STUDIO */}
        {tab === "menu" && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-bold">
              Menu, Batch Caps & Macro Studio
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              {data.menu.map((item) => {
                const soldOut = item.sold_qty >= item.initial_cap;
                return (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-[11px] text-[#C9963B]">
                          {item.sku} • {item.category}
                        </p>
                        <h3 className="font-serif text-lg font-bold">{item.name}</h3>
                        <p className="mt-1 font-mono text-xs text-[#F5EFE6]/75">
                          ${item.base_price} CAD • {item.protein_grams}g Protein • Sold{" "}
                          {item.sold_qty}/{item.initial_cap}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            { action: "TOGGLE_SKU_SOLDOUT", sku: item.sku },
                            soldOut
                              ? `Restocked 5 units of ${item.name}`
                              : `Marked ${item.name} SOLD OUT`
                          )
                        }
                        className={`rounded-xl px-3 py-1.5 font-mono text-[11px] font-bold ${
                          soldOut
                            ? "bg-[#C9963B] text-[#242220]"
                            : "bg-[#C85A32] text-[#F5EFE6]"
                        }`}
                      >
                        {soldOut ? "Restock (+5)" : "Mark Sold Out"}
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            {
                              action: "UPDATE_SKU",
                              sku: item.sku,
                              initial_cap: item.initial_cap + 5,
                            },
                            `Increased ${item.sku} cap to ${item.initial_cap + 5}`
                          )
                        }
                        className="rounded-lg border border-[#F5EFE6]/15 bg-[#242220]/50 px-3 py-1.5 font-mono text-[11px] hover:border-[#C9963B]"
                      >
                        +5 Batch Cap
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            {
                              action: "UPDATE_SKU",
                              sku: item.sku,
                              base_price: item.base_price + 2,
                            },
                            `Updated ${item.sku} price to $${item.base_price + 2}`
                          )
                        }
                        className="rounded-lg border border-[#F5EFE6]/15 bg-[#242220]/50 px-3 py-1.5 font-mono text-[11px] hover:border-[#C9963B]"
                      >
                        +$2 Price
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* MODULE 3: AGENTIC KITCHEN PREP & BATCH COMPILER */}
        {tab === "kitchen" && (
          <div className="space-y-6">
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Zero-Math Production Aggregator */}
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-5">
                <div className="flex items-center gap-2 text-[#C9963B]">
                  <ChefHat className="h-5 w-5" />
                  <h2 className="font-serif text-xl font-bold text-[#F5EFE6]">
                    Zero-Math Production Sheet
                  </h2>
                </div>
                <p className="mt-1 text-xs text-[#F5EFE6]/70">
                  Auto-summed from all PAID Saturday orders.
                </p>
                <div className="mt-4 space-y-2">
                  {Object.entries(data.prepTotals).map(([ingredient, amount]) => {
                    const isGrams = ingredient.includes("(g)");
                    const display = isGrams
                      ? `${(amount / 1000).toFixed(2)} kg (${amount}g)`
                      : `${amount} units`;
                    return (
                      <div
                        key={ingredient}
                        className="flex items-center justify-between rounded-xl bg-[#242220]/50 px-3.5 py-2.5 text-sm"
                      >
                        <span>{ingredient.replace(" (g)", "")}</span>
                        <span className="font-mono font-bold text-[#C9963B]">
                          {display}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Packaging Pick-List */}
              <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-5">
                <div className="flex items-center gap-2 text-[#C9963B]">
                  <Package className="h-5 w-5" />
                  <h2 className="font-serif text-xl font-bold text-[#F5EFE6]">
                    Packaging Pick-List
                  </h2>
                </div>
                <p className="mt-1 text-xs text-[#F5EFE6]/70">
                  Pull exact vessel counts before leaving storage.
                </p>
                <div className="mt-4 space-y-2">
                  {Object.entries(data.packagingCounts).map(([vessel, count]) => (
                    <div
                      key={vessel}
                      className="flex items-center justify-between rounded-xl bg-[#242220]/50 px-3.5 py-2.5 text-sm"
                    >
                      <span>{vessel}</span>
                      <span className="font-mono font-bold text-[#F5EFE6]">
                        {count}×
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Tap-to-Advance Kitchen Board */}
            <div>
              <h3 className="font-serif text-xl font-bold">
                Tap-to-Advance Kitchen Board
              </h3>
              <p className="text-xs text-[#F5EFE6]/70">
                Advancing an order to PACKED triggers the automated curbside SMS alert.
              </p>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                {data.orders
                  .filter((o) => o.payment_status === "PAID")
                  .map((order) => {
                    const idx = KITCHEN_FLOW.indexOf(order.kitchen_status);
                    const nextStatus =
                      idx >= 0 && idx < KITCHEN_FLOW.length - 1
                        ? KITCHEN_FLOW[idx + 1]
                        : null;
                    return (
                      <div
                        key={order.id}
                        className="rounded-2xl border border-[#F5EFE6]/15 bg-[#2E392C] p-4"
                      >
                        <div className="flex items-center justify-between">
                          <div>
                            <span className="font-mono text-xs font-bold text-[#C9963B]">
                              {order.bag_number} • {order.order_number}
                            </span>
                            <h4 className="font-serif text-lg font-bold">
                              {order.customer_name}
                            </h4>
                          </div>
                          <span className="rounded-full bg-[#242220] px-3 py-1 font-mono text-xs font-bold text-[#C9963B]">
                            {order.kitchen_status}
                          </span>
                        </div>

                        <ul className="mt-3 space-y-1 text-xs text-[#F5EFE6]/85">
                          {order.items.map((it, i) => (
                            <li key={i}>
                              <strong>{it.quantity}×</strong> {it.name}
                            </li>
                          ))}
                        </ul>

                        {nextStatus && (
                          <button
                            type="button"
                            onClick={() =>
                              runAction(
                                {
                                  action: "ADVANCE_KITCHEN_STATUS",
                                  orderId: order.id,
                                  kitchenStatus: nextStatus,
                                },
                                nextStatus === "PACKED"
                                  ? `${order.bag_number} PACKED — Automated curbside SMS queued!`
                                  : `Moved ${order.order_number} to ${nextStatus}`
                              )
                            }
                            className="mt-4 w-full rounded-xl bg-[#C85A32] py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#F5EFE6] transition hover:bg-[#A94724]"
                          >
                            Tap → Advance to {nextStatus}
                          </button>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* MODULE 4: AUTOMATED RECEIPT & INVOICE ENGINE */}
        {tab === "orders" && (
          <div className="space-y-4">
            <h2 className="font-serif text-2xl font-bold">
              Orders, Alberta GST Receipts & Refunds
            </h2>
            <div className="space-y-3">
              {data.orders.map((order) => (
                <div
                  key={order.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                      <span className="font-bold text-[#C9963B]">
                        {order.order_number}
                      </span>
                      <span className="rounded bg-[#242220] px-2 py-0.5 text-[10px]">
                        {order.payment_status}
                      </span>
                      <span className="text-[#F5EFE6]/65">
                        {order.fulfillment_type}
                      </span>
                    </div>
                    <p className="mt-1 font-serif text-lg font-bold">
                      {order.customer_name}{" "}
                      <span className="font-mono text-xs font-normal text-[#F5EFE6]/70">
                        ({order.customer_email})
                      </span>
                    </p>
                    <p className="mt-0.5 font-mono text-xs text-[#F5EFE6]/80">
                      Subtotal ${order.subtotal.toFixed(2)} + Delivery $
                      {order.delivery_fee.toFixed(2)} + 5% AB GST $
                      {order.gst_amount.toFixed(2)} ={" "}
                      <strong className="text-[#C9963B]">
                        ${order.total_paid.toFixed(2)} CAD
                      </strong>
                    </p>
                  </div>
                  {order.payment_status === "PAID" && (
                    <button
                      type="button"
                      onClick={() =>
                        runAction(
                          { action: "REFUND_ORDER", orderId: order.id },
                          `Issued refund for ${order.order_number}`
                        )
                      }
                      className="rounded-xl border border-[#C85A32] px-4 py-2 font-mono text-xs font-bold text-[#C85A32] transition hover:bg-[#C85A32] hover:text-[#F5EFE6]"
                    >
                      1-Click Refund
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* MODULE 5: ROUTE-OPTIMIZED DELIVERY & CURBSIDE MANIFEST */}
        {tab === "logistics" && (
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Curbside Check-In Queue */}
            <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold">
                  Curbside Check-In Queue
                </h2>
                <MapPin className="h-5 w-5 text-[#C9963B]" />
              </div>
              <p className="mt-1 text-xs text-[#F5EFE6]/70">
                Inbound Twilio &ldquo;HERE&rdquo; texts highlight the customer’s bag in Saffron
                Gold.
              </p>

              <div className="mt-4 space-y-3">
                {curbsideOrders.map((order) => (
                  <div
                    key={order.id}
                    className={`rounded-2xl border p-4 transition ${
                      order.curbside_arrived
                        ? "border-[#C9963B] bg-[#C9963B] text-[#242220]"
                        : "border-[#F5EFE6]/15 bg-[#242220]/50 text-[#F5EFE6]"
                    }`}
                  >
                    <div className="flex items-center justify-between font-mono text-xs font-bold">
                      <span>
                        {order.bag_number} • {order.pickup_slot_label}
                      </span>
                      <span>
                        {order.curbside_arrived ? "CAR OUTSIDE NOW!" : order.kitchen_status}
                      </span>
                    </div>
                    <p className="mt-1 font-serif text-lg font-bold">
                      {order.customer_name} • {order.customer_phone}
                    </p>
                    {!order.curbside_arrived && (
                      <button
                        type="button"
                        onClick={() =>
                          runAction(
                            {
                              action: "SIMULATE_CURBSIDE_HERE",
                              phone: order.customer_phone,
                            },
                            `Simulated Twilio "HERE" SMS from ${order.customer_name}`
                          )
                        }
                        className="mt-2.5 rounded-lg border border-[#C9963B]/50 px-3 py-1.5 font-mono text-[11px] font-bold text-[#C9963B] hover:bg-[#C9963B]/15"
                      >
                        Simulate &ldquo;HERE&rdquo; SMS
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* 1-Tap Calgary Route Optimizer */}
            <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold">
                  Calgary Zone Delivery Manifest
                </h2>
                <Truck className="h-5 w-5 text-[#C9963B]" />
              </div>
              <p className="mt-1 text-xs text-[#F5EFE6]/70">
                Clustered NW → NE → Central → SW → SE for minimal drive time.
              </p>

              <div className="mt-4 space-y-3">
                {deliveryOrders.map((order, idx) => (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-[#F5EFE6]/10 bg-[#242220]/50 p-4"
                  >
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="font-bold text-[#C9963B]">
                        Stop #{idx + 1} • {order.delivery_zone} • {order.bag_number}
                      </span>
                      <span>{order.postal_code}</span>
                    </div>
                    <p className="mt-1 font-serif text-base font-bold">
                      {order.customer_name}
                    </p>
                    <p className="text-xs text-[#F5EFE6]/80">
                      {order.delivery_address} • {order.customer_phone}
                    </p>
                  </div>
                ))}
              </div>

              {deliveryOrders.length > 0 && (
                <a
                  href={googleMapsRouteUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#C9963B] py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#242220] transition hover:bg-[#DFB25C]"
                >
                  <Navigation className="h-4 w-4" />
                  Open Multi-Stop Google Maps Route
                </a>
              )}
            </div>
          </div>
        )}

        {/* MODULE 6: WAITLIST & RETENTION AUTOMATION */}
        {tab === "marketing" && (
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-5">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold">
                  Thursday VIP Waitlist ({data.waitlist.length})
                </h2>
                <Sparkles className="h-5 w-5 text-[#C9963B]" />
              </div>
              <button
                type="button"
                onClick={() =>
                  runAction(
                    { action: "SEND_WAITLIST_BLAST" },
                    `Dispatched Thursday 12:00 PM Drop Blast to ${data.waitlist.length} VIPs!`
                  )
                }
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#C85A32] py-3 font-mono text-xs font-bold uppercase tracking-wider text-[#F5EFE6] transition hover:bg-[#A94724]"
              >
                <Send className="h-4 w-4" />
                Fire Thursday Drop Blast (SMS + Email)
              </button>

              <div className="mt-4 space-y-2">
                {data.waitlist.map((w) => (
                  <div
                    key={w.id}
                    className="flex items-center justify-between rounded-xl bg-[#242220]/50 px-3.5 py-2.5 font-mono text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#F5EFE6]">{w.email}</p>
                      <p className="text-[11px] text-[#F5EFE6]/65">{w.phone_e164}</p>
                    </div>
                    <span className="rounded bg-[#C9963B]/20 px-2 py-0.5 text-[10px] text-[#C9963B]">
                      {w.preferred_zone}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-[#F5EFE6]/10 bg-[#2E392C] p-5">
              <h2 className="font-serif text-xl font-bold">
                Sunday 11:00 AM Post-Drop Feedback Loop
              </h2>
              <p className="mt-1 text-xs text-[#F5EFE6]/70">
                Automated SMS replies logged directly into the dashboard.
              </p>
              <div className="mt-4 space-y-3">
                {data.feedback.map((fb) => (
                  <div
                    key={fb.id}
                    className="rounded-xl border border-[#F5EFE6]/10 bg-[#242220]/50 p-4"
                  >
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="font-bold text-[#C9963B]">
                        {fb.customer_name} ({fb.order_number})
                      </span>
                      <span className="text-[#C9963B]">{"★".repeat(fb.rating)}</span>
                    </div>
                    <p className="mt-2 text-sm text-[#F5EFE6]/90">{fb.message}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
